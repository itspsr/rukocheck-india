# 🛡️ RukoCheck India

**Ruko. Check karo. Phir pay karo.**

[![Live Website](https://img.shields.io/badge/🌐_Live-itspsr.github.io%2Frukocheck--india-0b5d3b?style=for-the-badge)](https://itspsr.github.io/rukocheck-india/)
[![Sponsor on GitHub](https://img.shields.io/badge/♥_Sponsor-GitHub-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white)](https://github.com/sponsors/itspsr)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)
[![PWA](https://img.shields.io/badge/PWA-Installable-5a0fc8?style=for-the-badge)](https://itspsr.github.io/rukocheck-india/)
[![Privacy](https://img.shields.io/badge/Privacy-100%25_On--Device-0b5d3b?style=for-the-badge)](#privacy--guardrails)

> **Free scam checker for India** — SMS, WhatsApp message, link, QR code,
> phone number ya UPI ID check karo paisa bhejne se pehle. UPI fraud, KYC
> scam, digital arrest, fake APK, QR refund scam aur AI voice-clone fraud se
> bachav, simple Hindi me. Koi app install nahi, koi data server par nahi.

**Keywords:** scam checker india, upi fraud protection, phishing checker,
kyc scam, digital arrest scam, qr code scam, fake apk warning, whatsapp
scam, cyber fraud helpline 1930, online safety hindi, senior citizen safety

Mobile-first, local-only web/PWA jo aam aadmi ko payment se pehle ke aakhri
10 second me rokta hai: SMS/WhatsApp message, link, phone number, UPI ID,
screenshot ya QR daalo — Green/Yellow/Red risk milega, wajah simple
Hindi/Hinglish me, aur "ab kya karo" bhi.

## Kaise chalaye

- **Sabse asaan:** `index.html` ko browser me kholo. Checker, Q&A, health
  check, emergency draft — sab bina internet ke chalega.
- **PWA / offline install ke liye** folder ko kisi static server se serve karo,
  jaise `python3 -m http.server 8000` phir `http://localhost:8000` kholo.
  Service worker app shell cache kar dega; phone par "Add to Home screen"
  se app jaisa chalega.
- **Tests:** `node tests/engine.test.js` (28 tests, koi dependency nahi).

## v0.2.0 — Simple + Premium UI redesign

Poori website naye premium look me: gradient hero ("Paisa bhejne se pehle,
10 second ruko"), trust chips, quick-nav, bade tap targets, screenshot/QR
upload tiles, sticky 1930 call bar, aur senior mode me aur bada font/buttons.
Features wahi hain — design simple aur saaf ho gaya hai, khaaskar mummy-papa
ke liye. Koi external font/framework nahi, sab check ab bhi phone par hi.

## v0.3.0 — Million-dollar look + bade naye features

Dark premium hero (glow + grid, animated shield rings, CSS phone mockup me
live scam-demo loop), count-up stats strip (reported aankde, source note ke
saath), scroll-reveal, feature/persona cards, official-links directory, FAQ
accordion, premium footer, **dark mode** aur **Hindi/English toggle**
(headings/buttons; checker ki wajah Hindi me rehti hai). Result card me
animated risk meter + wajah checklist + numbered steps.

Naye features (sab local-only, koi backend nahi):

1. **Scam Practice Simulator** — 10 asli jaise scene (digital arrest, KYC,
   QR refund, job fee, investment, courier, bijli bill, WhatsApp code, fake
   customer care, lottery), instant Hindi explanation, score + badge +
   share, best score localStorage me.
2. **Dukaan fake-payment check** — bola/shown amount, naam, apne app me
   paisa, soundbox — verdict ke saath saaf sach: "screenshot saboot nahi hai".
3. **Naukri / Investment / Loan checker mode** — mode chips, alag placeholder
   + examples + result ke neeche mode-specific red-flag checklist.
4. **Scam Alert Library** — saare 16 alert, search + per-alert share.
5. **Family Safety Score** — health check (40) + code word (20) + practice
   best (40) = score ring, live update, share/copy.
6. **Install App button** — `beforeinstallprompt` + iOS "Add to Home Screen" hint.
7. **Meri Report List** — shak wale number/UPI/link note karo (sirf phone me),
   Chakshu reporting ke liye sab copy karo.

## v0.4.0 — Eye-soothing indigo palette + 6 naye tools

Green brand color hata kar soft **indigo/violet + deep navy-slate + warm
ivory** palette (dark mode: deep navy, periwinkle accent — kam glare, aankhon
ke liye aaramdayak). Green ab sirf GREEN verdict aur quiz ke sahi jawab me
hai; laal sirf RED verdict aur 1930 bar me. Manifest theme, icon.svg aur
saare gradient/shadow naye rang me.

Naye features (sab local-only, koi backend nahi):

1. **Call Script Checker** — kaun ban kar call ki (bank/police/courier/
   bijli/rishtedaar/customer care) + kya-kya bola gaya (OTP, paisa,
   screen-share, dhamki, secret, link, jaldi) → fraud score, wajah, steps
   aur call par bolne wali ek ready line ("Main khud official number par
   call karunga/karungi") copy button ke saath.
2. **Return / Loan Red-Flag Calculator** — investment waade ka saalana
   return (FD ~7% / bazaar ~12% se tulna, paisa-double ka hisaab) aur loan
   app ka asli saalana byaaj (haath me mila vs wapas, din ke hisaab se) +
   contacts/photos permission ki chetaavni.
3. **Check History** — aakhri 20 check sirf phone me, tap karke dobara
   check, ek tap me poori history saaf.
4. **Awareness Poster Generator** — 1080×1350 Hindi poster (5 sunahre
   niyam + 1930 + website) canvas se phone par hi banta hai, PNG download
   + share. Society/dukana/family group ke liye.
5. **30-Day Family Challenge** — roz ek chhota suraksha kaam, progress +
   streak localStorage me, progress share. Family Safety Score ka formula
   wahi hai, challenge alag dikhta hai.
6. **Link Unmasker** — link khole bina asli domain bada-bada, subdomain
   jaal highlight, punycode ka asli roop, shortener/redirect parameter
   (chhupi dusri website) aur official-domain match. Sirf parsing, link
   fetch nahi hota.

## v0.5.0 — RukoCheck Pro (₹99/month)

**Suraksha sabke liye free hai. Pro family ke liye extra suvidha hai.**
Checker, QR/screenshot check, call checker, practice quiz, roz ka alert,
health check, code word, basic complaint draft aur emergency 1930 —
ye sab **hamesha 100% free**, kabhi lock nahi honge.

**Pro — ₹99/month** (kabhi bhi cancel, UPI/card, license key email par,
5 device tak, 7 din refund):

1. **Family Dashboard** — 6 tak member (naam + rishta), har ek ka health
   checklist, code-word aur practice score, poori family ka mila hua
   score + shareable family report.
2. **Unlimited History + Export** — free me aakhri 20 check; Pro me
   unlimited + report download (.txt) aur print/PDF.
3. **Poster Studio** — dukaan / society / school ke 3 extra poster design
   + poster par apna/dukaan ka naam aur mobile number.
4. **Extra Alert Pack** — 30 aur scam alert (library me kul 46).
5. **Dukaan Log** — fake-payment verdicts ka record (amount/date/note),
   shak wale case ka total + export.
6. **Complaint PDF Pack** — complaint draft + evidence checklist ek
   saaf printable document me (print karke PDF save karo).

Payment aur license **Dodo Payments** se hota hai: checkout unke surakshit
page par, license key email par, website par sirf key activate hoti hai
(`live.dodopayments.com` public license endpoints — activate / validate
roz me ek baar / deactivate, offline 7 din grace). Card/payment data ye
website kabhi nahi dekhti. Config `app.js` ke upar `PRO_CONFIG` me hai
(checkoutUrl / productId / businessId).

## v0.6.0 — Cyber Samasya Samadhan (bilkul free)

**31 aam cyber samasyaein, ek hi jagah** — har samasya par sawal (jaise
user khud puchega), seedha Hindi jawab, step-by-step hal aur tick karne
wali todo list. 8 category: UPI/Payment, OTP/KYC/Bank, Digital Arrest/
Police, Naukri/Investment/Loan, WhatsApp/Social, Phone/SIM, Shopping/
Delivery, aur "Paisa gaya to kya karein". Category filter chips + search,
accordion cards, har card par todo progress aur upar overall
"X/Y todo pure" progress bar. Todo tick sirf phone ke localStorage
(`rukocheck_samadhan_todo`) me rehta hai, kahin bheja nahi jata. Har hal
family ko share bhi kar sakte ho. Ye hissa **hamesha free** hai, Pro-lock
kabhi nahi hoga. Imaandari wahi: paisa wapas milne ki guarantee nahi,
sirf official raaste (1930, cybercrime.gov.in, card ke peeche wala bank
number, Chakshu, RBI Ombudsman).

## Features

1. **Checker** — rule engine (`engine.js`, browser + Node dono me chalta hai):
   KYC/account/SIM/bijli band ki dhamki, OTP/PIN/CVV/password maangna,
   digital arrest/police/CBI, guaranteed return/task earning, AnyDesk/
   screen-share, QR-se-refund, naukri ke naam par pehle paisa, fake customer
   care, courier/customs, lottery, call-forwarding code (`*401*`),
   WhatsApp 6-digit code, `.apk` = seedha RED, lookalike brand domain
   (`sbi-kyc-verify.xyz`), short URL, IP-address link, punycode.
   Official domains (bank, gov.in/nic.in, RBI, NPCI, UIDAI, Sanchar Saathi,
   cybercrime.gov.in, IRCTC, Amazon/Flipkart aadi) whitelist me hain.
   GREEN sirf official domain + koi red flag na ho tab; anjaan text bina
   flag ke YELLOW ("pakka safe nahi hai") — kabhi "100% safe" nahi kehta.
2. **Screenshot check** — image se OCR (Tesseract.js, CDN se lazy-load,
   sirf upload par). Photo phone se bahar nahi jati. Offline/CDN fail ho to
   paste-text ka raasta dikhata hai.
3. **QR check** — QR photo decode (jsQR, CDN lazy-load), UPI payload parse
   karke payee naam/UPI ID/amount bina pay kiye dikhata hai +
   "paisa paane ke liye QR scan/PIN nahi lagta" warning. Pasted
   `upi://pay?...` text bhi chalta hai.
4. **Senior mode** — bada font/buttons, result Hindi voice me
   (speechSynthesis), voice input jahan SpeechRecognition available ho.
5. **Family check** — result + original message ghar wale ko bhejo
   (navigator.share, warna WhatsApp link). Kuch auto-send nahi hota.
6. **Family code word setup** — AI voice-clone fraud ke liye guided checklist.
   Asli code word store **nahi** hota, sirf "setup ho gaya" flag localStorage me.
7. **Call-forwarding + WhatsApp hijack 30-second Q&A** — haan/nahi sawal,
   turant ke steps, WhatsApp Linked Devices check ke steps ke saath.
8. **Phone Suraksha Health Check** — 6-step checklist (WhatsApp two-step PIN,
   Gmail 2FA, UPI limit, anjaan apps/Accessibility, screen lock, SIM lock),
   progress localStorage me.
9. **Identity misuse guide** — Aadhaar biometric lock + authentication history
   (myaadhaar.uidai.gov.in), naam par SIM (sancharsaathi.gov.in), saal me ek
   free credit report (CIBIL/Experian/Equifax/CRIF). Aadhaar/PAN kabhi nahi maangta.
10. **Emergency mode** — ek-tap `tel:1930`, cybercrime.gov.in, bank-freeze +
    evidence checklist, complaint draft generator (copy + .txt download;
    submit user khud karta hai). Chakshu (paisa nahi gaya) vs 1930
    (paisa gaya) ka farq saaf likha hai.
11. **Roz ka 1 scam alert** — 16 Hindi alerts, date ke hisaab se rotate,
    share button ke saath.
12. **PWA** — manifest + service worker (sirf app shell cache; CDN libs nahi),
    shield icon (SVG + 192/512 PNG).
13. **Cyber Samasya Samadhan** — 31 sawal-jawab-hal-todo, 8 category,
    search + filter, todo progress localStorage me, hamesha free (v0.6.0).

## Privacy / guardrails

- Sab check phone par hi hota hai; message/screenshot/QR kahin bheja nahi jata.
- OTP, PIN, password, card detail, Aadhaar/PAN kabhi nahi maangta; bank login nahi.
- Phone ke SMS/contacts nahi padhta — sirf jo user daale wahi check hota hai.
- "100% safe" ka dawa nahi; kisi insaan/number ko pakka fraud declare nahi karta.
- localStorage me sirf: senior/dark mode, language, code-word-setup flag,
  health-check progress, practice best score, report list, check history
  (free me aakhri 20, Pro me unlimited; ek tap me delete), 30-day challenge
  progress, aur Pro ho to license key + family dashboard/dukaan log data.
  Check ka data kahin bheja nahi jata; sirf Pro license activate/validate
  karne par license key Dodo Payments ko jati hai.

## Known limits (honest)

- Screenshot OCR aur QR decode pehli baar internet maangte hain (CDN se
  Tesseract.js/jsQR download hota hai). Uske baad browser cache par nirbhar hai;
  service worker inhe cache nahi karta. Offline ho to paste-text checker
  hamesha chalta hai.
- Voice input/read-aloud browser par nirbhar hai (Chrome/Android par behtar;
  Hindi voice har phone me nahi hoti, tab default voice chalegi).
- Rule engine pattern-based hai — naya scam pattern miss ho sakta hai, aur
  kabhi sahi message par bhi YELLOW/RED aa sakta hai. Isliye result "risk"
  hai, faisla nahi.
- Bank ke server par hue attack ko ye tool nahi rok sakta. Ye user ko
  fasane wale message/call/link/QR se bachata hai.
- Number/UPI ID ki koi community database abhi nahi hai (v0.2 plan) —
  sirf number dekh kar sahi/galat nahi kaha jata.

## Files

| File | Kaam |
|---|---|
| `index.html` | Page structure (Hindi/Hinglish, mobile-first) |
| `styles.css` | Design + senior mode |
| `engine.js` | Rule engine (UMD: browser + Node), UPI parser, daily alerts |
| `app.js` | UI logic: checker, OCR/QR lazy-load, share, voice, Q&A, health, draft |
| `manifest.webmanifest`, `sw.js`, `icon.*` | PWA |
| `tests/engine.test.js` | Node unit tests (`node tests/engine.test.js`) |

## ♥ Support RukoCheck

RukoCheck free hai aur free rahega, taaki har ghar tak pahunche. Agar isne
tumhe ya tumhare parivaar ko scam se bachaya, to development support kar sakte ho:

- [♥ GitHub Sponsors](https://github.com/sponsors/itspsr)
- [Ko-fi](https://ko-fi.com/bharatboxcloud)
- [Buy Me a Coffee](https://buymeacoffee.com/Bharatboxcloud)

Sabse badi madad: is link ko apne mummy-papa aur family group me share karo —
**https://itspsr.github.io/rukocheck-india/**
