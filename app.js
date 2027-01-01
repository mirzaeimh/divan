let S = blank(), view = ['home'], tab = {}, cal = null, unlocked = false;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const find = (k, id) => S[k].find(x => x.id === id);
const nameOf = (k, id) => esc(find(k, id)?.name || find(k, id)?.title || 'حذف‌شده');
const opts = (k, empty) => [['', empty], ...S[k].map(x => [x.id, x.name || x.title])];
const list = a => a.map(x => [x, x]);

async function save() {
  S.updated = Date.now();
  await put('state', S);
  await put('dirty', true);
  autoPush();
}
function toast(msg, undo) {
  const t = $('#toast');
  t.innerHTML = `<div>${esc(msg)}${undo ? '<button>برگردون</button>' : ''}</div>`;
  if (undo) t.querySelector('button').onclick = () => { undo(); t.innerHTML = ''; };
  clearTimeout(toast.t); toast.t = setTimeout(() => t.innerHTML = '', undo ? 6000 : 3000);
}

/* ---------- forms ---------- */
const STATUS = ['ایده', 'در حال ساخت', 'فعال', 'متوقف', 'تمام‌شده'];
const CATS = ['فروش', 'خدمات', 'حقوق', 'سهم درصدی', 'سود شریک', 'اجاره', 'اینترنت', 'سرور و دامنه', 'تبلیغات', 'تجهیزات', 'قسط', 'مالیات و بیمه', 'سایر'];
const EXP_CATS = CATS.filter(c => !['فروش', 'خدمات'].includes(c));
const EXP_STATE = ['ایده', 'در حال اجرا', 'جواب داد', 'جواب نداد'];
const F = {
  experiments: { title: 'آزمایش فروش', fields: () => [['title', 'ایده (مثلاً تبلیغ توی یه کانال)', 'text', { req: 1 }], ['status', 'وضعیت', 'select', { o: list(EXP_STATE) }], ['projectId', 'پروژه', 'select', { o: opts('projects', 'کل شرکت') }], ['cost', 'هزینه (تومان)', 'money'], ['start', 'شروع', 'date', { def: today() }], ['days', 'چند روز', 'num', { def: 7 }], ['goal', 'هدف: چند مشتری', 'num'], ['customers', 'نتیجه: چند مشتری اومد', 'num'], ['revenue', 'فروشی که آورد (تومان)', 'money'], ['learned', 'چی یاد گرفتم', 'textarea']] },
  funds: { title: 'صندوق', fields: () => [['name', 'اسم (مالیات، عیدی، بیمه…)', 'text', { req: 1 }], ['saved', 'الان چقدر توشه (تومان)', 'money', { def: 0 }], ['target', 'هدف (تومان)', 'money'], ['monthly', 'هر ماه چقدر کنار بذارم', 'money']] },
  recurring: { title: 'هزینه‌ی تکراری', fields: () => [['title', 'عنوان (مثلاً اجاره)', 'text', { req: 1 }], ['amount', 'مبلغ هر ماه (تومان)', 'money', { req: 1 }], ['day', 'چندم هر ماه', 'num', { req: 1, def: 1 }], ['category', 'دسته', 'select', { o: list(EXP_CATS.filter(c => !['حقوق', 'سهم درصدی', 'سود شریک', 'قسط'].includes(c))) }], ['projectId', 'پروژه', 'select', { o: opts('projects', 'کل شرکت (مشترک)') }]] },
  budgets: { title: 'سقف خرج ماهانه', fields: () => [['category', 'دسته', 'select', { o: list(EXP_CATS) }], ['amount', 'سقف هر ماه (تومان)', 'money', { req: 1 }]] },
  projects: { title: 'پروژه', fields: () => [['name', 'اسم پروژه', 'text', { req: 1 }], ['category', 'دسته‌بندی', 'text'], ['status', 'وضعیت', 'select', { o: list(STATUS) }], ['budget', 'بودجه (تومان)', 'money'], ['platform', 'پلتفرم', 'text'], ['teamId', 'تیم', 'select', { o: opts('teams', 'بدون تیم') }], ['start', 'شروع', 'date'], ['deadline', 'ددلاین', 'date'], ['plan', 'برنامه‌ریزی و توضیحات', 'textarea']] },
  people: { title: 'نیرو', fields: () => [['name', 'نام و نام خانوادگی', 'text', { req: 1 }], ['photo', 'عکس', 'image'], ['role', 'سمت', 'text'], ['teamId', 'تیم', 'select', { o: opts('teams', 'بدون تیم') }], ['salary', 'حقوق ماهانه (تومان، اگه حقوقیه)', 'money'], ['nid', 'کد ملی', 'tel'], ['birth', 'تاریخ تولد', 'date'], ['marital', 'وضعیت تأهل', 'select', { o: list(['', 'مجرد', 'متأهل']) }], ['military', 'نظام وظیفه', 'select', { o: list(['', 'پایان خدمت', 'معاف', 'مشمول', 'در حال خدمت', 'مشمول نیست']) }], ['mobile', 'موبایل', 'tel'], ['phone', 'تلفن ثابت', 'tel'], ['address', 'آدرس', 'textarea'], ['degree', 'مدرک تحصیلی', 'select', { o: list(['', 'زیر دیپلم', 'دیپلم', 'کاردانی', 'کارشناسی', 'کارشناسی ارشد', 'دکتری']) }], ['field', 'رشته', 'text'], ['skills', 'مهارت‌ها و خدماتی که ارائه میده', 'textarea'], ['start', 'تاریخ شروع همکاری', 'date'], ['contract', 'نوع قرارداد', 'select', { o: list(['', 'تمام‌وقت', 'پاره‌وقت', 'پروژه‌ای', 'کارآموزی', 'شراکتی']) }], ['contractEnd', 'پایان قرارداد', 'date'], ['sheba', 'شماره شبا', 'text'], ['insurance', 'شماره بیمه', 'tel'], ['emergency', 'تماس اضطراری', 'text'], ['leaveQuota', 'مرخصی سالانه (روز)', 'num', { def: 26 }], ['equipment', 'وسایل تحویلی', 'text'], ['notes', 'یادداشت', 'textarea'], ['inactive', 'همکاری تموم شده', 'check']] },
  teams: { title: 'تیم', fields: () => [['name', 'اسم تیم', 'text', { req: 1 }], ['leadId', 'سرپرست', 'select', { o: opts('people', 'انتخاب نشده') }], ['about', 'توضیح', 'textarea']] },
  partners: { title: 'شریک', fields: () => [['name', 'نام', 'text', { req: 1 }], ['mobile', 'موبایل', 'tel'], ['notes', 'توضیح', 'textarea']] },
  members: { title: 'عضو پروژه', fields: () => [['projectId', 'پروژه', 'select', { o: opts('projects', 'انتخاب کن'), req: 1 }], ['personId', 'نیرو', 'select', { o: opts('people', 'انتخاب کن'), req: 1 }], ['duty', 'مسئولیت', 'text'], ['pct', 'درصد (اگه درصدیه)', 'num'], ['basis', 'درصد از', 'select', { o: [['profit', 'سود'], ['sales', 'فروش']] }]] },
  stakes: { title: 'سهم شریک', fields: () => [['projectId', 'پروژه', 'select', { o: opts('projects', 'انتخاب کن'), req: 1 }], ['partnerId', 'شریک', 'select', { o: opts('partners', 'انتخاب کن'), req: 1 }], ['pct', 'درصد از سود خالص پروژه', 'num', { req: 1 }]] },
  tx: { title: 'تراکنش', fields: () => [['type', 'نوع', 'select', { o: [['income', 'دخل (درآمد)'], ['expense', 'خرج'], ['capital', 'سرمایه‌ی آورده']] }], ['amount', 'مبلغ (تومان)', 'money', { req: 1 }], ['date', 'تاریخ', 'date', { def: today() }], ['category', 'دسته', 'select', { o: list(CATS) }], ['projectId', 'پروژه', 'select', { o: opts('projects', 'کل شرکت (مشترک)') }], ['personId', 'به کدوم نیرو (حقوق / درصد)', 'select', { o: opts('people', '—') }], ['partnerId', 'کدوم شریک (سرمایه / سود)', 'select', { o: opts('partners', '—') }], ['desc', 'توضیح', 'text'], ['receipt', 'عکس رسید', 'image']] },
  dues: { title: 'طلب / بدهی / قسط', fields: () => [['kind', 'نوع', 'select', { o: list(['طلب', 'بدهی', 'قسط', 'چک دریافتی', 'چک پرداختی']) }], ['title', 'بابت / طرف حساب', 'text', { req: 1 }], ['amount', 'مبلغ (تومان)', 'money', { req: 1 }], ['date', 'سررسید', 'date', { def: today() }], ['count', 'تعداد قسط ماهانه (فقط مورد جدید)', 'num', { def: 1 }], ['projectId', 'پروژه', 'select', { o: opts('projects', 'کل شرکت') }]] },
  leaves: { title: 'مرخصی', fields: () => [['personId', 'نیرو', 'select', { o: opts('people', 'انتخاب کن'), req: 1 }], ['kind', 'نوع', 'select', { o: list(['استحقاقی', 'استعلاجی', 'بدون حقوق']) }], ['from', 'از تاریخ', 'date', { def: today() }], ['days', 'چند روز', 'num', { req: 1, def: 1 }], ['desc', 'توضیح', 'text']] },
  tasks: { title: 'کار', fields: () => [['title', 'چه کاری', 'text', { req: 1 }], ['date', 'روز', 'date', { def: cal?.sel || today() }], ['time', 'ساعت (مثلاً ۱۰:۳۰)', 'text'], ['projectId', 'پروژه', 'select', { o: opts('projects', '—') }], ['section', 'بخش / سکشن پروژه', 'text'], ['personId', 'مسئول', 'select', { o: opts('people', 'خودم') }]] },
};

