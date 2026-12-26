# Madarsa App (database + Gmail)

## Computer par chalana
1. Node.js 22.13 ya naya install karein (nodejs.org).
2. ZIP ko Extract All karein.
3. start.bat par double click karein, pehli dafa server password banayein.

## Gmail lagana
1. Google Account > Security > 2-Step Verification on karein.
2. "App passwords" mein naya password banayein (16 harf).
3. env.example ki copy banayein, naam .env rakhein, apna Gmail aur app password likhein.

## Render par online
1. Saari files GitHub par upload karein (.env kabhi nahin).
2. Render > New Web Service. Build: npm install   Start: npm start
3. Environment: APP_PASSWORD, GMAIL_USER, GMAIL_APP_PASSWORD
4. ZAROORI: Disks mein disk add karein (mount path /var/data) aur DATA_DIR=/var/data rakhein.
   Warna har deploy par data mit jayega.

## Users aur permissions (Stage 0)
- Pehla account `admin` hai (password: purana server password ya APP_PASSWORD).
- Baqi users `/users` par banayein. App ke andar wale PIN ab login ke liye nahin chalte.
- Mohtamim: sab. Nazim: daakhla, staff, hisaab. Ustad: sirf apni class ki hazri, sabaq aur results.

## Gtech AI (likh kar ya bol kar)
App mein ✦ button, phir 🎤. `.env` mein (Render par Environment mein):

    ANTHROPIC_API_KEY=...      AI ka dimagh (console.anthropic.com, is par paise lagte hain)
    ELEVENLABS_API_KEY=...     awaz (elevenlabs.io)
    ELEVENLABS_VOICE_ID=bfGb7JTLUnZebZRiFYyq

- Mic sirf `localhost` ya `https` par chalta hai. Google Chrome behtar hai.
- AI key ke BAGHAIR bhi Urdu, Roman Urdu aur English samajhta hai, aur Urdu mein jawab deta hai. Naam Urdu ya English, dono mein ho sakte hain (احمد = Ahmed).
- AI key ho lekin credit ya internet khatam ho jaye to yehi apna dimagh khud kaam sambhal leta hai.
- Mic hamesha Urdu (`ur-PK`) mein sunta hai.
- Awaz: ElevenLabs key na ho to browser ki muft Urdu awaz bolti hai. Computer par Microsoft Edge mein kholein; Chrome (computer) mein Urdu awaz nahin hoti.
- Likhne wala har kaam "Haan" ke baad hi save hota hai.
- Qarz, peshgi aur bank ka hisaab sirf Gtech AI se nazar aata hai.
- 1000 jumlon ka muft test (bina key): `npm test` (report: tests/test-report.txt)
- Asli AI par jumlay test karne ke liye: `node test-ai.js 20` (report: test-report.txt). Is par AI ka kharch lagta hai.

## Audit log
`/audit` (sirf Mohtamim): kis ne, kab, kya badla.

## Backup aur restore
- Roz ka backup `data/backups/` mein (aakhri 14).
- `/users` page par Mohtamim kisi bhi backup se, ya download ki hui .json file se restore kar sakta hai.
  Restore se pehle ki haalat bhi mehfooz hoti hai. Restore sirf data badalta hai, users aur passwords nahin.
- Ye folder usi disk par hai: hafte mein ek copy (`/backup.json` ya Gmail) bahar bhi rakhein.

## Password bhool jayein
`.env` (ya Render) mein `APP_PASSWORD=naya` aur `ADMIN_RESET=1` rakh kar ek dafa chalayein, phir `ADMIN_RESET` hata dein.
