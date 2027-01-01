/* Dates, money, calculations, storage, encryption. No DOM here. */
const fa = s => String(s).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
const en = s => String(s ?? '').replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
const num = s => Number(en(s).replace(/[,٬\s]/g, '').replace('٫', '.')) || 0;
const money = n => (n < 0 ? '−' : '') + fa(Math.abs(Math.round(n)).toLocaleString('en-US')).replace(/,/g, '٬');
const pad = n => String(n).padStart(2, '0');

/* Jalali <-> Gregorian (jalaali algorithm) */
const div = (a, b) => ~~(a / b), mod = (a, b) => a - ~~(a / b) * b;
function jalCal(jy) {
  const br = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];
  const gy = jy + 621; let leapJ = -14, jp = br[0], jump = 0;
  for (let i = 1; i < br.length; i++) { const jm = br[i]; jump = jm - jp; if (jy < jm) break; leapJ += div(jump, 33) * 8 + div(mod(jump, 33), 4); jp = jm; }
  let n = jy - jp;
  leapJ += div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ++;
  const march = 20 + leapJ - (div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150);
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  let leap = mod(mod(n + 1, 33) - 1, 4); if (leap === -1) leap = 4;
  return { leap, gy, march };
}
const monthLen = (jy, jm) => jm <= 6 ? 31 : jm <= 11 ? 30 : jalCal(jy).leap === 0 ? 30 : 29;
function jToDate(jy, jm, jd) { const r = jalCal(jy); return new Date(r.gy, 2, r.march + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1, 12); }
function dateToJ(d) {
  const t = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
  let jy = t.getFullYear() - 621;
  if (t < jToDate(jy, 1, 1)) jy--;
  let k = Math.round((t - jToDate(jy, 1, 1)) / 864e5), jm = 1;
  while (k >= monthLen(jy, jm)) { k -= monthLen(jy, jm); jm++; }
  return [jy, jm, k + 1];
}
const J = (y, m, d) => `${y}/${pad(m)}/${pad(d)}`;
const parts = s => s.split('/').map(Number);
const today = () => J(...dateToJ(new Date()));
const addDays = (s, n) => { const d = jToDate(...parts(s)); d.setDate(d.getDate() + n); return J(...dateToJ(d)); };
const daysBetween = (a, b) => Math.round((jToDate(...parts(b)) - jToDate(...parts(a))) / 864e5);
const MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
const WEEK = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];
const weekday = s => (jToDate(...parts(s)).getDay() + 1) % 7;
const nice = s => { if (!s) return '—'; const [y, m, d] = parts(s); return fa(`${d} ${MONTHS[m - 1]} ${y}`); };
/* fixed solar holidays only; lunar holidays change yearly */
const HOLIDAYS = ['01/01', '01/02', '01/03', '01/04', '01/12', '01/13', '03/14', '03/15', '11/22', '12/29'];

/* ---------- state ---------- */
const LISTS = ['projects', 'people', 'teams', 'partners', 'tx', 'dues', 'leaves', 'tasks', 'members', 'stakes', 'files', 'recurring', 'budgets', 'funds', 'experiments', 'services', 'customers', 'invoices', 'contracts'];
/* older data and backups lack newer lists */
const upgrade = s => { if (s) { LISTS.forEach(k => s[k] ||= []); s.company ||= {}; } return s; };
const blank = () => {
  const s = { v: 1, note: '', updated: 0, company: {} };
  LISTS.forEach(k => s[k] = []);
  s.partners.push({ id: 'me', name: 'خودم' });
  return s;
};
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---------- calculations ---------- */
const sum = a => a.reduce((t, x) => t + (x.amount || 0), 0);
const balance = s => sum(s.tx.filter(t => t.type !== 'expense')) - sum(s.tx.filter(t => t.type === 'expense'));
const SHARE_CATS = ['سهم درصدی', 'سود شریک'];
function projectCalc(s, pid) {
  const tx = s.tx.filter(t => t.projectId === pid);
  const sales = sum(tx.filter(t => t.type === 'income'));
  const cost = sum(tx.filter(t => t.type === 'expense' && !SHARE_CATS.includes(t.category)));
  const capital = sum(tx.filter(t => t.type === 'capital'));
  const mem = s.members.filter(m => m.projectId === pid);
  const salesShare = m => sales * (m.pct || 0) / 100;
  const salesShares = mem.filter(m => m.basis === 'sales').reduce((a, m) => a + salesShare(m), 0);
  const profit = sales - cost - salesShares;                       // before profit-based shares
  const shareOf = m => m.basis === 'sales' ? salesShare(m) : Math.max(0, profit) * (m.pct || 0) / 100;
  const profitShares = mem.filter(m => m.basis !== 'sales').reduce((a, m) => a + shareOf(m), 0);
  const net = profit - profitShares;                               // left for partners
  return { sales, cost, capital, salesShares, profitShares, net, shareOf };
}
function personMoney(s, id) {
  const p = s.people.find(x => x.id === id) || {};
  const month = today().slice(0, 7);
  const paid = s.tx.filter(t => t.type === 'expense' && t.personId === id);
  const salaryPaid = sum(paid.filter(t => t.category === 'حقوق' && t.date.startsWith(month)));
  const salaryDue = p.inactive ? 0 : Math.max(0, (p.salary || 0) - salaryPaid);
  const earned = s.members.filter(m => m.personId === id).reduce((a, m) => a + projectCalc(s, m.projectId).shareOf(m), 0);
  const sharePaid = sum(paid.filter(t => t.category === 'سهم درصدی'));
  return { salaryDue, salaryPaid, earned, sharePaid, shareDue: earned - sharePaid };
}
function partnerMoney(s, id) {
  const capital = sum(s.tx.filter(t => t.type === 'capital' && t.partnerId === id));
  const earned = s.stakes.filter(k => k.partnerId === id).reduce((a, k) => a + Math.max(0, projectCalc(s, k.projectId).net) * (k.pct || 0) / 100, 0);
  const paid = sum(s.tx.filter(t => t.type === 'expense' && t.category === 'سود شریک' && t.partnerId === id));
  return { capital, earned, paid, due: earned - paid };
}
const LEAVE_PER_YEAR = 26;
function leaveLeft(s, id) {
  const y = today().slice(0, 4);
  const used = s.leaves.filter(l => l.personId === id && l.from.startsWith(y) && l.kind === 'استحقاقی').reduce((a, l) => a + (l.days || 0), 0);
  const p = s.people.find(x => x.id === id) || {};
  return (p.leaveQuota ?? LEAVE_PER_YEAR) - used;
}

