'use strict';
/* RukoCheck India v0.2.0 — UI logic. All checks run on-device.
   OCR (Tesseract.js) and QR decode (jsQR) are lazy-loaded from CDN
   only when the user uploads an image; images never leave the phone. */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var engine = window.RukoCheck;
  var lastResult = null;
  var lastInput = '';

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

  /* ---------- Daily alert ---------- */
  var alertText = engine.dailyAlert(new Date());
  $('dailyAlert').textContent = alertText;
  $('shareAlertBtn').addEventListener('click', function () {
    shareText('📢 Aaj ka scam alert (RukoCheck India)\n' + alertText + '\nRuko. Check karo. Phir pay karo.');
  });

  function shareText(text) {
    if (navigator.share) {
      navigator.share({ text: text }).catch(function () {});
    } else {
      window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
    }
  }

  /* ---------- Senior mode ---------- */
  var seniorToggle = $('seniorToggle');
  function applySenior(on) {
    document.body.classList.toggle('senior', !!on);
    seniorToggle.checked = !!on;
    store('senior', !!on);
  }
  applySenior(load('senior', false));
  seniorToggle.addEventListener('change', function () { applySenior(seniorToggle.checked); });

  /* ---------- Checker ---------- */
  function runCheck() {
    lastInput = $('inputText').value;
    lastResult = engine.analyze(lastInput);
    renderResult(lastResult);
    if (lastResult.upi) renderQrPayload(lastResult.upi);
  }

  function renderResult(r) {
    var box = $('result');
    var icon = r.level === 'red' ? '🔴' : r.level === 'yellow' ? '🟡' : '🟢';
    var html = '<h3>' + icon + ' ' + esc(r.title) + '</h3>' +
      '<p>' + esc(r.summary) + '</p>';
    if (r.level !== 'green' || r.reasons.length) {
      html += '<p class="score">Risk score: ' + r.score + '/100</p>';
    }
    if (r.reasons.length) {
      html += '<p><strong>Wajah:</strong></p><ul>' +
        r.reasons.map(function (x) { return '<li>' + esc(x.text) + '</li>'; }).join('') + '</ul>';
    }
    if (r.actions.length) {
      html += '<p><strong>Ab kya karo:</strong></p><ul>' +
        r.actions.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
    }
    box.className = 'result ' + r.level;
    box.innerHTML = html;
    box.hidden = false;
    /* restart the reveal animation on every new result */
    box.classList.remove('show');
    void box.offsetWidth;
    box.classList.add('show');
    $('resultActions').hidden = false;
    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
    if (document.body.classList.contains('senior')) speakResult();
  }

  $('checkBtn').addEventListener('click', runCheck);
  document.querySelectorAll('[data-sample]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      $('inputText').value = btn.getAttribute('data-sample');
      runCheck();
    });
  });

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

  function copyText(text, btn) {
    function done() {
      if (!btn) return;
      /* swap only the label span so the button icon survives */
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
          var said = ev.results[0][0].transcript;
          $('inputText').value = said;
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
  codeWordDone.addEventListener('change', function () { store('codeword_done', codeWordDone.checked); });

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
  function renderHealth() {
    var done = healthItems.filter(function (i) { return healthState[i.id]; }).length;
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
  });
  renderHealth();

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
    out.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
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
