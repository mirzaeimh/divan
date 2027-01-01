/* Customers, price list, invoices, contracts, payslips */
const STAGES = ['سرنخ', 'تماس گرفته شد', 'پیشنهاد فرستاده شد', 'مذاکره', 'مشتری شد', 'از دست رفت'];
const CLOSED = ['مشتری شد', 'از دست رفت'];
const CONTRACTS = ['همکاری', 'پروژه', 'شراکت', 'محرمانگی'];
const blankLine = '................';
const toFollow = () => S.customers.filter(c => c.next && c.next <= today() && !CLOSED.includes(c.stage)).sort((a, b) => a.next.localeCompare(b.next));

function invoiceTotal(v) {
  const sub = (v.items || []).reduce((a, i) => a + Math.round((i.qty || 0) * (i.price || 0)), 0);
  const discount = Math.min(v.discount || 0, sub);
  const tax = Math.round((sub - discount) * (v.tax || 0) / 100);
  return { sub, discount, tax, total: sub - discount + tax };
}

function contractText(o) {
  const co = S.company.name || blankLine, who = o.party || blankLine, nid = o.nid ? fa(o.nid) : blankLine;
  const amount = o.amount ? money(o.amount) + ' تومان' : blankLine, pct = o.pct ? fa(o.pct) + ' درصد' : blankLine;
  const months = o.months ? fa(o.months) + ' ماه' : blankLine, subject = o.subject || blankLine;
  const intro = `این قرارداد در تاریخ ${nice(o.date || today())} بین «${co}» (طرف اول) و «${who}» با کد ملی ${nid} (طرف دوم) بسته می‌شود.`;
  const end = 'حل اختلاف: طرفین ابتدا با گفت‌وگو و سپس از مراجع قانونی پیگیری می‌کنند.\nاین قرارداد در دو نسخه با ارزش یکسان تنظیم شد.';
  const body = {
    'همکاری': [`موضوع: همکاری طرف دوم در زمینه‌ی ${subject}.`, `مدت: ${months} از تاریخ قرارداد.`, `حق‌الزحمه: ماهانه ${amount}. در صورت همکاری درصدی: ${pct}.`, 'تعهدات طرف دوم: انجام کارهای محول‌شده در زمان توافق‌شده و حفظ اطلاعات شرکت.', 'تعهدات طرف اول: پرداخت به‌موقع و فراهم کردن ابزار و دسترسی لازم.', 'فسخ: هر طرف با اعلام کتبی ۳۰ روز قبل می‌تواند همکاری را تمام کند.'],
    'پروژه': [`موضوع: انجام پروژه‌ی ${subject}.`, `مدت تحویل: ${months}.`, `مبلغ کل: ${amount}، با زمان‌بندی پرداخت: ${blankLine}`, 'تغییر در دامنه‌ی کار با توافق کتبی و تعیین هزینه و زمان جدید انجام می‌شود.', 'مالکیت خروجی کار پس از تسویه‌ی کامل منتقل می‌شود.', `دوره‌ی پشتیبانی و رفع اشکال: ${blankLine}`],
    'شراکت': [`موضوع: شراکت در ${subject}.`, `آورده‌ی طرف دوم: ${amount}.`, `سهم طرف دوم از سود خالص: ${pct}. سهم زیان به نسبت: ${blankLine}`, `مدت: ${months}.`, `وظایف هر طرف: ${blankLine}`, `تصمیم‌های مهم (هزینه‌ی بالاتر از ${blankLine}، ورود شریک جدید، فروش) با توافق هر دو طرف گرفته می‌شود.`, `شیوه‌ی خروج شریک و ارزش‌گذاری سهم: ${blankLine}`],
    'محرمانگی': [`موضوع: حفظ محرمانگی اطلاعات مربوط به ${subject}.`, 'طرف دوم اطلاعات مالی، فنی، مشتریان و برنامه‌های شرکت را بدون اجازه‌ی کتبی در اختیار دیگران قرار نمی‌دهد و برای خود استفاده نمی‌کند.', `مدت تعهد: ${months} پس از پایان همکاری.`, 'پس از پایان همکاری، فایل‌ها و دسترسی‌ها تحویل داده می‌شود.', `خسارت نقض تعهد: ${blankLine}`],
  }[o.type || 'همکاری'];
  return [intro, ...body.map((t, i) => `ماده ${fa(i + 1)}) ${t}`), end].join('\n\n');
}