const recorded = (s, r, month) => s.tx.some(t => t.recurringId === r.id && t.date.startsWith(month));
const catSpent = (s, cat, month) => sum(s.tx.filter(t => t.type === 'expense' && t.category === cat && t.date.startsWith(month)));
/* funds only earmark money; the cash stays inside the company balance */
const reserved = s => s.funds.reduce((a, f) => a + (f.saved || 0), 0);
/* known money only: no guess about future sales */
function forecast(s, count = 3) {
  const now = today(), thisMonth = now.slice(0, 7), out = [];
  let [y, m] = parts(now), bal = balance(s);
  const IN = ['طلب', 'چک دریافتی'];
  for (let i = 0; i < count; i++) {
    const key = `${y}/${pad(m)}`, first = i === 0;
    const dues = s.dues.filter(d => !d.paid && d.date && (first ? d.date.slice(0, 7) <= key : d.date.startsWith(key)));
    const income = sum(dues.filter(d => IN.includes(d.kind)));
    const debts = sum(dues.filter(d => !IN.includes(d.kind)));
    const staff = s.people.filter(p => !p.inactive && !(p.contractEnd && p.contractEnd.slice(0, 7) < key) && !(p.start && p.start.slice(0, 7) > key));
    const salaries = staff.reduce((a, p) => a + (first ? personMoney(s, p.id).salaryDue : p.salary || 0), 0);
    const shares = first ? s.people.reduce((a, p) => a + Math.max(0, personMoney(s, p.id).shareDue), 0) : 0;
    const fixed = sum(s.recurring.filter(r => !(first && recorded(s, r, thisMonth))));
    bal += income - debts - salaries - shares - fixed;
    out.push({ month: m, year: y, income, debts, salaries, shares, fixed, balance: bal });
    if (++m > 12) { m = 1; y++; }
  }
  return out;
}

/* ---------- IndexedDB key/value ---------- */
const idb = new Promise((res, rej) => {
  if (typeof indexedDB === 'undefined') return rej(new Error('no idb'));
  const r = indexedDB.open('divan', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
const kv = async (mode, fn) => { const db = await idb; return new Promise((res, rej) => { const t = db.transaction('kv', mode), q = fn(t.objectStore('kv')); t.oncomplete = () => res(q.result); t.onerror = t.onabort = () => rej(t.error); }); };
const get = k => kv('readonly', s => s.get(k));
const put = (k, v) => kv('readwrite', s => s.put(v, k));
const del = k => kv('readwrite', s => s.delete(k));

/* ---------- crypto ---------- */
const b64 = buf => { const a = new Uint8Array(buf); let s = ''; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode(...a.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const te = new TextEncoder(), td = new TextDecoder();
const baseKey = pw => crypto.subtle.importKey('raw', te.encode(pw), 'PBKDF2', false, ['deriveBits', 'deriveKey']);
const kdf = salt => ({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 200000 });
const hashPw = async (pw, salt) => b64(await crypto.subtle.deriveBits(kdf(unb64(salt)), await baseKey(pw), 256));
const aes = async (pw, salt) => crypto.subtle.deriveKey(kdf(salt), await baseKey(pw), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
async function seal(obj, pw) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aes(pw, salt), te.encode(JSON.stringify(obj)));
  return JSON.stringify({ app: 'divan', salt: b64(salt), iv: b64(iv), data: b64(data) });
}
async function unseal(text, pw) {
  const o = JSON.parse(text);
  const raw = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(o.iv) }, await aes(pw, unb64(o.salt)), unb64(o.data));
  return JSON.parse(td.decode(raw));
}