function dateInput(k, v) {
  const cur = parts(today())[0], [y, m, d] = v ? parts(v) : [0, 0, 0];
  const o = (a, sel, ph) => `<option value="">${ph}</option>` + a.map(([val, t]) => `<option value="${val}"${val === sel ? ' selected' : ''}>${t}</option>`).join('');
  const years = []; for (let i = cur + 5; i >= 1320; i--) years.push([i, fa(i)]);
  return `<div class="date"><select name="${k}_d" aria-label="روز">${o(Array.from({ length: 31 }, (_, i) => [i + 1, fa(i + 1)]), d, 'روز')}</select><select name="${k}_m" aria-label="ماه">${o(MONTHS.map((t, i) => [i + 1, t]), m, 'ماه')}</select><select name="${k}_y" aria-label="سال">${o(years, y, 'سال')}</select></div>`;
}
function field([k, label, type, x = {}], item) {
  const v = item[k] ?? x.def ?? '';
  let h;
  if (type === 'select') h = `<select name="${k}">${x.o.map(([val, t]) => `<option value="${esc(val)}"${val === v ? ' selected' : ''}>${esc(t || '—')}</option>`).join('')}</select>`;
  else if (type === 'textarea') h = `<textarea name="${k}">${esc(v)}</textarea>`;
  else if (type === 'date') h = dateInput(k, v);
  else if (type === 'image') h = (v ? `<img src="${esc(v)}" alt="" style="display:block;max-width:100%;max-height:220px;margin:4px 0">` : '') + `<input type="file" name="${k}" accept="image/*">`;
  else if (type === 'check') return `<label><input type="checkbox" name="${k}" ${v ? 'checked' : ''} style="width:auto;min-height:0"> ${label}</label>`;
  else h = `<input name="${k}" value="${esc(type === 'money' && v ? money(v) : v)}" ${type === 'money' || type === 'num' ? 'inputmode="decimal"' : type === 'tel' ? 'inputmode="tel"' : ''} autocomplete="off">`;
  return type === 'date' ? `<label>${label}</label>${h}` : `<label>${label}${h}</label>`;
}
function openSheet(html) { $('#sheet').innerHTML = `<div class="shade"><div class="box" role="dialog" aria-modal="true">${html}</div></div>`; }
const closeSheet = () => $('#sheet').innerHTML = '';