F.services = { title: 'خدمت / کالا', fields: () => [['name', 'عنوان', 'text', { req: 1 }], ['price', 'قیمت واحد (تومان)', 'money', { req: 1 }], ['unit', 'واحد (عدد، ساعت، ماه…)', 'text'], ['desc', 'توضیح', 'textarea']] };
F.customers = { title: 'مشتری', fields: () => [['name', 'نام', 'text', { req: 1 }], ['company', 'کسب‌وکار', 'text'], ['mobile', 'موبایل', 'tel'], ['stage', 'مرحله', 'select', { o: list(STAGES) }], ['value', 'ارزش احتمالی (تومان)', 'money'], ['next', 'پیگیری بعدی', 'date'], ['projectId', 'پروژه', 'select', { o: opts('projects', '—') }], ['source', 'از کجا آشنا شد', 'text'], ['notes', 'یادداشت و نتیجه‌ی تماس‌ها', 'textarea']] };
F.contracts = { title: 'قرارداد', before: o => { if (!o.body) o.body = contractText(o); }, fields: () => [['type', 'نوع قرارداد', 'select', { o: list(CONTRACTS) }], ['party', 'طرف قرارداد', 'text', { req: 1 }], ['nid', 'کد ملی طرف', 'tel'], ['date', 'تاریخ', 'date', { def: today() }], ['subject', 'موضوع', 'text'], ['amount', 'مبلغ (تومان)', 'money'], ['pct', 'درصد', 'num'], ['months', 'مدت (ماه)', 'num'], ['body', 'متن (خالی بذار تا خودکار ساخته بشه)', 'textarea']] };

/* ---------- invoice editor ---------- */
function lineHtml(i = {}) {
  return `<div class="c line" style="margin-top:8px"><label>شرح<input data-f="name" value="${esc(i.name || '')}"></label><div class="two"><label>تعداد<input data-f="qty" inputmode="decimal" value="${esc(i.qty ?? 1)}"></label><label>قیمت واحد<input data-f="price" inputmode="decimal" value="${i.price ? money(i.price) : ''}"></label></div><button type="button" class="m" data-biz="rmline" style="min-height:36px">حذف ردیف</button></div>`;
}
function editInvoice(id, preset = {}) {
  const old = id ? find('invoices', id) : null;
  const v = old || { kind: 'پیش‌فاکتور', date: today(), items: [{}], no: Math.max(0, ...S.invoices.map(x => x.no || 0)) + 1, ...preset };
  openSheet(`<h2>${old ? 'ویرایش' : 'ساخت'} فاکتور</h2><form id="inv">
    ${field(['kind', 'نوع', 'select', { o: list(['پیش‌فاکتور', 'فاکتور']) }], v)}${field(['customerId', 'مشتری', 'select', { o: opts('customers', 'انتخاب کن') }], v)}${field(['date', 'تاریخ', 'date'], v)}
    <div id="lines">${v.items.map(lineHtml).join('')}</div>
    <div class="btns" style="margin-top:8px"><button type="button" class="btn ghost" data-biz="addline">+ ردیف خالی</button></div>
    ${S.services.length ? `<label>یا از لیست قیمت<select id="pick"><option value="">انتخاب خدمت…</option>${S.services.map(s => `<option value="${s.id}">${esc(s.name)} · ${money(s.price)}</option>`).join('')}</select></label>` : ''}
    <div class="two">${field(['discount', 'تخفیف (تومان)', 'money'], v)}${field(['tax', 'مالیات (درصد)', 'num'], v)}</div>
    ${field(['projectId', 'پروژه', 'select', { o: opts('projects', 'کل شرکت') }], v)}${field(['note', 'توضیح پایین فاکتور', 'textarea'], v)}
    <div class="btns" style="margin-top:16px"><button class="btn">ذخیره</button><button type="button" class="btn ghost" data-a="close">انصراف</button>${old ? '<button type="button" class="btn danger" data-biz="rminv">حذف</button>' : ''}</div></form>`);
  const form = $('#inv');
  form.dataset.id = old?.id || '';
  form.onsubmit = async e => {
    e.preventDefault();
    const el = form.elements;
    const items = [...form.querySelectorAll('.line')].map(l => { const g = f => l.querySelector(`[data-f=${f}]`).value.trim(); return { name: g('name'), qty: num(g('qty')), price: num(g('price')) }; }).filter(i => i.name);
    if (!el.customerId.value) return toast(S.customers.length ? 'مشتری رو انتخاب کن' : 'اول از بخش مشتری‌ها یه مشتری بساز');
    if (!items.length || items.some(i => i.qty <= 0 || i.price < 0)) return toast('حداقل یه ردیف با شرح و تعداد درست لازمه');
    const [y, m, d] = ['y', 'm', 'd'].map(p => +el['date_' + p].value);
    const o = { ...v, ...old, id: old?.id || uid(), kind: el.kind.value, customerId: el.customerId.value, date: y && m && d ? J(y, m, Math.min(d, monthLen(y, m))) : today(), items, discount: num(el.discount.value), tax: num(el.tax.value), projectId: el.projectId.value, note: el.note.value.trim() };
    const i = S.invoices.findIndex(x => x.id === o.id);
    i >= 0 ? S.invoices[i] = o : S.invoices.push(o);
    await save(); closeSheet(); view = ['doc', 'inv:' + o.id]; render(); scrollTo(0, 0);
  };
  if ($('#pick')) $('#pick').onchange = e => {
    const s = find('services', e.target.value); if (!s) return;
    const empty = [...form.querySelectorAll('.line')].find(l => !l.querySelector('[data-f=name]').value.trim());
    empty?.remove();
    $('#lines').insertAdjacentHTML('beforeend', lineHtml({ name: s.name, qty: 1, price: s.price }));
    e.target.value = '';
  };
}

