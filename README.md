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
| Admin | Tamam madaris, un ke fund, bachon ki ginti aur un ke log dekhna, naya madrasa add ya band karna, Mohtamim aur neeche walon ke account |
| Mohtamim (Nazim-e-Ala) | Apne idare ke tamam madaris dekhna, un ke Nazim aur amle ke account. Madrasa add ya band nahin kar sakta |
| Nazim (apna madrasa khud khola) | `sarbarah`: sirf apne naye madrase ka sab kuch, aur us ke amle ke account |
| Nazim / Principal | Apne madrase ka sab kuch, aur us ke Naib, Ustad aur Accounts ke account |
| Naib Nazim / Vice Principal | Apne madrase ka poora nizam: fees, fund, record, programs |
| Qari / Ustad | Sirf apni class |
| Accounts Manager | Accounts Portal: likhna, badalna, mitana |
| Accounts | Accounts Portal: sirf naya indraj |

Ijazat ek hi jagah likhi hai: `access.js`. Users app ke andar **Users & Roles** mein bante hain.

## Kai madaris
**Madaris** page par ek ek kar ke, ya ek saath kai (har line par `Naam, Ilaqa`) add karein. Har madrase ka data alag table mein rehta hai (`store`, `store_2`, ...).

## Teen tarah ki website (aik hi app)
| Pata | Kis ke liye | Andar kya hai |
|---|---|---|
| `www.madariseahlesunnatmanagement.com` (private) | Admin, Mohtamim, aur woh madaris jin ki apni website nahin | har madrase ka card: kitne bachay, is maah ka fund, Nazim, Naib Nazim aur Qari ke naam; aur users |
| `<pata>.madariseahlesunnatmanagement.com` (jaise `darululoommemon`, private) | us madrase ke Nazim, Naib Nazim, Ustad | sirf usi madrase ka data |
| `start.madariseahlesunnatmanagement.com` | har Nazim jo apna madrasa kholna chahe | home page aur **Create account**. Yahan bana madrasa isi pate par chalta hai (`www` par bhi) |

- Email aur password dono jagah wahi hai, lekin har website par alag se login hota hai. Ghalat website par login karne wale ko sirf us ki sahi website ka link milta hai.
- Management website par Admin aur Mohtamim ko dakhla, hazri, fees, bachon ki fehrist aur reports nahin dikhte: yeh kaam har madrasa apni website par karta hai (`access.js` mein `PLAT`). Data wahin mehfooz rehta hai, kuch mitaya nahin jata.
- **Private** ka matlab: `www` aur madrase ki website par bahar wala account nahin bana sakta. Naya account sirf link se: Admin ya Nazim ka invite link, ya Nazim ke do link.
- Jis madrase ki apni website ho us par Accounts ke naye account nahin bante. Pehle se bane hue chalte rehte hain.

### Naya madrasa: char qadam
1. Nazim `start` par email aur password likhta hai, phir apna naam aur madrase ka naam. Madrasa isi waqt khul jata hai, aur Admin ko ghanti (bell) aur dashboard par khabar jati hai.
2. Nazim dashboard se **Naib Nazim ka link** bhejta hai. Aik hi bande ke liye.
3. **Ustad ka link**: sab ustadon ke liye aik hi. Har ustad apni class khud likhta hai; class na ho to ban jati hai.
4. Bachon ka dakhla.

Dono link 7 din chalte hain, database mein un ka sirf nishan rehta hai (`khule`), aur Nazim **Users** se unhein kisi bhi waqt band kar sakta hai. Link wala apna naam, email aur password khud likhta hai; jis ka account pehle se ho woh apna wahi password deta hai. Ohda link se lagta hai, likhne wale se nahin.

`start` ke liye DNS mein aik dafa `CNAME`, naam `start`, target Render wali service ka pata, aur Render > Settings > Custom Domains mein `start.madariseahlesunnatmanagement.com`. Jab tak yeh na ho wahi safha `www.madariseahlesunnatmanagement.com/start` par hai.


### Kisi aur madrase ko apni website dena
1. Domain ki DNS mein naya record: `CNAME`, naam `madrasanoor`, target Render wali service ka pata (`....onrender.com`).
2. Render > service > Settings > Custom Domains mein `madrasanoor.madariseahlesunnatmanagement.com` add kar ke Verify karein.
3. App mein Admin: **Madaris > madrasa > Madrasa Details > Website ka pata** mein `madrasanoor` likh kar mehfooz karein. Pata abhi chal na raha ho to app khud bata deti hai aur kuch nahin badalti.

