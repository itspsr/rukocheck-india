'use strict';
const assert = require('node:assert');
const engine = require('../engine.js');

let passed = 0;
function check(name, fn) {
  try {
    fn();
    passed++;
    console.log('PASS', name);
  } catch (e) {
    console.error('FAIL', name, '-', e.message);
    process.exitCode = 1;
  }
}
function level(input) { return engine.analyze(input).level; }

// Spec test cases
check('KYC block + lookalike domain = RED', () => {
  assert.strictEqual(level('Your SBI account will be blocked today. Update KYC: sbi-kyc-verify.xyz'), 'red');
});
check('QR scan refund PIN = RED', () => {
  assert.strictEqual(level('Refund paane ke liye QR scan karke PIN daalo'), 'red');
});
check('Digital arrest CBI video call = RED', () => {
  assert.strictEqual(level('Main CBI se hoon, video call par raho, kisi ko mat batao'), 'red');
});
check('AnyDesk screen-share = RED', () => {
  assert.strictEqual(level('AnyDesk install karo, main bank se bol raha hoon'), 'red');
});
check('Guaranteed return = RED', () => {
  assert.strictEqual(level('Guaranteed 30% monthly return, WhatsApp group join karo'), 'red');
});
check('Official domain normal alert = GREEN', () => {
  const r = engine.analyze('Dear customer, your account statement is ready. Visit https://www.sbi.co.in for details.');
  assert.strictEqual(r.level, 'green', JSON.stringify(r));
});
check('OTP batao = RED', () => {
  assert.strictEqual(level('OTP batao'), 'red');
});

// Required extra cases
check('.apk link = RED', () => {
  assert.strictEqual(level('RTO challan pending hai, ye file kholo: http://rto-challan.example.com/challan.apk'), 'red');
});
check('.apk file name = RED', () => {
  assert.strictEqual(level('Wedding_Invitation.apk'), 'red');
});
check('*401* call forwarding = RED', () => {
  assert.strictEqual(level('Network theek karne ke liye *401*9876543210# dial karo'), 'red');
});
check('WhatsApp 6-digit code = RED', () => {
  assert.strictEqual(level('Bhai galti se code aa gaya hoga, WhatsApp ka 6-digit code bhej do'), 'red');
});
check('Unknown text no flags = YELLOW (not green)', () => {
  const r = engine.analyze('Kal sham ko ghar aa jana, khana saath khayenge');
  assert.strictEqual(r.level, 'yellow');
  assert.ok(/pakka safe nahi/.test(r.summary));
});
check('UPI QR payload parse payee + amount', () => {
  const p = engine.parseUpiPayload('upi://pay?pa=shopkeeper@okhdfcbank&pn=Ramesh%20Kirana&am=250.50&cu=INR&tn=groceries');
  assert.strictEqual(p.payeeAddress, 'shopkeeper@okhdfcbank');
  assert.strictEqual(p.payeeName, 'Ramesh Kirana');
  assert.strictEqual(p.amount, 250.5);
  assert.strictEqual(p.note, 'groceries');
});
check('Lookalike domain alone = RED', () => {
  assert.strictEqual(level('https://hdfcbank-kyc-update.xyz/login'), 'red');
});

// More coverage
check('Official gov.in link = GREEN', () => {
  assert.strictEqual(level('Challan check karne ke liye https://echallan.parivahan.gov.in par jao'), 'green');
});
check('Short URL + urgency = RED', () => {
  assert.strictEqual(level('Turant click karo warna account band: bit.ly/abc123'), 'red');
});
check('IP host link = YELLOW or RED (not green)', () => {
  assert.notStrictEqual(level('http://192.168.1.50/login'), 'green');
});
check('Punycode host not green', () => {
  assert.notStrictEqual(level('https://xn--sbi-2ya.example.com/'), 'green');
});
check('Job registration fee = RED', () => {
  assert.strictEqual(level('Aap select ho gaye hain. Job ke liye registration fee 1500 pehle payment karo'), 'red');
});
check('Lottery claim fee = RED', () => {
  assert.strictEqual(level('Badhaai ho! Aap lottery jeet gaye. Prize claim karne ke liye fee bharo'), 'red');
});
check('Courier customs charge = RED', () => {
  assert.strictEqual(level('Aapka parcel customs me atka hai, customs duty pay karo warna wapas jayega'), 'red');
});
check('Phone number alone = YELLOW', () => {
  assert.strictEqual(level('9876543210'), 'yellow');
});
check('UPI ID alone = YELLOW', () => {
  assert.strictEqual(level('ramesh.kirana@okaxis'), 'yellow');
});
check('Pasted UPI payload analyzed with payee warning', () => {
  const r = engine.analyze('upi://pay?pa=unknown123@paytm&pn=Unknown&am=9999');
  assert.ok(r.upi && r.upi.amount === 9999);
  assert.notStrictEqual(r.level, 'green');
});
check('Empty input = YELLOW with guidance', () => {
  assert.strictEqual(level(''), 'yellow');
});
check('Never claims 100% safe in green summary', () => {
  const r = engine.analyze('Visit https://www.hdfcbank.com');
  assert.strictEqual(r.level, 'green');
  assert.ok(/100% safe.*nahi/.test(r.summary));
});
check('Daily alerts at least 14 and rotate', () => {
  assert.ok(engine.DAILY_ALERTS.length >= 14);
  const a = engine.dailyAlert(new Date(2026, 0, 1));
  const b = engine.dailyAlert(new Date(2026, 0, 2));
  assert.notStrictEqual(a, b);
});
check('isOfficialHost suffix logic', () => {
  assert.strictEqual(engine.isOfficialHost('www.sbi.co.in'), true);
  assert.strictEqual(engine.isOfficialHost('sbi.co.in.evil.com'), false);
  assert.strictEqual(engine.isOfficialHost('fake-gov.in.evil.xyz'), false);
});

console.log(`\n${passed} tests passed${process.exitCode ? ' (with failures above)' : ''}`);