/* ---------- views ---------- */
const plainBtn = (biz, label, id = '', cls = '') => `<button class="btn ${cls}" data-biz="${biz}" data-id="${id}">${label}</button>`;
V.customers = () => {
  const f = tab.cu || 'همه', items = S.customers.filter(c => f === 'همه' || c.stage === f), due = toFollow();
  const item = c => `<div class="c">${row(`<b>${esc(c.name)}</b><div class="m">${esc(c.company || '')}</div>`, `<span class="m">${esc(c.stage)}</span>`, `data-edit="customers" data-id="${c.id}"`)}<div class="m">${c.next ? 'پیگیری: ' + nice(c.next) : 'پیگیری تعیین نشده'}${c.value ? ' · ' + money(c.value) + ' تومان' : ''}</div><div class="btns">${c.mobile ? `<a class="btn ghost" style="text-decoration:none" href="tel:${esc(en(c.mobile).replace(/[^\d+]/g, ''))}">تماس</a>` : ''}${plainBtn('msg', 'کپی پیام', c.id, 'ghost')}${CLOSED.includes(c.stage) ? '' : plainBtn('followed', 'پیگیری شد', c.id)}</div></div>`;
  const pipeline = S.customers.filter(c => !CLOSED.includes(c.stage)).reduce((a, c) => a + (c.value || 0), 0);
  return head('مشتری‌ها', `ارزش فرصت‌های باز: ${money(pipeline)} تومان`, 'home') + `<main>${addBtn('customers', 'مشتری جدید', { stage: 'سرنخ', next: today() })}
    ${due.length ? `<h2>امروز به کی زنگ بزنم؟ (${fa(due.length)})</h2>${due.map(item).join('')}<h2>همه</h2>` : ''}
    ${S.customers.length ? chips('cu', list(['همه', ...STAGES])) + items.map(item).join('') : empty('اولین مشتری احتمالی‌ت رو اضافه کن.')}</main>`;
};
V.services = () => head('لیست قیمت', 'خدمات و کالاهای تو', 'home') + `<main>${addBtn('services', 'خدمت جدید')}${S.services.length ? card('', S.services.map(s => row(`${esc(s.name)}<div class="m">${esc(s.unit || '')}</div>`, money(s.price), `data-edit="services" data-id="${s.id}"`)).join('')) : empty('قیمت خدماتت رو یه بار ثبت کن تا توی فاکتور انتخابشون کنی.')}</main>`;
V.invoices = () => head('فاکتورها', 'پیش‌فاکتور و فاکتور', 'home') + `<main>${plainBtn('newinv', '+ فاکتور جدید')}${S.invoices.length ? card('', [...S.invoices].sort((a, b) => b.no - a.no).map(v => row(`${esc(v.kind)} ${fa(v.no)}<div class="m">${nameOf('customers', v.customerId)} · ${nice(v.date)}</div>`, money(invoiceTotal(v).total), `data-go="doc:inv~${v.id}"`)).join('')) : empty('هنوز فاکتوری نساختی.')}</main>`;
V.contracts = () => head('قراردادها', 'همکاری، پروژه، شراکت، محرمانگی', 'home') + `<main>${addBtn('contracts', 'قرارداد جدید')}${S.contracts.length ? card('', newest(S.contracts).map(c => row(`${esc(c.type)}: ${esc(c.party)}<div class="m">${nice(c.date)}</div>`, '<span class="m">باز کردن</span>', `data-go="doc:con~${c.id}"`)).join('')) : empty('یه فرم پر کن، متن قرارداد آماده میشه.')}<p class="m">متن‌ها نمونه‌ی اولیه‌ان. قبل از امضا بده یه وکیل ببینه.</p></main>`;