Pata hatane ke liye khana khali kar dein: us ke log dobara asal website par aa jate hain. Doosra domain ho to environment mein `DOMAIN` rakhein. Computer par: `http://localhost:3000` asal website hai aur `http://madrasanoor.localhost:3000` madrase ki.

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

## Sara data naye siray se
Render > Environment mein `DATA_RESET=` ke aage koi naya lafz (jaise `naya-2027`) rakh kar deploy karein. Pehle poori copy `data/backups/pehle-reset-<lafz>.db` mein banti hai, phir tamam madaris, bachay, hisaab aur account khatam. Sirf Admin Director ka account aur khali pehla madrasa (apni website ke pate ke saath) rehta hai. Aik lafz aik hi dafa chalta hai (`saaf.js`). Is waqt kitna data hai, yeh server chalte hi Logs mein `Data:` wali satar mein likha aata hai (bina kisi naam ke).

## Bharosa: hadaf
- Kam az kam 99.5% requests theek (Settings > Version history mein asal ginti).
- Server achanak band ho to: save shuda kuch zaya nahin (RPO 0), chand second mein wapas. Disk hi kharab ho jaye to: aakhri bahar wali copy tak (RPO = us copy ki tareekh), naya server lagane mein taqreeban aadha ghanta (RTO).
- Har upload par GitHub Actions (`.github/workflows/check.yml`) khud jaanchta hai: ohday aur ijazat, madaris ka alag rehna, server ko achanak band karna, backup wapas lana, 1000 jumle AI ke, aur code ya purani history mein koi password to nahin.
- 3 dafa ghalat password par 30 second ka intezar. Mera Account > Devices se kisi aik device ko logout kiya ja sakta hai.
- Admin: Mera Account > Security check portal ko ajnabi ki tarah aazmata hai. Activity par likha aata hai ke record mukammal hai ya bahar se badla gaya. `tests/hamla.test.js` har upload par yahi darwaze khud aazmata hai.
- Account sirf `start` par khud banta hai: email naya ho to naam aur madrase ka naam poochh kar ban jata hai, pehle se ho to usi se andar khul jata hai.
- Khud khola hua madrasa alag aur khali hota hai (idara "Online madaris"). Us ka Nazim kisi aur madrase ko nahin dekh sakta. Admin use dekh sakte hain, Mohtamim nahin.
- Jo log pehle se kisi madrase mein kaam karte hain un ko Nazim app ke andar se link bhejta hai, password woh khud banate hain.
- Khud bane hue madaris ki hadein (Environment mein badal sakte hain): `KHUD_MB` 25 (har madrasa), `KHUD_SAB_MB` 300 (sab mila kar), `KHUD_AI` 40 AI sawal roz (har madrasa), `KHUD_AI_SAB` 200 roz (sab mila kar). Aik internet address se ghante mein 5, sab mila kar din mein 200 naye account.
- Email ki tasdeeq nahin hoti (Gmail na laga ho to us par kuch nahin bheja ja sakta).
- Jis ka account pehle se kisi madrase mein ho woh bhi `start` par usi email se apna khali madrasa isi waqt khol sakta hai.
- Admin (aur us idare ke Mohtamim) madrase ki website par apne email se aayein to **Open** ka button milta hai: usi waqt us madrase ke Nazim ke taur par andar.
## Admin ka link
Admin purane password ke baghair aik link se apna email aur password rakh sakta hai. 48 hindson/harfon (hex) ka raaz banayein: `node -e "const c=require('crypto'),k=c.randomBytes(24).toString('hex');console.log(k,c.createHash('sha256').update(k).digest('hex'))"`. Doosra hissa Render mein `ADMIN_LINK=` ke aage rakh kar deploy karein, pehla hissa link hai: `https://www.<domain>/join#<raaz>`. Link 7 din aur aik hi dafa chalta hai, aur sirf Admin ko dein.
## Password bhool jayein
`.env` (ya Render) mein `APP_PASSWORD=naya` aur `ADMIN_RESET=1` rakh kar ek dafa chalayein, phir `ADMIN_RESET` hata dein.
