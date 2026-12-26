'use strict';
/* RukoCheck India v0.3.0 — UI logic. All checks run on-device.
   OCR (Tesseract.js) and QR decode (jsQR) are lazy-loaded from CDN
   only when the user uploads an image; images never leave the phone. */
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
    trust1: ['100% free', '100% free'],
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
    eyebrowReport: ['Meri report list', 'My report list'],
    reportTitle: ['Shak wale number / UPI yahan note karo', 'Note suspicious numbers / UPI here'],
    repAdd: ['List me jodo', 'Add to list'],
    eyebrowOfficial: ['Official raaste', 'Official routes'],
    officialTitle: ['Madad ke asli number aur website', 'Real helpline numbers and websites'],
    faqTitle: ['Aksar puche jaane wale sawal', 'Frequently asked questions'],
    emergencyTitle: ['Paisa chala gaya? Turant ye karo', 'Money gone? Do this immediately'],
    privacyTitle: ['Privacy aur sach', 'Privacy and the truth']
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

  /* ---------- Scam Alert Library ---------- */
  function renderAlerts(filter) {
    var q = (filter || '').trim().toLowerCase();
    var items = engine.DAILY_ALERTS.filter(function (a) {
      return !q || a.toLowerCase().indexOf(q) !== -1;
    });
    $('alertGrid').innerHTML = items.map(function (a) {
      return '<div class="alert-item"><p>' + esc(a) + '</p>' +
        '<button type="button" class="btn small" data-alert="' + esc(a) + '">Share karo</button></div>';
    }).join('');
    $('alertEmpty').hidden = items.length > 0;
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
  $('draftBtn').addEventListener('click', function () {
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

  /* ---------- PWA service worker (http/https only) ---------- */
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(function () {});
  }
})();