const letterhead = (title, sub) => `<div class="paper-head"><img src="logo.svg" alt=""><div><h2>${esc(S.company.name || 'نام شرکت')}</h2><div class="m">${esc([S.company.phone && fa(S.company.phone), S.company.address].filter(Boolean).join(' · '))}</div></div></div><h3>${title}</h3><div class="m">${sub}</div>`;
const signs = (a, b) => `<div class="signs"><div>امضای ${esc(a)}</div><div>امضای ${esc(b)}</div></div>`;
const docPage = (back, paper, actions) => head('سند', 'آماده‌ی ذخیره و چاپ', back) + `<main><article class="paper">${paper}</article><div class="btns">${plainBtn('print', 'ذخیره‌ی PDF / چاپ')}${actions}</div></main>`;
V.doc = ref => {
  const [type, id, extra] = String(ref).split(/[:~]/);
  if (type === 'inv') {
    const v = find('invoices', id); if (!v) return V.invoices();
    const t = invoiceTotal(v), c = find('customers', v.customerId), booked = S.dues.some(d => d.invoiceId === v.id);
    const paper = letterhead(`${esc(v.kind)} شماره ${fa(v.no)}`, nice(v.date)) + `<p>خریدار: <b>${esc(c?.name || blankLine)}</b> ${esc(c?.company || '')}</p>
      <table><thead><tr><th>شرح</th><th>تعداد</th><th>قیمت واحد</th><th>مبلغ</th></tr></thead><tbody>${v.items.map(i => `<tr><td>${esc(i.name)}</td><td>${fa(i.qty)}</td><td>${money(i.price)}</td><td>${money(Math.round(i.qty * i.price))}</td></tr>`).join('')}</tbody></table>
      ${row('جمع', money(t.sub))}${t.discount ? row('تخفیف', '−' + money(t.discount)) : ''}${t.tax ? row(`مالیات ${fa(v.tax)}٪`, money(t.tax)) : ''}${row('<b>قابل پرداخت (تومان)</b>', `<b>${money(t.total)}</b>`)}
      ${v.note ? `<p class="pre">${esc(v.note)}</p>` : ''}${signs('فروشنده', 'خریدار')}`;
    return docPage('invoices', paper, plainBtn('editinv', 'ویرایش', id, 'ghost') + (v.kind === 'پیش‌فاکتور' ? plainBtn('toinv', 'تبدیل به فاکتور', id, 'ghost') : booked ? '' : plainBtn('book', 'ثبت در طلب‌ها', id, 'ghost')));
  }
  if (type === 'con') {
    const c = find('contracts', id); if (!c) return V.contracts();
    return docPage('contracts', letterhead(`قرارداد ${esc(c.type)}`, nice(c.date)) + `<p class="pre">${esc(c.body)}</p>` + signs('طرف اول', 'طرف دوم'), `<button class="btn ghost" data-edit="contracts" data-id="${id}">ویرایش</button>`);
  }
  const p = find('people', id); if (!p) return V.team();
  let [y, m] = parts(today());
  if (extra === '1' && --m < 1) { m = 12; y--; }
  const key = `${y}/${pad(m)}`, paid = S.tx.filter(t => t.type === 'expense' && t.personId === id && t.date.startsWith(key));
  const salaryPaid = sum(paid.filter(t => t.category === 'حقوق')), sharePaid = sum(paid.filter(t => t.category === 'سهم درصدی'));
  const pm = personMoney(S, id);
  const paper = letterhead('فیش حقوقی', `${MONTHS[m - 1]} ${fa(y)}`) + `<p>نام: <b>${esc(p.name)}</b> ${p.role ? '· ' + esc(p.role) : ''}</p>
    ${row('حقوق ماهانه‌ی توافقی', money(p.salary || 0))}${row('حقوق پرداخت‌شده', money(salaryPaid))}${row('مانده‌ی حقوق', money(Math.max(0, (p.salary || 0) - salaryPaid)))}${row('سهم درصدی پرداخت‌شده', money(sharePaid))}${row('<b>جمع دریافتی ماه (تومان)</b>', `<b>${money(sum(paid))}</b>`)}${row('طلب درصدی تا امروز', money(pm.shareDue))}
    <p class="m">کسورات بیمه و مالیات در این فیش محاسبه نشده.</p>` + signs('کارفرما', 'دریافت‌کننده');
  return docPage('person:' + id, paper, plainBtn('month', extra === '1' ? 'ماه جاری' : 'ماه قبل', `slip~${id}~${extra === '1' ? 0 : 1}`, 'ghost'));
};
V.company = () => head('مشخصات شرکت', 'روی فاکتور و قرارداد میاد', 'home') + `<main><form id="co" class="c">${[['name', 'اسم شرکت'], ['phone', 'تلفن'], ['address', 'آدرس']].map(([k, l]) => `<label>${l}<input name="${k}" value="${esc(S.company[k] || '')}"></label>`).join('')}<div class="btns" style="margin-top:12px"><button class="btn">ذخیره</button></div></form></main>`;

