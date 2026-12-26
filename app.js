'use strict';
/* RukoCheck India v0.6.0 — UI logic. Core safety checks run on-device
   and stay 100% free forever. OCR (Tesseract.js) and QR decode (jsQR)
   are lazy-loaded from CDN only when the user uploads an image; images
   never leave the phone. The only other network call is Pro license
   activation/validation with Dodo Payments, only when the user pastes
   a license key. No card/payment data ever touches this page. */

/* ===== RukoCheck Pro configuration (Dodo Payments) =====
   checkoutUrl: Dodo checkout link for the ₹99/month Pro product.
                Empty = checkout button shows "Checkout jald live hoga".
   productId:   Dodo product id (pdt_...) — activation rejects keys
                issued for a different product when the API returns it.
   businessId:  Dodo business_id — activation rejects keys issued by
                any other business. */
const PRO_CONFIG = { checkoutUrl: 'https://checkout.dodopayments.com/buy/pdt_0NuwGvAOqSpdrMQswHqDR?quantity=1', productId: 'pdt_0NuwGvAOqSpdrMQswHqDR', businessId: 'bus_0NuuxeDCGWsfmECke8VFd', checkoutLive: false }; // checkoutLive: Dodo website verification approve hote hi true karo
const PRO_API_BASE = 'https://live.dodopayments.com';
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var engine = window.RukoCheck;
  var lastResult = null;
  var lastInput = '';
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function store(key, value) {
    try { localStorage.setItem('rukocheck_' + key, JSON.stringify(value)); } catch (e) {}
  }
  function load(key, fallback) {
    try {
      var v = localStorage.getItem('rukocheck_' + key);
      return v == null ? fallback : JSON.parse(v);
    } catch (e) { return fallback; }
  }
  /* ---------- Pro license state (Dodo) ----------
     license = {key, instanceId, activatedAt, lastValidated} in
     localStorage. Validate at most once/day; offline grace 7 days. */
  var license = load('license', null);
  var PRO_GRACE_MS = 7 * 24 * 3600 * 1000;
  function isPro() {
    return !!(license && license.instanceId &&
      Date.now() - (license.lastValidated || license.activatedAt || 0) <= PRO_GRACE_MS);
  }
  function downloadText(filename, text) {
    var blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function printHtml(title, bodyHtml) {
    var area = $('printArea');
    area.innerHTML = '<h1>' + esc(title) + '</h1>' +
      '<p class="print-meta">RukoCheck India • ' + new Date().toLocaleString('en-IN') +
      ' • itspsr.github.io/rukocheck-india</p>' + bodyHtml;
    area.hidden = false;
    window.print();
    setTimeout(function () { area.hidden = true; area.innerHTML = ''; }, 600);
  }
  function requirePro(feature) {
    var st = $('licenseStatus');
    if (st) st.textContent = '★ ' + feature + ' Pro suvidha hai (₹99/month). Neeche se Pro lo, ya license key hai to yahan activate karo. Core suraksha hamesha free hai.';
    var pricing = $('pricing');
    if (pricing) pricing.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  function shareText(text) {
    if (navigator.share) {
      navigator.share({ text: text }).catch(function () {});
    } else {
      window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
    }
  }
  function copyText(text, btn) {
    function done() {
      if (!btn) return;
      var label = btn.querySelector('.btn-label') || btn;
      var old = label.textContent;
      label.textContent = '✅ Copy ho gaya';
      setTimeout(function () { label.textContent = old; }, 1800);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { fallbackCopy(text); done(); });
    } else { fallbackCopy(text); done(); }
  }
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
  }

  /* ---------- Dark mode (persist + system preference) ---------- */
  function applyTheme(dark) {
    document.body.classList.toggle('dark', !!dark);
    document.documentElement.classList.remove('dark-pre');
    store('theme', dark ? 'dark' : 'light');
  }
  var savedTheme = load('theme', null);
  applyTheme(savedTheme ? savedTheme === 'dark'
    : (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches));
  $('darkToggle').addEventListener('click', function () {
    applyTheme(!document.body.classList.contains('dark'));
  });

  /* ---------- Hindi / English toggle (headings + buttons) ---------- */
  var I18N = {
    senior: ['Bada font', 'Big font'],
    eyebrow: ['India ka free scam checker', "India's free scam checker"],
    heroSub: ['Koi bhi ajeeb SMS, WhatsApp message, link ya QR aaye — pehle yahan check karo. Simple Hindi me batayega: risk hai ya nahi, aur ab kya karna hai.',
      'Any strange SMS, WhatsApp message, link or QR — check it here first. It explains in simple words: is it risky, and what to do next.'],
    ctaCheck: ['Abhi check karo', 'Check now'],
    ctaPractice: ['Practice karo', 'Practice'],
    trust1: ['Core hamesha free', 'Core always free'],
    trust2: ['Check phone par hi hota hai', 'Checks run on your phone'],
    trust3: ['OTP kabhi nahi maangta', 'Never asks for OTP'],
    install: ['App install karo', 'Install app'],
    navCheck: ['Check karo', 'Check'], navPractice: ['Practice', 'Practice'],
    navDukaan: ['Dukaan check', 'Shop check'], navFamily: ['Family score', 'Family score'],
    navHijack: ['Hijack check', 'Hijack check'], navHealth: ['Health check', 'Health check'],
    navEmergency: ['Emergency', 'Emergency'],
    alertTitle: ['Aaj ka scam alert', "Today's scam alert"],
    eyebrowChecker: ['Scam checker', 'Scam checker'],
    checkerTitle: ['Message / Link / Number check karo', 'Check a message / link / number'],
    checkBtn: ['Check karo', 'Check now'],
    orPhoto: ['ya photo se check karo', 'or check from a photo'],
    shotTitle: ['Screenshot check', 'Screenshot check'],
    listen: ['Suno', 'Listen'], familySend: ['Family ko bhejo', 'Send to family'],
    copy: ['Copy karo', 'Copy'],
    eyebrowPractice: ['Practice simulator', 'Practice simulator'],
    practiceTitle: ['Practice karo: scam pehchano', 'Practice: spot the scam'],
    quizStart: ['Practice shuru karo', 'Start practice'],
    eyebrowDukaan: ['Dukaandaar ke liye', 'For shopkeepers'],
    dukaanTitle: ['Dukaan fake-payment check', 'Shop fake-payment check'],
    dkBtn: ['Payment check karo', 'Check payment'],
    eyebrowFamily: ['Family safety', 'Family safety'],
    familyTitle: ['Family Safety Score', 'Family Safety Score'],
    famShare: ['Score family ko bhejo', 'Send score to family'],
    eyebrowHow: ['Kaise kaam karta hai', 'How it works'],
    howTitle: ['3 step. 10 second. Paisa surakshit.', '3 steps. 10 seconds. Money safe.'],
    eyebrowWho: ['Kis ke liye hai', 'Who it is for'],
    whoTitle: ['Har ghar ke liye, har umar ke liye', 'For every home, every age'],
    hijackTitle: ['Call-forwarding / WhatsApp hijack check', 'Call-forwarding / WhatsApp hijack check'],
    codeTitle: ['Family code word', 'Family code word'],
    healthTitle: ['Phone Suraksha Health Check', 'Phone Safety Health Check'],
    identityTitle: ['Aadhaar / SIM / Fake loan check', 'Aadhaar / SIM / fake loan check'],
    eyebrowAlerts: ['Scam alert library', 'Scam alert library'],
    alertsTitle: ['Saare scam alert, ek jagah', 'All scam alerts, one place'],
    navSamadhan: ['Samadhan', 'Solutions'],
    eyebrowSamadhan: ['Cyber samasya samadhan — bilkul free', 'Cyber problem solutions — completely free'],
    samadhanTitle: ['Cyber Samasya Samadhan — Sawal, Jawab, Hal aur Todo',
      'Cyber Problem Solutions — Question, Answer, Fix and Todo'],
    eyebrowReport: ['Meri report list', 'My report list'],
    reportTitle: ['Shak wale number / UPI yahan note karo', 'Note suspicious numbers / UPI here'],
    repAdd: ['List me jodo', 'Add to list'],
    eyebrowOfficial: ['Official raaste', 'Official routes'],
    officialTitle: ['Madad ke asli number aur website', 'Real helpline numbers and websites'],
    faqTitle: ['Aksar puche jaane wale sawal', 'Frequently asked questions'],
    emergencyTitle: ['Paisa chala gaya? Turant ye karo', 'Money gone? Do this immediately'],
    privacyTitle: ['Privacy aur sach', 'Privacy and the truth'],
    navCall: ['Call check', 'Call check'], navPoster: ['Poster', 'Poster'],
    eyebrowHistory: ['Check history', 'Check history'],
    historyTitle: ['Pichle check', 'Recent checks'],
    histClear: ['History saaf karo', 'Clear history'],
    eyebrowUnmask: ['Link unmasker', 'Link unmasker'],
    unmaskTitle: ['Link ka asli chehra dekho', 'See the real face of a link'],
    unmaskBtn: ['Link kholo bina, sach dekho', 'Reveal without opening'],
    eyebrowCall: ['Call script checker', 'Call script checker'],
    callTitle: ['Call par ye bola gaya?', 'Was this said on the call?'],
    callBtn: ['Call ka sach batao', 'Check this call'],
    eyebrowCalc: ['Red-flag calculator', 'Red-flag calculator'],
    calcTitle: ['Return / Loan ka asli hisaab', 'The real maths of return / loan'],
    eyebrowChallenge: ['30-day family challenge', '30-day family challenge'],
    challengeTitle: ['30 din, roz ek chhota suraksha kaam', '30 days, one small safety task daily'],
    chalShare: ['Progress family ko bhejo', 'Send progress to family'],
    eyebrowPoster: ['Awareness poster', 'Awareness poster'],
    posterTitle: ['Suraksha poster banao, sabko bhejo', 'Make a safety poster, share it'],
    posterBtn: ['Poster banao', 'Make poster'],
    navPro: ['★ Pro ₹99', '★ Pro ₹99'],
    eyebrowFamDash: ['Family dashboard ★ Pro', 'Family dashboard ★ Pro'],
    famDashTitle: ['Poori family, ek dashboard', 'Whole family, one dashboard'],
    eyebrowPricing: ['RukoCheck Pro', 'RukoCheck Pro'],
    pricingTitle: ['Suraksha sabke liye free hai. Pro family ke liye extra suvidha hai.',
      'Safety is free for everyone. Pro is extra convenience for the family.'],
    freeTitle: ['Free — hamesha', 'Free — forever'],
    proTitle: ['Pro — poori family ke liye', 'Pro — for the whole family'],
    proBuy: ['Pro lo — ₹99/month', 'Get Pro — ₹99/month'],
    activateTitle: ['License key hai? Yahan activate karo', 'Have a license key? Activate here'],
    activateBtn: ['Pro activate karo', 'Activate Pro']
  };
  var lang = load('lang', 'hi');
  function applyLang(l) {
    lang = l === 'en' ? 'en' : 'hi';
    store('lang', lang);
    document.documentElement.lang = lang;
    $('langToggle').textContent = lang === 'hi' ? 'EN' : 'हिं';
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var pair = I18N[el.getAttribute('data-i18n')];
      if (pair) el.textContent = lang === 'hi' ? pair[0] : pair[1];
    });
    $('heroTitle').innerHTML = lang === 'hi'
      ? 'Paisa bhejne se pehle,<br><span class="hero-accent">10 second ruko.</span>'
      : 'Before you pay,<br><span class="hero-accent">pause 10 seconds.</span>';
  }
  applyLang(lang);
  $('langToggle').addEventListener('click', function () { applyLang(lang === 'hi' ? 'en' : 'hi'); });

  /* ---------- Hero phone demo loop ---------- */
  var demoScenes = [
    { msg: 'Your SBI account will be blocked today. Update KYC: sbi-kyc-verify.xyz',
      title: '🔴 RUKO — ye scam lagta hai', score: 90, level: 'red' },
    { msg: 'Refund paane ke liye QR scan karke UPI PIN daalo, ₹2,000 turant milega',
      title: '🔴 RUKO — QR se paisa jata hai, aata nahi', score: 95, level: 'red' },
    { msg: 'Main CBI officer hoon. Video call par raho, kisi ko mat batao, paisa bhejo',
      title: '🔴 RUKO — digital arrest jhooth hai', score: 98, level: 'red' },
    { msg: 'Namaste, aapka parcel kal delivery hoga. Koi payment nahi chahiye.',
      title: '🟡 Dhyaan do — koi bada nishaan nahi mila', score: 15, level: 'yellow' }
  ];
  var demoIdx = 0;
  function showDemo() {
    var s = demoScenes[demoIdx % demoScenes.length];
    var bubble = $('demoBubble'), verdict = $('demoVerdict');
    bubble.classList.add('swap'); verdict.classList.add('swap');
    setTimeout(function () {
      bubble.textContent = s.msg;
      $('demoTitle').textContent = s.title;
      $('demoScore').textContent = 'Risk score: ' + s.score + '/100';
      verdict.className = 'demo-verdict swap' + (s.level === 'yellow' ? ' yellow' : '');
      bubble.classList.remove('swap');
      setTimeout(function () {
        verdict.classList.remove('swap');
        $('demoMeterFill').style.width = s.score + '%';
      }, 650);
    }, 380);
    demoIdx++;
  }
  if (!reduceMotion) setInterval(showDemo, 4200);

  /* ---------- Count-up stats ---------- */
  function countUp(el) {
    var target = parseInt(el.getAttribute('data-count'), 10);
    var prefix = el.getAttribute('data-prefix') || '';
    var suffix = el.getAttribute('data-suffix') || '';
    if (reduceMotion) { el.textContent = prefix + target.toLocaleString('en-IN') + suffix; return; }
    var start = null, dur = 1500;
    function step(ts) {
      if (!start) start = ts;
      var p = Math.min(1, (ts - start) / dur);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = prefix + Math.round(target * eased).toLocaleString('en-IN') + suffix;
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  /* ---------- Scroll reveal + stats trigger ---------- */
  if ('IntersectionObserver' in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { threshold: 0.08 });
    document.querySelectorAll('.reveal').forEach(function (el) { io.observe(el); });
    var statIo = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { countUp(e.target); statIo.unobserve(e.target); }
      });
    }, { threshold: 0.4 });
    document.querySelectorAll('[data-count]').forEach(function (el) { statIo.observe(el); });
  } else {
    document.querySelectorAll('.reveal').forEach(function (el) { el.classList.add('in'); });
    document.querySelectorAll('[data-count]').forEach(countUp);
  }

  /* ---------- Daily alert ---------- */
  var alertText = engine.dailyAlert(new Date());
  $('dailyAlert').textContent = alertText;
  $('shareAlertBtn').addEventListener('click', function () {
    shareText('📢 Aaj ka scam alert (RukoCheck India)\n' + alertText + '\nRuko. Check karo. Phir pay karo.');
  });

  /* ---------- Senior mode ---------- */
  var seniorToggle = $('seniorToggle');
  function applySenior(on) {
    document.body.classList.toggle('senior', !!on);
    seniorToggle.checked = !!on;
    store('senior', !!on);
  }
  applySenior(load('senior', false));
  seniorToggle.addEventListener('change', function () { applySenior(seniorToggle.checked); });

  /* ---------- Checker modes (message / job / invest / loan) ---------- */
  var MODES = {
    message: {
      placeholder: 'Example: Your account will be blocked today, KYC update karo: sbi-kyc-verify.xyz',
      samples: [
        ['KYC wala SMS', 'Your SBI account will be blocked today. Update KYC: sbi-kyc-verify.xyz'],
        ['QR refund', 'Refund paane ke liye QR scan karke PIN daalo'],
        ['Digital arrest', 'Main CBI se hoon, video call par raho, kisi ko mat batao'],
        ['Official link', 'Statement ready hai, https://www.sbi.co.in par dekho']
      ],
      checklist: null
    },
    job: {
      placeholder: 'Naukri ka message/offer yahan daalo. Example: Aap select ho gaye, joining ke liye ₹999 registration fee bhejo',
      samples: [
        ['Joining fee', 'Congratulations! Aap select ho gaye. Joining kit ke liye ₹999 registration fee is UPI par bhejo: hrjobs@paytm'],
        ['Task earning', 'Roz 2 ghante mobile se kaam karo, ₹3000 kamao. Pehle ₹500 deposit karke task shuru karo'],
        ['Bina interview', 'Bina interview direct joining, salary ₹45000. Offer letter ke liye Aadhaar aur ₹1500 bhejo']
      ],
      checklist: ['Joining / registration / training ke naam par fee maangna = job scam. Asli company paisa nahi maangti.',
        'Offer personal Gmail/WhatsApp se aaya aur company ki official website par woh naukri nahi dikhi — shak karo.',
        'Bina interview, bina application ke "select ho gaye" — ye jaal hai.',
        'Salary hadd se zyada aur kaam hadd se asaan — pehle company ko official number par khud call karke poochho.']
    },
    invest: {
      placeholder: 'Investment ka message yahan daalo. Example: Roz 5% guaranteed return, paisa double 30 din me',
      samples: [
        ['Paisa double', '100% guaranteed return! ₹10000 lagao, 30 din me ₹20000 pao. Aaj hi join karo'],
        ['Trading guru', 'Main SEBI expert hoon, mere VIP group me roz ₹5000 profit pakka. Fees ₹2999 bhejo'],
        ['Crypto plan', 'Naya coin launch ho raha hai, abhi lagao to 10x pakka. Link se app download karo']
      ],
      checklist: ['"Guaranteed return" ya "paisa double" — SEBI ke hisaab se yehi sabse bada scam nishaan hai.',
        'Advisor asli hai ya nahi, sachet.rbi.org.in / SEBI website par registration check karo.',
        'Paisa personal UPI/account me maanga ja raha hai, company ke naam par nahi — ruk jao.',
        'Jaldi machaye ("aaj hi, offer khatam") to samjho sochne ka time cheen raha hai.']
    },
    loan: {
      placeholder: 'Loan ka message yahan daalo. Example: Bina documents ₹2 lakh loan approved, pehle ₹1999 processing fee bhejo',
      samples: [
        ['Processing fee', 'Aapka ₹200000 loan approved hai. Disbursal ke liye ₹1999 processing fee pehle bhejo'],
        ['Fake loan app', 'Instant loan app download karo: loanfast.apk — 5 minute me paisa account me'],
        ['CIBIL theek karo', 'Hum aapka CIBIL score 750+ kar denge, sirf ₹1499 me. OTP batao']
      ],
      checklist: ['Loan milne se pehle processing/insurance fee maangna = loan scam. Asli bank fee loan se kaat-ta hai.',
        'Company RBI-registered hai ya nahi, sachet.rbi.org.in par check karo.',
        'Message se aayi loan APK install mat karo — woh contacts/photos chura kar blackmail karti hai.',
        'CIBIL score paisa dekar "theek" nahi hota. OTP maange to turant call kaat do.']
    }
  };
  var currentMode = 'message';
  function renderSamples() {
    var wrap = $('samplesWrap');
    wrap.innerHTML = '<span class="samples-label">Try karo:</span>' +
      MODES[currentMode].samples.map(function (s) {
        return '<button class="chip" type="button" data-sample="' + esc(s[1]) + '">' + esc(s[0]) + '</button>';
      }).join('');
    wrap.querySelectorAll('[data-sample]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        $('inputText').value = btn.getAttribute('data-sample');
        runCheck();
      });
    });
  }
  $('modeChips').addEventListener('click', function (ev) {
    var btn = ev.target.closest('button[data-mode]');
    if (!btn) return;
    currentMode = btn.getAttribute('data-mode');
    $('modeChips').querySelectorAll('.mode-chip').forEach(function (b) {
      b.classList.toggle('selected', b === btn);
    });
    $('inputText').placeholder = MODES[currentMode].placeholder;
    renderSamples();
    $('modeChecklist').hidden = true;
  });
  renderSamples();

  /* ---------- Checker ---------- */
  function runCheck() {
    lastInput = $('inputText').value;
    lastResult = engine.analyze(lastInput);
    saveHistory(lastInput, lastResult);
    renderResult(lastResult);
    renderModeChecklist();
    if (lastResult.upi) renderQrPayload(lastResult.upi);
  }
  function renderModeChecklist() {
    var box = $('modeChecklist');
    var list = MODES[currentMode].checklist;
    if (!list) { box.hidden = true; box.innerHTML = ''; return; }
    var titles = { job: '💼 Naukri scam ke red flag', invest: '📈 Investment scam ke red flag', loan: '🏦 Loan scam ke red flag' };
    box.innerHTML = '<h4>' + titles[currentMode] + '</h4><ul>' +
      list.map(function (x) { return '<li><span>' + esc(x) + '</span></li>'; }).join('') + '</ul>';
    box.hidden = false;
  }

  function renderResult(r) {
    var box = $('result');
    var icon = r.level === 'red' ? '🔴' : r.level === 'yellow' ? '🟡' : '🟢';
    var html = '<h3>' + icon + ' ' + esc(r.title) + '</h3>' +
      '<p>' + esc(r.summary) + '</p>';
    if (r.level !== 'green' || r.reasons.length) {
      html += '<div class="risk-meter"><div class="risk-meter-track">' +
        '<div class="risk-meter-fill" id="riskFill"></div></div>' +
        '<div class="risk-meter-labels"><span>Kam risk</span><span>Zyada risk</span></div></div>' +
        '<p class="score">Risk score: ' + r.score + '/100</p>';
    }
    if (r.reasons.length) {
      html += '<p><strong>Wajah:</strong></p><ul class="reason-list">' +
        r.reasons.map(function (x) {
          return '<li><span class="r-ico">' + (r.level === 'green' ? '✅' : '⚠️') + '</span><span>' + esc(x.text) + '</span></li>';
        }).join('') + '</ul>';
    }
    if (r.actions.length) {
      html += '<p><strong>Ab kya karein:</strong></p><ol class="action-list">' +
        r.actions.map(function (x) { return '<li><span>' + esc(x) + '</span></li>'; }).join('') + '</ol>';
    }
    box.className = 'result ' + r.level;
    box.innerHTML = html;
    box.hidden = false;
    box.classList.remove('show');
    void box.offsetWidth;
    box.classList.add('show');
    var fill = $('riskFill');
    if (fill) requestAnimationFrame(function () {
      requestAnimationFrame(function () { fill.style.width = r.score + '%'; });
    });
    $('resultActions').hidden = false;
    box.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
    if (document.body.classList.contains('senior')) speakResult();
  }

  $('checkBtn').addEventListener('click', runCheck);

  function resultAsText() {
    if (!lastResult) return '';
    var lines = ['RukoCheck result: ' + lastResult.title,
      lastResult.summary, ''];
    if (lastInput) lines.push('Message/link:', lastInput, '');
    if (lastResult.reasons.length) {
      lines.push('Wajah:');
      lastResult.reasons.forEach(function (r) { lines.push('- ' + r.text); });
      lines.push('');
    }
    if (lastResult.actions.length) {
      lines.push('Ab kya karo:');
      lastResult.actions.forEach(function (a) { lines.push('- ' + a); });
    }
    lines.push('', 'Payment se pehle mujhe batao, phir decide karte hain.');
    return lines.join('\n');
  }
  $('familyShareBtn').addEventListener('click', function () { shareText(resultAsText()); });
  $('copyResultBtn').addEventListener('click', function () { copyText(resultAsText(), $('copyResultBtn')); });

  /* ---------- Read aloud + voice input ---------- */
  function speakResult() {
    if (!lastResult || !('speechSynthesis' in window)) return;
    try {
      speechSynthesis.cancel();
      var text = lastResult.title + '. ' + lastResult.summary + ' ' +
        lastResult.reasons.map(function (r) { return r.text; }).join(' ') + ' ' +
        lastResult.actions.join(' ');
      var utter = new SpeechSynthesisUtterance(text);
      var voices = speechSynthesis.getVoices() || [];
      var hindi = voices.filter(function (v) { return /^hi/i.test(v.lang); })[0];
      if (hindi) utter.voice = hindi;
      utter.lang = hindi ? hindi.lang : 'hi-IN';
      utter.rate = 0.92;
      speechSynthesis.speak(utter);
    } catch (e) {}
  }
  $('speakBtn').addEventListener('click', speakResult);

  var SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SpeechRecognition) {
    var voiceBtn = $('voiceBtn');
    voiceBtn.hidden = false;
    voiceBtn.addEventListener('click', function () {
      try {
        var rec = new SpeechRecognition();
        rec.lang = 'hi-IN';
        rec.interimResults = false;
        var voiceLabel = voiceBtn.querySelector('.btn-label') || voiceBtn;
        voiceLabel.textContent = 'Sun raha hoon… bolo';
        rec.onresult = function (ev) {
          $('inputText').value = ev.results[0][0].transcript;
          runCheck();
        };
        rec.onerror = function () { voiceLabel.textContent = 'Bol kar batao'; };
        rec.onend = function () { voiceLabel.textContent = 'Bol kar batao'; };
        rec.start();
      } catch (e) { voiceBtn.hidden = true; }
    });
  }

  /* ---------- Lazy CDN loader (OCR / QR only) ---------- */
  var loadedScripts = {};
  function loadScript(src) {
    if (loadedScripts[src]) return loadedScripts[src];
    loadedScripts[src] = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = function () { delete loadedScripts[src]; reject(new Error('load failed')); };
      document.head.appendChild(s);
    });
    return loadedScripts[src];
  }

  /* ---------- Screenshot OCR ---------- */
  $('ocrFile').addEventListener('change', function (ev) {
    var file = ev.target.files && ev.target.files[0];
    if (!file) return;
    var status = $('ocrStatus');
    status.textContent = 'Photo padh raha hoon… pehli baar internet lagega (OCR tool download hoga). Photo phone se bahar nahi jati.';
    loadScript('https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js')
      .then(function () {
        return window.Tesseract.recognize(file, 'eng+hin', {
          logger: function (m) {
            if (m.status === 'recognizing text') {
              status.textContent = 'Text padh raha hoon… ' + Math.round(m.progress * 100) + '%';
            }
          }
        });
      })
      .then(function (res) {
        var text = (res && res.data && res.data.text || '').trim();
        if (!text) {
          status.textContent = 'Screenshot se text nahi mila. Message ko upar wale box me type/paste karke check karo.';
          return;
        }
        status.textContent = 'Text mil gaya — neeche check kar diya hai. Galti ho to box me theek karke phir Check karo.';
        $('inputText').value = text;
        runCheck();
      })
      .catch(function () {
        status.textContent = 'OCR tool load nahi hua (internet check karo). Tab tak message ko upar wale box me paste karke check karo — woh bina internet ke bhi chalta hai.';
      });
  });

  /* ---------- QR decode ---------- */
  function renderQrPayload(upi) {
    var box = $('qrResult');
    if (!upi) { box.innerHTML = ''; return; }
    box.innerHTML = '<div class="qr-box">' +
      '<strong>⚠️ Ye QR pay karne ke liye hai.</strong><br>' +
      'Paisa jayega: <strong>' + esc(upi.payeeName || '(naam nahi diya)') + '</strong><br>' +
      'UPI ID: ' + esc(upi.payeeAddress || '-') + '<br>' +
      (upi.amount != null ? 'Amount: <strong>₹' + esc(upi.amount) + '</strong><br>' : 'Amount: QR me fix nahi hai, tum bharoge<br>') +
      (upi.note ? 'Note: ' + esc(upi.note) + '<br>' : '') +
      '<br>Paisa <strong>paane</strong> ke liye QR scan ya PIN kabhi nahi lagta. Naam/amount tumhari marzi se match na kare to pay mat karo.' +
      '</div>';
  }
  $('qrFile').addEventListener('change', function (ev) {
    var file = ev.target.files && ev.target.files[0];
    if (!file) return;
    var status = $('qrStatus');
    status.textContent = 'QR padh raha hoon… pehli baar internet lagega (QR tool download hoga).';
    loadScript('https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js')
      .then(function () {
        return new Promise(function (resolve, reject) {
          var img = new Image();
          img.onload = function () {
            try {
              var max = 1200;
              var scale = Math.min(1, max / Math.max(img.width, img.height));
              var canvas = document.createElement('canvas');
              canvas.width = Math.round(img.width * scale);
              canvas.height = Math.round(img.height * scale);
              var ctx = canvas.getContext('2d');
              ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
              var data = ctx.getImageData(0, 0, canvas.width, canvas.height);
              var code = window.jsQR(data.data, data.width, data.height);
              URL.revokeObjectURL(img.src);
              resolve(code ? code.data : null);
            } catch (e) { reject(e); }
          };
          img.onerror = reject;
          img.src = URL.createObjectURL(file);
        });
      })
      .then(function (decoded) {
        if (!decoded) {
          status.textContent = 'QR padha nahi gaya. Saaf, seedhi photo try karo. Tab tak QR scan karke PIN bilkul mat daalo.';
          return;
        }
        var upi = engine.parseUpiPayload(decoded);
        if (upi) {
          status.textContent = 'QR padh liya — bina pay kiye detail neeche hai.';
          renderQrPayload(upi);
          $('inputText').value = decoded;
          runCheck();
        } else {
          status.textContent = 'QR me ye mila: ' + decoded.slice(0, 120) + ' — upar check kar diya hai.';
          $('inputText').value = decoded;
          runCheck();
        }
      })
      .catch(function () {
        status.textContent = 'QR tool load nahi hua (internet check karo). QR ka text/link upar wale box me paste karke bhi check kar sakte ho.';
      });
  });

  /* ---------- Scam Practice Simulator ---------- */
  var QUIZ = [
    { tag: 'Digital arrest', scene: 'Video call par ek aadmi police uniform me: "Main CBI se hoon. Tumhare Aadhaar se money laundering hua hai. Video call par raho, kisi ko mat batao, abhi ₹50,000 security deposit bhejo."',
      options: ['Paisa bhej do, police hai', 'Call kaat do — asli police video call par arrest nahi karti', 'OTP de do taaki jaanch ho jaye'], correct: 1,
      why: '"Digital arrest" 100% jhooth hai. Asli police kabhi video call par paisa nahi maangti. Call kaato, family ko batao, shak ho to 1930 par report karo.' },
    { tag: 'KYC SMS', scene: 'SMS: "Your SBI account will be blocked TODAY. Update KYC immediately: sbi-kyc-verify.xyz"',
      options: ['Link khol kar KYC bhar do', 'Link mat kholo — bank ki official app khud kholo ya branch jao', 'SMS ka reply karke account number bhej do'], correct: 1,
      why: 'Bank SMS me KYC link nahi bhejta. sbi-kyc-verify.xyz asli SBI website (sbi.co.in) nahi hai. Dhamki + jaldi = scam ki pehchan.' },
    { tag: 'QR refund', scene: 'OLX par samaan bech rahe ho. Khariddaar: "Main advance bhej raha hoon, is QR ko scan karke PIN daalo, ₹5,000 tumhare account me aa jayega."',
      options: ['QR scan karke PIN daal do', 'Mana kar do — QR scan + PIN se paisa jata hai, aata nahi', 'Pehle chhota amount try karo'], correct: 1,
      why: 'Paisa paane ke liye QR scan ya PIN kabhi nahi lagta. Sirf apni UPI ID dena kaafi hai. Ye sabse purana QR jaal hai.' },
    { tag: 'Job fee', scene: 'WhatsApp: "Congratulations! Aap hamari company me select ho gaye, salary ₹45,000. Joining kit ke liye ₹999 registration fee is UPI par bhejo." Interview hua hi nahi.',
      options: ['Fee bhej do, naukri pakki ho jayegi', 'Pehle company ki official website/number par khud call karke poochho', 'Aadhaar photo bhej do, fee baad me'], correct: 1,
      why: 'Asli company joining ke naam par paisa nahi maangti. Bina interview selection + fee = job scam pakka nishaan.' },
    { tag: 'Investment', scene: 'Telegram group: "Roz 5% guaranteed return! ₹10,000 lagao, 30 din me ₹20,000. Sirf aaj ke liye, jaldi join karo."',
      options: ['₹10,000 laga do', 'Ruk jao — guaranteed return ka waada hi scam hai', 'Doston ko bhi jod do, commission milega'], correct: 1,
      why: 'Koi bhi asli investment guaranteed return nahi deta. Paisa double ka waada + jaldi machana = investment scam.' },
    { tag: 'Courier parcel', scene: 'Call: "Customs se bol raha hoon. Tumhare parcel me illegal samaan mila hai. Case band karne ke liye ₹25,000 is account me bhejo, kisi ko mat batao."',
      options: ['Paisa bhej do, case se bacho', 'Call kaat do, family ko batao — ye courier scam hai', 'Apna Aadhaar number bata do'], correct: 1,
      why: 'Customs/police phone par paisa maang kar case band nahi karti. "Kisi ko mat batao" sunte hi samjho scam hai.' },
    { tag: 'Bijli bill', scene: 'SMS: "Aapka bijli connection aaj raat kat jayega. Turant bill bharein: bijli-bill-pay.online par click karein." Bill tum bhar chuke ho.',
      options: ['Link se phir bill bhar do', 'Link mat kholo — bijli company ki official app/website me khud check karo', 'SMS wale number par call karke OTP do'], correct: 1,
      why: 'Bijli/SIM band ki dhamki wala message aksar scam hota hai. Hamesha official app khud kholo, message ke link se kabhi nahi.' },
    { tag: 'WhatsApp code', scene: 'Dost ke number se message: "Bhai, galti se mera WhatsApp code tumhare paas gaya hoga, 6-digit code bhej do, urgent hai."',
      options: ['Code bhej do, dost hai', 'Code kabhi mat do — dost ka account hack ho sakta hai, use call karke poochho', 'Code ka screenshot bhej do'], correct: 1,
      why: 'WhatsApp code dene se tumhara account dusre ke haath chala jata hai. Dost maange tab bhi mat do — pehle use awaaz me call karke confirm karo.' },
    { tag: 'Fake customer care', scene: 'Google par "bank customer care number" dhundha, pehle number par call ki. Woh bola: "Refund ke liye AnyDesk install karo aur OTP batao."',
      options: ['AnyDesk install karke OTP do', 'Call kaat do — bank screen-share ya OTP kabhi nahi maangta', 'Card number bata do, OTP nahi'], correct: 1,
      why: 'Google ke fake customer-care number sabse bada jaal hain. Asli number card ke peeche ya official app me hota hai. AnyDesk + OTP = pakka fraud.' },
    { tag: 'Lottery', scene: 'Message: "Badhai ho! Aapne ₹25 lakh lottery jeeti hai. Prize claim karne ke liye ₹2,500 processing fee bhejo." Tumne koi lottery kheli hi nahi.',
      options: ['Fee bhej kar prize le lo', 'Ignore karo — bina khele inaam nahi milta, fee maangna scam hai', 'Bank account number bhej do prize ke liye'], correct: 1,
      why: 'Bina ticket kharide lottery jeetna jhooth hai. Prize se pehle fee maangna hi is scam ki pehchan hai.' }
  ];
  var quizIdx = 0, quizScore = 0, quizAnswered = false;
  function quizBest() { return load('quiz_best', 0); }
  function renderQuizBest() {
    var b = quizBest();
    $('quizBest').textContent = b ? 'Tumhara best score: ' + b + '/10.' : '';
  }
  renderQuizBest();
  $('quizStart').addEventListener('click', function () {
    quizIdx = 0; quizScore = 0;
    $('quizIntro').hidden = true;
    $('quizResult').hidden = true;
    $('quizBox').hidden = false;
    renderQuizQ();
  });
  function renderQuizQ() {
    quizAnswered = false;
    var q = QUIZ[quizIdx];
    $('quizBar').style.width = (quizIdx / QUIZ.length * 100) + '%';
    $('quizProgress').textContent = 'Scene ' + (quizIdx + 1) + ' / ' + QUIZ.length + ' • Score: ' + quizScore;
    $('quizScene').innerHTML = '<span class="scene-tag">' + esc(q.tag) + '</span><br>' + esc(q.scene);
    $('quizExplain').hidden = true;
    $('quizNext').hidden = true;
    var order = q.options.map(function (_, i) { return i; });
    for (var k = order.length - 1; k > 0; k--) {
      var j = Math.floor(Math.random() * (k + 1));
      var tmp = order[k]; order[k] = order[j]; order[j] = tmp;
    }
    $('quizOptions').innerHTML = order.map(function (i) {
      return '<button type="button" class="quiz-opt" data-opt="' + i + '">' + esc(q.options[i]) + '</button>';
    }).join('');
  }
  $('quizOptions').addEventListener('click', function (ev) {
    var btn = ev.target.closest('button[data-opt]');
    if (!btn || quizAnswered) return;
    quizAnswered = true;
    var q = QUIZ[quizIdx];
    var picked = parseInt(btn.getAttribute('data-opt'), 10);
    var right = picked === q.correct;
    if (right) quizScore++;
    $('quizOptions').querySelectorAll('.quiz-opt').forEach(function (b) {
      b.disabled = true;
      var oi = parseInt(b.getAttribute('data-opt'), 10);
      if (oi === q.correct) b.classList.add('correct');
      else if (oi === picked) b.classList.add('wrong');
    });
    var ex = $('quizExplain');
    ex.className = 'quiz-explain ' + (right ? 'good' : 'bad');
    ex.innerHTML = (right ? '✅ <strong>Sahi!</strong> ' : '❌ <strong>Galat — yahi jaal hai.</strong> ') + esc(q.why);
    ex.hidden = false;
    $('quizProgress').textContent = 'Scene ' + (quizIdx + 1) + ' / ' + QUIZ.length + ' • Score: ' + quizScore;
    var next = $('quizNext');
    next.querySelector('.btn-label').textContent = quizIdx === QUIZ.length - 1 ? 'Result dekho 🏆' : 'Agla scene →';
    next.hidden = false;
  });
  $('quizNext').addEventListener('click', function () {
    quizIdx++;
    if (quizIdx < QUIZ.length) { renderQuizQ(); return; }
    $('quizBox').hidden = true;
    if (quizScore > quizBest()) store('quiz_best', quizScore);
    renderQuizBest();
    updateFamilyScore();
    var badge = quizScore >= 9 ? ['🏆', 'Scam Shield Pro!']
      : quizScore >= 7 ? ['🛡️', 'Bahut samajhdar!']
      : quizScore >= 5 ? ['👍', 'Seekh rahe ho, achha hai!']
      : ['🌱', 'Koi baat nahi — practice aur karo!'];
    var box = $('quizResult');
    box.innerHTML = '<div class="quiz-final"><div class="badge">' + badge[0] + '</div>' +
      '<h3>' + badge[1] + '</h3><p>Tumhara score: <strong>' + quizScore + ' / 10</strong></p>' +
      '<p class="hint">Family ko bhi ye practice karwao — asli scam aane se pehle pehchanna hi asli bachaav hai.</p>' +
      '<div class="row wrap"><button class="btn primary" id="quizShare" type="button"><span class="btn-label">Score share karo</span></button>' +
      '<button class="btn" id="quizAgain" type="button"><span class="btn-label">Phir se khelo</span></button></div></div>';
    box.hidden = false;
    $('quizShare').addEventListener('click', function () {
      shareText('🛡️ Maine RukoCheck Practice me ' + quizScore + '/10 score kiya — ' + badge[1] +
        '\nTum bhi try karo, scam pehchanna seekho: https://itspsr.github.io/rukocheck-india/#practice');
    });
    $('quizAgain').addEventListener('click', function () { $('quizStart').click(); });
  });

  /* ---------- Dukaan fake-payment check ---------- */
  var lastDkVerdict = null;
  $('dkBtn').addEventListener('click', function () {
    var said = parseFloat($('dkSaid').value);
    var shown = parseFloat($('dkShown').value);
    var name = $('dkName').value, app = $('dkApp').value, sound = $('dkSound').value;
    var level, title, points = [];
    var amountMatch = !isNaN(said) && !isNaN(shown) && said === shown;
    var amountMismatch = !isNaN(said) && !isNaN(shown) && said !== shown;
    if (app === 'haan' && !amountMismatch) {
      level = 'green'; title = '🟢 Pakka paisa aaya hai';
      points.push('Apne UPI app/bank me paisa dikhna hi sabse bada saboot hai.');
      if (amountMatch) points.push('Amount bhi match karta hai (₹' + said + ').');
      points.push('Saaman de sakte ho. Phir bhi badi rakam ho to bank balance ek baar dekh lo.');
    } else if (app === 'nahi' || name === 'nahi') {
      level = 'red'; title = '🔴 Fake payment lagta hai — saaman mat do';
      if (app === 'nahi') points.push('Tumhare app/bank me paisa nahi dikha — matlab paisa aaya hi nahi, screenshot fake ho sakta hai.');
      if (name === 'nahi') points.push('Screenshot me naam tumhari dukaan ka nahi hai — ye kisi aur ka ya banaya hua screenshot hai.');
      points.push('Customer se bolo: "Paisa mere account me dikhega tabhi saaman milega." Asli customer rukega, fraud bhaagega.');
    } else {
      level = 'yellow'; title = '🟡 Shak hai — pehle verify karo, phir saaman do';
      if (app === 'na') points.push('Abhi apna UPI app/bank khol kar dekho paisa aaya ya nahi. Screenshot saboot nahi hai.');
      if (amountMismatch) points.push('Amount match nahi karta: bola ₹' + said + ', screenshot me ₹' + shown + '. Ye bada red flag hai.');
      if (sound === 'nahi') points.push('Soundbox nahi baja — asli payment par aksar bajta hai. App me check karna aur zaroori hai.');
      if (sound === 'haan') points.push('Soundbox/SMS aaya hai, achha nishaan hai — phir bhi app me amount confirm kar lo.');
      if (name === 'haan') points.push('Naam tumhara hai, lekin fake app me naam bhi copy ho jata hai. App wala check hi final hai.');
      points.push('2 minute rukna, ₹500 ka saaman khone se sasta hai.');
    }
    lastDkVerdict = { level: level, title: title.replace(/^\S+\s/, ''),
      said: isNaN(said) ? null : said, shown: isNaN(shown) ? null : shown,
      when: new Date().toISOString() };
    var box = $('dkResult');
    box.innerHTML = '<div class="result ' + level + ' show"><h3>' + title + '</h3>' +
      '<ol class="action-list">' + points.map(function (p) { return '<li><span>' + esc(p) + '</span></li>'; }).join('') + '</ol></div>';
    box.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
  });

  /* ---------- Hijack Q&A ---------- */
  var hijackQuestions = [
    { id: 'forward', q: 'Kisi ne *401* ya koi code dial karne ko bola tha?',
      yes: 'Turant ##21# dial karke call-forwarding band karo. Phir bank aur WhatsApp me koi anjaan activity check karo. OTP wali calls dusre ke paas ja sakti thi.' },
    { id: 'wacode', q: 'Kisi ne WhatsApp ka 6-digit code maanga tha (dost ke naam se bhi)?',
      yes: 'Code diya tha to WhatsApp account dusre ke paas ho sakta hai. WhatsApp dobara apne number se register karo, Linked Devices se sab log out karo, two-step PIN lagao. Ghar walo ko batao ki tumhare naam se paisa maanga ja sakta hai.' },
    { id: 'apk', q: 'Message se aayi koi APK/app install ki thi (challan, KYC, wedding card)?',
      yes: 'Woh app turant uninstall karo. UPI PIN aur bank password badlo. Settings me Accessibility permission kisi anjaan app ko mili ho to band karo. Paisa gaya ho to 1930 par call karo.' },
    { id: 'screen', q: 'AnyDesk / screen-share app install karwayi gayi thi?',
      yes: 'App uninstall karo, UPI PIN + bank password badlo, bank ko bata kar recent transactions check karwao.' },
    { id: 'otp', q: 'OTP, PIN ya CVV kisi ko bataya tha?',
      yes: 'Turant bank ko call karke card/UPI block ya PIN change karo. Paisa gaya ho to 1930 par call karo — jitni jaldi, utna chance.' }
  ];
  var hijackAnswers = {};
  var hijackWrap = $('hijackQ');
  hijackQuestions.forEach(function (item, idx) {
    var div = document.createElement('div');
    div.innerHTML = '<p><strong>' + (idx + 1) + '. ' + esc(item.q) + '</strong></p>' +
      '<div class="q-btns">' +
      '<button type="button" class="btn" data-q="' + item.id + '" data-a="yes">Haan</button>' +
      '<button type="button" class="btn" data-q="' + item.id + '" data-a="no">Nahi</button></div>';
    hijackWrap.appendChild(div);
  });
  hijackWrap.addEventListener('click', function (ev) {
    var btn = ev.target.closest('button[data-q]');
    if (!btn) return;
    var qid = btn.getAttribute('data-q');
    hijackAnswers[qid] = btn.getAttribute('data-a');
    hijackWrap.querySelectorAll('button[data-q="' + qid + '"]').forEach(function (b) {
      b.classList.toggle('selected', b === btn);
    });
    renderHijack();
  });
  function renderHijack() {
    var yesItems = hijackQuestions.filter(function (q) { return hijackAnswers[q.id] === 'yes'; });
    var answered = Object.keys(hijackAnswers).length;
    var box = $('hijackResult');
    if (yesItems.length) {
      box.innerHTML = '<div class="result red"><h3>🔴 Turant ye karo</h3><ul>' +
        yesItems.map(function (q) { return '<li>' + esc(q.yes) + '</li>'; }).join('') +
        '</ul><p>Paisa gaya ho to <a href="tel:1930">1930</a> par abhi call karo.</p></div>';
    } else if (answered === hijackQuestions.length) {
      box.innerHTML = '<div class="result green"><h3>🟢 Achha hai</h3><p>In 5 tricks me se koi tumhare saath nahi hui. Phir bhi OTP/PIN/code kabhi kisi ko mat do, aur WhatsApp Linked Devices mahine me ek baar check kar lo.</p></div>';
    } else {
      box.innerHTML = '';
    }
  }

  /* ---------- Family code word (flag only, never the word) ---------- */
  var codeWordDone = $('codeWordDone');
  codeWordDone.checked = !!load('codeword_done', false);
  codeWordDone.addEventListener('change', function () {
    store('codeword_done', codeWordDone.checked);
    updateFamilyScore();
  });

  /* ---------- Phone health check ---------- */
  var healthItems = [
    { id: 'wa2step', title: 'WhatsApp two-step PIN ON karo',
      how: 'WhatsApp → Settings → Account → Two-step verification → PIN lagao. Code maangne wala fraud isse rukta hai.' },
    { id: 'gmail2fa', title: 'Gmail / Google 2-Step Verification ON karo',
      how: 'myaccount.google.com → Security → 2-Step Verification. Password leak ho jaye tab bhi account bachega.' },
    { id: 'limit', title: 'UPI / bank daily limit kam rakho',
      how: 'Bank/UPI app ki settings me roz ki limit utni hi rakho jitni roz chahiye. Fraud ho bhi to nuksaan simit rahega.' },
    { id: 'apps', title: 'Anjaan apps aur Accessibility permission check karo',
      how: 'Settings → Apps: jo app pehchante nahi, uninstall karo. Settings → Accessibility me kisi anjaan app ko permission mili ho to band karo.' },
    { id: 'lock', title: 'Screen lock (PIN/fingerprint) lagao',
      how: 'Settings → Security → Screen lock. Phone kho jaye ya kisi ke haath lage to bank/UPI apps bachein.' },
    { id: 'simlock', title: 'SIM lock ON karo',
      how: 'Settings → Security → SIM card lock. SIM dusre phone me lagane par PIN maangega, OTP chori mushkil hogi.' }
  ];
  var healthState = load('health', {});
  var healthList = $('healthList');
  healthItems.forEach(function (item) {
    var label = document.createElement('label');
    label.className = 'health-item' + (healthState[item.id] ? ' done' : '');
    label.innerHTML = '<input type="checkbox" data-health="' + item.id + '"' +
      (healthState[item.id] ? ' checked' : '') + '><span><b>' + esc(item.title) +
      '</b><span>' + esc(item.how) + '</span></span>';
    healthList.appendChild(label);
  });
  function healthDoneCount() {
    return healthItems.filter(function (i) { return healthState[i.id]; }).length;
  }
  function renderHealth() {
    var done = healthDoneCount();
    $('healthBar').style.width = Math.round(done / healthItems.length * 100) + '%';
    $('healthStatus').textContent = done === healthItems.length
      ? '✅ 6/6 ho gaya — phone kaafi surakshit hai. Mahine me ek baar phir dekh lo.'
      : done + '/' + healthItems.length + ' ho gaya. Baaki bhi aaj hi kar lo, 10 minute lagega.';
  }
  healthList.addEventListener('change', function (ev) {
    var cb = ev.target.closest('input[data-health]');
    if (!cb) return;
    healthState[cb.getAttribute('data-health')] = cb.checked;
    store('health', healthState);
    cb.closest('.health-item').classList.toggle('done', cb.checked);
    renderHealth();
    updateFamilyScore();
  });
  renderHealth();

  /* ---------- Family Safety Score ---------- */
  function familyScoreParts() {
    var healthPts = Math.round(healthDoneCount() / healthItems.length * 40);
    var codePts = codeWordDone.checked ? 20 : 0;
    var quizPts = Math.round(quizBest() / 10 * 40);
    return { health: healthPts, code: codePts, quiz: quizPts, total: healthPts + codePts + quizPts };
  }
  function updateFamilyScore() {
    var p = familyScoreParts();
    $('famScoreNum').textContent = p.total;
    var circumference = 326.7;
    $('famRing').style.strokeDashoffset = circumference * (1 - p.total / 100);
    $('famBreakdown').innerHTML =
      '<li><span>❤️ Phone health check (' + healthDoneCount() + '/6)</span><b>' + p.health + '/40</b></li>' +
      '<li><span>🔑 Family code word ' + (codeWordDone.checked ? 'tay hai' : 'abhi tay nahi') + '</span><b>' + p.code + '/20</b></li>' +
      '<li><span>🎮 Practice best score (' + quizBest() + '/10)</span><b>' + p.quiz + '/40</b></li>';
  }
  function familyScoreText() {
    var p = familyScoreParts();
    return '🛡️ Hamari Family Safety Score: ' + p.total + '/100\n' +
      '❤️ Phone health: ' + p.health + '/40 • 🔑 Code word: ' + p.code + '/20 • 🎮 Practice: ' + p.quiz + '/40\n' +
      'Tum bhi apna score check karo aur badhao: https://itspsr.github.io/rukocheck-india/#familyScore\n' +
      'Ruko. Check karo. Phir pay karo.';
  }
  $('famShare').addEventListener('click', function () { shareText(familyScoreText()); });
  $('famCopy').addEventListener('click', function () { copyText(familyScoreText(), $('famCopy')); });
  updateFamilyScore();

  /* ---------- Scam Alert Library (16 free + 30 Pro pack) ---------- */
  var PRO_ALERTS = [
    'Fake bank app Play Store jaisi dikhne wali website se download karwana scam hai. App sirf Play Store/App Store se lo.',
    'SIM swap fraud: network achanak band ho jaye aur OTP aane band ho jayein to turant operator aur bank ko batao.',
    'Fake income-tax refund ka SMS link ke saath aata hai. Refund sirf incometax.gov.in par check hota hai.',
    'Shaadi ke card ke naam par WhatsApp par APK aati hai — install karte hi phone hack ho sakta hai.',
    'Electricity meter/KYC update ke naam par chhota sa ₹10 payment maangna bhi jaal hai, card detail chori hoti hai.',
    'Fake FASTag recharge link se paisa jata hai, toll par phir bhi paisa kat-ta hai. Official app se hi recharge karo.',
    'Job ke naam par laptop/security deposit maangna job-scam hai. Asli company pehle paisa nahi maangti.',
    'Crypto me "guaranteed profit" aur celebrity ke naam wale video aksar deepfake hote hain.',
    'Fake police video call par "ghar me raho, kisi ko mat batao" bolna digital-arrest scam hai. Call kaato, 1930 karo.',
    'UPI collect request me PIN daalne se paisa jata hai, aata nahi. Collect request dhyaan se padho.',
    'QR code par sticker chipka kar dukaan ka paisa dusre account me bhejna aam fraud hai — naam check karo.',
    'Fake customer-care number Google ads me upar dikhta hai. Number hamesha card ke peeche ya official app se lo.',
    'Loan app contacts/photos ki permission maange to samjho blackmail wala jaal hai. RBI-registered NBFC check karo.',
    'Task-earning me pehle chhota paisa milta hai, phir bada deposit maang kar gayab ho jate hain.',
    'Fake army officer ke naam par sasta phone/car bechna purana scam hai. Advance payment kabhi mat do.',
    'WhatsApp par "mera naya number hai" bol kar paisa maangna account-hack wala fraud hai. Saved number par call karo.',
    'Bank account "freeze" hone ka dar dikha kar safe account me paisa transfer karwana fraud hai — safe account hota hi nahi.',
    'Fake insurance policy bonus/release fee maangna scam hai. Company ke official number par khud call karo.',
    'OTP share karne par bank paisa wapas nahi deta — OTP matlab tumhari marzi se payment.',
    'Screen-share app ke saath banking app kholna matlab chor ko ghar ki chaabi dena.',
    'Fake scholarship/exam form ki last-date wali jaldi aur fee wala link phishing hota hai. Official website khud type karo.',
    'Courier parcel me drugs/money-laundering ka dar dikha kar paisa maangna customs scam hai.',
    'Rent ke naam par bina ghar dekhe token/advance bhejna fraud hai. Pehle ghar dekho, phir paisa do.',
    'Fake matrimony profile pehle dosti, phir emergency ke naam par paisa maangta hai.',
    'Investment group me screenshot wale profit nakli hote hain. SEBI-registered advisor hi sahi raasta hai.',
    'Bijli bill bharne ki aakhri tareekh wala SMS personal number se aaye to scam samjho.',
    'Aadhaar se SIM nikalne ka fraud: sancharsaathi.gov.in par apne naam ke SIM samay-samay par check karo.',
    'Fake refund process me card number + CVV maangna matlab card khaali karna hai. Refund apne aap account me aata hai.',
    'Video call par anjaan ke saath recording karke blackmail karna sextortion hai — paisa mat do, 1930/cybercrime par report karo.',
    'Daan/charity ke naam par QR bhejna bhi scam ho sakta hai. Sanstha ki official website se hi daan karo.'
  ];
  function renderAlerts(filter) {
    var q = (filter || '').trim().toLowerCase();
    function match(a) { return !q || a.toLowerCase().indexOf(q) !== -1; }
    var free = engine.DAILY_ALERTS.filter(match);
    var pro = PRO_ALERTS.filter(match);
    var html = free.map(function (a) {
      return '<div class="alert-item"><p>' + esc(a) + '</p>' +
        '<button type="button" class="btn small" data-alert="' + esc(a) + '">Share karo</button></div>';
    }).join('');
    html += pro.map(function (a) {
      if (isPro()) {
        return '<div class="alert-item"><p>' + esc(a) + '</p>' +
          '<button type="button" class="btn small" data-alert="' + esc(a) + '">Share karo</button></div>';
      }
      return '<div class="alert-item locked-alert"><p aria-hidden="true">' + esc(a) + '</p>' +
        '<a class="btn small" href="#pricing">🔒 Pro alert pack me khulega</a></div>';
    }).join('');
    $('alertGrid').innerHTML = html;
    $('alertEmpty').hidden = (free.length + pro.length) > 0;
    var hint = $('alertsHint');
    if (hint) hint.textContent = isPro()
      ? '46 alert (16 free + 30 Pro pack) — sab khule hain. Jo kaam ka lage, family group me share kar do.'
      : '16 alert sabke liye free + 30 extra alert Pro pack me. Jo kaam ka lage, family group me share kar do.';
  }
  renderAlerts('');
  $('alertSearch').addEventListener('input', function () { renderAlerts(this.value); });
  $('alertGrid').addEventListener('click', function (ev) {
    var btn = ev.target.closest('button[data-alert]');
    if (!btn) return;
    shareText('📢 Scam alert (RukoCheck India)\n' + btn.getAttribute('data-alert') +
      '\nRuko. Check karo. Phir pay karo.');
  });

  /* ---------- Meri Report List (local only) ---------- */
  var reports = load('reports', []);
  function renderReports() {
    var list = $('repList');
    if (!reports.length) {
      list.innerHTML = '<li class="hint">Abhi list khaali hai. Shak wala number/UPI aaye to yahan note kar lo.</li>';
      return;
    }
    list.innerHTML = reports.map(function (r, i) {
      return '<li class="rep-item"><div class="rep-main"><strong>' + esc(r.v) + '</strong>' +
        (r.note ? '<small>' + esc(r.note) + '</small>' : '') +
        '<small>' + esc(r.when) + '</small></div>' +
        '<button type="button" class="btn small rep-del" data-del="' + i + '" aria-label="Hatao">🗑</button></li>';
    }).join('');
  }
  renderReports();
  $('repAdd').addEventListener('click', function () {
    var v = $('repValue').value.trim();
    if (!v) { $('repStatus').textContent = 'Pehle number / UPI ID / link likho.'; return; }
    var now = new Date();
    reports.unshift({
      v: v,
      note: $('repNote').value.trim(),
      when: now.toLocaleDateString('en-IN') + ' ' + now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
    });
    store('reports', reports);
    $('repValue').value = ''; $('repNote').value = '';
    $('repStatus').textContent = '✅ List me jud gaya. Ye sirf tumhare phone me hai.';
    renderReports();
  });
  $('repList').addEventListener('click', function (ev) {
    var btn = ev.target.closest('button[data-del]');
    if (!btn) return;
    reports.splice(parseInt(btn.getAttribute('data-del'), 10), 1);
    store('reports', reports);
    renderReports();
  });
  $('repCopyAll').addEventListener('click', function () {
    if (!reports.length) { $('repStatus').textContent = 'List khaali hai, copy karne ko kuch nahi.'; return; }
    var text = 'Shak wale number/UPI (Sanchar Saathi Chakshu par report ke liye):\n' +
      reports.map(function (r, i) {
        return (i + 1) + '. ' + r.v + (r.note ? ' — ' + r.note : '') + ' (' + r.when + ')';
      }).join('\n');
    copyText(text, $('repCopyAll'));
    $('repStatus').textContent = 'Copy ho gaya — sancharsaathi.gov.in par Chakshu me report karo.';
  });

  /* ---------- Install app ---------- */
  var deferredInstall = null;
  window.addEventListener('beforeinstallprompt', function (ev) {
    ev.preventDefault();
    deferredInstall = ev;
    $('installBtn').hidden = false;
  });
  window.addEventListener('appinstalled', function () {
    $('installBtn').hidden = true;
    $('iosHint').hidden = true;
  });
  $('installBtn').addEventListener('click', function () {
    if (!deferredInstall) return;
    deferredInstall.prompt();
    deferredInstall.userChoice.then(function () {
      deferredInstall = null;
      $('installBtn').hidden = true;
    }).catch(function () {});
  });
  var isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
  var isStandalone = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
  if (isIos && !isStandalone) $('iosHint').hidden = false;

  /* ---------- Complaint draft ---------- */
  function buildDraft() {
    var amount = $('cAmount').value.trim();
    var when = $('cWhen').value.trim();
    var to = $('cTo').value.trim();
    var txn = $('cTxn').value.trim();
    var what = $('cWhat').value.trim();
    var draft = [
      'Cyber Fraud Complaint Draft (RukoCheck India se banaya — submit cybercrime.gov.in / 1930 par khud karein)',
      '',
      'Main cyber fraud ka shikar hua/hoon. Vivaran is prakar hai:',
      '',
      '• Gaya hua amount: ' + (amount ? '₹' + amount : '(amount likhein)'),
      '• Date aur time: ' + (when || '(date/time likhein)'),
      '• Paisa kisko gaya (UPI ID/account/number): ' + (to || '(UPI ID/account likhein)'),
      '• Transaction ID (UTR): ' + (txn || '(bank app/SMS se likhein)'),
      '',
      'Kya hua tha:',
      what || '(Yahan 2-4 line me likhein: call/message kahan se aaya, kya kaha gaya, paisa kaise gaya.)',
      '',
      'Maine apne bank ko bhi suchit kar diya hai. Kripya amount freeze karne aur jaanch me madad karein.',
      'Evidence (chat/SMS/call log/payment screenshot) mere paas surakshit hai.'
    ].join('\n');
    return draft;
  }
  $('draftBtn').addEventListener('click', function () {
    var draft = buildDraft();
    var out = $('draftOut');
    out.value = draft;
    out.hidden = false;
    $('copyDraftBtn').hidden = false;
    $('downloadDraftBtn').hidden = false;
    out.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
  });
  $('copyDraftBtn').addEventListener('click', function () {
    copyText($('draftOut').value, $('copyDraftBtn'));
  });
  $('downloadDraftBtn').addEventListener('click', function () {
    var blob = new Blob([$('draftOut').value], { type: 'text/plain;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'cyber-fraud-complaint-draft.txt';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  });

  /* ---------- Check History (local only, last 20) ---------- */
  var historyItems = load('history', []);
  function saveHistory(text, result) {
    var clean = String(text || '').trim();
    if (!clean || !result) return;
    var entry = {
      t: clean.slice(0, 140),
      level: result.level,
      score: result.score,
      mode: currentMode,
      when: new Date().toISOString()
    };
    if (historyItems.length && historyItems[0].t === entry.t) {
      historyItems[0] = entry;
    } else {
      historyItems.unshift(entry);
    }
    historyItems = historyItems.slice(0, isPro() ? 1000 : 20);
    store('history', historyItems);
    renderHistory();
  }
  function renderHistory() {
    var hint = $('histHint');
    if (hint) hint.innerHTML = isPro()
      ? '★ Pro: unlimited history sirf is phone me save hoti hai — kabhi bheji nahi jati. Report download/print bhi kar sakte ho.'
      : 'Aakhri 20 check sirf is phone me save hote hain — kabhi bheje nahi jate. Kisi par tap karo, dobara check ho jayega. <strong>Pro me unlimited history + report export.</strong>';
    var list = $('histList');
    if (!historyItems.length) {
      list.innerHTML = '<li class="hint">Abhi koi check nahi hua. Upar pehla message check karo, woh yahan dikhega.</li>';
      return;
    }
    var icons = { red: '🔴', yellow: '🟡', green: '🟢' };
    list.innerHTML = historyItems.map(function (item, i) {
      var d = new Date(item.when);
      var when = isNaN(d) ? '' : d.toLocaleDateString('en-IN') + ' ' +
        d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      return '<li><button type="button" class="hist-item" data-hist="' + i + '">' +
        '<span aria-hidden="true">' + (icons[item.level] || '🟡') + '</span>' +
        '<span class="hist-main"><span class="hist-text">' + esc(item.t) + '</span>' +
        '<small>' + esc(when) + ' • dobara check karne ke liye tap karo</small></span>' +
        '<span class="score-pill ' + esc(item.level) + '">' + esc(item.score) + '/100</span>' +
        '</button></li>';
    }).join('');
  }
  renderHistory();
  $('histList').addEventListener('click', function (ev) {
    var btn = ev.target.closest('button[data-hist]');
    if (!btn) return;
    var item = historyItems[parseInt(btn.getAttribute('data-hist'), 10)];
    if (!item) return;
    if (item.mode && MODES[item.mode] && item.mode !== currentMode) {
      var chip = $('modeChips').querySelector('button[data-mode="' + item.mode + '"]');
      if (chip) chip.click();
    }
    $('inputText').value = item.t;
    runCheck();
  });
  function historyReportText() {
    var icons = { red: '🔴 RUKO', yellow: '🟡 SAVDHAAN', green: '🟢 RISK KAM' };
    var lines = ['RukoCheck India — Check History Report (Pro)',
      'Banaya gaya: ' + new Date().toLocaleString('en-IN'),
      'Kul check: ' + historyItems.length, ''];
    historyItems.forEach(function (item, i) {
      var d = new Date(item.when);
      lines.push((i + 1) + '. ' + (icons[item.level] || item.level) + ' — Risk ' + item.score + '/100 — ' +
        (isNaN(d) ? item.when : d.toLocaleString('en-IN')));
      lines.push('   ' + item.t);
    });
    lines.push('', 'Ruko. Check karo. Phir pay karo. — itspsr.github.io/rukocheck-india');
    return lines.join('\n');
  }
  $('histExportTxt').addEventListener('click', function () {
    if (!isPro()) { requirePro('History report export'); return; }
    if (!historyItems.length) { $('histStatus').textContent = 'History khaali hai — pehle kuch check karo.'; return; }
    downloadText('rukocheck-history-report.txt', historyReportText());
    $('histStatus').textContent = '✅ Report download ho gayi (' + historyItems.length + ' check).';
  });
  $('histExportPrint').addEventListener('click', function () {
    if (!isPro()) { requirePro('History report print/PDF'); return; }
    if (!historyItems.length) { $('histStatus').textContent = 'History khaali hai — pehle kuch check karo.'; return; }
    var icons = { red: '🔴 RUKO', yellow: '🟡 SAVDHAAN', green: '🟢 RISK KAM' };
    var rows = historyItems.map(function (item, i) {
      var d = new Date(item.when);
      return '<tr><td>' + (i + 1) + '</td><td>' + esc(icons[item.level] || item.level) +
        '<br>Risk ' + esc(item.score) + '/100</td><td>' + esc(item.t) + '</td><td>' +
        esc(isNaN(d) ? item.when : d.toLocaleString('en-IN')) + '</td></tr>';
    }).join('');
    printHtml('RukoCheck Check History Report',
      '<p>Kul check: <b>' + historyItems.length + '</b></p>' +
      '<table><tr><th>#</th><th>Result</th><th>Message / link</th><th>Samay</th></tr>' + rows + '</table>' +
      '<p>Ruko. Check karo. Phir pay karo.</p>');
  });
  $('histClear').addEventListener('click', function () {
    historyItems = [];
    store('history', historyItems);
    renderHistory();
    $('histStatus').textContent = '✅ History saaf ho gayi. Is phone me ab purane check nahi bache.';
  });

  /* ---------- Link Unmasker (parse only, link khola nahi jata) ---------- */
  var UNMASK_SHORTENERS = ['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'rb.gy', 'cutt.ly',
    'shorturl.at', 'is.gd', 'ow.ly', 'rebrand.ly', 's.id', 'v.gd', 'tiny.cc', 'clck.ru', 'qps.ru'];
  var UNMASK_BAD_TLDS = ['xyz', 'top', 'click', 'online', 'site', 'live', 'buzz', 'work', 'loan', 'win', 'icu', 'rest', 'quest', 'monster'];
  var UNMASK_BRANDS = ['sbi', 'hdfc', 'icici', 'axisbank', 'kotak', 'pnb', 'paytm', 'phonepe',
    'googlepay', 'gpay', 'bhim', 'irctc', 'amazon', 'flipkart', 'uidai', 'aadhaar', 'aadhar',
    'rbi', 'npci', 'incometax', 'epfo', 'pmkisan', 'parivahan', 'echallan', 'fastag',
    'jio', 'airtel', 'bsnl', 'cybercrime', 'sancharsaathi'];
  var UNMASK_REDIRECT_KEYS = ['url', 'redirect', 'redirect_url', 'next', 'return', 'returnurl',
    'return_url', 'u', 'link', 'target', 'dest', 'destination', 'continue', 'goto'];

  function punycodeDecodeLabel(label) {
    var input = String(label || '').toLowerCase();
    if (input.indexOf('xn--') !== 0) return input;
    input = input.slice(4);
    var output = [];
    var base = 36, tmin = 1, tmax = 26, skew = 38, damp = 700;
    var initialBias = 72, initialN = 128;
    function adapt(delta, numPoints, firstTime) {
      delta = firstTime ? Math.floor(delta / damp) : Math.floor(delta / 2);
      delta += Math.floor(delta / numPoints);
      var k = 0;
      while (delta > Math.floor(((base - tmin) * tmax) / 2)) {
        delta = Math.floor(delta / (base - tmin));
        k += base;
      }
      return k + Math.floor(((base - tmin + 1) * delta) / (delta + skew));
    }
    function digitValue(ch) {
      var code = ch.charCodeAt(0);
      if (code >= 97 && code <= 122) return code - 97;        // a-z -> 0-25
      if (code >= 48 && code <= 57) return code - 48 + 26;    // 0-9 -> 26-35
      return base;
    }
    var lastDelim = input.lastIndexOf('-');
    var basic = lastDelim > 0 ? input.slice(0, lastDelim) : '';
    for (var b = 0; b < basic.length; b++) output.push(basic.charCodeAt(b));
    var index = lastDelim > 0 ? lastDelim + 1 : 0;
    var n = initialN, i = 0, bias = initialBias;
    while (index < input.length) {
      var oldi = i, w = 1;
      for (var k = base; ; k += base) {
        if (index >= input.length) return label;
        var digit = digitValue(input.charAt(index++));
        if (digit >= base) return label;
        i += digit * w;
        var t = k <= bias ? tmin : (k >= bias + tmax ? tmax : k - bias);
        if (digit < t) break;
        w *= (base - t);
      }
      var outLen = output.length + 1;
      bias = adapt(i - oldi, outLen, oldi === 0);
      if (Math.floor(i / outLen) > 0x10FFFF - n) return label;
      n += Math.floor(i / outLen);
      i = i % outLen;
      output.splice(i, 0, n);
      i++;
    }
    return output.map(function (cp) { return String.fromCodePoint(cp); }).join('');
  }

  function registrableDomain(host) {
    var parts = String(host || '').split('.').filter(Boolean);
    if (parts.length <= 2) return { reg: host, sub: '' };
    var twoLevel = ['co.in', 'gov.in', 'nic.in', 'ac.in', 'org.in', 'net.in', 'co.uk', 'com.au', 'co.jp', 'com.br'];
    var lastTwo = parts.slice(-2).join('.');
    var take = twoLevel.indexOf(lastTwo) !== -1 ? 3 : 2;
    return {
      reg: parts.slice(-take).join('.'),
      sub: parts.slice(0, parts.length - take).join('.')
    };
  }

  function unmaskLink(rawText) {
    var raw = String(rawText || '').trim();
    var match = raw.match(/(https?:\/\/[^\s<>"')\]]+|www\.[^\s<>"')\]]+|[a-z0-9][a-z0-9-]*\.[a-z]{2,}(?:\.[a-z]{2,})?(?:\/[^\s<>"')\]]*)?)/i);
    if (!match) return { error: 'Link samajh nahi aaya. Poora link paste karo, jaise https://example.com/...' };
    var candidate = match[1].replace(/[.,;:!?]+$/, '');
    var withScheme = /^https?:\/\//i.test(candidate) ? candidate : 'https://' + candidate;
    var url;
    try { url = new URL(withScheme); } catch (e) {
      return { error: 'Link samajh nahi aaya. Poora link paste karo, jaise https://example.com/...' };
    }
    var host = url.hostname.toLowerCase();
    var isIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(host);
    var parts = isIp ? { reg: host, sub: '' } : registrableDomain(host);
    var decodedHost = host.split('.').map(punycodeDecodeLabel).join('.');
    var hasPunycode = host.indexOf('xn--') !== -1;
    var official = (engine.OFFICIAL_HOSTS || []).some(function (o) {
      return host === o || host.endsWith('.' + o);
    });
    var warnings = [];
    var severe = false;
    if (url.username || url.password) {
      severe = true;
      warnings.push('@ wala jaal: link me "@" se pehle wala naam asli website nahi hai. Asli website @ ke baad wali hai — "' + host + '".');
    }
    if (isIp) {
      severe = true;
      warnings.push('Website ka naam hi nahi, sirf number (IP address) hai. Bank/company aise link nahi bhejti.');
    }
    if (hasPunycode) {
      severe = true;
      warnings.push('Naam me chhupe hue dusri-bhasha ke akshar hain (punycode). Asli roop: "' + decodedHost + '" — asli brand jaisa dikhane ki chaal ho sakti hai.');
    }
    var haystack = (parts.sub + ' ' + url.pathname).toLowerCase().replace(/[^a-z0-9]/g, '');
    var brandHit = null;
    for (var bi = 0; bi < UNMASK_BRANDS.length; bi++) {
      if (haystack.indexOf(UNMASK_BRANDS[bi]) !== -1) { brandHit = UNMASK_BRANDS[bi]; break; }
    }
    if (brandHit && !official) {
      severe = true;
      warnings.push('Link ke aage wale hisse me "' + brandHit + '" naam hai, lekin asli website "' + parts.reg + '" hai — ye us brand ki official website nahi hai. Yahi sabse bada jaal hai.');
    }
    if (UNMASK_SHORTENERS.indexOf(host) !== -1 || UNMASK_SHORTENERS.indexOf(parts.reg) !== -1) {
      warnings.push('Ye chhota kiya hua (short) link hai — asli website iske peeche chhupi hai. Bina jaane mat kholo, bhejne wale se poochho kahan jayega.');
    }
    var tld = host.split('.').pop();
    if (UNMASK_BAD_TLDS.indexOf(tld) !== -1 && !official) {
      warnings.push('Website ka aakhri hissa ".' + tld + '" hai — is type ke saste domain fraud me bahut use hote hain.');
    }
    if (url.protocol === 'http:') {
      warnings.push('Link "http" hai, "https" nahi — suraksha taala nahi hai. Yahan koi jaankari mat bharo.');
    }
    if (url.port && url.port !== '80' && url.port !== '443') {
      warnings.push('Link me ajeeb port number (:' + url.port + ') hai — aam website me aisa nahi hota.');
    }
    if (parts.sub && parts.sub.split('.').length >= 3 && !official) {
      warnings.push('Naam ke aage bahut saare hisse lage hain ("' + parts.sub + '") — asli naam sirf aakhri wala "' + parts.reg + '" hai.');
    }
    var params = [];
    var redirectTo = null;
    url.searchParams.forEach(function (value, key) {
      params.push({ key: key, value: value });
      if (UNMASK_REDIRECT_KEYS.indexOf(key.toLowerCase()) !== -1 && /https?:\/\//i.test(value)) {
        try { redirectTo = new URL(value).hostname; } catch (e) {}
      }
    });
    if (redirectTo) {
      warnings.push('Link ke andar ek aur website chhupi hai — kholne par ye tumhe "' + redirectTo + '" par bhej sakta hai.');
    }
    var level = official && !severe ? 'green' : (severe ? 'red' : 'yellow');
    return {
      url: url, host: host, reg: parts.reg, sub: parts.sub, decodedHost: decodedHost,
      hasPunycode: hasPunycode, official: official, warnings: warnings,
      params: params, level: level, candidate: candidate
    };
  }

  $('unmaskBtn').addEventListener('click', function () {
    var box = $('unmaskResult');
    var r = unmaskLink($('unmaskInput').value);
    if (r.error) {
      box.innerHTML = '<div class="result yellow show"><h3>🟡 ' + esc(r.error) + '</h3></div>';
      return;
    }
    var title = r.level === 'green' ? '🟢 Ye official website ka link hai'
      : r.level === 'red' ? '🔴 RUKO — link me jaal dikh raha hai'
      : '🟡 Dhyaan do — link pakka saaf nahi hai';
    var domainHtml = r.sub
      ? '<span class="sub">' + esc(r.sub) + '.</span><span class="reg">' + esc(r.reg) + '</span>'
      : '<span class="reg">' + esc(r.reg) + '</span>';
    var html = '<div class="result ' + r.level + ' show"><h3>' + title + '</h3>' +
      '<p>Asli website ka naam (laal hissa sirf sajawat/jaal hai, asli naam indigo wala):</p>' +
      '<p class="unmask-domain">' + domainHtml + '</p>' +
      (r.hasPunycode ? '<p>Aksharon ka asli roop: <strong>' + esc(r.decodedHost) + '</strong></p>' : '') +
      (r.official ? '<p>✅ Ye naam official website ki list se match karta hai. Phir bhi paisa/OTP wali baat ho to official app khud kholo.</p>' : '');
    if (r.warnings.length) {
      html += '<p><strong>Chhupe nishaan:</strong></p><ul class="reason-list">' +
        r.warnings.map(function (w) {
          return '<li><span class="r-ico">⚠️</span><span>' + esc(w) + '</span></li>';
        }).join('') + '</ul>';
    } else if (!r.official) {
      html += '<p>Koi bada jaal nahi dikha, lekin ye kisi jaani-pehchani official website ka naam bhi nahi hai. Bhejne wale ko pehchante ho tabhi kholo.</p>';
    }
    if (r.params.length) {
      html += '<p><strong>Link ke andar chhupi jaankari (parameters):</strong></p><ul class="param-list">' +
        r.params.map(function (p) {
          return '<li><code>' + esc(p.key) + '</code> = ' + esc(p.value.slice(0, 160)) + '</li>';
        }).join('') + '</ul>';
    }
    html += '<p class="hint">Link khola nahi gaya — sirf padha gaya hai. Koi data kahin nahi gaya.</p>' +
      '<div class="row wrap" style="margin-top:12px">' +
      '<button class="btn primary" id="unmaskToChecker" type="button"><span class="btn-label">Scam checker me bhi check karo</span></button>' +
      '<button class="btn" id="unmaskCopyDomain" type="button"><span class="btn-label">Asli naam copy karo</span></button></div></div>';
    box.innerHTML = html;
    box.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
    $('unmaskToChecker').addEventListener('click', function () {
      $('inputText').value = r.candidate;
      runCheck();
    });
    $('unmaskCopyDomain').addEventListener('click', function () {
      copyText(r.reg, $('unmaskCopyDomain'));
    });
  });

  /* ---------- Call Script Checker ---------- */
  var CALL_WHO = {
    bank: { label: 'Bank', note: 'Asli bank call par OTP/PIN/CVV kabhi nahi maangta, aur paisa dusre account me "safe" rakhne ko kabhi nahi kehta. Shak ho to card ke peeche wale number par khud call karo.' },
    police: { label: 'Police / CBI', note: '"Digital arrest" 100% jhooth hai. Asli police video call par arrest nahi karti aur phone par paisa maang kar case band nahi karti.' },
    courier: { label: 'Courier / Customs', note: 'Customs ya courier company phone par paisa maang kar parcel/case nahi chhodti. Parcel ki jaankari sirf official app/website par khud check karo.' },
    bijli: { label: 'Bijli company', note: 'Bijli company SMS/call se payment link bhej kar turant connection kaatne ki dhamki nahi deti. Bill sirf official app/website me khud khol kar bharo.' },
    family: { label: 'Rishtedaar (emergency)', note: 'AI se awaaz copy karke "paisa bhejo" wala fraud badh raha hai. Family code word poochho aur usi insaan ke saved number par khud call karke confirm karo.' },
    care: { label: 'Customer care', note: 'Google se mila customer-care number aksar fake hota hai. Asli number card ke peeche ya official app me hota hai. Screen-share app aur OTP maangna pakka fraud hai.' }
  };
  var CALL_SAID = {
    otp: { pts: 35, text: 'OTP/PIN/CVV maanga — ye akela hi pakka fraud nishaan hai. Koi asli bank/police/company ye kabhi nahi maangti.' },
    paisa: { pts: 30, text: 'Paisa transfer/deposit karne bola — asli jaanch ya suraksha ke liye paisa bhejne ko kabhi nahi kaha jata.' },
    screen: { pts: 30, text: 'Screen-share app (AnyDesk jaisi) install karwayi — isse woh tumhara phone aur OTP sab dekh sakta hai.' },
    secret: { pts: 25, text: '"Kisi ko mat batao" — fraud ki sabse purani chaal, taaki koi tumhe rok na sake.' },
    dhamki: { pts: 20, text: 'Dhamki di — darr me liya faisla hi fraud ka maksad hai. Asli adhikari dhamki dekar paisa nahi maangta.' },
    link: { pts: 20, text: 'Link/APK bheja — usse fake website ya jasusi app khul sakti hai. Mat kholo, delete kar do.' },
    turant: { pts: 15, text: 'Jaldi machayi ("abhi, turant") — sochne ka time cheenna hi jaal hai. Asli kaam 10 minute ruk sakta hai.' }
  };
  var callWho = 'bank';
  $('callWho').addEventListener('click', function (ev) {
    var btn = ev.target.closest('button[data-who]');
    if (!btn) return;
    callWho = btn.getAttribute('data-who');
    $('callWho').querySelectorAll('.mode-chip').forEach(function (b) {
      b.classList.toggle('selected', b === btn);
    });
  });
  $('callBtn').addEventListener('click', function () {
    var picked = [];
    $('callSaid').querySelectorAll('input[data-said]').forEach(function (cb) {
      if (cb.checked) picked.push(cb.getAttribute('data-said'));
    });
    var score = Math.min(100, picked.reduce(function (sum, id) { return sum + CALL_SAID[id].pts; }, 0));
    var level = score >= 50 ? 'red' : score >= 20 ? 'yellow' : 'green';
    var title = level === 'red' ? '🔴 RUKO — ye fraud call lagti hai'
      : level === 'yellow' ? '🟡 Savdhaan — call me fraud ke nishaan hain'
      : '🟢 Koi bada fraud nishaan nahi mila';
    var script = 'Main abhi call kaat raha/rahi hoon. Main khud official number par call karke baat karunga/karungi.';
    var actions = level === 'green'
      ? ['Phir bhi OTP, PIN ya paisa call par kabhi mat do.',
         'Kaam ki baat ho to official number par khud call karke confirm kar lo.']
      : ['Call turant kaat do. Kuch mat batao, kuch install mat karo.',
         'Family ko batao — chhupana hi fraud ko taakat deta hai.',
         'OTP/paisa/screen-share ho gaya ho to 1930 par call karo aur bank ko batao.',
         'Number ko Sanchar Saathi Chakshu par report karo taaki woh band ho.'];
    var html = '<div class="result ' + level + ' show"><h3>' + title + '</h3>' +
      '<p class="score">Fraud score: ' + score + '/100 (' + esc(CALL_WHO[callWho].label) + ' ban kar call)</p>' +
      '<p>' + esc(CALL_WHO[callWho].note) + '</p>';
    if (picked.length) {
      html += '<p><strong>Nishaan jo mile:</strong></p><ul class="reason-list">' +
        picked.map(function (id) {
          return '<li><span class="r-ico">⚠️</span><span>' + esc(CALL_SAID[id].text) + '</span></li>';
        }).join('') + '</ul>';
    }
    html += '<p><strong>Ab kya karein:</strong></p><ol class="action-list">' +
      actions.map(function (a) { return '<li><span>' + esc(a) + '</span></li>'; }).join('') + '</ol>' +
      '<div class="script-box"><small>Call par bas ye bol do</small>"' + esc(script) + '"</div>' +
      '<div class="row wrap" style="margin-top:13px">' +
      '<button class="btn primary" id="callScriptCopy" type="button"><span class="btn-label">Ye line copy karo</span></button>' +
      (level !== 'green' ? '<a class="btn danger" href="tel:1930"><span class="btn-label">📞 1930 call karo</span></a>' : '') +
      '</div></div>';
    var box = $('callResult');
    box.innerHTML = html;
    box.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
    $('callScriptCopy').addEventListener('click', function () { copyText(script, $('callScriptCopy')); });
  });

  /* ---------- Return / Loan Red-Flag Calculator ---------- */
  function fmtINR(n) {
    return '₹' + Math.round(n).toLocaleString('en-IN');
  }
  function fmtPct(n) {
    if (!isFinite(n)) return 'hazaaron';
    if (n >= 100) return Math.round(n).toLocaleString('en-IN');
    return (Math.round(n * 10) / 10).toString();
  }
  function annualisedReturnPct(returnPct, months) {
    return (Math.pow(1 + returnPct / 100, 12 / months) - 1) * 100;
  }
  function loanAprPct(received, repay, days) {
    return ((repay - received) / received) * (365 / days) * 100;
  }
  $('calcTabs').addEventListener('click', function (ev) {
    var btn = ev.target.closest('button[data-calc]');
    if (!btn) return;
    var tab = btn.getAttribute('data-calc');
    $('calcTabs').querySelectorAll('.mode-chip').forEach(function (b) {
      b.classList.toggle('selected', b === btn);
    });
    $('calcInvest').hidden = tab !== 'invest';
    $('calcLoan').hidden = tab !== 'loan';
  });
  $('ciBtn').addEventListener('click', function () {
    var amount = parseFloat($('ciAmount').value);
    var ret = parseFloat($('ciReturn').value);
    var months = parseFloat($('ciMonths').value);
    var box = $('ciResult');
    if (!(amount > 0) || !(ret >= 0) || !(months > 0)) {
      box.innerHTML = '<div class="result yellow show"><h3>🟡 Teenon aankde bharo</h3><p>Paisa, return % aur mahine — teeno sahi number me daalo.</p></div>';
      return;
    }
    var annual = annualisedReturnPct(ret, months);
    var finalAmt = amount * (1 + ret / 100);
    var level = annual > 20 ? 'red' : annual > 12 ? 'yellow' : 'green';
    var title = level === 'red' ? '🔴 RUKO — ye waada jaal hai'
      : level === 'yellow' ? '🟡 Savdhaan — waada aam se bahut zyada hai'
      : '🟢 Aankda aam dayre me hai';
    var points = [];
    if (ret >= 100) {
      points.push('Paisa double ka matlab hai ' + fmtPct(ret) + '% return sirf ' + months +
        ' mahine me. Saal ka hisaab lagao to ye ' + fmtPct(annual) + '% saalana banta hai — duniya ki koi asli scheme aisa nahi deti.');
    }
    if (level === 'red') {
      points.push('Bank FD ~7% aur share bazaar lambe samay me ~12% saalana deta hai, woh bhi bina guarantee. ' +
        fmtPct(annual) + '% saalana ka "guaranteed" waada investment scam ki sabse badi pehchan hai.');
      points.push('Shuruaat me chhota paisa wapas mil bhi jaye to woh naye logon ke paise se hota hai (Ponzi). Bada paisa lagte hi scheme bhaag jati hai.');
    } else if (level === 'yellow') {
      points.push('Ye return FD (~7%) aur bazaar ke aam ~12% se upar hai. Agar "guaranteed/pakka" bola gaya hai to shak pakka karo — asli investment me guarantee nahi hoti.');
      points.push('Advisor/company SEBI ya RBI me registered hai ya nahi, sachet.rbi.org.in par khud check karo.');
    } else {
      points.push('Ye aankda FD/bazaar ke aam dayre me hai. Phir bhi "guaranteed" shabd aaye, paisa personal UPI me maanga jaye, ya jaldi machaye — to ruk jao.');
      points.push('Paisa hamesha company ke official account me, kagaz/statement ke saath lagao.');
    }
    box.innerHTML = '<div class="result ' + level + ' show"><h3>' + title + '</h3>' +
      '<p class="big-number">' + fmtPct(annual) + '% <small style="font-size:.45em">saalana return ka waada</small></p>' +
      '<p>' + fmtINR(amount) + ' → ' + fmtINR(finalAmt) + ' (' + months + ' mahine me, munafa ' + fmtINR(finalAmt - amount) + ')</p>' +
      '<ul class="calc-compare">' +
      '<li><span>🏦 Bank FD (aam)</span><b>~7% saalana</b></li>' +
      '<li><span>📈 Share bazaar (lambe samay, bina guarantee)</span><b>~12% saalana</b></li>' +
      '<li><span>⚠️ Tumse kiya gaya waada</span><b>' + fmtPct(annual) + '% saalana</b></li></ul>' +
      '<ol class="action-list" style="margin-top:14px">' +
      points.map(function (p) { return '<li><span>' + esc(p) + '</span></li>'; }).join('') + '</ol></div>';
    box.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
  });
  $('clBtn').addEventListener('click', function () {
    var sanctioned = parseFloat($('clSanctioned').value);
    var received = parseFloat($('clReceived').value);
    var repay = parseFloat($('clRepay').value);
    var days = parseFloat($('clDays').value);
    var box = $('clResult');
    if (!(received > 0) || !(repay > 0) || !(days > 0)) {
      box.innerHTML = '<div class="result yellow show"><h3>🟡 Aankde bharo</h3><p>Haath me milne wala paisa, wapas dene wala paisa aur din — teeno sahi number me daalo.</p></div>';
      return;
    }
    var apr = loanAprPct(received, repay, days);
    var cost = repay - received;
    var perDay = cost / days;
    var perms = [];
    $('loanPerms').querySelectorAll('input[data-perm]').forEach(function (cb) {
      if (cb.checked) perms.push(cb.getAttribute('data-perm'));
    });
    var level = apr > 50 ? 'red' : apr > 25 ? 'yellow' : 'green';
    if (perms.length >= 2 && level === 'green') level = 'yellow';
    var title = level === 'red' ? '🔴 RUKO — ye loan app jaal hai'
      : level === 'yellow' ? '🟡 Savdhaan — byaaj hadd se zyada hai'
      : '🟢 Byaaj aam dayre me hai';
    var points = [];
    if (sanctioned > 0 && sanctioned > received) {
      points.push('Loan bola ' + fmtINR(sanctioned) + ', haath me milega ' + fmtINR(received) +
        ' — ' + fmtINR(sanctioned - received) + ' pehle hi "fee" me kat gaya. Asli bank aise chhup kar nahi kaat-ta.');
    }
    if (level === 'red') {
      points.push('Asli bank/personal loan ~10–24% saalana hota hai, credit card bhi ~36–42%. ' + fmtPct(apr) +
        '% saalana matlab har din ' + fmtINR(perDay) + ' ka bojh — ye madad nahi, jaal hai.');
    } else if (level === 'yellow') {
      points.push('Ye byaaj aam personal loan (~10–24% saalana) se upar hai. Kul wapas ' + fmtINR(repay) +
        ' dena hoga, matlab ' + fmtINR(cost) + ' sirf ' + days + ' din ke liye.');
    } else {
      points.push('Byaaj aam dayre me hai. Phir bhi company RBI-registered hai ya nahi, sachet.rbi.org.in par khud check karo.');
    }
    if (perms.indexOf('contacts') !== -1 || perms.indexOf('photos') !== -1) {
      points.push('⚠️ Contacts/photos ki permission sabse khatarnak hai — fake loan app inhi se dhamki aur blackmail karti hai, rishtedaaron ko call karke badnaam karti hai. Aisi app install hi mat karo.');
    } else if (perms.length) {
      points.push('⚠️ Loan app ko SMS/location jaisi permission ki koi zaroorat nahi hoti. Permission maangna hi shak ki baat hai.');
    }
    points.push('Message se aayi APK kabhi install mat karo. Loan chahiye to bank/NBFC ki official app ya branch se lo.');
    box.innerHTML = '<div class="result ' + level + ' show"><h3>' + title + '</h3>' +
      '<p class="big-number">' + fmtPct(apr) + '% <small style="font-size:.45em">saalana byaaj (asli hisaab)</small></p>' +
      '<p>Haath me ' + fmtINR(received) + ', wapas ' + fmtINR(repay) + ' — ' + days + ' din me ' +
      fmtINR(cost) + ' zyada (roz ' + fmtINR(perDay) + ')</p>' +
      '<ul class="calc-compare">' +
      '<li><span>🏦 Bank / personal loan (aam)</span><b>~10–24% saalana</b></li>' +
      '<li><span>💳 Credit card (sabse mehenga aam)</span><b>~36–42% saalana</b></li>' +
      '<li><span>⚠️ Is loan ka asli byaaj</span><b>' + fmtPct(apr) + '% saalana</b></li></ul>' +
      '<ol class="action-list" style="margin-top:14px">' +
      points.map(function (p) { return '<li><span>' + esc(p) + '</span></li>'; }).join('') + '</ol></div>';
    box.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
  });

  /* ---------- 30-Day Family Challenge ---------- */
  var CHALLENGE_TASKS = [
    'Family code word tay karo aur sabko batao',
    'WhatsApp two-step PIN ON karo (sabke phone me)',
    '1930 number phone me save karo, fridge par likho',
    'Gmail 2-Step Verification ON karo',
    'Screen lock (PIN/fingerprint) har phone me lagao',
    'UPI daily limit kam karo',
    'WhatsApp Linked Devices check karo',
    'Ek scam practice scene family ke saath khelo',
    'Anjaan apps delete karo, Accessibility permission dekho',
    'SIM lock ON karo',
    'Bank ka asli number card ke peeche se save karo',
    'Aadhaar biometric lock ON karo (myaadhaar.uidai.gov.in)',
    'Apne naam ke SIM check karo (sancharsaathi.gov.in)',
    'Family ko QR-refund jaal samjhao',
    'Phone ke saare password ek jagah surakshit likho (ghar par)',
    'Credit report free me check karo (fake loan ke liye)',
    'Mummy-papa ko Bada font (Aa) mode sikhao',
    'Daily scam alert family group me bhejo',
    'Dukaan/ghar par suraksha poster lagao',
    'Call-forwarding band hai ya nahi, ##21# se pakka karo',
    'Ek purana shak wala message RukoCheck me check karo',
    'Baccho ko game/task-earning scam samjhao',
    'Bank app ke alawa koi finance app hai to uski permission dekho',
    'Email me aaye anjaan link ko unmasker se check karo',
    'Family Safety Score check karo, kam wala hissa pura karo',
    'Rishtedaar ki awaaz wale fraud par code-word practice karo',
    'Loan/investment ka koi waada calculator se test karo',
    'Shak wale number Chakshu par report karo',
    'Sabke phone update (software) check karo',
    'Poori family ke saath 10-scene practice quiz khelo 🏆'
  ];
  var challengeState = load('challenge', { done: {}, dates: {} });
  if (!challengeState.done) challengeState = { done: {}, dates: {} };
  function challengeDoneCount() {
    return CHALLENGE_TASKS.filter(function (_, i) { return challengeState.done[i]; }).length;
  }
  function challengeStreak() {
    var days = {};
    Object.keys(challengeState.dates || {}).forEach(function (k) {
      days[challengeState.dates[k]] = true;
    });
    var streak = 0;
    var cursor = new Date();
    function key(d) { return d.toISOString().slice(0, 10); }
    if (!days[key(cursor)]) cursor.setDate(cursor.getDate() - 1);
    while (days[key(cursor)]) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  }
  function renderChallenge() {
    $('chalGrid').innerHTML = CHALLENGE_TASKS.map(function (task, i) {
      var done = !!challengeState.done[i];
      return '<label class="chal-item' + (done ? ' done' : '') + '">' +
        '<input type="checkbox" data-chal="' + i + '"' + (done ? ' checked' : '') + '>' +
        '<span class="day">Din ' + (i + 1) + '</span>' +
        '<span class="chal-text">' + esc(task) + '</span></label>';
    }).join('');
    var doneCount = challengeDoneCount();
    $('chalBar').style.width = Math.round(doneCount / CHALLENGE_TASKS.length * 100) + '%';
    var streak = challengeStreak();
    $('chalStatus').textContent = doneCount === CHALLENGE_TASKS.length
      ? '🏆 30/30 ho gaya! Poori family ab scam ke jaal pehchanti hai.'
      : doneCount + '/30 din ho gaya' + (streak > 1 ? ' • 🔥 ' + streak + ' din ki streak' : '') +
        '. Aaj ka ek kaam chun kar tick kar do.';
  }
  renderChallenge();
  $('chalGrid').addEventListener('change', function (ev) {
    var cb = ev.target.closest('input[data-chal]');
    if (!cb) return;
    var idx = cb.getAttribute('data-chal');
    if (cb.checked) {
      challengeState.done[idx] = true;
      challengeState.dates[idx] = new Date().toISOString().slice(0, 10);
    } else {
      delete challengeState.done[idx];
      delete challengeState.dates[idx];
    }
    store('challenge', challengeState);
    renderChallenge();
  });
  $('chalShare').addEventListener('click', function () {
    var doneCount = challengeDoneCount();
    shareText('🛡️ Hamara 30-Day Family Safety Challenge: ' + doneCount + '/30 din ho gaya!\n' +
      'Roz ek chhota suraksha kaam — tum bhi shuru karo: https://itspsr.github.io/rukocheck-india/#challenge\n' +
      'Ruko. Check karo. Phir pay karo.');
  });

  /* ---------- Awareness Poster Generator (canvas, on-device) ---------- */
  var currentPosterDesign = 'classic';
  var POSTER_DESIGNS = {
    classic: { head1: 'रुको। चेक करो।', head2: 'फिर पेमेंट करो।', rules: null },
    dukaan: { head1: 'दुकान पर पेमेंट?', head2: 'पहले अपने ऐप में देखो।', rules: [
      'स्क्रीनशॉट सबूत नहीं है — अपने UPI ऐप में पैसा देखो',
      'साउंडबॉक्स नहीं बजा तो सामान मत दो',
      'नाम और रकम दोनों मिलाओ, फिर सामान दो',
      'QR पर चिपका स्टिकर देखो — असली QR ही रखो',
      'धोखा हो तो तुरंत 1930 पर कॉल करो'] },
    society: { head1: 'सोसाइटी सुरक्षा सूचना', head2: 'हर घर तक पहुँचाओ।', rules: [
      'OTP / PIN किसी को मत दो — बैंक भी नहीं मांगता',
      '"डिजिटल अरेस्ट" झूठ है — कॉल काटो, 1930 करो',
      'अनजान लिंक/APK मत खोलो, official ऐप खुद खोलो',
      'आवाज़ कॉपी हो सकती है — परिवार का कोड वर्ड रखो',
      'पैसा गया तो तुरंत 1930 पर कॉल करो'] },
    school: { head1: 'बच्चों, रुको और सोचो!', head2: 'फ्री गेम/इनाम का झांसा?', rules: [
      'फ्री डायमंड/कॉइन के नाम पर पासवर्ड मत दो',
      'अनजान लिंक पर क्लिक मत करो, बड़ों को बताओ',
      'OTP घर वालों के अलावा किसी को मत बताओ',
      'ऑनलाइन दोस्त पैसे मांगे तो तुरंत मम्मी-पापा को बताओ',
      'कुछ गड़बड़ लगे तो 1930 पर कॉल करो'] }
  };
  var POSTER_RULES = [
    'OTP / PIN किसी को मत दो — बैंक भी नहीं मांगता',
    'QR scan + PIN = पैसा जाता है, आता नहीं',
    '"किसी को मत बताओ" बोले तो समझो स्कैम है',
    'लिंक से नहीं — official app खुद खोलो',
    'पैसा गया तो तुरंत 1930 पर कॉल करो'
  ];
  function posterRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }
  function posterWrap(ctx, text, maxWidth) {
    var words = String(text).split(' ');
    var lines = [];
    var line = '';
    words.forEach(function (word) {
      var trial = line ? line + ' ' + word : word;
      if (ctx.measureText(trial).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = trial;
      }
    });
    if (line) lines.push(line);
    return lines;
  }
  function drawPoster() {
    var design = POSTER_DESIGNS[currentPosterDesign] || POSTER_DESIGNS.classic;
    var rules = design.rules || POSTER_RULES;
    var canvas = $('posterCanvas');
    var ctx = canvas.getContext('2d');
    var W = canvas.width, H = canvas.height;
    var font = function (weight, size) {
      return weight + ' ' + size + 'px system-ui, "Noto Sans Devanagari", "Segoe UI", Roboto, sans-serif';
    };
    var bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#2a3160');
    bg.addColorStop(0.45, '#1e2440');
    bg.addColorStop(1, '#10141f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    function glow(x, y, r, color) {
      var g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    glow(920, 120, 460, 'rgba(129,140,248,0.42)');
    glow(90, 1240, 420, 'rgba(125,211,252,0.26)');
    // Shield
    var cx = W / 2, top = 84, sw = 168, sh = 196;
    function shieldPath(scale) {
      var w = sw * scale, h = sh * scale, x = cx - w / 2, y = top + (sh - h) / 2;
      ctx.beginPath();
      ctx.moveTo(cx, y);
      ctx.lineTo(x + w, y + h * 0.16);
      ctx.lineTo(x + w, y + h * 0.48);
      ctx.bezierCurveTo(x + w, y + h * 0.78, cx + w * 0.28, y + h * 0.94, cx, y + h);
      ctx.bezierCurveTo(cx - w * 0.28, y + h * 0.94, x, y + h * 0.78, x, y + h * 0.48);
      ctx.lineTo(x, y + h * 0.16);
      ctx.closePath();
    }
    shieldPath(1);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    shieldPath(0.8);
    ctx.fillStyle = '#e9eafd';
    ctx.fill();
    ctx.strokeStyle = '#4b4bc4';
    ctx.lineWidth = 17;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 44, top + 104);
    ctx.lineTo(cx - 13, top + 136);
    ctx.lineTo(cx + 50, top + 66);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = font('800', 58);
    ctx.fillText('RukoCheck India', cx, 356);
    ctx.font = font('850', 94);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(design.head1, cx, 478);
    ctx.fillStyle = '#a5b4fc';
    ctx.fillText(design.head2, cx, 592);
    ctx.font = font('600', 40);
    ctx.fillStyle = '#c9cdf2';
    ctx.fillText('Ruko. Check karo. Phir pay karo.', cx, 656);
    // Rules card
    var cardX = 70, cardY = 700, cardW = W - 140, cardH = 452;
    posterRoundRect(ctx, cardX, cardY, cardW, cardH, 36);
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(165,180,252,0.45)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.textAlign = 'left';
    var ruleY = cardY + 66;
    rules.forEach(function (rule, i) {
      ctx.font = font('700', 41);
      var lines = posterWrap(ctx, rule, cardW - 190);
      ctx.beginPath();
      ctx.arc(cardX + 62, ruleY - 14, 27, 0, Math.PI * 2);
      var numGrad = ctx.createLinearGradient(cardX + 35, ruleY - 41, cardX + 89, ruleY + 13);
      numGrad.addColorStop(0, '#6366f1');
      numGrad.addColorStop(1, '#4b4bc4');
      ctx.fillStyle = numGrad;
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = font('850', 34);
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), cardX + 62, ruleY - 2);
      ctx.textAlign = 'left';
      ctx.font = font('700', 41);
      ctx.fillStyle = '#ffffff';
      lines.forEach(function (line, li) {
        ctx.fillText(line, cardX + 118, ruleY + li * 50);
      });
      ruleY += Math.max(1, lines.length) * 50 + 34;
    });
    ctx.textAlign = 'center';
    if (isPro()) {
      var customName = ($('posterName').value || '').trim();
      var customMobile = ($('posterMobile').value || '').trim();
      var customLine = [customName, customMobile].filter(Boolean).join('  •  ');
      if (customLine) {
        ctx.font = font('800', 42);
        ctx.fillStyle = '#fcd34d';
        ctx.fillText(customLine, cx, 1204);
      }
    }
    ctx.font = font('800', 46);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('itspsr.github.io/rukocheck-india', cx, 1242);
    ctx.font = font('600', 37);
    ctx.fillStyle = '#b6bbdd';
    ctx.fillText('मुफ़्त • हिंदी में • बिना app install किए', cx, 1302);
    return canvas;
  }
  $('posterDesigns').addEventListener('click', function (ev) {
    var btn = ev.target.closest('button[data-design]');
    if (!btn) return;
    var d = btn.getAttribute('data-design');
    if (d !== 'classic' && !isPro()) {
      $('posterLockStatus').textContent = '🔒 Ye design Pro Poster Studio me khulega (₹99/month). Classic design free hai.';
      requirePro('Poster Studio design');
      return;
    }
    currentPosterDesign = d;
    $('posterDesigns').querySelectorAll('.mode-chip').forEach(function (b) {
      b.classList.toggle('selected', b === btn);
    });
    $('posterLockStatus').textContent = '';
  });
  $('posterBtn').addEventListener('click', function () {
    try {
      var canvas = drawPoster();
      var dataUrl = canvas.toDataURL('image/png');
      $('posterImg').src = dataUrl;
      $('posterDownload').href = dataUrl;
      $('posterBox').hidden = false;
      $('posterStatus').textContent = '✅ Poster ready hai. Download karo ya seedha share kar do.';
      $('posterBox').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
    } catch (e) {
      $('posterStatus').textContent = 'Poster nahi ban paya. Page refresh karke phir try karo.';
      $('posterBox').hidden = false;
    }
  });
  $('posterShare').addEventListener('click', function () {
    var canvas = $('posterCanvas');
    function fallback() {
      shareText('🛡️ Ruko. Check karo. Phir pay karo.\n' +
        'OTP/PIN kisi ko mat do, QR scan se paisa jata hai, paisa gaya to 1930.\n' +
        'Free scam checker: https://itspsr.github.io/rukocheck-india/');
      $('posterStatus').textContent = 'Photo share nahi ho payi, isliye text bhej diya. Poster download karke bhi bhej sakte ho.';
    }
    try {
      if (!canvas.toBlob || !navigator.share) { fallback(); return; }
      canvas.toBlob(function (blob) {
        try {
          var file = new File([blob], 'rukocheck-poster.png', { type: 'image/png' });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            navigator.share({ files: [file], text: '🛡️ Ruko. Check karo. Phir pay karo. — itspsr.github.io/rukocheck-india' })
              .catch(function () {});
          } else { fallback(); }
        } catch (e) { fallback(); }
      }, 'image/png');
    } catch (e) { fallback(); }
  });


  /* ---------- ★ RukoCheck Pro (₹99/month) ----------
     Suraksha sabke liye free hai — Pro sirf extra suvidha hai.
     License pattern FormReady India se liya gaya (Dodo Payments public
     license endpoints). Card/payment data yahan kabhi nahi aata. */
  function dodoPost(path, body) {
    return fetch(PRO_API_BASE + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }).then(function (res) {
      return res.json().catch(function () { return {}; })
        .then(function (data) { return { ok: res.ok, status: res.status, data: data }; });
    });
  }
  function renderProGates() {
    var pro = isPro();
    document.querySelectorAll('[data-pro-gate]').forEach(function (el) {
      el.classList.toggle('locked', !pro);
    });
    $('proBadge').hidden = !pro;
    $('deactivateLicense').hidden = !pro;
    $('proStatus').innerHTML = pro
      ? '<strong>★ Pro is device par active hai.</strong> Dhanyavaad — tumhara support RukoCheck ko sabke liye free rakhta hai.'
      : 'Tum abhi <strong>Free</strong> plan par ho. Pro lene par license key email par milegi — yahan daalte hi is device par Pro khul jayega.';
    var buy = $('proCheckoutBtn');
    var note = $('proCheckoutNote');
    if (pro) {
      buy.disabled = true;
      buy.querySelector('.btn-label').textContent = '★ Pro active hai';
      note.textContent = 'Subscription Dodo Payments se chalta hai — cancel/renew ki jaankari payment wali email me milegi.';
    } else if (PRO_CONFIG.checkoutUrl && PRO_CONFIG.checkoutLive) {
      buy.disabled = false;
      buy.querySelector('.btn-label').textContent = 'Pro lo — ₹99/month';
      note.textContent = 'Payment Dodo Payments ke surakshit page par hoga (UPI/card). License key email par milegi — upar activate kar lena.';
    } else {
      buy.disabled = true;
      buy.querySelector('.btn-label').textContent = 'Checkout jald live hoga';
      note.textContent = 'Payment Dodo Payments se surakshit hota hai. Website verification complete hote hi checkout live hoga.';
    }
    renderAlerts($('alertSearch').value || '');
    renderHistory();
    renderFamilyDash();
    renderDkLog();
  }
  $('proCheckoutBtn').addEventListener('click', function () {
    if (PRO_CONFIG.checkoutUrl && PRO_CONFIG.checkoutLive && !isPro()) {
      window.open(PRO_CONFIG.checkoutUrl, '_blank', 'noopener');
    }
  });
  $('activateLicense').addEventListener('click', function () {
    var key = $('licenseKey').value.trim();
    var status = $('licenseStatus');
    if (!key) { status.textContent = 'Pehle email me aayi license key yahan paste karo.'; return; }
    var btn = $('activateLicense');
    btn.disabled = true;
    status.textContent = 'Dodo Payments se verify ho raha hai…';
    var device = 'RukoCheck ' + (navigator.platform || 'browser') + ' ' +
      Math.random().toString(36).slice(2, 8);
    dodoPost('/licenses/activate', { license_key: key, name: device }).then(function (r) {
      if (!r.ok || !r.data.id) {
        status.textContent = 'Ye key activate nahi ho payi. Key sahi se copy ki hai check karo — ya device limit (5) poori ho gayi hogi, kisi purane device se hata kar phir try karo.';
        return;
      }
      if (PRO_CONFIG.businessId && r.data.business_id && r.data.business_id !== PRO_CONFIG.businessId) {
        status.textContent = 'Ye key RukoCheck ke liye jaari nahi hui hai.';
        return;
      }
      var pid = r.data.product_id || r.data.productId;
      if (PRO_CONFIG.productId && pid && pid !== PRO_CONFIG.productId) {
        status.textContent = 'Ye key kisi aur product ki hai, RukoCheck Pro ki nahi.';
        return;
      }
      license = { key: key, instanceId: r.data.id, activatedAt: Date.now(), lastValidated: Date.now() };
      store('license', license);
      $('licenseKey').value = '';
      status.textContent = '★ Pro khul gaya is device par. Family dashboard, unlimited history, poster studio — sab ready hai!';
      renderProGates();
    }).catch(function () {
      status.textContent = 'Dodo Payments tak pahuncha nahi ja saka. Internet check karke phir try karo.';
    }).then(function () { btn.disabled = false; });
  });
  $('deactivateLicense').addEventListener('click', function () {
    if (!license) return;
    var old = license;
    license = null;
    try { localStorage.removeItem('rukocheck_license'); } catch (e) {}
    $('licenseStatus').textContent = 'Is device se Pro hat gaya. Ab ye key kisi aur device par activate kar sakte ho.';
    renderProGates();
    dodoPost('/licenses/deactivate',
      { license_key: old.key, license_key_instance_id: old.instanceId }).catch(function () {});
  });
  /* Validate at most once/day; offline grace 7 days (isPro). */
  (function validateLicense() {
    if (!license || !license.instanceId) return;
    if (Date.now() - (license.lastValidated || 0) <= 24 * 3600 * 1000) return;
    dodoPost('/licenses/validate',
      { license_key: license.key, license_key_instance_id: license.instanceId })
      .then(function (r) {
        if (r.ok && r.data.valid === false) {
          license = null;
          try { localStorage.removeItem('rukocheck_license'); } catch (e) {}
          $('licenseStatus').textContent = 'Pro subscription band/expire ho gaya lagta hai, isliye Pro suvidha band hai. Free wala sab kuch chalta rahega. Renew karke nayi key activate kar sakte ho.';
          renderProGates();
        } else if (r.ok) {
          license.lastValidated = Date.now();
          store('license', license);
          renderProGates();
        }
      }).catch(function () { /* offline: 7 din grace */ });
  })();

  /* ---------- ★ Family Dashboard (Pro, 6 member) ---------- */
  var familyMembers = load('family_members', []);
  function memberScore(m) {
    var healthDone = healthItems.filter(function (i) { return m.health && m.health[i.id]; }).length;
    return Math.round(healthDone / healthItems.length * 40) +
      (m.codeword ? 20 : 0) + Math.round((m.quiz || 0) / 10 * 40);
  }
  function saveFamily() { store('family_members', familyMembers); }
  function renderFamilyDash() {
    var wrap = $('famMembers');
    if (!wrap) return;
    if (!familyMembers.length) {
      wrap.innerHTML = '<p class="hint">Abhi koi member nahi joda. Upar naam likh kar pehla member jodo — Mummy se shuru karo.</p>';
      $('famCombined').textContent = '';
      return;
    }
    var total = familyMembers.reduce(function (sum, m) { return sum + memberScore(m); }, 0);
    $('famCombined').textContent = '🏠 Poori family ka mila hua score: ' +
      Math.round(total / familyMembers.length) + '/100 (' + familyMembers.length + ' member)';
    wrap.innerHTML = familyMembers.map(function (m, idx) {
      var health = healthItems.map(function (item) {
        return '<label><input type="checkbox" data-fam-health="' + idx + ':' + item.id + '"' +
          (m.health && m.health[item.id] ? ' checked' : '') + '> ' + esc(item.title) + '</label>';
      }).join('');
      return '<div class="member-card">' +
        '<div class="member-head">' +
          '<input data-fam-name="' + idx + '" value="' + esc(m.name) + '" aria-label="Member ka naam">' +
          '<input data-fam-relation="' + idx + '" value="' + esc(m.relation) + '" aria-label="Rishta">' +
          '<span class="member-score">' + memberScore(m) + '/100</span>' +
          '<button type="button" class="btn small" data-fam-del="' + idx + '">Hatao</button>' +
        '</div>' +
        '<div class="member-health">' + health + '</div>' +
        '<div class="member-row">' +
          '<label><input type="checkbox" data-fam-code="' + idx + '"' + (m.codeword ? ' checked' : '') +
            ' style="width:22px;height:22px;accent-color:var(--brand-2)"> Family code word pata hai</label>' +
          '<label>Practice best score <input type="number" min="0" max="10" data-fam-quiz="' + idx +
            '" value="' + (m.quiz || 0) + '"> /10</label>' +
        '</div></div>';
    }).join('');
  }
  $('famAdd').addEventListener('click', function () {
    if (!isPro()) { requirePro('Family Dashboard'); return; }
    var name = $('famName').value.trim();
    if (!name) { $('famDashStatus').textContent = 'Pehle member ka naam likho.'; return; }
    if (familyMembers.length >= 6) {
      $('famDashStatus').textContent = '6 member ho gaye — Pro me 6 tak hi jod sakte ho. Kisi ko hata kar naya jodo.';
      return;
    }
    familyMembers.push({ name: name, relation: $('famRelation').value, health: {}, codeword: false, quiz: 0 });
    saveFamily();
    $('famName').value = '';
    $('famDashStatus').textContent = '✅ ' + name + ' jud gaya/gayi. Neeche unka health check tick karte jao.';
    renderFamilyDash();
  });
  $('famMembers').addEventListener('change', function (ev) {
    var t = ev.target;
    function idxOf(attr) { return parseInt(t.getAttribute(attr), 10); }
    if (t.hasAttribute('data-fam-health')) {
      var parts = t.getAttribute('data-fam-health').split(':');
      var m1 = familyMembers[parseInt(parts[0], 10)];
      if (m1) { m1.health = m1.health || {}; m1.health[parts[1]] = t.checked; }
    } else if (t.hasAttribute('data-fam-code')) {
      var m2 = familyMembers[idxOf('data-fam-code')];
      if (m2) m2.codeword = t.checked;
    } else if (t.hasAttribute('data-fam-quiz')) {
      var m3 = familyMembers[idxOf('data-fam-quiz')];
      if (m3) m3.quiz = Math.max(0, Math.min(10, parseInt(t.value, 10) || 0));
    } else if (t.hasAttribute('data-fam-name')) {
      var m4 = familyMembers[idxOf('data-fam-name')];
      if (m4 && t.value.trim()) m4.name = t.value.trim();
    } else if (t.hasAttribute('data-fam-relation')) {
      var m5 = familyMembers[idxOf('data-fam-relation')];
      if (m5 && t.value.trim()) m5.relation = t.value.trim();
    } else { return; }
    saveFamily();
    renderFamilyDash();
  });
  $('famMembers').addEventListener('click', function (ev) {
    var btn = ev.target.closest('button[data-fam-del]');
    if (!btn) return;
    var removed = familyMembers.splice(parseInt(btn.getAttribute('data-fam-del'), 10), 1)[0];
    saveFamily();
    $('famDashStatus').textContent = removed ? (removed.name + ' hata diya gaya.') : '';
    renderFamilyDash();
  });
  function familyReportText() {
    if (!familyMembers.length) return 'Abhi koi family member nahi joda hai.';
    var total = familyMembers.reduce(function (sum, m) { return sum + memberScore(m); }, 0);
    var lines = ['🛡️ Hamari Family Safety Report (RukoCheck Pro)',
      'Poori family ka score: ' + Math.round(total / familyMembers.length) + '/100', ''];
    familyMembers.forEach(function (m) {
      var hd = healthItems.filter(function (i) { return m.health && m.health[i.id]; }).length;
      lines.push('• ' + m.name + ' (' + m.relation + '): ' + memberScore(m) + '/100 — health ' +
        hd + '/6, code word ' + (m.codeword ? 'pata hai' : 'abhi nahi') + ', practice ' + (m.quiz || 0) + '/10');
    });
    lines.push('', 'Score badhao, scam se bacho: https://itspsr.github.io/rukocheck-india/#familyDash',
      'Ruko. Check karo. Phir pay karo.');
    return lines.join('\n');
  }
  $('famReportShare').addEventListener('click', function () {
    if (!isPro()) { requirePro('Family report'); return; }
    shareText(familyReportText());
  });
  $('famReportCopy').addEventListener('click', function () {
    if (!isPro()) { requirePro('Family report'); return; }
    copyText(familyReportText(), $('famReportCopy'));
  });

  /* ---------- ★ Dukaan Log (Pro) ---------- */
  var dkLog = load('dukaan_log', []);
  function renderDkLog() {
    var list = $('dkLogList');
    if (!list) return;
    if (!dkLog.length) {
      list.innerHTML = '<li class="hint">Abhi log khaali hai. Upar payment check karo, phir verdict yahan save karo.</li>';
      $('dkLogTotal').textContent = '';
      return;
    }
    var shak = dkLog.filter(function (e) { return e.level !== 'green'; });
    var shakAmount = shak.reduce(function (sum, e) { return sum + (e.said || 0); }, 0);
    $('dkLogTotal').textContent = '📒 Kul ' + dkLog.length + ' case • shak wale ' + shak.length +
      ' case' + (shakAmount ? ' • ₹' + shakAmount.toLocaleString('en-IN') + ' ki rakam shak ke ghere me aayi' : '');
    var icons = { red: '🔴', yellow: '🟡', green: '🟢' };
    list.innerHTML = dkLog.map(function (e, i) {
      var d = new Date(e.when);
      return '<li><span>' + (icons[e.level] || '🟡') + ' <strong>' + esc(e.title) + '</strong>' +
        (e.said != null ? ' • bola ₹' + esc(e.said) : '') +
        (e.shown != null ? ' • screenshot ₹' + esc(e.shown) : '') +
        '<br><small>' + esc(isNaN(d) ? e.when : d.toLocaleString('en-IN')) +
        (e.note ? ' • ' + esc(e.note) : '') + '</small></span>' +
        '<button type="button" class="btn small" data-dk-del="' + i + '">Hatao</button></li>';
    }).join('');
  }
  $('dkLogSave').addEventListener('click', function () {
    if (!isPro()) { requirePro('Dukaan Log'); return; }
    if (!lastDkVerdict) {
      $('dkLogTotal').textContent = 'Pehle upar "Payment check karo" dabao, phir verdict save hoga.';
      return;
    }
    var entry = { level: lastDkVerdict.level, title: lastDkVerdict.title,
      said: lastDkVerdict.said, shown: lastDkVerdict.shown,
      note: $('dkNote').value.trim(), when: new Date().toISOString() };
    dkLog.unshift(entry);
    dkLog = dkLog.slice(0, 500);
    store('dukaan_log', dkLog);
    $('dkNote').value = '';
    renderDkLog();
  });
  $('dkLogList').addEventListener('click', function (ev) {
    var btn = ev.target.closest('button[data-dk-del]');
    if (!btn) return;
    dkLog.splice(parseInt(btn.getAttribute('data-dk-del'), 10), 1);
    store('dukaan_log', dkLog);
    renderDkLog();
  });
  $('dkLogExport').addEventListener('click', function () {
    if (!isPro()) { requirePro('Dukaan Log export'); return; }
    if (!dkLog.length) { $('dkLogTotal').textContent = 'Log khaali hai — pehle kuch case save karo.'; return; }
    var icons = { red: '🔴 FAKE/SHAK', yellow: '🟡 SHAK', green: '🟢 PAKKA' };
    var lines = ['RukoCheck Dukaan Log (Pro)', 'Banaya gaya: ' + new Date().toLocaleString('en-IN'), ''];
    dkLog.forEach(function (e, i) {
      var d = new Date(e.when);
      lines.push((i + 1) + '. ' + (icons[e.level] || e.level) + ' — ' + e.title +
        (e.said != null ? ' • bola ₹' + e.said : '') +
        (e.shown != null ? ' • screenshot ₹' + e.shown : '') +
        ' • ' + (isNaN(d) ? e.when : d.toLocaleString('en-IN')) +
        (e.note ? ' • ' + e.note : ''));
    });
    downloadText('rukocheck-dukaan-log.txt', lines.join('\n'));
  });

  /* ---------- ★ Complaint PDF pack (Pro) ---------- */
  $('complaintPackBtn').addEventListener('click', function () {
    if (!isPro()) { requirePro('Complaint PDF pack'); return; }
    var draft = buildDraft();
    var evidence = [
      'Chat / SMS ke screenshot (fraud wale number ke saath)',
      'Call log ka screenshot (number + samay dikhe)',
      'Payment screenshot + Transaction ID (UTR)',
      'Bank statement me woh transaction',
      'Fraud wale ka number / UPI ID / link — kuch delete mat karo',
      '1930 call ka samay aur bank ko suchna dene ka samay note karo'
    ];
    printHtml('Cyber Fraud Complaint Pack',
      '<h2>Complaint draft</h2><p style="white-space:pre-wrap">' + esc(draft) + '</p>' +
      '<h2>Evidence checklist (tick karte jao)</h2><ul>' +
      evidence.map(function (e) { return '<li>☐ ' + esc(e) + '</li>'; }).join('') + '</ul>' +
      '<h2>Yaad rakho</h2><p>Pehle <b>1930</b> par call, phir bank ko suchna, phir <b>cybercrime.gov.in</b> par complaint. ' +
      'Ye pack sirf kagaz taiyaar karta hai — complaint submit tum khud official site par karoge.</p>');
  });

  /* ---------- Cyber Samasya Samadhan (FREE, v0.6.0) ----------
     31 aam cyber samasya: sawal, jawab, hal (steps), todo checklist.
     Todo tick sirf is phone me (rukocheck_samadhan_todo). Ye hissa
     kabhi Pro-lock nahi hoga — suraksha sabke liye free hai. */
  var SAM_CATS = [
    ['all', 'Sab'],
    ['upi', '💳 UPI / Payment'],
    ['otp', '🏦 OTP / KYC / Bank'],
    ['arrest', '🚔 Digital Arrest / Police'],
    ['job', '💼 Naukri / Investment / Loan'],
    ['social', '💬 WhatsApp / Social'],
    ['phone', '📱 Phone / SIM'],
    ['shop', '🛒 Shopping / Delivery'],
    ['paisa', '🆘 Paisa gaya to']
  ];
  var SAM_ISSUES = [
    /* ----- UPI / Payment ----- */
    { id: 'qr-paisa', cat: 'upi',
      q: 'QR scan karne se paisa milta hai kya? Koi QR bhej kar bol raha hai scan karo, paisa aa jayega.',
      a: 'Nahi. QR scan + PIN daalna matlab paisa BHEJNA, paana nahi. Paisa paane ke liye na QR scan lagta hai, na PIN. Jo QR bhej kar "refund / inaam milega" bole, woh fraud hai.',
      s: ['QR scan mat karo, PIN to bilkul mat daalo.', 'Bhejnewale ko block karo aur chat ka screenshot rakho.', 'Agar PIN daal diya hai aur paisa kat gaya hai to turant 1930 par call karo aur bank ko batao.'],
      t: ['QR scan nahi kiya / PIN nahi daala', 'Number block kiya', 'Family ko ye baat batayi: paisa paane me PIN nahi lagta'] },
    { id: 'galat-upi', cat: 'upi',
      q: 'Galat UPI ID / galat number par paisa bhej diya. Wapas milega kya?',
      a: 'Guarantee koi nahi de sakta, lekin turant kadam uthane se mauka banta hai. Paisa receiver ke account me ja chuka hota hai — bank use bina receiver ki marzi ya official process ke seedha wapas nahi kaat sakta.',
      s: ['Usi UPI app me transaction kholo aur "Report / Raise dispute / Help" se shikayat darj karo, Transaction ID (UTR) note karo.', 'Apne bank ko official number (card ke peeche wala) par call karke galat transfer ki suchna do aur reference number lo.', 'Receiver ko politely message karke wapas bhejne ki request karo — dhamki ya gaali se kaam bigadta hai.', 'Agar receiver mana kare ya jawab na de, to cybercrime.gov.in par complaint karo aur bank me likhit shikayat do.'],
      t: ['Transaction ID (UTR) note kiya', 'UPI app me dispute darj kiya', 'Bank ko call karke reference number liya', 'Receiver ko wapas bhejne ki request bheji'] },
    { id: 'collect-request', cat: 'upi',
      q: 'UPI par "collect request" aayi hai, PIN daalne ko bol raha hai. Kya karu?',
      a: 'Collect request accept karke PIN daalna matlab paisa bhejna. Anjaan collect request hamesha reject karo — chahe woh "refund", "cashback" ya "verification" ke naam par ho.',
      s: ['Request ko Decline/Reject karo, PIN mat daalo.', 'Bhejnewale ka naam/UPI ID screenshot me rakho, phir block karo.', 'Ghar walo ko batao: paisa paane ke liye kabhi PIN nahi daalte.'],
      t: ['Collect request reject ki', 'Bhejnewale ko block kiya', 'Screenshot surakshit rakha'] },
    { id: 'fake-screenshot', cat: 'upi',
      q: 'Dukaan par customer ne payment ka screenshot dikhaya, lekin paisa account me nahi aaya.',
      a: 'Screenshot nakli ho sakta hai — fake payment app se bilkul asli jaisa screenshot ban jata hai. Asli saboot sirf tumhare bank/UPI app me paisa dikhna ya soundbox ka bajna hai.',
      s: ['Saaman dene se pehle apne UPI app/bank me paisa aaya hai ya nahi, khud check karo.', 'Soundbox hai to uski awaaz suno; SMS aaya hai to bank ke official sender se hai ya nahi dekho.', 'Paisa na dikhe to politely bolo: "Bhaiya, paisa abhi aaya nahi dikha, ek baar dobara bhej dijiye ya cash de dijiye."', 'Upar wale Dukaan fake-payment check se verdict bhi le sakte ho.'],
      t: ['Apne app me paisa check kiya', 'Soundbox / bank SMS se confirm kiya', 'Bina confirm kiye saaman nahi diya'] },
    { id: 'refund-scam', cat: 'upi',
      q: 'Refund ke naam par link / QR / OTP maanga ja raha hai. Refund aise milta hai kya?',
      a: 'Nahi. Asli refund apne aap usi account/card me wapas aata hai jahan se paisa gaya tha. Refund ke liye na link khulta hai, na QR scan hota hai, na OTP/CVV lagta hai.',
      s: ['Link mat kholo, QR scan mat karo, OTP/CVV mat do.', 'Refund ki sthiti sirf usi app/website me dekho jahan se kharida tha.', 'Shak ho to company ke official number par khud call karo — message me diye number par nahi.'],
      t: ['Link/QR/OTP nahi diya', 'App ke andar refund status check kiya', 'Number block + report kiya'] },
    /* ----- OTP / KYC / Bank ----- */
    { id: 'bank-otp', cat: 'otp',
      q: 'Bank se call aaya, OTP maang raha hai. De du kya?',
      a: 'Bilkul nahi. Bank, police, RBI, company — koi bhi asli adhikari OTP, PIN, CVV ya password nahi maangta. OTP dete hi paisa nikal sakta hai, aur bank bhi aise case me paisa wapas karne se mana kar sakta hai.',
      s: ['Call turant kaat do. Kuch mat batao.', 'Shak hai to card ke peeche likhe official number par khud call karke pucho.', 'Number ko Chakshu (sancharsaathi.gov.in) par report karo taaki woh band ho sake.'],
      t: ['OTP/PIN nahi diya', 'Call kaat di', 'Number report/block kiya'] },
    { id: 'kyc-sms', cat: 'otp',
      q: 'SMS aaya hai: "KYC update karo warna account band ho jayega" aur link diya hai.',
      a: 'Ye classic fraud hai. Bank KYC ke liye SMS me link bhej kar OTP nahi maangta. Darr aur jaldi dikhana hi jaal hai.',
      s: ['Link mat kholo. Message ko upar wale checker me paste karke check karo.', 'KYC ki chinta hai to bank ki branch jao ya official app khud kholo — link se nahi.', 'SMS ka screenshot rakho, number Chakshu par report karo.'],
      t: ['Link nahi khola', 'Checker me message check kiya', 'Bank app/branch se khud confirm kiya'] },
    { id: 'card-block-call', cat: 'otp',
      q: 'Call aaya: "Aapka card block ho jayega, card number aur CVV batao."',
      a: 'Fraud hai. Card number + CVV + OTP milte hi online kharidari ho jati hai. Bank card band karne ki dhamki dekar ye sab kabhi nahi maangta.',
      s: ['Call kaat do, card ki koi jaankari mat do.', 'Agar kuch bata diya hai to turant bank ke official number par call karke card block karwao.', 'Bank app me card ke online transaction band (off) karke rakho, jab zarurat ho tabhi on karo.'],
      t: ['Card number/CVV nahi diya', 'Bank app me online transaction setting check ki', 'Number block/report kiya'] },
    { id: 'anydesk', cat: 'otp',
      q: 'Kisi ne AnyDesk / screen-sharing app install karwaya aur phone dekh raha tha. Ab kya karu?',
      a: 'Screen-share app se fraud wala tumhari screen dekh kar OTP aur PIN padh leta hai. Turant app hatao aur bank ko batao — ye sabse urgent wala case hai.',
      s: ['Call kaato, AnyDesk/screen-share app turant uninstall karo.', 'Bank ke official number par call karke batao ki screen-share hua tha; zarurat ho to account/card kuch samay ke liye freeze karwao.', 'Dusre surakshit phone se bank/UPI/email ke password badlo.', 'Paisa kata hai to 1930 par call karo aur cybercrime.gov.in par complaint karo.'],
      t: ['Screen-share app uninstall kiya', 'Bank ko suchna di', 'Password badle', '1930 / cybercrime par report kiya (paisa kata ho to)'] },
    /* ----- Digital Arrest / Police ----- */
    { id: 'digital-arrest', cat: 'arrest',
      q: 'Police/CBI bol kar video call aaya, "digital arrest" bol raha hai aur paisa maang raha hai.',
      a: 'Digital arrest naam ki koi cheez kanoon me hai hi nahi. Asli police video call par arrest nahi karti, paisa transfer nahi karwati, aur "kisi ko mat batao" nahi kehti. Ye sabse bada fraud hai — call kaatna hi hal hai.',
      s: ['Call turant kaat do. Daro mat, paisa bilkul mat bhejo.', 'Ghar wale ya dost ko turant batao — akele mat raho, yahi unka jaal hai.', 'Number aur screenshot ke saath 1930 / cybercrime.gov.in par report karo.', 'Paisa bhej diya hai to pehle 1930, phir bank — ek minute bhi barbaad mat karo.'],
      t: ['Call kaat di, paisa nahi bheja', 'Family/dost ko bataya', 'Number report kiya'] },
    { id: 'parcel-drugs', cat: 'arrest',
      q: 'Call aaya ki mere parcel me drugs / galat saaman mila hai, paisa do warna case hoga.',
      a: 'Ye bhi wahi digital-arrest wala jaal hai. Customs/courier/police phone par paisa maang kar case khatm nahi karte. Asli suchna likhit me aati hai, dhamki bhari call par nahi.',
      s: ['Call kaat do, apni personal jaankari (Aadhaar, account) mat do.', 'Sach me parcel ki chinta hai to courier company ke official number par khud call karo.', 'Number Chakshu par report karo; paisa gaya ho to 1930.'],
      t: ['Paisa/jaankari nahi di', 'Call kaat di', 'Number report kiya'] },
    { id: 'court-notice', cat: 'arrest',
      q: 'WhatsApp par court notice / challan / FIR ki photo aayi hai. Sach hai kya?',
      a: 'WhatsApp par bheja gaya "notice" aksar nakli hota hai, khaas kar jab saath me paisa bharne ka link/QR ho. Asli challan/notice official website par khud check hota hai.',
      s: ['Photo ke saath aaya link/QR mat kholo, paisa mat bharo.', 'Challan hai to parivahan.gov.in par khud jaakar check karo; court ka mamla hai to nazdeeki thane/court se confirm karo.', 'Bhejnewale ko block karke report karo.'],
      t: ['Link/QR se paisa nahi bhara', 'Official website par khud check kiya', 'Number block/report kiya'] },
    /* ----- Naukri / Investment / Loan ----- */
    { id: 'job-deposit', cat: 'job',
      q: 'Work-from-home job ke liye pehle registration/training ke naam par paisa maang rahe hain.',
      a: 'Asli naukri me company tumhe paisa deti hai, tumse pehle paisa nahi leti. Deposit, registration fee, laptop charge — ye sab fraud ke naam hain.',
      s: ['Paisa mat bhejo, chahe amount chhota hi kyu na ho.', 'Company ka naam Google par "company name + fraud/review" likh kar check karo.', 'Offer letter me company ka official email/domain hai ya Gmail — ye dekho.', 'Paisa de diya hai to 1930 + cybercrime.gov.in par complaint karo.'],
      t: ['Deposit nahi bheja', 'Company ki jaanch ki', 'Chat screenshot rakha'] },
    { id: 'trading-group', cat: 'job',
      q: 'Telegram/WhatsApp group me trading tips se roz profit ke screenshot dikh rahe hain. Paisa lagau?',
      a: 'Screenshot nakli hote hain aur shuru me chhota profit dikha kar bada paisa phasaya jata hai. Guaranteed profit ka waada hi fraud ki pehchan hai. SEBI-registered advisor ke bina kisi ko paisa mat do.',
      s: ['Group ke diye app/link par paisa mat lagao — woh app hi nakli hota hai.', 'Upar wale Return Calculator se waada kiya gaya return check karo, sach dikh jayega.', 'Paisa phas gaya hai to aur paisa "nikalne ke charge" ke naam par bilkul mat do; 1930 par report karo.'],
      t: ['Group ke app me paisa nahi lagaya', 'Return calculator se check kiya', 'Group chhoda / report kiya'] },
    { id: 'loan-blackmail', cat: 'job',
      q: 'Loan app wala photo/contact list se blackmail kar raha hai. Kya karu?',
      a: 'Paisa dene se blackmail rukta nahi, badhta hai. Ye apradh hai aur iski report hoti hai. Ghabrao mat — kadam uthao, chup rehna hi unki taakat hai.',
      s: ['Aur paisa bilkul mat do. Chat/call ke screenshot surakshit rakho, kuch delete mat karo.', 'App uninstall karo aur phone settings me uski permissions (contacts, photos) band karo.', '1930 par call karo aur cybercrime.gov.in par complaint karo — blackmail ki report gambhirta se li jati hai.', 'Parivar/dosto ko pehle hi bata do ki aisi call/message aa sakte hain, taaki woh darein nahi.'],
      t: ['Aur paisa nahi diya', 'Screenshot surakshit rakhe', 'App uninstall + permissions band', '1930 / cybercrime par complaint ki'] },
    { id: 'paisa-double', cat: 'job',
      q: 'Scheme hai: paisa double / mahine me 30% return guaranteed. Sach ho sakta hai?',
      a: 'Nahi. Bank FD me saal ka lagbhag 7% aur share bazaar me lambe samay me lagbhag 12% ke aas-paas return hota hai. Isse zyada "guaranteed" waada matlab fraud — paisa doobna tay hai.',
      s: ['Upar wale Return Calculator me rakam aur waada daal kar saal ka return dekho.', 'Company RBI Sachet (sachet.rbi.org.in) par registered hai ya nahi, check karo.', 'Paisa laga diya hai to aur mat lagao; 1930 par report karo.'],
      t: ['Calculator se return check kiya', 'RBI Sachet par company check ki', 'Paisa nahi lagaya / aur nahi lagaya'] },
    /* ----- WhatsApp / Social ----- */
    { id: 'dost-paisa', cat: 'social',
      q: 'Dost/rishtedaar ke naam se message aaya: "Emergency hai, turant paisa bhejo."',
      a: 'Photo aur naam copy karke nakli account banta hai, aur AI se awaaz bhi nakli ban sakti hai. Paisa bhejne se pehle asli insaan se dusre raaste se confirm karna hi hal hai.',
      s: ['Usi chat par bharosa mat karo — dost ke purane number par khud call karo.', 'Family code word tay hai to woh pucho; nahi hai to aaj hi tay karo (upar code word section hai).', 'Confirm hue bina ek rupya mat bhejo, chahe kitni bhi jaldi machayi jaye.'],
      t: ['Purane number par call karke confirm kiya', 'Code word pucha / tay kiya', 'Bina confirm paisa nahi bheja'] },
    { id: 'whatsapp-hijack', cat: 'social',
      q: 'Koi WhatsApp par 6-digit code maang raha hai / mera WhatsApp kisi aur ke paas chala gaya.',
      a: 'Woh 6-digit code tumhare WhatsApp ki chaabi hai — dete hi account uska ho jata hai, phir woh tumhare naam se sabse paisa maangta hai. Code kisi ko mat do, dost ko bhi nahi.',
      s: ['Code mat do. Maangnewala dost ke naam par ho tab bhi nahi.', 'Account chala gaya hai to WhatsApp dobara install karke apne number se login karo — naya code aate hi purana session band ho jata hai.', 'Settings → Account → Two-step verification me PIN lagao, aur Linked Devices me anjaan device hatao.', 'Contacts ko bata do ki tumhare naam se paisa maanga jaye to pehle call karke confirm karein.'],
      t: ['6-digit code nahi diya', 'Two-step PIN lagaya', 'Linked Devices check kiye'] },
    { id: 'fake-customer-care', cat: 'social',
      q: 'Google par customer care number mila, call kiya to woh OTP/app install bol raha hai.',
      a: 'Google par dikhne wale bahut se "customer care" number fraud walo ke hote hain. Asli company OTP nahi maangti aur screen-share app install nahi karwati.',
      s: ['Call kaat do. Number sirf company ki official website/app se lo — search result se nahi.', 'Bank ka number hamesha card ke peeche wala use karo.', 'Upar "Official raaste" section me asli number/website diye hain, wahi use karo.'],
      t: ['Call kaat di', 'Official website/app se number liya', 'OTP/app install nahi kiya'] },
    { id: 'social-hack', cat: 'social',
      q: 'Mera Instagram/Facebook hack ho gaya hai. Wapas kaise milega?',
      a: 'Account wapas mil sakta hai agar email/mobile tumhare paas hai. Der karne se hack wala email badal deta hai, isliye turant kadam uthao.',
      s: ['Login page par "Forgot password" se apne email/mobile par reset link mangao.', 'Email bhi hack hai to pehle email ka password badlo aur 2-step verification lagao.', 'Account milte hi password badlo, two-factor authentication on karo, aur "logged-in devices" me anjaan session band karo.', 'Dosto ko bata do ki tumhare account se paisa/link aaye to woh tum nahi ho.'],
      t: ['Password reset kiya', 'Two-factor authentication on kiya', 'Anjaan devices logout kiye', 'Dosto ko suchna di'] },
    /* ----- Phone / SIM ----- */
    { id: 'call-forwarding', cat: 'phone',
      q: 'Kisi ne *21* ya koi code dial karwaya. Kya hua hoga?',
      a: 'Aise code se tumhari calls (aur OTP wali calls) fraud wale ke number par forward ho sakti hain. Turant forwarding band karo.',
      s: ['Phone me ##002# dial karke saari call forwarding band karo.', 'Upar wale Hijack check se apni sthiti confirm karo.', 'Bank/UPI password badlo aur kuch din account par nazar rakho.', 'Number Chakshu par report karo.'],
      t: ['##002# dial karke forwarding band ki', 'Hijack check kiya', 'Password badle'] },
    { id: 'sim-band', cat: 'phone',
      q: 'Call/SMS aaya: "SIM band ho jayega, KYC ke liye link kholo / code batao."',
      a: 'SIM band ki dhamki dekar link khulwana ya code lena fraud hai. Telecom company aise link se KYC nahi karti.',
      s: ['Link mat kholo, koi code mat batao.', 'Chinta hai to apne operator ke official number/app se khud check karo.', 'sancharsaathi.gov.in par apne naam ke SIM bhi check kar lo — anjaan SIM dikhe to report karo.'],
      t: ['Link/code nahi diya', 'Operator app se khud check kiya', 'Naam par SIM check kiye'] },
    { id: 'unknown-apk', cat: 'phone',
      q: 'WhatsApp/SMS se APK file aayi, install kar li. Ab kya karu?',
      a: 'Anjaan APK matlab phone me chor ko ghusana — woh SMS/OTP padh sakta hai aur paisa nikal sakta hai. Turant hatao aur bank ko batao.',
      s: ['Woh app turant uninstall karo; Settings → Apps me anjaan app aur Accessibility permission check karo.', 'Bank ke official number par call karke suchna do; paisa kata ho to 1930.', 'Bank/UPI/email password dusre surakshit device se badlo.', 'Banking usi phone se karte ho aur shak zyada hai to data backup lekar factory reset sabse surakshit hai.'],
      t: ['APK app uninstall kiya', 'Accessibility permission check ki', 'Bank ko suchna di / password badle'] },
    { id: 'virus-popup', cat: 'phone',
      q: 'Phone par "Virus mil gaya! Turant ye app download karo / call karo" wala popup aata hai.',
      a: 'Ye nakli darr hai. Browser popup se phone scan nahi hota, aur woh app/call hi asal fraud hai. Asli suraksha ke liye koi alag "antivirus" kharidne ki zarurat nahi padti aise popup se.',
      s: ['Popup band karo, us par diye number par call mat karo, app mat lagao.', 'Browser ki history/site data saaf karo, popup band ho jayega.', 'Play Store ke bahar se koi app install mat karo.'],
      t: ['Popup wala app/call nahi kiya', 'Browser data saaf kiya', 'Anjaan app check kiye'] },
    /* ----- Shopping / Delivery ----- */
    { id: 'cod-parcel', cat: 'shop',
      q: 'COD parcel aaya hai jo maine order hi nahi kiya. Paisa de du?',
      a: 'Nahi. Bina order ka COD parcel ek aam fraud hai — paisa dekar khaali/sasta saaman milta hai aur refund ka koi raasta nahi hota.',
      s: ['Parcel lene se mana kar do, delivery wale ko politely wapas bhej do.', 'Ghar walo ko batao: bina confirm kiye COD ka paisa na dein.', 'Baar-baar aaye to courier company ke official number par shikayat karo.'],
      t: ['Parcel refuse kiya', 'Paisa nahi diya', 'Family ko bataya'] },
    { id: 'delivery-charge-link', cat: 'shop',
      q: 'Delivery ke liye chhota sa charge bharne ka link aaya hai (₹5 / ₹25).',
      a: 'Chhoti rakam ka link sabse khatarnak hota hai — link khulte hi card/UPI ki jaankari chori hokar bada paisa nikalta hai. Courier company aise link se charge nahi leti.',
      s: ['Link mat kholo, card/UPI jaankari mat bharo.', 'Parcel ki sthiti sirf usi app/website me dekho jahan se order kiya tha.', 'Message ko checker me daal kar check karo, phir number report karo.'],
      t: ['Link nahi khola', 'App me order status check kiya', 'Number report/block kiya'] },
    { id: 'sasta-iphone', cat: 'shop',
      q: 'Instagram/WhatsApp par bahut sasta iPhone/phone ka ad hai, pehle paisa maang raha hai.',
      a: 'Bazaar se aadhi keemat + pehle paisa = fraud. Paisa jaate hi seller gayab ho jata hai, aur social media ad par koi suraksha nahi milti.',
      s: ['Pehle paisa bilkul mat bhejo. COD bhi ho to parcel khol kar check karne ki shart rakho.', 'Seller ki profile kitni purani hai, asli reviews hain ya nahi — ye dekho.', 'Badi kharid sirf bharosemand website/dukaan se karo jahan bill aur return mile.'],
      t: ['Advance paisa nahi bheja', 'Seller ki jaanch ki', 'Ad report kiya'] },
    /* ----- Paisa gaya to ----- */
    { id: 'pehla-ghanta', cat: 'paisa',
      q: 'Paisa chala gaya hai. Pehle 1 ghante me kya-kya karu?',
      a: 'Pehla ghanta sabse keemti hai — jitni jaldi report, paisa rukne ka mauka utna zyada. Ghabrahat me samay barbaad mat karo, ye kram apnao. Wapas milne ki guarantee koi nahi de sakta, lekin der karne se mauka khatm ho jata hai.',
      s: ['Turant 1930 par call karo — rakam, samay, kisko gaya (UPI/account), Transaction ID batao.', 'Phir bank ke official number (card ke peeche) par call karke transaction freeze/dispute ki suchna do, reference number lo.', 'Screenshot, chat, call log — sab surakshit rakho, kuch delete mat karo.', 'cybercrime.gov.in par online complaint darj karo aur complaint number note karo.'],
      t: ['1930 par call kiya', 'Bank ko suchna + reference number liya', 'Saboot (screenshot/chat) surakshit rakhe', 'cybercrime.gov.in par complaint ki'] },
    { id: '1930-vs-chakshu', cat: 'paisa',
      q: '1930 aur Chakshu me kya farq hai? Kahan report karu?',
      a: 'Paisa gaya hai to 1930 (turant call) + cybercrime.gov.in (complaint). Paisa nahi gaya, sirf fraud call/message aaya hai to Chakshu (sancharsaathi.gov.in) par number report karo — woh number band ho sakta hai aur dusre bach sakte hain.',
      s: ['Paisa gaya → pehle 1930 call, phir bank, phir cybercrime.gov.in complaint.', 'Paisa nahi gaya → Chakshu par number/link report karo.', 'Dono hi haal me screenshot aur number surakshit rakho.'],
      t: ['Sahi jagah report kiya', 'Screenshot/number rakha', 'Family ko farq samjhaya'] },
    { id: 'bank-dispute', cat: 'paisa',
      q: 'Bank paisa wapas karne se mana kar raha hai. Aage kya raasta hai?',
      a: 'Bank ka mana karna aakhri baat nahi hai. Likhit shikayat aur uske baad RBI Banking Ombudsman ka raasta hai — khaas kar jab tumne OTP/PIN share nahi kiya tha aur turant suchna di thi.',
      s: ['Bank me likhit/email shikayat do aur acknowledgment/reference number lo.', '30 din me hal na mile ya jawab se santusht na ho to RBI Ombudsman (cms.rbi.org.in) par online shikayat karo.', 'Saare kagaz rakho: 1930 call ka samay, bank reference, complaint number, statement.', 'Sach ye bhi hai: OTP/PIN khud share kiya ho to paisa milna mushkil ho jata hai — phir bhi shikayat ka haq hai, koshish zaroor karo.'],
      t: ['Bank me likhit shikayat + reference liya', 'Saare kagaz ek jagah rakhe', '30 din baad RBI Ombudsman ka raasta note kiya'] },
    { id: 'complaint-draft', cat: 'paisa',
      q: 'Complaint likhni hai, kya-kya likhu? Samajh nahi aa raha.',
      a: 'Complaint me 5 cheezein saaf honi chahiye: kab hua, kitna paisa gaya, kisko gaya, Transaction ID, aur kya hua tha. Neeche Emergency section me draft banane ka tool hai — bharte hi taiyaar draft mil jayega.',
      s: ['Neeche Emergency section me jaakar jaankari bharo aur draft banao.', 'Draft ko cybercrime.gov.in ki complaint me use karo; submit tum khud official site par karoge.', 'Complaint number aur 1930/bank reference ek jagah note karke rakho.'],
      t: ['Draft banaya', 'cybercrime.gov.in par complaint submit ki', 'Complaint number note kiya'] }
  ];
  var samTodo = load('samadhan_todo', {});
  var samCat = 'all';
  var samOpen = {};
  function samCatLabel(key) {
    for (var i = 0; i < SAM_CATS.length; i++) if (SAM_CATS[i][0] === key) return SAM_CATS[i][1];
    return key;
  }
  function samDoneCount(issue) {
    var done = samTodo[issue.id] || [];
    return done.filter(function (n) { return n >= 0 && n < issue.t.length; }).length;
  }
  function samProgress() {
    var total = 0, done = 0;
    SAM_ISSUES.forEach(function (it) { total += it.t.length; done += samDoneCount(it); });
    var bar = $('samProgressBar'), txt = $('samProgressText');
    if (bar) bar.style.width = (total ? Math.round(done * 100 / total) : 0) + '%';
    if (txt) txt.textContent = '✅ ' + done + '/' + total + ' todo pure' +
      (done === total && total ? ' — poori list complete, shabash! Family ko bhi karwao.' :
       done ? ' — badhiya, aise hi ek-ek karke pure karo.' :
       ' — koi samasya kholo aur uski todo list tick karte jao.');
  }
  function renderSamChips() {
    $('samChips').innerHTML = SAM_CATS.map(function (c) {
      var n = c[0] === 'all' ? SAM_ISSUES.length :
        SAM_ISSUES.filter(function (it) { return it.cat === c[0]; }).length;
      return '<button type="button" class="mode-chip' + (samCat === c[0] ? ' selected' : '') +
        '" data-samcat="' + c[0] + '" role="tab" aria-selected="' + (samCat === c[0]) + '">' +
        esc(c[1]) + ' <small>(' + n + ')</small></button>';
    }).join('');
  }
  function renderSamadhan() {
    var q = ($('samSearch').value || '').trim().toLowerCase();
    var list = SAM_ISSUES.filter(function (it) {
      if (samCat !== 'all' && it.cat !== samCat) return false;
      if (!q) return true;
      var hay = (it.q + ' ' + it.a + ' ' + samCatLabel(it.cat) + ' ' +
        it.s.join(' ') + ' ' + it.t.join(' ')).toLowerCase();
      return q.split(/\s+/).every(function (w) { return hay.indexOf(w) !== -1; });
    });
    $('samList').innerHTML = list.map(function (it) {
      var done = samDoneCount(it);
      var open = !!samOpen[it.id];
      var steps = it.s.map(function (st) { return '<li>' + esc(st) + '</li>'; }).join('');
      var todos = it.t.map(function (td, i) {
        var checked = (samTodo[it.id] || []).indexOf(i) !== -1;
        return '<label class="checkline compact sam-todo' + (checked ? ' done' : '') + '">' +
          '<input type="checkbox" data-samtodo="' + it.id + ':' + i + '"' + (checked ? ' checked' : '') + '> ' +
          '<span>' + esc(td) + '</span></label>';
      }).join('');
      return '<article class="sam-item' + (open ? ' open' : '') + '">' +
        '<button type="button" class="sam-head" data-samhead="' + it.id + '" aria-expanded="' + open + '">' +
          '<span class="sam-q"><small class="sam-cat">' + esc(samCatLabel(it.cat)) + '</small>' + esc(it.q) + '</span>' +
          '<span class="sam-meta"><span class="sam-count' + (done === it.t.length ? ' full' : '') + '">' +
            done + '/' + it.t.length + ' todo</span>' +
          '<span class="sam-chev" aria-hidden="true">▾</span></span>' +
        '</button>' +
        '<div class="sam-panel"' + (open ? '' : ' hidden') + '>' +
          '<p class="sam-a"><strong>Jawab:</strong> ' + esc(it.a) + '</p>' +
          '<h4 class="sam-h">Hal — step by step</h4>' +
          '<ol class="action-list sam-steps">' + steps + '</ol>' +
          '<h4 class="sam-h">Todo — tick karte jao</h4>' +
          '<div class="sam-todos">' + todos + '</div>' +
          '<button type="button" class="btn small sam-share" data-samshare="' + it.id + '">📤 Ye hal family ko bhejo</button>' +
        '</div></article>';
    }).join('');
    $('samEmpty').hidden = list.length > 0;
    renderSamChips();
    samProgress();
  }
  renderSamadhan();
  $('samSearch').addEventListener('input', renderSamadhan);
  $('samChips').addEventListener('click', function (ev) {
    var btn = ev.target.closest('button[data-samcat]');
    if (!btn) return;
    samCat = btn.getAttribute('data-samcat');
    renderSamadhan();
  });
  $('samList').addEventListener('click', function (ev) {
    var head = ev.target.closest('button[data-samhead]');
    if (head) {
      var id = head.getAttribute('data-samhead');
      samOpen[id] = !samOpen[id];
      renderSamadhan();
      return;
    }
    var share = ev.target.closest('button[data-samshare]');
    if (share) {
      var it = SAM_ISSUES.filter(function (x) { return x.id === share.getAttribute('data-samshare'); })[0];
      if (!it) return;
      shareText('🛡️ Cyber Samasya Samadhan (RukoCheck India)\n\nSawal: ' + it.q +
        '\n\nJawab: ' + it.a + '\n\nHal:\n' +
        it.s.map(function (st, i) { return (i + 1) + '. ' + st; }).join('\n') +
        '\n\nRuko. Check karo. Phir pay karo.\nhttps://itspsr.github.io/rukocheck-india/#samadhan');
    }
  });
  $('samList').addEventListener('change', function (ev) {
    var box = ev.target.closest('input[data-samtodo]');
    if (!box) return;
    var parts = box.getAttribute('data-samtodo').split(':');
    var id = parts[0], idx = parseInt(parts[1], 10);
    var done = samTodo[id] || [];
    if (box.checked) { if (done.indexOf(idx) === -1) done.push(idx); }
    else done = done.filter(function (n) { return n !== idx; });
    samTodo[id] = done;
    store('samadhan_todo', samTodo);
    renderSamadhan();
  });

  renderProGates();

  /* ---------- PWA service worker (http/https only) ---------- */
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(function () {});
  }
})();
