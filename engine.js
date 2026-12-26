/*
 * RukoCheck India — local scam-pattern rule engine.
 * Works in the browser (window.RukoCheck) and in Node (require).
 * No network calls. Never declares a person/number "pakka fraud";
 * it only reports pattern risk with reasons.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.RukoCheck = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var OFFICIAL_HOSTS = [
    'sbi.co.in', 'onlinesbi.sbi', 'hdfcbank.com', 'icicibank.com',
    'axisbank.com', 'kotak.com', 'pnbindia.in', 'bankofbaroda.in',
    'canarabank.com', 'unionbankofindia.co.in', 'idfcfirstbank.com',
    'yesbank.in', 'indusind.com', 'federalbank.co.in', 'rblbank.com',
    'aubank.in', 'bandhanbank.com', 'paytm.com', 'phonepe.com',
    'pay.google.com', 'bhimupi.org.in', 'npci.org.in', 'rbi.org.in',
    'gov.in', 'nic.in', 'irctc.co.in', 'amazon.in', 'amazon.com',
    'flipkart.com', 'myntra.com', 'meesho.com', 'zomato.com',
    'swiggy.in', 'whatsapp.com', 'google.com', 'microsoft.com',
    'apple.com', 'youtube.com', 'instagram.com', 'facebook.com',
    'jio.com', 'airtel.in', 'myvi.in', 'bsnl.co.in', 'uidai.gov.in',
    'cybercrime.gov.in', 'sancharsaathi.gov.in'
  ];

  var BRAND_TOKENS = [
    'sbi', 'hdfc', 'icici', 'axisbank', 'kotak', 'pnb', 'paytm',
    'phonepe', 'googlepay', 'gpay', 'bhim', 'irctc', 'amazon',
    'flipkart', 'uidai', 'aadhaar', 'aadhar', 'rbi', 'npci',
    'incometax', 'epfo', 'pmkisan', 'parivahan', 'echallan',
    'fastag', 'jio', 'airtel', 'bsnl', 'cybercrime', 'sancharsaathi'
  ];

  var SHORTENERS = [
    'bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'rb.gy', 'cutt.ly',
    'shorturl.at', 'is.gd', 'ow.ly', 'rebrand.ly', 's.id', 'v.gd',
    'tiny.cc', 'clck.ru', 'qps.ru'
  ];

  var SUSPICIOUS_TLDS = ['xyz', 'top', 'click', 'online', 'site', 'live', 'buzz', 'work', 'loan', 'win', 'icu', 'rest', 'quest', 'monster'];

  function normalize(text) {
    return String(text == null ? '' : text)
      .toLowerCase()
      .replace(/[‘’]/g, "'")
      .replace(/\s+/g, ' ')
      .trim();
  }

  function extractUrls(text) {
    var raw = String(text == null ? '' : text);
    var found = [];
    var seen = {};
    var re = /((?:https?:\/\/|www\.)[^\s<>"')\]]+|[a-z0-9][a-z0-9-]*\.[a-z]{2,}(?:\.[a-z]{2,})?(?:\/[^\s<>"')\]]*)?)/gi;
    var m;
    while ((m = re.exec(raw)) !== null) {
      var url = m[1].replace(/[.,;:!?]+$/, '');
      // Avoid matching plain amounts / decimals like 1.5 or file names we handle separately.
      if (/^\d+\.\d+$/.test(url)) continue;
      var key = url.toLowerCase();
      if (!seen[key]) { seen[key] = true; found.push(url); }
    }
    return found;
  }

  function hostOf(url) {
    var u = String(url).toLowerCase().trim();
    u = u.replace(/^https?:\/\//, '').replace(/^www\./, '');
    u = u.split(/[/?#]/)[0];
    u = u.split('@').pop(); // strip userinfo trick
    u = u.split(':')[0];
    return u;
  }

  function isOfficialHost(host) {
    host = String(host || '').toLowerCase();
    for (var i = 0; i < OFFICIAL_HOSTS.length; i++) {
      var o = OFFICIAL_HOSTS[i];
      if (host === o || host.endsWith('.' + o)) return true;
    }
    return false;
  }

  function parseUpiPayload(text) {
    var raw = String(text == null ? '' : text).trim();
    if (!/^upi:\/\//i.test(raw)) return null;
    var qIndex = raw.indexOf('?');
    var params = {};
    if (qIndex >= 0) {
      var pairs = raw.slice(qIndex + 1).split('&');
      for (var i = 0; i < pairs.length; i++) {
        var eq = pairs[i].indexOf('=');
        if (eq > 0) {
          var k = pairs[i].slice(0, eq).toLowerCase();
          var v = pairs[i].slice(eq + 1).replace(/\+/g, ' ');
          try { v = decodeURIComponent(v); } catch (e) { /* keep raw */ }
          params[k] = v;
        }
      }
    }
    var amount = null;
    if (params.am != null && params.am !== '') {
      var n = parseFloat(params.am);
      if (!isNaN(n)) amount = n;
    }
    return {
      isUpi: true,
      payeeAddress: params.pa || '',
      payeeName: params.pn || '',
      amount: amount,
      currency: params.cu || 'INR',
      note: params.tn || '',
      raw: raw
    };
  }

  function isUpiId(text) {
    return /^[a-z0-9._-]{2,}@[a-z]{2,}$/i.test(String(text || '').trim());
  }

  function isPhoneNumber(text) {
    var digits = String(text || '').replace(/[\s()-]/g, '');
    return /^(\+91|91|0)?[6-9]\d{9}$/.test(digits);
  }

  // Each rule: [code, points, regex, reasonText, actionText]
  var RULES = [
    ['apk_file', 60,
      /\.apk(\b|\?|#|$)|apk\s*(file|install|download)|app\s+install\s+karo.*(kyc|challan|bank)/,
      'Ye document nahi, ek app (APK) hai. Message se aayi APK install karne par woh SMS aur OTP padh sakti hai.',
      'APK bilkul install mat karo. App sirf Play Store / App Store se lo.'],
    ['call_forwarding', 60,
      /\*\s*401\s*\*|\*\s*21\s*\*|\*\s*002\s*\*|call\s*forward(ing)?\s*(code|karo|on|activate)|code\s+dial\s+karo/,
      'Call-forwarding code dial karwane se tumhari calls (bank/WhatsApp OTP calls bhi) dusre number par ja sakti hain.',
      'Code dial mat karo. Agar dial kar diya hai to turant ##21# dial karke forwarding band karo aur bank/WhatsApp check karo.'],
    ['whatsapp_code', 60,
      /(whatsapp|6[-\s]?digit|six[-\s]?digit).{0,40}(code|otp).{0,30}(bata|bhej|share|send|forward|de\s*do)|(code|otp).{0,20}(galti\s*se|by\s*mistake).{0,30}(bhej|forward|share)/,
      'WhatsApp ka 6-digit code maangna account hijack ki sabse common trick hai. Code dete hi account dusre ke phone par chala jayega.',
      'Code kisi ko mat do — dost ke naam se aaye tab bhi nahi, uska account hack ho sakta hai.'],
    ['otp_ask', 60,
      /(otp|ओटीपी).{0,25}(batao|bata|bhejo|bhej|share|send|forward|de\s*do|dijiye|bataye|enter\s*karo|daalo|dalo)|(batao|share|send|bhejo).{0,20}otp/,
      'OTP maanga ja raha hai. Bank, police ya company kabhi OTP nahi maangti — OTP dete hi paisa nikal sakta hai.',
      'OTP kisi ko mat batao. Call kaat do.'],
    ['secret_ask', 60,
      /(upi\s*pin|atm\s*pin|cvv|card\s*(number|detail)|password|पासवर्ड).{0,25}(batao|bata|bhejo|share|send|de\s*do|dijiye|enter|daalo|dalo|likho)/,
      'PIN / CVV / password maanga ja raha hai. Ye koi asli bank ya company kabhi nahi maangti.',
      'PIN/CVV/password kisi ko mat do. Call kaat do.'],
    ['digital_arrest', 60,
      /digital\s*arrest|गिरफ्तार|video\s*call\s*par\s*(raho|rehna|baithe)|kisi\s*ko\s*mat\s*bata|ghar\s*walo(n)?\s*ko\s*mat\s*bata|arrest\s*warrant|parcel.{0,30}(drugs|customs|seize|pakda)/,
      'Ye "digital arrest" wala pattern lagta hai. Asli police/CBI video call par arrest nahi karti aur chhupane ko nahi kehti.',
      'Call kaat do. Ghar walo ko batao. Shak ho to 1930 par call karo.'],
    ['authority_impersonation', 35,
      /\b(cbi|police|customs|income\s*tax\s*officer|trai|cyber\s*cell|narcotics|ed\s*officer)\b|main\s+(police|cbi)\s+se/,
      'Police/CBI/customs ke naam se daraaya ja raha hai — ye impersonation scam me bahut hota hai.',
      'Phone par paisa ya detail mat do. Khud official number par call karke confirm karo.'],
    ['screen_share', 60,
      /anydesk|teamviewer|quicksupport|screen\s*share|screen\s*sharing|remote\s*(access|app)|rustdesk|airdroid/,
      'Screen-share / remote-access app se dusra aadmi tumhara phone dekh aur chala sakta hai, OTP-PIN sab dikh jayega.',
      'Aisi app install mat karo. Bank kabhi screen-share nahi karwata.'],
    ['qr_to_receive', 60,
      /qr\s*(code\s*)?(scan).{0,40}(refund|paisa|payment|milega|receive|cashback|wapas)|(refund|cashback|paisa\s*milega).{0,40}qr|scan\s+karke\s+pin/,
      'Paisa paane ke liye QR scan ya PIN kabhi nahi lagta. QR scan + PIN matlab paisa tumhare account se jayega.',
      'QR scan mat karo. Paisa lena hai to sirf apni UPI ID do.'],
    ['approve_to_receive', 50,
      /(approve|accept)\s*(karo|request).{0,40}(refund|cashback|paisa|receive|milega)|(refund|cashback).{0,30}(approve|request\s*accept)/,
      '"Approve karo, paisa milega" wali request asal me paisa bhejne ki request hoti hai.',
      'Aisi request decline karo. Paisa paane me approve/PIN nahi lagta.'],
    ['block_urgency', 40,
      /(account|khata|खाता|sim|bijli|electricity|gas|kyc|card|upi).{0,45}(block|band|बंद|disconnect|kat\s*jayegi|suspend|freeze|deactivate|expire).{0,30}(aaj|today|turant|abhi|immediately|2\s*hour|24\s*hour|aaj\s*hi)?|kyc\s*(update|verify|complete)\s*(karo|karen|now|turant|aaj)|account\s*will\s*be\s*blocked|sim\s*band\s*ho/,
      '"Account/SIM/bijli band ho jayegi, abhi KYC karo" — jaldi aur darr dikha kar link click karwana classic scam hai.',
      'Link mat kholo. Bank/company ki official app ya card ke peeche wale number se khud check karo.'],
    ['guaranteed_return', 50,
      /guaranteed\s*(return|profit|income)|double\s*(money|paisa|amount)|paisa\s*double|30%\s*(monthly|return|profit)|100%\s*profit|bina\s*risk.{0,20}(profit|return|kamai)|roz\s*(ke\s*)?₹?\s*\d+\s*(kamao|earning)/,
      'Guaranteed / double return ka waada investment scam ki pehchan hai. Asli investment me guarantee nahi hoti.',
      'Paisa mat lagao. Koi tip/advisor ho to pehle SEBI registration official site par check karo.'],
    ['task_earning', 40,
      /(task|like|review|rating|youtube|telegram).{0,35}(paisa|earning|kamao|income|₹)|part[-\s]?time\s*(job|work).{0,35}(telegram|whatsapp|₹|paisa)|ghar\s*baithe\s*(paisa|kamai|earning)/,
      'Task/like karke kamai aur phir "pehle deposit karo" wala pattern task-scam hai.',
      'Pehle paisa/deposit kabhi mat do, chahe chhota amount hi kyun na ho.'],
    ['job_fee', 50,
      /(job|naukri|vacancy|hiring|selection|offer\s*letter).{0,60}(registration\s*fee|security\s*deposit|processing\s*fee|pehle\s*(paisa|₹)|payment\s*karo|fees?\s*(bharo|do|jama))|(registration\s*fee|security\s*deposit).{0,40}(job|naukri|selection)/,
      'Naukri ke naam par pehle paisa (registration/security fee) maangna job-scam hai. Asli company paisa nahi maangti.',
      'Paisa mat do. Company ki official website se khud verify karo.'],
    ['lottery_gift', 40,
      /(lottery|prize|inaam|gift|winner|jeet\s*gaye|won).{0,50}(claim|fee|paisa|₹|charge|tax\s*bharo)|kbc|free\s*(iphone|gift).{0,30}(claim|charge|delivery\s*fee)/,
      'Bina khele lottery/prize aur claim ke naam par fee — ye lottery scam hai.',
      'Claim fee mat do. Message delete karo.'],
    ['courier_customs', 40,
      /(courier|parcel|package|fedex|dhl|india\s*post).{0,50}(customs|duty|charge|fee|atka|held|pay\s*karo|payment)|customs\s*(duty|charge|fee)\s*(bharo|pay|jama)/,
      'Parcel/customs ke naam par private account me paisa maangna courier scam hai.',
      'Paisa mat do. Courier company ki official site/app par khud tracking check karo.'],
    ['fake_customer_care', 30,
      /customer\s*care.{0,30}(number|par\s*call|call\s*karo|whatsapp)|helpline\s*number.{0,30}(call|whatsapp)|google\s*par\s*(search|number).{0,30}call/,
      'Search/social media par mile "customer care" number aksar nakli hote hain.',
      'Number sirf bank/company ki official app, website ya card ke peeche se lo.'],
    ['loan_app', 35,
      /instant\s*loan|bina\s*(document|cibil).{0,25}loan|loan\s*app.{0,40}(download|install|link)|5\s*minute\s*me\s*loan/,
      'Bina check instant loan wale app aksar data churate aur blackmail karte hain.',
      'Sirf RBI-registered bank/NBFC ke official app se loan lo.'],
    ['secrecy', 25,
      /kisi\s*ko\s*(mat|nahi)\s*bata|secret\s*rakho|chup\s*raho|ghar\s*par\s*mat\s*bata|don\'?t\s*tell\s*anyone/,
      '"Kisi ko mat batao" kehna scam ki badi nishani hai — woh tumhe akele faisla lene par majboor karta hai.',
      'Ruko. Pehle ghar ke kisi bade/bharose wale ko batao, phir faisla lo.'],
    ['family_emergency', 35,
      /(accident|hospital|operation|police\s*station|bail|jail).{0,60}(paisa|₹|bhejo|transfer|urgent|turant)|beta.{0,30}(paisa|bhejo)|mummy.{0,30}paisa\s*bhejo/,
      'Ghar wale ke naam par emergency me paisa maangna AI voice-clone scam bhi ho sakta hai — awaaz copy ho sakti hai.',
      'Call kaat kar usi insaan ke saved number par khud call karo. Family code word poochho.'],
    ['urgency', 15,
      /\b(turant|abhi\s*ke\s*abhi|jaldi|immediately|urgent|last\s*chance|aaj\s*hi|within\s*\d+\s*(hour|minute)|2\s*ghante\s*me)\b/,
      'Bahut jaldi machayi ja rahi hai taaki tum sochne ka time na lo — scam me ye aam hai.',
      'Jaldi me koi payment mat karo. 10 minute ruko, phir check karo.'],
    ['money_first', 30,
      /pehle\s*(₹|rs\.?|paisa|payment|deposit|amount).{0,30}(bhejo|do|karo|jama)|advance\s*(payment|paisa).{0,25}(bhejo|karo|do)/,
      'Pehle paisa bhejne ko kaha ja raha hai — refund/job/prize ke naam par ye aam fraud hai.',
      'Pehle paisa mat bhejo, chahe amount chhota hi kyun na ho.']
  ];

  function analyze(input) {
    var original = String(input == null ? '' : input);
    var text = normalize(original);
    var reasons = [];
    var actions = [];
    var score = 0;

    function addReason(code, points, textReason, action) {
      reasons.push({ code: code, points: points, text: textReason });
      score += points;
      if (action && actions.indexOf(action) === -1) actions.push(action);
    }

    if (!text) {
      return {
        level: 'yellow', score: 0,
        title: 'Kuch likha hi nahi hai',
        summary: 'Message, link, number ya UPI ID daalo, phir check karo.',
        reasons: [], actions: [], urls: [], upi: null
      };
    }

    // UPI payload pasted directly
    var upi = parseUpiPayload(original.trim());
    if (upi) {
      addReason('upi_qr_payload', 20,
        'Ye ek UPI payment QR/link hai. Ise scan/approve karne se paisa ' +
        (upi.payeeName ? '"' + upi.payeeName + '" ' : '') +
        (upi.payeeAddress ? '(' + upi.payeeAddress + ') ' : '') +
        'ko jayega' + (upi.amount != null ? ', amount ₹' + upi.amount : '') +
        '. Paisa paane ke liye QR scan ya PIN kabhi nahi lagta.',
        'Naam aur amount apni marzi se match na kare to pay mat karo.');
    }

    // URL checks
    var urls = extractUrls(original).map(function (u) {
      var host = hostOf(u);
      return { url: u, host: host, official: isOfficialHost(host) };
    });
    var hasOfficialUrl = urls.some(function (u) { return u.official; });
    var hasUnknownUrl = urls.some(function (u) { return !u.official; });

    urls.forEach(function (u) {
      var host = u.host;
      if (/\.apk(\b|\?|#)/i.test(u.url)) {
        addReason('apk_link', 60,
          'Link se APK (app) download ho rahi hai: ' + host + '. Message wali APK SMS/OTP chura sakti hai.',
          'APK download/install mat karo.');
        return;
      }
      if (u.official) return;
      var isIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(host);
      if (isIp) {
        addReason('ip_host', 35,
          'Link me website ke naam ki jagah number wala address (' + host + ') hai — asli bank/company aisa link nahi bhejti.',
          'Ye link mat kholo.');
      }
      if (host.indexOf('xn--') !== -1) {
        addReason('punycode', 35,
          'Link ka naam nakli aksharo se asli jaisa banaya gaya lagta hai (' + host + ').',
          'Ye link mat kholo. Official app/site khud kholo.');
      }
      var brandHit = BRAND_TOKENS.filter(function (b) {
        return host.replace(/[^a-z0-9]/g, '').indexOf(b) !== -1;
      });
      if (brandHit.length) {
        addReason('lookalike_domain', 50,
          'Link me "' + brandHit[0].toUpperCase() + '" ka naam hai lekin ye unki official website nahi hai (' + host + '). Ye nakli site ho sakti hai.',
          'Link mat kholo. Official app ya khud type karke official website kholo.');
      }
      if (SHORTENERS.indexOf(host) !== -1) {
        addReason('short_url', 20,
          'Ye chhota kiya hua link hai (' + host + ') — asal me kahan jayega, pehle se pata nahi chalta.',
          'Anjaan short link mat kholo, khaas kar paisa/KYC wale message me.');
      }
      var tld = host.split('.').pop();
      if (SUSPICIOUS_TLDS.indexOf(tld) !== -1 && !brandHit.length) {
        addReason('suspicious_tld', 15,
          'Link ka address (' + host + ') aam bank/company wale address jaisa nahi lagta.',
          'Link kholne se pehle official app/site se confirm karo.');
      }
    });

    // Text rules
    RULES.forEach(function (rule) {
      if (rule[2].test(text)) addReason(rule[0], rule[1], rule[3], rule[4]);
    });

    var trimmed = original.trim();
    var onlyPhone = isPhoneNumber(trimmed);
    var onlyUpiId = isUpiId(trimmed);
    if (onlyPhone && reasons.length === 0) {
      addReason('unknown_number', 10,
        'Sirf number dekh kar ye nahi kaha ja sakta ki ye sahi hai ya galat. Number sahi hone ka matlab call/message sahi hai, ye zaroori nahi.',
        'Is number se OTP/PIN/link aaye to mat mano. Official number khud dial karo.');
    }
    if (onlyUpiId && reasons.length === 0) {
      addReason('unknown_upi', 10,
        'Sirf UPI ID dekh kar malik ka pakka pata nahi chalta. Pay karne se pehle app me dikhne wala naam dhyaan se padho.',
        'Naam match na kare to pay mat karo. Paisa paane ke liye PIN nahi lagta.');
    }

    score = Math.min(score, 100);
    var level, title, summary;
    if (score >= 40) {
      level = 'red';
      title = 'RUKO — ye scam jaisa lagta hai';
      summary = 'Paisa mat bhejo, link mat kholo, OTP/PIN mat do. Neeche wajah padho.';
    } else if (score > 0 || hasUnknownUrl || !hasOfficialUrl) {
      level = 'yellow';
      title = 'Dhyaan do — pakka safe nahi hai';
      summary = reasons.length
        ? 'Kuch nishaniyan mili hain. Payment se pehle official app/number se khud confirm karo.'
        : 'Koi bada red flag nahi mila, lekin iska matlab pakka safe nahi hai. Anjaan message par paisa/OTP kabhi mat do.';
    } else {
      level = 'green';
      title = 'Risk kam lagta hai';
      summary = 'Link official website ka hai aur koi bada red flag nahi mila. Phir bhi OTP/PIN kisi ko mat do — ye "100% safe" ka certificate nahi hai.';
    }

    if (level !== 'green' && actions.length === 0) {
      actions.push('Shak ho to payment se pehle ghar wale ko dikhao ya official number par khud call karo.');
    }
    if (level === 'red') {
      actions.push('Paisa chala gaya ho to turant 1930 par call karo aur bank ko batao.');
    }

    // De-duplicate reasons by code (apk can come from rule + link)
    var seen = {};
    reasons = reasons.filter(function (r) {
      if (seen[r.code]) return false;
      seen[r.code] = true;
      return true;
    });

    return {
      level: level, score: score, title: title, summary: summary,
      reasons: reasons, actions: actions, urls: urls, upi: upi
    };
  }

  var DAILY_ALERTS = [
    'Paisa paane ke liye QR scan ya UPI PIN kabhi nahi lagta. Koi bole to samjho scam hai.',
    'Bank ya police kabhi OTP nahi maangti. OTP maange to call kaat do.',
    'Fake RTO challan ke naam par APK file aati hai. Message wali APK install mat karo.',
    '"Digital arrest" jhooth hai. Asli police video call par arrest nahi karti.',
    'Guaranteed return ya paisa double ka waada investment scam hai.',
    'Customer care ka number Google search se mat lo. Official app ya card ke peeche se lo.',
    'WhatsApp ka 6-digit code dost maange tab bhi mat do — uska account hack ho sakta hai.',
    'Awaaz copy ho sakti hai. "Beta paisa bhejo" wale call par saved number par khud call karo.',
    'KYC ke naam par aaya link mat kholo. Bank ki official app khud kholo.',
    'Naukri ke naam par registration fee maangna job-scam hai.',
    'AnyDesk ya screen-share app bank kabhi install nahi karwata.',
    'Bijli/SIM band hone ki dhamki wala message aksar scam hota hai. Official app me check karo.',
    '*401* wala code dial karne ko bole to mana kar do — calls forward ho sakti hain.',
    'Lottery jeetne par claim fee maangna scam hai. Bina khele inaam nahi milta.',
    'Parcel/customs ke naam par private account me paisa mat do.',
    'Task karke kamai me pehle deposit maange to ruk jao — ye task scam hai.'
  ];

  function dailyAlert(date) {
    var d = date instanceof Date ? date : new Date();
    var start = new Date(d.getFullYear(), 0, 0);
    var day = Math.floor((d - start) / 86400000);
    return DAILY_ALERTS[day % DAILY_ALERTS.length];
  }

  return {
    analyze: analyze,
    parseUpiPayload: parseUpiPayload,
    extractUrls: extractUrls,
    hostOf: hostOf,
    isOfficialHost: isOfficialHost,
    isUpiId: isUpiId,
    isPhoneNumber: isPhoneNumber,
    dailyAlert: dailyAlert,
    DAILY_ALERTS: DAILY_ALERTS,
    OFFICIAL_HOSTS: OFFICIAL_HOSTS,
    version: '0.1.0'
  };
});