/* follow-ups show up with the other warnings */
const baseAlerts = alerts;
alerts = () => [...toFollow().map(c => [`زنگ بزن: ${esc(c.name)}`, nice(c.next), 'customers']), ...baseAlerts()];

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-biz]'); if (!b) return;
  const { biz, id } = b.dataset;
  if (biz === 'print') print();
  else if (biz === 'newinv') editInvoice();
  else if (biz === 'editinv') editInvoice(id);
  else if (biz === 'addline') $('#lines').insertAdjacentHTML('beforeend', lineHtml());
  else if (biz === 'rmline') b.closest('.line').remove();
  else if (biz === 'month') { view = ['doc', id]; render(); }
  else if (biz === 'slip') { view = ['doc', 'slip~' + id]; render(); scrollTo(0, 0); }
  else if (biz === 'rminv') { const inv = $('#inv').dataset.id; view = ['invoices']; await remove('invoices', inv); }
  else if (biz === 'toinv') { find('invoices', id).kind = 'فاکتور'; await save(); render(); toast('شد فاکتور'); }
  else if (biz === 'book') {
    if (S.dues.some(d => d.invoiceId === id)) return;
    const v = find('invoices', id);
    S.dues.push({ id: uid(), invoiceId: id, kind: 'طلب', title: `فاکتور ${fa(v.no)} · ${find('customers', v.customerId)?.name || ''}`, amount: invoiceTotal(v).total, date: v.date, projectId: v.projectId || '', count: 1 });
    await save(); render(); toast('توی طلب‌ها ثبت شد');
  } else if (biz === 'followed') {
    const c = find('customers', id);
    c.next = addDays(today(), 3); if (c.stage === 'سرنخ') c.stage = 'تماس گرفته شد';
    await save(); render(); toast('پیگیری بعدی: ۳ روز دیگه');
  } else if (biz === 'msg') {
    const c = find('customers', id);
    const text = `سلام ${c.name} عزیز، وقتتون بخیر. ${S.company.name ? `از ${S.company.name} مزاحم می‌شم. ` : ''}خواستم درباره‌ی صحبتمون پیگیری کنم. کِی فرصت دارید چند دقیقه حرف بزنیم؟`;
    try { await navigator.clipboard.writeText(text); toast('پیام کپی شد'); } catch { openSheet(`<h2>پیام آماده</h2><textarea>${esc(text)}</textarea><div class="btns"><button class="btn ghost" data-a="close">بستن</button></div>`); }
  }
});
document.addEventListener('submit', async e => {
  if (e.target.id !== 'co') return;
  e.preventDefault();
  S.company = Object.fromEntries(['name', 'phone', 'address'].map(k => [k, e.target.elements[k].value.trim()]));
  await save(); toast('ذخیره شد');
});