const shrink = file => new Promise((res, rej) => {
  const img = new Image(), url = URL.createObjectURL(file);
  img.onload = () => { const k = Math.min(1, 900 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', .75)); };
  img.onerror = rej; img.src = url;
});

function edit(kind, id, preset = {}) {
  const def = F[kind], old = id ? find(kind, id) : null, item = old || preset, fields = def.fields();
  openSheet(`<h2>${old ? 'ویرایش' : 'افزودن'} ${def.title}</h2><form>${fields.map(f => field(f, item)).join('')}
    <div class="btns" style="margin-top:16px"><button class="btn" type="submit">ذخیره</button><button class="btn ghost" type="button" data-a="close">انصراف</button>${old && !(kind === 'partners' && id === 'me') ? '<button class="btn danger" type="button" data-del>حذف</button>' : ''}</div></form>`);
  const form = $('#sheet form');
  form.onsubmit = async e => {
    e.preventDefault();
    const o = { ...preset, ...old, id: old?.id || uid() };
    for (const [k, label, type, x = {}] of fields) {
      const el = form.elements[k];
      if (type === 'date') { const [y, m, d] = ['y', 'm', 'd'].map(p => +form.elements[`${k}_${p}`].value); o[k] = y && m && d ? J(y, m, Math.min(d, monthLen(y, m))) : ''; }
      else if (type === 'image') { if (el.files[0]) try { o[k] = await shrink(el.files[0]); } catch { return toast('این عکس باز نشد'); } }
      else if (type === 'check') o[k] = el.checked;
      else if (type === 'money' || type === 'num') o[k] = el.value.trim() === '' ? undefined : num(el.value);
      else o[k] = el.value.trim();
      if (x.req && !o[k]) return toast(`«${label}» رو پر کن`);
    }
    def.before?.(o);
    if (kind === 'tx') {
      if (o.amount <= 0) return toast('مبلغ باید بیشتر از صفر باشه');
      if (o.type === 'capital' && !o.partnerId) return toast('بگو سرمایه رو کی آورده');
      if (o.category === 'سود شریک' && o.type === 'expense' && !o.partnerId) return toast('شریک رو انتخاب کن');
      if (['حقوق', 'سهم درصدی'].includes(o.category) && o.type === 'expense' && !o.personId) return toast('نیرو رو انتخاب کن');
    }
    if (kind === 'recurring') { if (o.amount <= 0) return toast('مبلغ باید بیشتر از صفر باشه'); o.day = Math.min(31, Math.max(1, Math.round(o.day))); }
    if (kind === 'budgets') { if (o.amount <= 0) return toast('سقف باید بیشتر از صفر باشه'); if (S.budgets.some(b => b.category === o.category && b.id !== o.id)) return toast('برای این دسته قبلاً سقف گذاشتی'); }
    if (kind === 'funds') { o.saved = o.saved || 0; if (o.saved < 0 || o.target < 0 || o.monthly < 0) return toast('مبلغ منفی نمیشه'); }
    const i = S[kind].findIndex(x => x.id === o.id);
    if (i >= 0) S[kind][i] = o;
    else if (kind === 'dues' && o.count > 1) {
      const [y, m, d] = parts(o.date || today()), n = Math.min(120, Math.round(o.count));
      for (let k = 0; k < n; k++) { const mm = m - 1 + k, yy = y + Math.floor(mm / 12), mo = mm % 12 + 1; S.dues.push({ ...o, id: uid(), count: 1, date: J(yy, mo, Math.min(d, monthLen(yy, mo))), title: `${o.title} (${fa(k + 1)} از ${fa(n)})` }); }
    } else S[kind].push(o);
    await save(); closeSheet(); render(); toast('ذخیره شد');
  };
  const btn = form.querySelector('[data-del]');
  if (btn) btn.onclick = () => remove(kind, id);
}
async function remove(kind, id) {
  const before = JSON.stringify(S);
  S[kind] = S[kind].filter(x => x.id !== id);
  /* links go with their owner; money history is kept */
  const key = { projects: 'projectId', people: 'personId', partners: 'partnerId' }[kind];
  if (key) ['members', 'stakes'].forEach(l => S[l] = S[l].filter(x => x[key] !== id));
  await save(); closeSheet();
  if (view[1] === id) view = [{ projects: 'projects', people: 'team', teams: 'team', partners: 'partners' }[kind] || 'home'];
  render();
  toast('حذف شد', async () => { S = JSON.parse(before); await save(); render(); });
}

/* ---------- view helpers ---------- */
const ICON = { customers: '<path d="M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>', invoices: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>', contracts: '<path d="M6 3h9l3 3v15H6zM9 11h6M9 15c2-2 2 2 4 0"/>', services: '<path d="M3 12V4h8l10 10-8 8zM7.500 8h.100"/>', company: '<path d="M4 21V5l8-2v18M12 9h8v12M8 8v0M8 12v0M8 16v0M16 13v0M16 17v0"/>', growth: '<path d="M4 19l6-6 4 3 6-9M15 7h5v5"/>', home: '<path d="M4 20V10l8-6 8 6v10z"/>', projects: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>', team: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-4 2.5-6 6-6s6 2 6 6M16 5a3 3 0 0 1 0 6M18 14c2 1 3 3 3 6"/>', calendar: '<path d="M4 6h16v14H4zM4 10h16M8 3v5M16 3v5"/>', finance: '<path d="M3 7h18v12H3zM3 11h18M16 15h2"/>', partners: '<path d="M3 12l5-5 4 3 4-3 5 5-7 7-2-2-2 2z"/>', reports: '<path d="M4 20h16M7 17v-6M12 17V5M17 17v-9"/>', settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2 2M16.400 16.400l2 2M5.600 18.400l2-2M16.400 7.600l2-2"/>' };
const ic = n => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;
const head = (title, sub = '', back) => `<header class="head"><div class="bar">${back ? `<button class="back" data-go="${back}" aria-label="برگشت">→</button>` : ''}<div style="flex:1"><h1>${title}</h1><p>${sub}</p></div><img src="logo.svg" alt=""></div><div class="band"></div></header><div class="merlon"></div>`;
const row = (a, b, attr = '') => attr ? `<button class="r" ${attr}><span>${a}</span><span>${b}</span></button>` : `<div class="r"><span>${a}</span><span>${b}</span></div>`;
const card = (title, body, cls = '') => `<section class="c ${cls}">${title ? `<h2>${title}</h2>` : ''}${body}</section>`;
const addBtn = (kind, label, preset = {}) => `<button class="btn" data-add="${kind}" data-preset="${esc(JSON.stringify(preset))}">+ ${label}</button>`;
const empty = (msg, kind, label, preset) => `<div class="c empty"><img src="logo.svg" alt=""><p>${msg}</p>${kind ? addBtn(kind, label, preset) : ''}</div>`;
const chips = (key, items) => `<div class="chips">${items.map(([v, t]) => `<button class="chip${(tab[key] || items[0][0]) === v ? ' on' : ''}" data-tab="${key}" data-v="${esc(v)}">${esc(t)}</button>`).join('')}</div>`;
const bar = (used, total) => { const p = total ? Math.round(used / total * 100) : 0; return `<div class="bar2"><i class="${p > 90 ? 'over' : ''}" style="width:${Math.min(100, p)}%"></i></div>`; };
const stat = (a, cls = '') => `<div><div class="m">${a[0]}</div><div class="v ${cls}">${money(a[1])}</div></div>`;
const taskRow = t => `<div class="r"><button class="check${t.done ? ' on' : ''}" data-done="${t.id}" aria-label="انجام شد" aria-pressed="${!!t.done}"><i></i></button><button class="r" style="flex:1;border:0" data-edit="tasks" data-id="${t.id}"><span class="${t.done ? 'done' : ''}">${esc(t.title)}</span><span class="m">${fa(esc(t.time || ''))}${t.personId ? ' · ' + nameOf('people', t.personId) : ''}</span></button></div>`;
const txRow = t => row(`${esc(t.desc || t.category || '')}<div class="m">${nice(t.date)}${t.projectId ? ' · ' + nameOf('projects', t.projectId) : ''}${t.personId ? ' · ' + nameOf('people', t.personId) : ''}${t.partnerId ? ' · ' + nameOf('partners', t.partnerId) : ''}</div>`, `<b class="${t.type === 'expense' ? 'neg' : 'pos'}">${t.type === 'expense' ? '−' : '+'}${money(t.amount)}</b>`, `data-edit="tx" data-id="${t.id}"`);
const byDate = (a, b) => (a.date || '').localeCompare(b.date || '') || (a.time || '').localeCompare(b.time || '');
const newest = a => [...a].sort((x, y) => byDate(y, x));
const dueRow = d => { const left = daysBetween(today(), d.date || today()); return `<div class="r"><button class="check${d.paid ? ' on' : ''}" data-paid="${d.id}" aria-label="تسویه شد" aria-pressed="${!!d.paid}"><i></i></button><button class="r" style="flex:1;border:0" data-edit="dues" data-id="${d.id}"><span class="${d.paid ? 'done' : ''}">${esc(d.title)}<div class="m">${esc(d.kind)} · ${nice(d.date)}${d.paid ? '' : left < 0 ? ` · <b class="neg">${fa(-left)} روز گذشته</b>` : (left ? ` · ${fa(left)} روز دیگه` : " · امروز")}</div></span><b>${money(d.amount)}</b></button>${d.paid ? '' : `<button class="check" data-ics="${d.id}" aria-label="افزودن به تقویم گوشی">${ic('calendar')}</button>`}</div>`; };

function alerts() {
  const t = today(), out = [];
  S.dues.filter(d => !d.paid && d.date && daysBetween(t, d.date) <= 7).sort(byDate).forEach(d => out.push([`${esc(d.kind)}: ${esc(d.title)}`, nice(d.date), 'finance']));
  S.people.filter(p => !p.inactive && p.contractEnd && daysBetween(t, p.contractEnd) <= 30).forEach(p => out.push([`قرارداد ${esc(p.name)}`, nice(p.contractEnd), 'person:' + p.id]));
  S.projects.forEach(p => { const c = projectCalc(S, p.id).cost; if (p.budget && c > p.budget * .9) out.push([`بودجه‌ی ${esc(p.name)}`, fa(Math.round(c / p.budget * 100)) + '٪', 'project:' + p.id]); });
  const m = t.slice(0, 7), [y, mo, d] = parts(t);
  S.recurring.filter(r => !recorded(S, r, m) && Math.min(r.day, monthLen(y, mo)) - d <= 7).forEach(r => out.push([`ثبت نشده: ${esc(r.title)}`, fa(Math.min(r.day, monthLen(y, mo))) + ' ' + MONTHS[mo - 1], 'finance', 'fin:rec']));
  S.budgets.forEach(b => { const used = catSpent(S, b.category, m); if (used >= b.amount * .8) out.push([`سقف ${esc(b.category)}`, fa(Math.round(used / b.amount * 100)) + '٪', 'finance', 'fin:cap']); });
  const low = forecast(S).find(f => f.balance < 0);
  if (low) out.unshift([`کمبود پول در ${MONTHS[low.month - 1]}`, `<b class="neg">${money(low.balance)}</b>`, 'finance', 'fin:cast']);
  return out;
}

/* ---------- views ---------- */
const V = {
  home() {
    const t = today(), m = t.slice(0, 7), month = S.tx.filter(x => x.date?.startsWith(m));
    const inc = sum(month.filter(x => x.type === 'income')), exp = sum(month.filter(x => x.type === 'expense'));
    const open = k => S.dues.filter(d => !d.paid && k.includes(d.kind));
    const tasks = S.tasks.filter(x => x.date === t || (x.date < t && !x.done)).sort(byDate), al = alerts(), b = balance(S);
    return `<header class="head"><div class="bar"><div class="brand"><img src="logo.svg" alt=""><h1>دیوان</h1></div><p>${WEEK[weekday(t)]} ${nice(t)}</p></div>
      <div class="hero"><img src="head.png" alt=""><div><small>موجودی شرکت</small><div class="big" style="font-size:${money(b).length > 11 ? 24 : 34}px">${money(b)}</div><small>تومان</small>${reserved(S) ? `<small>آزاد: ${money(b - reserved(S))}</small>` : ''}</div><img class="flip" src="head.png" alt=""></div><div class="band"></div></header><div class="merlon"></div>
    <main><section class="c"><div class="three">${stat(['درآمد ماه', inc])}${stat(['خرج ماه', exp], 'neg')}${stat(['مانده‌ی ماه', inc - exp], 'pos')}</div></section>
    <div class="menu">${[['finance', 'مالی'], ['partners', 'شرکا'], ['reports', 'گزارش'], ['growth', 'رشد'], ['settings', 'تنظیمات'], ['customers', 'مشتری'], ['invoices', 'فاکتور'], ['contracts', 'قرارداد'], ['services', 'قیمت‌ها'], ['company', 'شرکت']].map(([k, n]) => `<button data-go="${k}">${ic(k)}${n}</button>`).join('')}</div>
    <div class="two"><button class="c" data-go="finance" data-pick="fin:due"><div class="m">طلب‌ها</div><div class="v">${money(sum(open(['طلب', 'چک دریافتی'])))}</div></button><button class="c red" data-go="finance" data-pick="fin:due"><div class="m">بدهی و قسط</div><div class="v">${money(sum(open(['بدهی', 'قسط', 'چک پرداختی'])))}</div></button></div>
    ${al.length ? card('هشدارها', al.slice(0, 6).map(([a, c, go, pick]) => row(a, `<span class="m">${c}</span>`, `data-go="${go}"${pick ? ` data-pick="${pick}"` : go === 'finance' ? ' data-pick="fin:due"' : ''}`)).join('')) : ''}
    ${card('امروز', (tasks.length ? tasks.map(taskRow).join('') : '<p class="m">برای امروز کاری ثبت نشده.</p>') + `<div class="btns">${addBtn('tasks', 'کار جدید', { date: t })}</div>`)}
    ${card('<label for="note" style="margin:0;color:inherit;font-size:14px">یادداشت</label>', `<textarea id="note" placeholder="هر چی باید یادت بمونه…">${esc(S.note)}</textarea>`, 'gold')}</main>`;
  },
  projects() {
    const f = tab.pst || 'همه', items = S.projects.filter(p => f === 'همه' || p.status === f);
    return head('پروژه‌ها', `${fa(S.projects.length)} پروژه`) + `<main>${S.projects.length ? chips('pst', list(['همه', ...STATUS])) : ''}
    ${items.map(p => { const c = projectCalc(S, p.id); return `<button class="c" data-go="project:${p.id}">${row(`<b>${esc(p.name)}</b>`, `<span class="m">${esc(p.category || '')} · ${esc(p.status || '')}</span>`)}<div class="m">${p.budget ? `خرج ${money(c.cost)} از بودجه‌ی ${money(p.budget)}` : 'بودجه ثبت نشده'} · ${fa(S.members.filter(m => m.projectId === p.id).length)} نفر</div>${p.budget ? bar(c.cost, p.budget) : ''}</button>`; }).join('')}
    ${S.projects.length ? addBtn('projects', 'پروژه‌ی جدید') : empty('هنوز پروژه‌ای نداری. اولیش رو بساز.', 'projects', 'پروژه‌ی جدید')}</main>`;
  },
  project(id) {
    const p = find('projects', id); if (!p) return V.projects();
    const c = projectCalc(S, id), at = tab.pr || 'work', pre = { projectId: id };
    let body;
    if (at === 'work') {
      const tasks = S.tasks.filter(t => t.projectId === id).sort(byDate), secs = [...new Set(tasks.map(t => t.section || 'عمومی'))];
      body = secs.map(s => card(esc(s), tasks.filter(t => (t.section || 'عمومی') === s).map(taskRow).join(''))).join('') + addBtn('tasks', 'بخش / کار جدید', pre)
        + (p.plan ? card('برنامه‌ریزی', `<p style="white-space:pre-wrap;font-size:14px">${esc(p.plan)}</p>`) : '');
    } else if (at === 'team') {
      const mem = S.members.filter(m => m.projectId === id);
      body = card('کیا کار می‌کنن', mem.map(m => row(`${nameOf('people', m.personId)}<div class="m">${esc(m.duty || '')}</div>`, `<span class="m">${m.pct ? `${fa(m.pct)}٪ از ${m.basis === 'sales' ? 'فروش' : 'سود'} = ${money(c.shareOf(m))}` : find('people', m.personId)?.salary ? 'حقوقی' : '—'}</span>`, `data-edit="members" data-id="${m.id}"`)).join('') || '<p class="m">کسی اضافه نشده.</p>') + addBtn('members', 'عضو', pre);
    } else if (at === 'partners') {
      const st = S.stakes.filter(k => k.projectId === id), cap = S.partners.map(x => [x, sum(S.tx.filter(t => t.type === 'capital' && t.projectId === id && t.partnerId === x.id))]).filter(x => x[1]);
      body = card('سرمایه‌ی آورده', cap.map(([x, v]) => row(esc(x.name), money(v))).join('') || '<p class="m">سرمایه‌ای ثبت نشده.</p>')
        + card('درصد سود شرکا', st.map(k => row(nameOf('partners', k.partnerId), `${fa(k.pct)}٪ = ${money(Math.max(0, c.net) * k.pct / 100)}`, `data-edit="stakes" data-id="${k.id}"`)).join('') || '<p class="m">سهمی تعریف نشده.</p>')
        + `<div class="btns">${addBtn('stakes', 'سهم شریک', pre)}${addBtn('tx', 'آورده', { ...pre, type: 'capital', category: 'سایر' })}</div>`;
    } else {
      body = card('تراکنش‌ها', newest(S.tx.filter(t => t.projectId === id)).map(txRow).join('') || '<p class="m">تراکنشی نیست.</p>') + `<div class="btns">${addBtn('tx', 'دخل', { ...pre, type: 'income', category: 'فروش' })}${addBtn('tx', 'خرج', { ...pre, type: 'expense', category: 'سایر' })}</div>`;
    }
    return head(esc(p.name), `${esc(p.status || '')}${p.deadline ? ' · ددلاین ' + nice(p.deadline) : ''}`, 'projects') + `<main>
    <section class="c"><div class="three">${stat(['فروش', c.sales])}${stat(['خرج', c.cost], 'neg')}${stat(['سود خالص', c.net], c.net < 0 ? 'neg' : 'pos')}</div>
    ${p.budget ? `<div class="m">بودجه ${money(p.budget)} · مانده ${money(p.budget - c.cost)}</div>${bar(c.cost, p.budget)}` : ''}
    <div class="m">سرمایه‌ی آورده ${money(c.capital)} · سهم تیم ${money(c.salesShares + c.profitShares)}</div></section>
    <button class="btn ghost" data-edit="projects" data-id="${id}">ویرایش پروژه</button>
    ${chips('pr', [['work', 'بخش‌ها'], ['team', 'اعضا'], ['partners', 'شرکا'], ['money', 'مالی']])}${body}</main>`;
  },
  team() {
    const at = tab.tm || 'people';
    const av = p => p.photo ? `<img src="${esc(p.photo)}" alt="" style="width:38px;height:38px;border-radius:50%;object-fit:cover;vertical-align:middle;margin-inline-end:8px">` : '';
    const body = at === 'people'
      ? (S.people.length ? card('', S.people.map(p => row(`${av(p)}${esc(p.name)}${p.inactive ? ' <span class="m">(قطع همکاری)</span>' : ''}`, `<span class="m">${esc(p.role || '')}</span>`, `data-go="person:${p.id}"`)).join('')) + addBtn('people', 'نیروی جدید') : empty('هنوز نیرویی اضافه نکردی.', 'people', 'نیروی جدید'))
      : (S.teams.length ? S.teams.map(t => `<button class="c" data-go="group:${t.id}">${row(`<b>${esc(t.name)}</b>`, `<span class="m">${fa(S.people.filter(p => p.teamId === t.id).length)} نفر</span>`)}</button>`).join('') + addBtn('teams', 'تیم جدید') : empty('تیمی نساختی.', 'teams', 'تیم جدید'));
    return head('تیم', `${fa(S.people.filter(p => !p.inactive).length)} نیروی فعال`) + `<main>${chips('tm', [['people', 'نیروها'], ['teams', 'تیم‌ها']])}${body}</main>`;
  },
  group(id) {
    const t = find('teams', id); if (!t) return V.team();
    const ppl = S.people.filter(p => p.teamId === id), prj = S.projects.filter(p => p.teamId === id);
    return head(esc(t.name), t.leadId ? 'سرپرست: ' + nameOf('people', t.leadId) : '', 'team') + `<main>
    ${card('هزینه‌ی حقوق ماهانه', `<div class="v">${money(ppl.filter(p => !p.inactive).reduce((a, p) => a + (p.salary || 0), 0))}</div>${t.about ? `<p class="m">${esc(t.about)}</p>` : ''}`)}
    ${card('اعضا', ppl.map(p => row(esc(p.name), `<span class="m">${esc(p.role || '')}</span>`, `data-go="person:${p.id}"`)).join('') || '<p class="m">توی پرونده‌ی هر نفر، این تیم رو براش انتخاب کن.</p>')}
    ${card('پروژه‌ها', prj.map(p => row(esc(p.name), `<span class="m">${esc(p.status || '')}</span>`, `data-go="project:${p.id}"`)).join('') || '<p class="m">پروژه‌ای به این تیم داده نشده.</p>')}
    <button class="btn ghost" data-edit="teams" data-id="${id}">ویرایش تیم</button></main>`;
  },
  person(id) {
    const p = find('people', id); if (!p) return V.team();
    const at = tab.pn || 'info', m = personMoney(S, id), pre = { personId: id };
    let body;
    if (at === 'info') {
      const age = p.birth ? Math.floor(daysBetween(p.birth, today()) / 365.2425) : null;
      const info = [['سمت', p.role], ['تیم', p.teamId && find('teams', p.teamId)?.name], ['کد ملی', p.nid && fa(p.nid)], ['تولد', p.birth && `${nice(p.birth)} (${fa(age)} سال)`], ['تأهل', p.marital], ['نظام وظیفه', p.military], ['موبایل', p.mobile && fa(p.mobile)], ['تلفن', p.phone && fa(p.phone)], ['آدرس', p.address], ['مدرک', [p.degree, p.field].filter(Boolean).join(' · ')], ['مهارت‌ها', p.skills], ['شروع همکاری', p.start && nice(p.start)], ['قرارداد', p.contract], ['پایان قرارداد', p.contractEnd && nice(p.contractEnd)], ['شبا', p.sheba], ['بیمه', p.insurance], ['تماس اضطراری', p.emergency], ['وسایل تحویلی', p.equipment], ['یادداشت', p.notes]];
      body = card('مشخصات', info.filter(x => x[1]).map(([a, b]) => row(`<span class="m">${a}</span>`, esc(b))).join('') || '<p class="m">هنوز چیزی پر نشده.</p>') + `<button class="btn ghost" data-edit="people" data-id="${id}">ویرایش پرونده</button>`;
    } else if (at === 'money') {
      body = `<div class="two">${card('', stat(['مانده‌ی حقوق این ماه', m.salaryDue]))}${card('', stat(['طلب درصدی', m.shareDue]))}</div>`
        + card('پروژه‌ها', S.members.filter(x => x.personId === id).map(x => row(nameOf('projects', x.projectId), x.pct ? `${fa(x.pct)}٪ از ${x.basis === 'sales' ? 'فروش' : 'سود'}` : '<span class="m">بدون درصد</span>', `data-edit="members" data-id="${x.id}"`)).join('') || '<p class="m">عضو پروژه‌ای نیست.</p>')
        + card('پرداخت‌ها', newest(S.tx.filter(t => t.personId === id)).map(txRow).join('') || '<p class="m">پرداختی ثبت نشده.</p>')
        + `<div class="btns">${addBtn('members', 'پروژه', pre)}${addBtn('tx', 'حقوق', { ...pre, type: 'expense', category: 'حقوق', amount: m.salaryDue || undefined })}${addBtn('tx', 'درصد', { ...pre, type: 'expense', category: 'سهم درصدی' })}</div><button class="btn ghost" data-biz="slip" data-id="${id}">فیش حقوقی</button>`;
    } else if (at === 'files') {
      body = card('قرارداد و مدارک', S.files.filter(f => f.personId === id).map(f => `<div class="r"><button class="r" style="border:0" data-file="${f.id}"><span>${esc(f.name)}</span></button><button class="m" data-rmfile="${f.id}">حذف</button></div>`).join('') || '<p class="m">فایلی اضافه نشده.</p>') + `<label class="btn">+ افزودن فایل<input type="file" id="upload" data-person="${id}" hidden></label><p class="m">اگه گیت‌هاب وصل باشه، فایل‌ها هم رمزنگاری‌شده سینک میشن. توی بک‌آپ هم هستن.</p>`;
    } else {
      body = card('مرخصی استحقاقی باقی‌مونده‌ی امسال', `<div class="v">${fa(leaveLeft(S, id))} روز</div>`)
        + card('سابقه', S.leaves.filter(l => l.personId === id).sort((a, b) => b.from.localeCompare(a.from)).map(l => row(`${esc(l.kind)}<div class="m">${nice(l.from)}${l.desc ? ' · ' + esc(l.desc) : ''}</div>`, fa(l.days) + ' روز', `data-edit="leaves" data-id="${l.id}"`)).join('') || '<p class="m">مرخصی ثبت نشده.</p>') + addBtn('leaves', 'مرخصی', pre);
    }
    return head(esc(p.name), esc(p.role || ''), 'team') + `<main>${chips('pn', [['info', 'مشخصات'], ['money', 'مالی'], ['files', 'قرارداد'], ['leave', 'مرخصی']])}${body}</main>`;
  },
  finance() {
    const at = tab.fin || 'tx';
    let body;
    if (at === 'tx') {
      body = `<div class="btns">${addBtn('tx', 'دخل', { type: 'income', category: 'فروش' })}${addBtn('tx', 'خرج', { type: 'expense', category: 'سایر' })}${addBtn('tx', 'سرمایه', { type: 'capital', category: 'سایر', partnerId: 'me' })}</div>`
        + (S.tx.length ? card('تراکنش‌ها', newest(S.tx).map(txRow).join('')) : empty('هنوز دخل و خرجی ثبت نشده.'));
    } else if (at === 'rec') {
      const m = today().slice(0, 7);
      body = addBtn('recurring', 'هزینه‌ی تکراری') + (S.recurring.length
        ? card(`ماهی ${money(sum(S.recurring))} تومان`, [...S.recurring].sort((a, b) => a.day - b.day).map(r => `<div class="r"><button class="r" style="flex:1;border:0" data-edit="recurring" data-id="${r.id}"><span>${esc(r.title)}<div class="m">${fa(r.day)}‌ام هر ماه · ${money(r.amount)}</div></span></button>${recorded(S, r, m) ? '<span class="m">✓ ثبت شد</span>' : `<button class="chip" data-rec="${r.id}">ثبت این ماه</button>`}</div>`).join(''))
        : empty('اجاره، اینترنت و سرور رو یه بار تعریف کن.'))
        + '<p class="m">حقوق و قسط رو اینجا نذار؛ از پرونده‌ی نیرو و بخش طلب و بدهی حساب میشن.</p>';
    } else if (at === 'cap') {
      const m = today().slice(0, 7);
      body = addBtn('budgets', 'سقف برای یه دسته') + (S.budgets.length
        ? S.budgets.map(b => { const used = catSpent(S, b.category, m); return `<button class="c" data-edit="budgets" data-id="${b.id}">${row(`<b>${esc(b.category)}</b>`, `<span class="m">${fa(Math.round(used / b.amount * 100))}٪</span>`)}<div class="m">${money(used)} از ${money(b.amount)} · ${used > b.amount ? `<b class="neg">${money(used - b.amount)} بیشتر از سقف</b>` : `مانده ${money(b.amount - used)}`}</div>${bar(used, b.amount)}</button>`; }).join('')
        : empty('مثلاً برای تبلیغات سقف ماهانه بذار.'));
    } else if (at === 'fund') {
      const m = today().slice(0, 7), free = balance(S) - reserved(S);
      body = card('', `<div class="two">${stat(['کنار گذاشته', reserved(S)])}${stat(['موجودی آزاد', free], free < 0 ? 'neg' : 'pos')}</div>`) + addBtn('funds', 'صندوق جدید')
        + (S.funds.length ? S.funds.map(f => card('', `${row(`<b>${esc(f.name)}</b>`, '<span class="m">ویرایش / برداشت</span>', `data-edit="funds" data-id="${f.id}"`)}<div class="m">${money(f.saved)}${f.target ? ' از ' + money(f.target) : ''} تومان</div>${f.target ? `<div class="bar2"><i style="width:${Math.min(100, f.saved / f.target * 100)}%"></i></div>` : ''}${f.monthly ? (f.last === m ? '<div class="m">✓ سهم این ماه کنار رفت</div>' : `<button class="chip" data-fund="${f.id}">کنار گذاشتن ${money(f.monthly)}</button>`) : ''}`)).join('') : empty('برای مالیات، بیمه یا عیدی پول کنار بذار.'))
        + '<p class="m">پول صندوق از موجودی کم نمیشه، فقط جدا نشونش میدیم. وقتی خرجش کردی، خرج رو ثبت کن و مبلغ صندوق رو هم کم کن.</p>';
    } else if (at === 'cast') {
      body = forecast(S).map(f => card(`${MONTHS[f.month - 1]} ${fa(f.year)}`, [['طلب‌هایی که می‌رسه', f.income, '+'], ['حقوق', f.salaries, '−'], ['سهم درصدی تیم', f.shares, '−'], ['هزینه‌ی تکراری', f.fixed, '−'], ['قسط، بدهی و چک', f.debts, '−']].filter(x => x[1]).map(([a, v, sign]) => row(a, `${sign}${money(v)}`)).join('') + row('<b>مانده‌ی آخر ماه</b>', `<b class="${f.balance < 0 ? 'neg' : 'pos'}">${money(f.balance)}</b>`))).join('')
        + '<p class="m">فروش آینده حساب نشده؛ فقط پول‌هایی که ثبت کردی.</p>';
    } else {
      const open = S.dues.filter(d => !d.paid).sort(byDate), paid = newest(S.dues.filter(d => d.paid));
      body = addBtn('dues', 'طلب / بدهی / قسط / چک') + (open.length ? card('باز', open.map(dueRow).join('')) : empty('مورد بازی نداری.'))
        + (paid.length ? card('تسویه‌شده', paid.map(dueRow).join('')) : '')
        + '<p class="m">تیک زدن فقط وضعیت رو عوض می‌کنه. اگه پول جابه‌جا شده، دخل یا خرجش رو هم ثبت کن.</p>';
    }
    return head('مالی', 'موجودی: ' + money(balance(S)) + ' تومان', 'home') + `<main>${chips('fin', [['tx', 'دخل و خرج'], ['due', 'طلب و بدهی'], ['rec', 'تکراری'], ['cap', 'سقف خرج'], ['fund', 'صندوق‌ها'], ['cast', 'پیش‌بینی']])}${body}</main>`;
  },
  partners() {
    return head('شرکا', 'سرمایه، سود و تسویه', 'home') + `<main>${S.partners.map(p => { const m = partnerMoney(S, p.id); return card('', `${row(`<b>${esc(p.name)}</b>`, '<span class="m">ویرایش</span>', `data-edit="partners" data-id="${p.id}"`)}<div class="three">${stat(['آورده', m.capital])}${stat(['سهم سود', m.earned], 'pos')}${stat(['مانده‌ی طلب', m.due])}</div>
      ${S.stakes.filter(k => k.partnerId === p.id).map(k => row(nameOf('projects', k.projectId), fa(k.pct) + '٪')).join('')}<div class="btns">${addBtn('tx', 'پرداخت سود', { type: 'expense', category: 'سود شریک', partnerId: p.id })}${addBtn('tx', 'آورده', { type: 'capital', category: 'سایر', partnerId: p.id })}</div>`); }).join('')}
      <div class="btns">${addBtn('partners', 'شریک جدید')}${addBtn('stakes', 'سهم در پروژه')}</div><button class="btn ghost" data-act="print">ذخیره‌ی گزارش PDF</button></main>`;
  },
  reports() {
    let [y, m] = parts(today()); const months = [];
    for (let i = 0; i < 6; i++) { months.unshift([y, m]); if (--m < 1) { m = 12; y--; } }
    const data = months.map(([y, m]) => { const t = S.tx.filter(x => x.date?.startsWith(`${y}/${pad(m)}`)); return { n: MONTHS[m - 1], i: sum(t.filter(x => x.type === 'income')), e: sum(t.filter(x => x.type === 'expense')) }; });
    const max = Math.max(1, ...data.flatMap(d => [d.i, d.e]));
    const svg = `<svg class="chart" viewBox="0 0 330 160" role="img" aria-label="درآمد و خرج شش ماه اخیر">${data.map((d, k) => { const x = 330 - (k + 1) * 55 + 10; return `<rect x="${x + 18}" y="${135 - d.i / max * 125}" width="15" height="${d.i / max * 125}" fill="#1F4373"/><rect x="${x}" y="${135 - d.e / max * 125}" width="15" height="${d.e / max * 125}" fill="#9A4128"/><text x="${x + 17}" y="153" text-anchor="middle" font-size="11" fill="#111B33">${d.n}</text>`; }).join('')}<path d="M0 135.500H330" stroke="#C9A15A"/></svg>`;
    const cats = {}; S.tx.filter(t => t.type === 'expense' && t.date?.startsWith(today().slice(0, 7))).forEach(t => cats[t.category] = (cats[t.category] || 0) + t.amount);
    return head('گزارش‌ها', 'شش ماه اخیر', 'home') + `<main>${card('<span class="pos">■ درآمد</span> · <span class="neg">■ خرج</span>', svg)}
    ${card('ماه به ماه', [...data].reverse().map(d => row(d.n, `<span class="m">درآمد ${money(d.i)} · خرج ${money(d.e)}</span>`)).join(''))}
    ${card('خرج این ماه به تفکیک دسته', Object.entries(cats).sort((a, b) => b[1] - a[1]).map(([k, v]) => row(esc(k), money(v))).join('') || '<p class="m">خرجی ثبت نشده.</p>')}
    ${card('سود پروژه‌ها', S.projects.map(p => row(esc(p.name), money(projectCalc(S, p.id).net))).join('') || '<p class="m">پروژه‌ای نیست.</p>')}
    <div class="btns"><button class="btn" data-act="csv">خروجی اکسل (CSV)</button><button class="btn ghost" data-act="print">ذخیره‌ی PDF</button></div></main>`;
  },
  growth() {
    const f = tab.gr || 'همه', items = newest(S.experiments.map(x => ({ ...x, date: x.start }))).filter(x => f === 'همه' || x.status === f);
    const done = S.experiments.filter(x => ['جواب داد', 'جواب نداد'].includes(x.status));
    const total = k => S.experiments.reduce((a, x) => a + (x[k] || 0), 0);
    return head('اتاق رشد', 'هر ایده‌ی فروش، یه آزمایش کوچیک', 'home') + `<main>
    ${S.experiments.length ? card('', `<div class="three">${stat(['هزینه', total('cost')], 'neg')}${stat(['فروش', total('revenue')], 'pos')}<div><div class="m">جواب داد</div><div class="v">${fa(done.filter(x => x.status === 'جواب داد').length)} از ${fa(done.length)}</div></div></div>`) + chips('gr', list(['همه', ...EXP_STATE])) : ''}
    ${items.map(x => { const left = x.status === 'در حال اجرا' && x.start ? (x.days || 0) - daysBetween(x.start, today()) : null; return `<button class="c" data-edit="experiments" data-id="${x.id}">${row(`<b>${esc(x.title)}</b>`, `<span class="m">${esc(x.status)}</span>`)}<div class="m">هزینه ${money(x.cost || 0)} · فروش ${money(x.revenue || 0)} · ${fa(x.customers || 0)}${x.goal ? ' از ' + fa(x.goal) : ''} مشتری</div>${x.cost && x.customers ? `<div class="m">هر مشتری ${money(x.cost / x.customers)} تومان</div>` : ''}${left === null ? '' : `<div class="m">${left > 0 ? fa(left) + ' روز مونده' : '<b class="neg">وقتشه نتیجه رو ثبت کنی</b>'}</div>`}</button>`; }).join('')}
    ${S.experiments.length ? addBtn('experiments', 'آزمایش جدید') : empty('یه ایده‌ی فروش رو امتحان کن و نتیجه‌ش رو ثبت کن.', 'experiments', 'آزمایش جدید')}
    <p class="m">هزینه‌ی آزمایش خودکار وارد خرج شرکت نمیشه؛ از بخش مالی ثبتش کن.</p></main>`;
  },
  calendar() {
    const t = today(); cal ||= { y: parts(t)[0], m: parts(t)[1], sel: t };
    const { y, m, sel } = cal, pre = weekday(J(y, m, 1));
    let cells = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'].map(x => `<span class="m">${x}</span>`).join('') + '<span></span>'.repeat(pre);
    for (let d = 1; d <= monthLen(y, m); d++) {
      const s = J(y, m, d), hol = (pre + d - 1) % 7 === 6 || HOLIDAYS.includes(`${pad(m)}/${pad(d)}`);
      const has = S.tasks.some(x => x.date === s && !x.done) || S.dues.some(x => x.date === s && !x.paid);
      cells += `<button class="${[hol ? 'hol' : '', s === t ? 'today' : '', s === sel ? 'sel' : ''].join(' ')}" data-day="${s}" aria-label="${nice(s)}">${fa(d)}${has ? '<b></b>' : ''}</button>`;
    }
    const day = (label, s) => { const a = S.tasks.filter(x => x.date === s).sort(byDate), du = S.dues.filter(x => x.date === s); return card(`${label} · ${nice(s)}`, (a.map(taskRow).join('') + du.map(dueRow).join('') || '<p class="m">کاری نیست.</p>') + `<div class="btns">${addBtn('tasks', 'کار', { date: s })}</div>`); };
    return head('تقویم', `${MONTHS[m - 1]} ${fa(y)}`) + `<main><div class="btns"><button class="btn ghost" data-month="-1">ماه قبل</button><button class="btn ghost" data-day="${t}">امروز</button><button class="btn ghost" data-month="1">ماه بعد</button></div>
      <section class="c"><div class="cal">${cells}</div></section>${sel === t ? day('امروز', t) + day('فردا', addDays(t, 1)) : day(WEEK[weekday(sel)], sel)}
      <p class="m">فقط تعطیلات ثابت شمسی و جمعه‌ها قرمزن. تعطیلات قمری رو حساب نمی‌کنه.</p></main>`;
  },
  settings() {
    const c = V.cfg || {};
    return head('تنظیمات', 'قفل، بک‌آپ و گیت‌هاب', 'home') + `<main>
    ${card('قفل برنامه', `<form id="pwform"><label>رمز جدید (حداقل ۴ رقم)<input type="password" name="pw" autocomplete="new-password"></label><div class="btns" style="margin-top:8px"><button class="btn">ثبت رمز</button>${V.hasLock ? '<button class="btn danger" type="button" data-act="nolock">برداشتن قفل</button>' : ''}</div></form><p class="m">قفل جلوی باز کردن برنامه رو می‌گیره، ولی دیتای روی خود دستگاه رو رمزنگاری نمی‌کنه.</p>`)}
    ${card('بک‌آپ', `<div class="btns"><button class="btn" data-act="backup">دانلود بک‌آپ</button><label class="btn ghost">برگردوندن<input type="file" id="restore" accept=".json" hidden></label></div><p class="m">فایل بک‌آپ رمزنگاری نیست و همه‌ی اطلاعات توشه. جای امن نگهش دار.</p>`)}
    ${card('سینک با گیت‌هاب', `<form id="gh"><label>نام کاربری<input name="owner" value="${esc(c.owner || '')}" dir="ltr" autocapitalize="off"></label><label>اسم مخزن خصوصی<input name="repo" value="${esc(c.repo || 'divan-data')}" dir="ltr" autocapitalize="off"></label><label>توکن<input type="password" name="token" value="${esc(c.token || '')}" dir="ltr" autocomplete="off"></label><label>رمز رمزنگاری دیتا (حداقل ۸ حرف)<input type="password" name="pass" value="${esc(c.pass || '')}" autocomplete="off"></label>
      <div class="btns" style="margin-top:10px"><button class="btn">اتصال و ذخیره</button>${V.cfg ? '<button class="btn ghost" type="button" data-act="sync">همین الان سینک کن</button><button class="btn danger" type="button" data-act="unlink">قطع اتصال</button>' : ''}</div></form><p class="m">این رمز رو گم نکن؛ بدون اون دیتای روی گیت‌هاب باز نمیشه.</p>`)}</main>`;
  },
};

function render() {
  if (!unlocked) return lockScreen();
  const [name, id] = view;
  $('#app').innerHTML = V[name](id) + `<nav><div>${[['home', 'خانه'], ['projects', 'پروژه‌ها'], null, ['team', 'تیم'], ['calendar', 'تقویم']].map(x => x ? `<button data-go="${x[0]}" class="${name === x[0] || (x[0] === 'projects' && name === 'project') || (x[0] === 'team' && ['person', 'group'].includes(name)) ? 'a' : ''}">${ic(x[0])}${x[1]}</button>` : '<button class="add" data-act="quick" aria-label="افزودن">+</button>').join('')}</div></nav>`;
}
async function lockScreen() {
  const lock = await get('lock');
  $('#app').innerHTML = `<div class="lock"><img src="column.svg" alt=""><h1>دیوان</h1><p>دفتر و دستک شرکت تو</p><form id="unlock">${lock ? '<input type="password" name="pw" aria-label="رمز" placeholder="رمز" autocomplete="current-password">' : ''}<div style="margin-top:10px"><button class="btn">ورود</button></div></form><div class="band" style="width:100%"></div></div>`;
  $('#unlock').onsubmit = async e => {
    e.preventDefault();
    if (lock && await hashPw(e.target.pw.value, lock.salt) !== lock.hash) return toast('رمز درست نیست');
    unlocked = true; render(); pullOnOpen();
  };
}

/* ---------- files, export ---------- */
function download(name, blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); }
const stamp = () => today().replace(/\//g, '-');
function csv() {
  const q = v => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const rows = [['تاریخ', 'نوع', 'مبلغ', 'دسته', 'پروژه', 'نیرو', 'شریک', 'توضیح'], ...newest(S.tx).map(t => [t.date, { income: 'درآمد', expense: 'خرج', capital: 'سرمایه' }[t.type], t.amount, t.category, find('projects', t.projectId)?.name, find('people', t.personId)?.name, find('partners', t.partnerId)?.name, t.desc])];
  download(`divan-${stamp()}.csv`, new Blob(['\ufeff' + rows.map(r => r.map(q).join(',')).join('\r\n')], { type: 'text/csv' }));
}
function ics(id) {
  const d = find('dues', id), g = jToDate(...parts(d.date)), ds = `${g.getFullYear()}${pad(g.getMonth() + 1)}${pad(g.getDate())}`;
  const title = `${d.kind}: ${d.title}`.replace(/[\\;,]/g, '\\$&').replace(/\n/g, ' ');
  download('divan-reminder.ics', new Blob([['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Divan//FA', 'BEGIN:VEVENT', `UID:${d.id}@divan`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART;VALUE=DATE:${ds}`, `SUMMARY:${title}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${title}`, 'TRIGGER:-PT15H', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')], { type: 'text/calendar' }));
}
async function backup() {
  const blobs = {};
  for (const f of S.files) { const b = await get('file:' + f.id); if (b) blobs[f.id] = { type: b.type, data: b64(await b.arrayBuffer()) }; }
  download(`divan-backup-${stamp()}.json`, new Blob([JSON.stringify({ app: 'divan', state: S, blobs })], { type: 'application/json' }));
}
const valid = s => s && s.v === 1 && LISTS.every(k => Array.isArray(s[k]) && s[k].every(x => x && /^[\w-]+$/.test(x.id)));
async function restore(file) {
  let o; try { o = JSON.parse(await file.text()); } catch { o = null; }
  if (o?.app !== 'divan' || !valid(upgrade(o.state))) return toast('این فایل بک‌آپ دیوان نیست');
  if (!confirm('دیتای فعلی با این بک‌آپ جایگزین بشه؟')) return;
  for (const [id, b] of Object.entries(o.blobs || {})) await put('file:' + id, new Blob([unb64(b.data)], { type: b.type }));
  S = o.state; await save(); render(); toast('برگشت');
}

/* ---------- GitHub sync (encrypted, private repo only) ---------- */
const api = (c, path, init = {}) => fetch(`https://api.github.com/repos/${encodeURIComponent(c.owner)}/${encodeURIComponent(c.repo)}${path}`, { ...init, cache: 'no-store', headers: { Authorization: 'Bearer ' + c.token, Accept: 'application/vnd.github+json' } });
const PATH = '/contents/divan.enc.json';
async function remoteFile(c, path = PATH) {
  const r = await api(c, path);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('GitHub ' + r.status);
  const j = await r.json();
  let content = j.content;
  if (!content) { const b = await api(c, '/git/blobs/' + j.sha); if (!b.ok) throw new Error('GitHub ' + b.status); content = (await b.json()).content; }
  return { sha: j.sha, text: td.decode(unb64(content.replace(/\n/g, ''))) };
}
async function putRemote(c, path, text, sha) {
  const r = await api(c, path, { method: 'PUT', body: JSON.stringify({ message: 'divan sync', content: b64(te.encode(text)), ...(sha ? { sha } : {}) }) });
  if (!r.ok) throw new Error('GitHub ' + r.status);
  return (await r.json()).content.sha;
}
/* contract files: one encrypted file each under files/ */
async function syncFiles(c) {
  const r = await api(c, '/contents/files');
  if (!r.ok && r.status !== 404) throw new Error('GitHub ' + r.status);
  const remote = new Map((r.ok ? await r.json() : []).map(x => [x.name, x.sha]));
  let got = false;
  for (const f of S.files) {
    const name = f.id + '.enc', local = await get('file:' + f.id);
    if (local && !remote.has(name)) {
      await putRemote(c, '/contents/files/' + name, await seal({ type: local.type, data: b64(await local.arrayBuffer()) }, c.pass));
    } else if (!local && remote.has(name)) {
      const o = await unseal((await remoteFile(c, '/contents/files/' + name)).text, c.pass);
      await put('file:' + f.id, new Blob([unb64(o.data)], { type: o.type })); got = true;
    }
  }
  /* delete only what the user explicitly removed */
  for (const id of S.gone || []) {
    const name = id + '.enc';
    if (!remote.has(name) || S.files.some(f => f.id === id)) continue;
    const d = await api(c, '/contents/files/' + name, { method: 'DELETE', body: JSON.stringify({ message: 'divan sync', sha: remote.get(name) }) });
    if (!d.ok) throw new Error('GitHub ' + d.status);
  }
  return got;
}
let syncing = false, again = false;
async function sync(quiet) {
  const c = await get('gh'); if (!c) return;
  if (syncing) { again = true; return; }
  syncing = true;
  try {
    const repo = await api(c, ''); if (!repo.ok) throw new Error('GitHub ' + repo.status);
    if (!(await repo.json()).private) { toast('این مخزن عمومیه! سینک نکردم. خصوصیش کن.'); return; }
    const remote = await remoteFile(c), last = await get('sha'), dirty = await get('dirty');
    let push = dirty || !remote;
    if (remote && remote.sha !== last) {
      const data = await unseal(remote.text, c.pass);
      if (!valid(upgrade(data))) throw new Error('bad data');
      const takeRemote = !dirty || confirm('هم این دستگاه و هم گیت‌هاب تغییر کرده.\nتأیید = نسخه‌ی گیت‌هاب بیاد\nلغو = نسخه‌ی همین دستگاه بره بالا');
      if (takeRemote) { if (dirty) await put('before-sync', S); S = data; await put('state', S); await put('sha', remote.sha); await put('dirty', false); push = false; if (!$('#sheet').innerHTML) render(); }
      else push = true;
    }
    if (push) {
      const version = S.updated;
      await put('sha', await putRemote(c, PATH, await seal(S, c.pass), remote?.sha));
      await put('dirty', S.updated !== version);
    }
    if (await syncFiles(c) && !$('#sheet').innerHTML) render();
    if (!quiet) toast('سینک شد');
  } catch (e) {
    toast(e.name === 'OperationError' ? 'رمز رمزنگاری درست نیست' : 'سینک نشد؛ اینترنت، توکن و اسم مخزن رو چک کن');
  } finally { syncing = false; if (again) { again = false; autoPush(); } }
}
let pushTimer;
const autoPush = () => { clearTimeout(pushTimer); pushTimer = setTimeout(() => navigator.onLine && sync(true), 4000); };
const pullOnOpen = () => navigator.onLine && sync(true);

/* ---------- events ---------- */
const ACT = {
  close: closeSheet, csv, backup, print: () => print(), sync: () => sync(),
  quick: () => openSheet(`<h2>چی اضافه کنم؟</h2><div class="btns">${[['tx', 'دخل', { type: 'income', category: 'فروش' }], ['tx', 'خرج', { type: 'expense', category: 'سایر' }], ['tasks', 'کار', {}], ['people', 'نیرو', {}], ['projects', 'پروژه', {}], ['dues', 'طلب / قسط', {}], ['tx', 'سرمایه', { type: 'capital', category: 'سایر', partnerId: 'me' }], ['leaves', 'مرخصی', {}]].map(([k, n, p]) => addBtn(k, n, p)).join('')}</div><div class="btns" style="margin-top:10px"><button class="btn ghost" data-a="close">بستن</button></div>`),
  nolock: async () => { await del('lock'); V.hasLock = false; render(); toast('قفل برداشته شد'); },
  unlink: async () => { await del('gh'); await del('sha'); V.cfg = null; render(); },
};
document.addEventListener('click', async e => {
  if (e.target.classList?.contains('shade')) return closeSheet();
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.a === 'close') closeSheet();
  else if (d.go) { if (d.pick) { const [k, v] = d.pick.split(':'); tab[k] = v; } const [n, id] = d.go.split(':'); if (id && id !== view[1]) { delete tab.pr; delete tab.pn; } view = [n, id]; if (n === 'settings') { V.cfg = await get('gh'); V.hasLock = !!await get('lock'); } render(); scrollTo(0, 0); }
  else if (d.add) edit(d.add, null, JSON.parse(d.preset || '{}'));
  else if (d.edit) edit(d.edit, d.id);
  else if (d.act) ACT[d.act]();
  else if (d.tab) { tab[d.tab] = d.v; render(); }
  else if (d.done) { const t = find('tasks', d.done); t.done = !t.done; await save(); render(); }
  else if (d.paid) { const t = find('dues', d.paid); t.paid = !t.paid; await save(); render(); }
  else if (d.ics) ics(d.ics);
  else if (d.fund) { const f = find('funds', d.fund), m = today().slice(0, 7); if (f.last === m) return; f.saved = (f.saved || 0) + f.monthly; f.last = m; await save(); render(); toast('کنار گذاشته شد'); }
  else if (d.rec) { const r = find('recurring', d.rec); if (recorded(S, r, today().slice(0, 7))) return; S.tx.push({ id: uid(), type: 'expense', amount: r.amount, date: today(), category: r.category, projectId: r.projectId || '', desc: r.title, recurringId: r.id }); await save(); render(); toast('خرج ثبت شد'); }
  else if (d.day) { const [y, m] = parts(d.day); cal = { y, m, sel: d.day }; render(); }
  else if (d.month) { let m = cal.m + +d.month, y = cal.y; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } cal = { y, m, sel: J(y, m, 1) }; render(); }
  else if (d.file) { const f = find('files', d.file), blob = await get('file:' + d.file); blob ? download(f.name, blob) : toast('هنوز دانلود نشده؛ از تنظیمات سینک کن'); }
  else if (d.rmfile && confirm('این فایل حذف بشه؟')) { S.files = S.files.filter(x => x.id !== d.rmfile); (S.gone ||= []).push(d.rmfile); await del('file:' + d.rmfile); await save(); render(); }
});
let noteTimer;
document.addEventListener('input', e => { if (e.target.id === 'note') { S.note = e.target.value; clearTimeout(noteTimer); noteTimer = setTimeout(save, 500); } });
document.addEventListener('change', async e => {
  const el = e.target, f = el.files?.[0];
  if (el.id === 'upload' && f) {
    if (f.size > 10e6) return toast('فایل باید کمتر از ۱۰ مگابایت باشه');
    const id = uid(); await put('file:' + id, f); S.files.push({ id, personId: el.dataset.person, name: f.name }); await save(); render();
  }
  if (el.id === 'restore' && f) restore(f);
});
document.addEventListener('submit', async e => {
  if (e.target.id === 'pwform') {
    e.preventDefault(); const pw = e.target.pw.value;
    if (pw.length < 4) return toast('حداقل ۴ رقم');
    const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
    await put('lock', { salt, hash: await hashPw(pw, salt) }); V.hasLock = true; render(); toast('رمز ثبت شد');
  }
  if (e.target.id === 'gh') {
    e.preventDefault();
    const c = Object.fromEntries(['owner', 'repo', 'token', 'pass'].map(k => [k, e.target.elements[k].value.trim()]));
    if (!c.owner || !c.repo || !c.token || c.pass.length < 8) return toast('همه رو پر کن؛ رمز حداقل ۸ حرف');
    const prev = await get('gh');
    if (prev?.repo !== c.repo || prev?.owner !== c.owner) await del('sha');
    await put('gh', c); V.cfg = c; render(); sync();
  }
});
/* lock again after 5 minutes in background */
let hiddenAt = 0;
document.addEventListener('visibilitychange', async () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (unlocked && hiddenAt && Date.now() - hiddenAt > 3e5 && await get('lock')) { unlocked = false; closeSheet(); render(); }
});

(async () => {
  try { S = upgrade(await get('state')) || blank(); }
  catch { $('#app').innerHTML = '<p style="padding:24px">ذخیره‌سازی مرورگر در دسترس نیست. حالت Private رو خاموش کن.</p>'; return; }
  navigator.storage?.persist?.();
  render();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
})();
