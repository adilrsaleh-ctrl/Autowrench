/* AutoWrench customer messages (preview): message queue + log, SMS/WhatsApp texts in English and Swahili,
   inspection and service reports, report links that expire, portal check. On the server, SMS go out through NextSMS when it is
   switched on (AW.srv.sms.on); otherwise staff press Send and the phone's SMS or WhatsApp app opens. */
(function () {
  'use strict';
  const AW = window.AW, { esc, icon, tzs, num, sum } = AW;
  const DAY = 864e5;

  /* ---------- settings ---------- */
  const EVENTS = [
    ['welcome', 'New customer registered', 'Welcome message with the portal link'],
    ['booking', 'Booking confirmed', 'Day, time, car and services'],
    ['inspection', 'Inspection done', 'Inspection report with photos'],
    ['ready', 'Car ready', 'Service report and bill']
  ];
  AW.MSG_EVENTS = EVENTS;
  const DEF = { sender: 'AUTOWRENCH', linkDays: 30, ch: { welcome: ['SMS'], booking: ['WhatsApp', 'SMS'], inspection: ['WhatsApp'], ready: ['WhatsApp', 'SMS'] } };
  const nOr = (v, d) => (v === undefined || v === null || v === '' || isNaN(Number(v)) ? d : Number(v));
  AW.msgSet = () => { const m = AW.set().msg || {}; return { sender: (AW.srv && AW.srv.sms && AW.srv.sms.sender) || m.sender || DEF.sender, linkDays: Number(m.linkDays) || DEF.linkDays, ch: Object.assign({}, DEF.ch, m.ch || {}), quietFrom: nOr(m.quietFrom, 21), quietTo: nOr(m.quietTo, 7), bookingHour: nOr(m.bookingHour, 18), serviceDays: nOr(m.serviceDays, 7), lowCredit: nOr(m.lowCredit, 100) }; };
  AW.custLang = (c) => (c && c.lang) || 'sw';
  const first = (n) => String(n || '').trim().split(' ')[0] || '';

  /* ---------- report links (expire) ---------- */
  const token = () => { const a = new Uint8Array(12); (window.crypto || window.msCrypto).getRandomValues(a); return Array.from(a, (b) => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join(''); };
  AW.makeLink = async (kind, jobId, custId) => {
    const l = await AW.put('links', { token: token(), kind, jobId, custId: custId || '', at: Date.now(), days: AW.msgSet().linkDays, expires: Date.now() + AW.msgSet().linkDays * DAY });
    return l;
  };
  AW.linkUrl = (l) => `${AW.siteBase()}/r/${l.token}`;
  const linkBy = (t) => AW.all('links').find((l) => l.token === t);

  /* ---------- message texts ---------- */
  /* the owner's own wording (Settings > Message wording); blanks like {name} are filled in */
  AW.MSG_TPL_EVENTS = [['welcome', 'New customer registered'], ['booking', 'Booking confirmed'], ['inspection', 'Inspection done'], ['ready', 'Car ready'], ['reminder', 'Booking reminder (day before)'], ['service_due', 'Service reminder']];
  AW.MSG_BLANKS = { welcome: ['name', 'biz', 'site'], booking: ['name', 'biz', 'date', 'time', 'plate', 'services'], inspection: ['name', 'biz', 'plate', 'items', 'link', 'days'], ready: ['name', 'biz', 'plate', 'total', 'due', 'link', 'days'], reminder: ['name', 'biz', 'time', 'plate'], service_due: ['name', 'biz', 'plate', 'date', 'km', 'site'] };
  const tplOf = (ev, lang) => { const t = ((AW.set().msg || {}).tpl || {})[ev] || {}; return String(t[lang] || '').trim(); };
  const fillTpl = (t, v) => t.replace(/\{(\w+)\}/g, (all, k) => (v[k] !== undefined && v[k] !== null ? String(v[k]) : ''));
  const varsOf = (m) => {
    const st = AW.set(); const c = m.custId ? AW.get('customers', m.custId) : null;
    const lk = m.linkId ? AW.get('links', m.linkId) : null;
    const v = { name: first(m.name || (c && c.name)), biz: st.bizName || 'AutoWrench', site: AW.siteBase ? AW.siteBase() : '', link: lk ? AW.linkUrl(lk) : '', days: (lk && lk.days) || AW.msgSet().linkDays };
    if (m.event === 'booking') { const b = AW.get('bookings', m.refId) || {}; Object.assign(v, { date: AW.fmtDate(b.date), time: AW.hhmm(b.start || 0), plate: b.plate || '', services: (b.svcIds || []).map(AW.service).filter(Boolean).map((x) => x.name).join(', ') }); }
    if (m.event === 'inspection' || m.event === 'ready') {
      const j = AW.get('jobs', m.refId) || {}; v.plate = j.plate || '';
      if (m.event === 'inspection') v.items = Object.values((j.inspection || {}).items || {}).filter((x) => x !== 'OK').length;
      if (m.event === 'ready') { const inv = j.invoiceId && AW.get('invoices', j.invoiceId); v.total = inv ? tzs(inv.total) : ''; v.due = inv ? tzs(Math.max(0, AW.invDue(inv))) : ''; }
    }
    return v;
  };
  AW.fillTpl = fillTpl;
  AW.msgText = (m) => {
    { const t = tplOf(m.event, m.lang || 'sw'); if (t) return fillTpl(t, varsOf(m)); }
    const st = AW.set(), lang = m.lang || 'sw', sw = lang === 'sw';
    const c = m.custId ? AW.get('customers', m.custId) : null;
    const nm = first(m.name || (c && c.name)); const biz = st.bizName || 'AutoWrench';
    const lk = m.linkId ? AW.get('links', m.linkId) : null; const url = lk ? AW.linkUrl(lk) : '';
    const days = (lk && lk.days) || AW.msgSet().linkDays;
    if (m.event === 'welcome') {
      const portal = c ? AW.portalLink(c) : '';
      if (smsOn()) { const site = AW.siteBase(); return sw ? `Habari ${nm}, karibu ${biz}. Fuatilia gari lako, kubali kazi, ona bili na weka miadi kwenye ${site} - ingia kwa namba yako ya simu.` : `Hello ${nm}, welcome to ${biz}. Follow your car, approve work, see bills and book services at ${site} - sign in with your phone number.`; }
      return sw ? `Habari ${nm}, karibu ${biz}. Fuatilia gari lako, kubali kazi, ona bili na weka miadi hapa: ${portal} (utaombwa tarakimu 4 za mwisho za simu yako).`
        : `Hello ${nm}, welcome to ${biz}. Follow your car, approve work, see bills and book services here: ${portal} (you will be asked for the last 4 digits of your phone).`;
    }
    if (m.event === 'booking') {
      const b = AW.get('bookings', m.refId) || {}; const svcs = (b.svcIds || []).map(AW.service).filter(Boolean).map((s) => s.name).join(', ');
      return sw ? `Habari ${nm}, miadi yako ${biz} imethibitishwa: ${AW.fmtDate(b.date)} saa ${AW.hhmm(b.start || 0)}, gari ${b.plate || ''}.${svcs ? ' Huduma: ' + svcs + '.' : ''} Karibu!`
        : `Hello ${nm}, your booking at ${biz} is confirmed: ${AW.fmtDate(b.date)} at ${AW.hhmm(b.start || 0)}, car ${b.plate || ''}.${svcs ? ' Services: ' + svcs + '.' : ''} See you!`;
    }
    const j = AW.get('jobs', m.refId) || {};
    if (m.event === 'inspection') {
      const it = (j.inspection || {}).items || {}; const n = Object.values(it).filter((v) => v !== 'OK').length;
      return sw ? `Habari ${nm}, tumemaliza kukagua gari ${j.plate || ''}. ${n ? `Vitu ${n} vinahitaji kushughulikiwa.` : 'Kila kitu kiko sawa.'} Ona ripoti na picha: ${url} (kiungo kinafanya kazi siku ${days}).${n ? ' Kubali kazi kwenye portal yako.' : ''}`
        : `Hello ${nm}, we have finished inspecting ${j.plate || 'your car'}. ${n ? `${n} item${n > 1 ? 's need' : ' needs'} attention.` : 'Everything looks fine.'} See the report with photos: ${url} (link works for ${days} days).${n ? ' Approve the work in your portal.' : ''}`;
    }
    if (m.event === 'ready') {
      const inv = j.invoiceId && AW.get('invoices', j.invoiceId); const due = inv ? AW.invDue(inv) : 0;
      const money = inv ? (sw ? ` Jumla ${tzs(inv.total)}${due > 0 ? `, unadaiwa ${tzs(due)}` : ', imelipwa yote'}.` : ` Total ${tzs(inv.total)}${due > 0 ? `, ${tzs(due)} to pay` : ', paid in full'}.`) : '';
      return sw ? `Habari ${nm}, gari lako ${j.plate || ''} liko tayari ${biz}.${money} Ripoti ya huduma na bili: ${url} (kiungo kinafanya kazi siku ${days}). Asante!`
        : `Hello ${nm}, your car ${j.plate || ''} is ready at ${biz}.${money} Service report and bill: ${url} (link works for ${days} days). Thank you!`;
    }
    return m.text || '';
  };

  /* ---------- SMS size: 160 letters (70 with emojis or special signs), longer texts are split ---------- */
  const GSM = "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà^{}\\[~]|€";
  AW.smsSize = (t) => {
    const chars = Array.from(String(t || '')); let len = 0;
    for (const ch of chars) { if (!GSM.includes(ch)) { const n = chars.length; return { parts: n <= 70 ? 1 : Math.ceil(n / 67), len: n, max: n <= 70 ? 70 : 67, unicode: true }; } len += '^{}\\[~]|€'.includes(ch) ? 2 : 1; }
    return { parts: len <= 160 ? 1 : Math.ceil(len / 153), len, max: len <= 160 ? 160 : 153, unicode: false };
  };
  AW.smsSizeTag = (t) => { const z = AW.smsSize(t); return `<span class="tiny" style="color:${z.parts > 1 || z.unicode ? '#A67C0E' : 'var(--mut,#8A8270)'}">${z.len} letters · ${z.parts} SMS${z.unicode ? ' · has emojis or special signs (70 letters per SMS)' : ''}</span>`; };
  const smsOn = () => !!(AW.srv && AW.srv.sms && AW.srv.sms.on);
  AW.smsOn = smsOn;
  /* real sending through the server (NextSMS) */
  AW.sendSmsNow = async (m) => {
    const text = AW.msgText(m);
    const j = await AW.srv.smsSend({ phone: m.phone, text, custId: m.custId || '', name: m.name || '', event: m.event || 'manual', refId: m.id });
    if (j._status !== 200 || !j.sms) { AW.toast((j && j.error) || 'The SMS could not be sent'); return null; }
    if (j.sms.status === 'failed') { AW.toast('SMS failed: ' + (j.sms.error || 'unknown')); return null; }
    if (j.sms.status === 'queued' && j.sms.error) AW.toast('NextSMS did not answer. The SMS will be tried again in a minute.');
    await AW.markSent(m, 'SMS'); AW.ui.smsLog = null; return j.sms;
  };

  /* ---------- queue ---------- */
  const busyFor = new Set();
  AW.queueMsg = async (event, refId, who, opts) => {
    opts = opts || {};
    const key = event + ':' + refId; if (busyFor.has(key)) return null;
    const old = AW.all('messages').find((m) => m.event === event && m.refId === refId && m.status !== 'Skipped');
    if (old && !opts.again) return old;
    busyFor.add(key);
    try {
      const c = who.custId ? AW.get('customers', who.custId) : null;
      const phone = who.phone || (c && c.phone) || ''; if (!phone) return null;
      let linkId = '';
      if (event === 'inspection' || event === 'ready') linkId = (await AW.makeLink(event, refId, who.custId)).id;
      const m = await AW.put('messages', { event, refId, custId: who.custId || '', name: who.name || (c && c.name) || '', phone, lang: AW.custLang(c), channels: AW.msgSet().ch[event].slice(), sent: {}, status: 'Ready to send', linkId, at: Date.now(), by: AW.me ? AW.me.name : 'Online' });
      if (smsOn() && m.channels.includes('SMS') && !(c && c.sample)) { const ok = await AW.sendSmsNow(m); if (ok && !opts.quiet) AW.toast(`SMS sent to ${m.name || 'the customer'}`); if (ok && m.channels.length === 1) return AW.get('messages', m.id); }
      if (!opts.quiet) AW.toast(`Message ready for ${m.name || 'the customer'}. Send it from Messages.`);
      return m;
    } finally { busyFor.delete(key); }
  };
  const statusOf = (m) => { if (m.status === 'Skipped') return 'Skipped'; const n = m.channels.filter((ch) => m.sent && m.sent[ch]).length; return n === 0 ? 'Ready to send' : n < m.channels.length ? 'Part sent' : 'Sent'; };
  AW.markSent = async (m, ch) => { const x = AW.clone(AW.get('messages', m.id) || m); x.sent = Object.assign({}, x.sent, { [ch]: Date.now() }); x.text = AW.msgText(x); x.sentBy = AW.me ? AW.me.name : ''; x.status = statusOf(x); await AW.put('messages', x); return x; };
  const smsHref = (phone, text) => `sms:+${String(phone).replace(/\D/g, '')}?body=${encodeURIComponent(text)}`;
  const chBtn = (m, ch, sm) => {
    const text = AW.msgText(m); const done = m.sent && m.sent[ch];
    const href = ch === 'WhatsApp' ? AW.waLink(m.phone, text) : smsHref(m.phone, text);
    return `<a class="btn ${done ? 'line' : ch === 'WhatsApp' ? 'gold' : 'dark'} ${sm ? 'sm' : ''}" href="${href}" ${ch === 'WhatsApp' ? 'target="_blank" rel="noopener"' : ''} data-sendch="${ch}" data-mid="${m.id}">${icon(ch === 'WhatsApp' ? 'send' : 'phone', sm ? 13 : 15)} ${done ? `${ch} again` : `Send ${ch}`}</a>`;
  };
  const evName = (e) => (EVENTS.find((x) => x[0] === e) || [e, e])[1];
  AW.bindSendButtons = (root, after) => root.querySelectorAll('[data-sendch]').forEach((a) => a.addEventListener('click', async (ev) => {
    const m = AW.get('messages', a.dataset.mid); if (!m) return;
    if (a.dataset.sendch === 'SMS' && smsOn()) { ev.preventDefault(); if (a.dataset.busy) return; a.dataset.busy = '1'; a.textContent = 'Sending…'; const ok = await AW.sendSmsNow(m); delete a.dataset.busy; if (ok) AW.toast('SMS sent'); if (after) after(); else AW.render(); return; }
    await AW.markSent(m, a.dataset.sendch); AW.toast(`${a.dataset.sendch} marked as sent`); if (after) after();
  }));

  /* the send window shown at each moment */
  AW.sendMsgModal = (m) => {
    if (!m) return;
    const draw = () => { const x = AW.get('messages', m.id) || m; const lk = x.linkId && AW.get('links', x.linkId);
      return AW.mhead(evName(x.event), `${x.name} · ${x.phone} · ${x.lang === 'sw' ? 'Swahili' : 'English'}`) +
      `<div class="card cream" style="padding:14px;margin-bottom:12px"><div class="tiny muted" style="margin-bottom:4px">Message</div><div style="font-size:13.5px;white-space:pre-wrap">${esc(AW.msgText(x))}</div></div>
      ${lk ? `<p class="tiny muted" style="margin:0 0 12px">${AW.srv ? 'To see what the customer will see, ' : 'The link works on the real web address after hosting. To see what the customer will see, '}<a href="#/r/${esc(lk.token)}" data-close>open the link here</a>.</p>` : ''}
      <p class="tiny muted" style="margin:0 0 14px">${AW.srv ? (smsOn() ? `The SMS goes out by itself from <b>${esc(AW.msgSet().sender)}</b> through NextSMS. See it in Messages, SMS log. For WhatsApp, press Send WhatsApp: your phone or computer opens WhatsApp with the message written.` : 'SMS sending is switched off on the server. Press the buttons to send it yourself from your phone.') : `After hosting, this goes out by itself: SMS from <b>${esc(AW.msgSet().sender)}</b>, WhatsApp from your business number. For now, press the buttons to send it yourself.`}</p>
      <div class="row wrap" style="gap:8px;justify-content:flex-end"><button class="btn line" data-close>Later</button>${x.channels.map((ch) => chBtn(x, ch)).join('')}</div>`; };
    const md = AW.modal('<div data-sm></div>', { nofocus: true }); const box = md.querySelector('[data-sm]');
    const paint = () => { box.innerHTML = draw(); box.querySelectorAll('[data-close]').forEach((b) => (b.onclick = () => AW.closeModal())); AW.bindSendButtons(box, () => { const x = AW.get('messages', m.id); if (x && statusOf(x) === 'Sent') AW.closeModal(); else paint(); }); };
    paint();
  };
  AW.sendWelcome = (c) => { const m = AW.all('messages').find((x) => x.event === 'welcome' && x.refId === c.id); if (m) AW.sendMsgModal(m); else if (AW.sendPortalModal) AW.sendPortalModal(c); };

  /* watch saves: queue messages at the right moments (sample data never sends) */
  const put0 = AW.put;
  AW.put = async function (c, obj) {
    const isNew = !obj.id || !AW.get(c, obj.id); const old = !isNew ? AW.get(c, obj.id) : null;
    const res = await put0.call(this, c, obj);
    try {
      if (obj.sample || !AW.me && c !== 'customers' && c !== 'bookings') return res;
      if (c === 'customers' && isNew && obj.phone) await AW.queueMsg('welcome', res.id, { custId: res.id, name: res.name, phone: res.phone }, { quiet: true });
      if (c === 'bookings' && obj.status === 'Confirmed' && (isNew || (old && old.status !== 'Confirmed')) && obj.phone) await AW.queueMsg('booking', res.id, { custId: obj.custId, name: obj.name, phone: obj.phone }, { quiet: isNew && obj.source === 'Staff' ? false : true });
      if (c === 'jobs' && obj.status === 'Ready' && old && old.status !== 'Ready' && obj.phone) await AW.queueMsg('ready', res.id, { custId: obj.custId, name: obj.name, phone: obj.phone });
    } catch (e) { console.warn('message queue', e); }
    return res;
  };

  /* ---------- reports (A4 html) ---------- */
  const L = {
    en: { insp: 'Inspection report', svc: 'Service report', cust: 'Customer', car: 'Car', date: 'Date', job: 'Job card', item: 'Checked item', res: 'Result', OK: 'OK', Attention: 'Needs attention', Urgent: 'Urgent', notes: 'Notes from the workshop', photos: 'Photos', rec: 'Recommended work', done: 'Work done', qty: 'Qty', tech: 'Technician', time: 'Time worked', later: 'Recommended for later', in: 'Checked in', out: 'Released', none: 'Not checked', thanks: 'Thank you for choosing', bill: 'Your bill is a separate file.' },
    sw: { insp: 'Ripoti ya ukaguzi', svc: 'Ripoti ya huduma', cust: 'Mteja', car: 'Gari', date: 'Tarehe', job: 'Kadi ya kazi', item: 'Kilichokaguliwa', res: 'Matokeo', OK: 'Sawa', Attention: 'Kinahitaji kushughulikiwa', Urgent: 'Haraka', notes: 'Maelezo kutoka karakana', photos: 'Picha', rec: 'Kazi inayopendekezwa', done: 'Kazi iliyofanyika', qty: 'Idadi', tech: 'Fundi', time: 'Muda wa kazi', later: 'Inapendekezwa baadaye', in: 'Liliingia', out: 'Lilitoka', none: 'Haijakaguliwa', thanks: 'Asante kwa kuchagua', bill: 'Bili yako ni faili tofauti.' }
  };
  const REP_CSS = `.rep{font-family:Inter,Arial,sans-serif;color:#15130F;background:#fff;max-width:780px;margin:0 auto;padding:28px;font-size:13px;line-height:1.45}
  .rep h1{font:600 24px Georgia,serif;margin:0}.rep .hd{display:flex;align-items:center;gap:14px;border-bottom:2px solid #15130F;padding-bottom:14px;margin-bottom:18px}
  .rep .hd img{width:58px;height:58px;border-radius:50%}.rep .bz{font:italic 700 18px 'Chakra Petch',Arial;letter-spacing:.5px}.rep .mu{color:#6E6551;font-size:11.5px}
  .rep .meta{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;background:#FFF8E6;border-radius:12px;padding:12px 14px;margin-bottom:18px}
  .rep .meta b{display:block;font-size:13px}.rep table{width:100%;border-collapse:collapse;margin-bottom:16px}.rep th{text-align:left;font-size:10.5px;letter-spacing:.8px;text-transform:uppercase;color:#6E6551;border-bottom:1.5px solid #15130F;padding:6px 4px}
  .rep td{padding:7px 4px;border-bottom:1px solid #EFE6CF}.rep .r{text-align:right}.rep .pill{display:inline-block;padding:2px 9px;border-radius:999px;font-weight:700;font-size:11px}
  .rep .OK{background:#F3EEDD;color:#4A4434}.rep .Attention{background:#F6E3A6;color:#5A4300}.rep .Urgent{background:#15130F;color:#F6C945}.rep .none{color:#A99F88}
  .rep h3{font:600 15px Georgia,serif;margin:16px 0 8px}.rep .ph{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.rep .ph img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:8px}
  .rep .ft{margin-top:24px;text-align:center;color:#6E6551;font-size:11.5px}@media(max-width:600px){.rep{padding:16px}.rep .meta{grid-template-columns:1fr 1fr}.rep .ph{grid-template-columns:1fr 1fr}}`;
  AW.REP_CSS = REP_CSS;
  let logoData = '';
  AW.loadLogo = async () => { if (logoData) return logoData; try { const b = await (await fetch('logo.png')).blob(); logoData = await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => res(''); fr.readAsDataURL(b); }); } catch (e) { logoData = ''; } return logoData; };
  AW.reportBody = (kind, j, logo) => {
    const st = AW.set(); const c = j.custId ? AW.get('customers', j.custId) : null; const t = L[AW.custLang(c)] || L.en;
    const ins = j.inspection || {}; const items = ins.items || {};
    const head = `<div class="hd">${logo ? `<img src="${logo}" alt="">` : ''}<div style="flex:1"><div class="bz">${esc((st.bizName || 'AutoWrench').toUpperCase())}</div><div class="mu">${esc([st.address, st.phone, st.email].filter(Boolean).join(' · '))}</div></div><div style="text-align:right"><h1>${kind === 'inspection' ? t.insp : t.svc}</h1><div class="mu">${esc(j.no || '')}</div></div></div>
      <div class="meta"><div><span class="mu">${t.cust}</span><b>${esc(j.name || '')}</b></div><div><span class="mu">${t.car}</span><b>${esc(j.plate || '')}</b><span class="mu">${esc(j.vehicle || '')}</span></div><div><span class="mu">${kind === 'inspection' ? t.date : t.in}</span><b>${AW.fmtDate(j.createdAt || Date.now())}</b></div><div><span class="mu">${kind === 'inspection' ? t.tech : t.out}</span><b>${kind === 'inspection' ? esc(AW.staffName(j.tech)) : AW.fmtDate(j.releasedAt || Date.now())}</b></div></div>`;
    const photos = (ins.photos || []).length ? `<h3>${t.photos}</h3><div class="ph">${ins.photos.map((p) => `<img src="${p}" alt="">`).join('')}</div>` : '';
    const notes = ins.notes ? `<h3>${t.notes}</h3><p style="margin:0;white-space:pre-wrap">${esc(ins.notes)}</p>` : '';
    if (kind === 'inspection') {
      const rows = (AW.INSPECT || []).map((k) => { const v = AW.insVal(items, k); return `<tr><td>${esc(k)}</td><td class="r">${v ? `<span class="pill ${v}">${t[v]}</span>` : `<span class="none">${t.none}</span>`}</td></tr>`; }).join('');
      const rec = (j.lines || []).filter((l) => l.approved !== false);
      return `<div class="rep">${head}<table><thead><tr><th>${t.item}</th><th class="r">${t.res}</th></tr></thead><tbody>${rows}</tbody></table>${notes}${photos}
        ${rec.length ? `<h3>${t.rec}</h3><table><tbody>${rec.map((l) => `<tr><td>${esc(l.name)}</td><td class="r">${l.qty || 1}</td><td class="r">${num((l.price || 0) * (l.qty || 1))}</td></tr>`).join('')}</tbody></table>` : ''}
        <div class="ft">${t.thanks} ${esc(st.bizName)}.</div></div>`;
    }
    const done = (j.lines || []).filter((l) => l.approved !== false), later = (j.lines || []).filter((l) => l.approved === false);
    const worked = AW.jobElapsed ? AW.jobElapsed(j) : 0;
    const left = (AW.INSPECT || []).filter((k) => ['Attention', 'Urgent'].includes(AW.insVal(items, k)));
    return `<div class="rep">${head}<h3 style="margin-top:0">${t.done}</h3><table><thead><tr><th></th><th class="r">${t.qty}</th></tr></thead><tbody>${done.map((l) => `<tr><td>${esc(l.name)}</td><td class="r">${l.qty || 1}</td></tr>`).join('')}</tbody></table>
      <div class="meta" style="grid-template-columns:1fr 1fr"><div><span class="mu">${t.tech}</span><b>${esc(AW.staffName(j.tech))}</b></div><div><span class="mu">${t.time}</span><b>${worked ? AW.fmtMin(Math.round(worked / 60000)) : '—'}</b></div></div>
      ${later.length ? `<h3>${t.later}</h3><table><tbody>${later.map((l) => `<tr><td>${esc(l.name)}</td></tr>`).join('')}</tbody></table>` : ''}
      ${left.length ? `<h3>${t.insp}</h3><table><tbody>${left.map((k) => `<tr><td>${esc(k)}</td><td class="r"><span class="pill ${AW.insVal(items, k)}">${t[AW.insVal(items, k)]}</span></td></tr>`).join('')}</tbody></table>` : ''}
      ${notes}<div class="ft">${t.bill} ${t.thanks} ${esc(st.bizName)}.</div></div>`;
  };
  AW.reportFile = async (kind, j) => { const logo = await AW.loadLogo(); return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(j.no)} ${kind}</title><style>body{margin:0;background:#fff}${REP_CSS}@page{size:A4;margin:12mm}</style></head><body onload="setTimeout(function(){window.print()},400)">${AW.reportBody(kind, j, logo)}</body></html>`; };
  AW.downloadReport = async (kind, j) => AW.saveFile(`${j.no}-${kind === 'inspection' ? 'inspection' : 'service'}-report.html`, await AW.reportFile(kind, j));

  /* ---------- what the customer sees when they open a report link (#/r/<token>) ---------- */
  AW.reportLinkView = (r) => {
    const l = linkBy(r.arg); const j = l && AW.get('jobs', l.jobId); const c = l && l.custId ? AW.get('customers', l.custId) : null; const sw = AW.custLang(c) === 'sw';
    const shell = (inner) => `<style>${REP_CSS}.rl{min-height:100vh;background:#0E0C09;padding:18px 12px 60px;font-family:Inter,sans-serif}.rl-bar{max-width:780px;margin:0 auto 12px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;color:#F4ECDA}.rl-bar .g{flex:1;min-width:200px;font-size:12.5px;color:#B9AE96}.rl-card{max-width:780px;margin:0 auto 14px;border-radius:18px;overflow:hidden}</style><div class="rl">${AW.staffBar() ? `<div class="rl-bar"><a class="btn sm" style="background:rgba(255,248,230,.1);color:#F4ECDA" href="#/messages">${icon('back', 14)} Back to Messages (staff view)</a></div>` : ''}${inner}</div>`;
    if (!l || !j) return shell(`<div class="rl-bar"><div class="g" style="font-size:15px;color:#F4ECDA">${sw ? 'Kiungo hiki si sahihi.' : 'This link is not valid.'}</div></div>`);
    if (Date.now() > l.expires) return shell(`<div class="rl-bar"><div class="g" style="font-size:15px;color:#F4ECDA">${sw ? 'Kiungo hiki kimeisha muda wake. Fungua portal yako kuona ripoti zako.' : 'This link has expired. Open your portal to see your reports.'}</div></div>`);
    const until = AW.fmtDate(l.expires);
    const inv = l.kind === 'ready' && j.invoiceId ? AW.get('invoices', j.invoiceId) : null;
    const parts = l.kind === 'inspection' ? [['inspection', sw ? 'Ripoti ya ukaguzi' : 'Inspection report']] : [['service', sw ? 'Ripoti ya huduma' : 'Service report']].concat(inv ? [['bill', sw ? 'Bili' : 'Bill']] : []);
    return shell(`<div class="rl-bar"><div class="g">${sw ? `Kiungo hiki kinafanya kazi hadi ${until}.` : `This link works until ${until}.`}</div>${parts.map(([k, t]) => `<button class="btn gold sm" data-rdl="${k}">${icon('print', 14)} ${sw ? 'Pakua' : 'Download'} ${esc(t.toLowerCase())}</button>`).join('')}</div>
      ${parts.filter(([k]) => k !== 'bill').map(([k]) => `<div class="rl-card">${AW.reportBody(k, j, 'logo.png')}</div>`).join('')}
      ${inv ? `<div class="rl-card"><div class="rep"><h1 style="margin-bottom:10px">${sw ? 'Bili' : 'Bill'} ${esc(inv.no)}</h1><table><tbody>${inv.lines.map((x) => `<tr><td>${esc(x.name)}</td><td class="r">${x.qty}</td><td class="r">${num(x.price * x.qty)}</td></tr>`).join('')}</tbody></table><div style="text-align:right;font-weight:700;font-size:16px">${sw ? 'Jumla' : 'Total'} ${tzs(inv.total)}</div>${AW.invDue(inv) > 0 ? `<div style="text-align:right" class="mu">${sw ? 'Inadaiwa' : 'Due'} ${tzs(AW.invDue(inv))}</div>` : ''}</div></div>` : ''}`);
  };
  AW.reportLinkBind = (root, r) => {
    const l = linkBy(r.arg); if (!l) return; const j = AW.get('jobs', l.jobId); if (!j) return;
    root.querySelectorAll('[data-rdl]').forEach((b) => (b.onclick = async () => {
      if (b.dataset.rdl === 'bill') { const inv = AW.get('invoices', j.invoiceId); return AW.saveFile(`${inv.no}-bill.html`, await billFile(inv)); }
      AW.downloadReport(b.dataset.rdl, j);
    }));
  };
  const billFile = async (inv) => { const logo = await AW.loadLogo(); const st = AW.set(); return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(inv.no)}</title><style>body{margin:0}${REP_CSS}</style></head><body onload="setTimeout(function(){window.print()},400)"><div class="rep"><div class="hd">${logo ? `<img src="${logo}" alt="">` : ''}<div style="flex:1"><div class="bz">${esc(st.bizName.toUpperCase())}</div><div class="mu">${esc([st.address, st.phone].filter(Boolean).join(' · '))}${st.tin ? ' · TIN ' + esc(st.tin) : ''}</div></div><div style="text-align:right"><h1>Invoice</h1><div class="mu">${esc(inv.no)} · ${AW.fmtDate(inv.at)}</div></div></div><div class="meta" style="grid-template-columns:1fr 1fr"><div><span class="mu">Bill to</span><b>${esc(inv.name || '')}</b></div><div><span class="mu">Vehicle</span><b>${esc(inv.plate || '')}</b><span class="mu">${esc(inv.vehicle || '')}</span></div></div><table><thead><tr><th>Description</th><th class="r">Qty</th><th class="r">Unit price</th><th class="r">Amount</th></tr></thead><tbody>${inv.lines.map((x) => `<tr><td>${esc(x.name)}</td><td class="r">${x.qty}</td><td class="r">${num(x.price)}</td><td class="r">${num(x.price * x.qty)}</td></tr>`).join('')}</tbody></table><div style="text-align:right">Subtotal ${tzs(inv.subtotal)}${inv.vat ? `<br>VAT ${tzs(inv.vat)}` : ''}<br><b style="font-size:16px">Total ${tzs(inv.total)}</b><br>Paid ${tzs(AW.invPaid(inv))}${AW.invDue(inv) > 0 ? `<br><b>Due ${tzs(AW.invDue(inv))}</b>` : ''}</div><div class="ft">Payments: ${esc((st.payMethods || []).join(', '))}</div></div></body></html>`; };

  /* ---------- job card helpers ---------- */
  AW.jobMsgCard = (j) => {
    if (!AW.canAny('portal_send', 'inspect', 'jobs_edit')) return '';
    const ms = AW.all('messages').filter((m) => m.refId === j.id).sort(AW.by('at', 'desc'));
    const hasIns = Object.keys((j.inspection || {}).items || {}).length > 0; const ready = ['Ready', 'Released'].includes(j.status);
    return `<div class="card"><div class="row wrap" style="margin-bottom:10px"><h2 style="margin:0" class="grow">Customer messages and reports</h2></div>
      <div class="row wrap" style="gap:8px">${hasIns ? `<button class="btn line sm" data-insdl>${icon('print', 14)} Inspection report</button>` : ''}<button class="btn line sm" data-svcdl>${icon('print', 14)} Service report</button>
      ${hasIns && j.phone ? `<button class="btn gold sm" data-inssend>${icon('send', 14)} Inspection done: send report</button>` : ''}${ready && j.phone ? `<button class="btn dark sm" data-readysend>${icon('send', 14)} Tell the customer the car is ready</button>` : ''}</div>
      ${ms.length ? `<div class="list" style="margin-top:12px">${ms.map((m) => `<div class="li"><span class="grow tiny"><b>${esc(evName(m.event))}</b> · ${AW.fmtShort(m.at)} ${AW.fmtTime(m.at)}</span>${AW.statusBadge(statusOf(m) === 'Sent' ? 'Sent' : statusOf(m))}<button class="btn ghost sm" data-openmsg="${m.id}">Open</button></div>`).join('')}</div>` : `<p class="tiny muted" style="margin:10px 0 0">${j.phone ? 'Messages for this car appear here.' : 'This job has no phone number, so no messages can be sent.'}</p>`}</div>`;
  };
  AW.jobMsgBind = (root, j) => {
    const on = (s, fn) => { const el = root.querySelector(s); if (el) el.onclick = fn; };
    on('[data-insdl]', () => AW.downloadReport('inspection', AW.get('jobs', j.id)));
    on('[data-svcdl]', () => AW.downloadReport('service', AW.get('jobs', j.id)));
    on('[data-inssend]', async () => { const x = AW.get('jobs', j.id); const old = AW.all('messages').find((m) => m.event === 'inspection' && m.refId === j.id && m.status !== 'Skipped'); const m = old && statusOf(old) !== 'Sent' ? old : await AW.queueMsg('inspection', j.id, { custId: x.custId, name: x.name, phone: x.phone }, { quiet: true, again: !!old }); AW.sendMsgModal(m); });
    on('[data-readysend]', async () => { const x = AW.get('jobs', j.id); const m = await AW.queueMsg('ready', j.id, { custId: x.custId, name: x.name, phone: x.phone }, { quiet: true }); AW.sendMsgModal(m); });
    root.querySelectorAll('[data-openmsg]').forEach((b) => (b.onclick = () => AW.sendMsgModal(AW.get('messages', b.dataset.openmsg))));
  };

  /* ---------- SMS log (real sending) ---------- */
  const SMS_ST = { queued: ['Waiting', 'amber'], scheduled: ['Scheduled', 'amber'], sending: ['Sending', 'amber'], sent: ['Sent', 'gold'], delivered: ['Delivered', 'green'], failed: ['Failed', 'red'], cancelled: ['Stopped', 'grey'] };
  const SMS_EV = { welcome: 'Welcome', booking: 'Booking confirmed', inspection: 'Inspection done', ready: 'Car ready', reminder: 'Booking reminder', service_due: 'Service reminder', manual: 'Message' };
  const loadSmsLog = () => { if (AW.ui.smsLoading) return; AW.ui.smsLoading = true; AW.srv.smsLog({ limit: 100 }).then((j) => { AW.ui.smsLoading = false; AW.ui.smsLog = j && j.rows ? j : { rows: [], month: 0 }; AW.render(); }); };
  const smsCard = () => {
    if (!smsOn()) return `<div class="card cream" style="margin-bottom:16px;display:flex;gap:12px;align-items:flex-start">${icon('phone', 18)}<div><b>SMS sending is not switched on yet</b><div class="tiny muted" style="margin-top:3px">Until the NextSMS account is connected, Send SMS opens the SMS app on this phone or computer with the message written. After that, SMS go out by themselves and show here with their delivery status.</div></div></div>`;
    const L = AW.ui.smsLog; if (!L) { loadSmsLog(); }
    const rows = (L && L.rows) || []; const cr = AW.srv.sms.credit;
    const badge = (st) => { const [t, c] = SMS_ST[st] || [st, 'grey']; const col = { amber: '#A67C0E', gold: '#8C6A08', green: '#2E7D32', red: '#B3261E', grey: '#77705F' }[c]; return `<span class="tiny" style="font-weight:700;color:${col};white-space:nowrap">● ${t}</span>`; };
    return `<div class="card" style="margin-bottom:16px"><div class="row wrap" style="gap:10px;margin-bottom:10px"><h2 style="margin:0" class="grow">SMS log</h2>
        ${AW.srv.sms.test ? '<span class="chip on">Test mode: nothing is really sent</span>' : ''}
        <span class="tiny muted">This month: <b>${num((L && L.month) || 0)}</b> SMS${cr && cr.left != null ? ` · Credit left: <b>${num(cr.left)}</b>` : ''}</span>
        <button class="btn line sm" data-smsreload>${icon('clock', 13)} Refresh</button></div>
      ${!L ? '<div class="tiny muted">Loading…</div>' : rows.length ? `<div class="tw"><table class="t"><thead><tr><th>When</th><th>Customer</th><th>What</th><th>Message</th><th>Status</th><th></th></tr></thead><tbody>${rows.slice(0, 60).map((x) => `<tr>
        <td class="tiny" style="white-space:nowrap">${AW.fmtShort(x.sendAt && x.status === 'scheduled' ? x.sendAt : (x.sentAt || x.at))} ${AW.fmtTime(x.sendAt && x.status === 'scheduled' ? x.sendAt : (x.sentAt || x.at))}</td>
        <td style="min-width:120px"><b style="font-size:13px">${esc(x.name || '')}</b><div class="tiny muted">+${esc(x.phone)}</div></td>
        <td class="tiny">${esc(SMS_EV[x.event] || x.event)}</td>
        <td class="tiny" style="max-width:340px;overflow-wrap:anywhere">${esc(x.text)}<div class="muted">${x.parts} SMS${x.error ? ` · <span style="color:#B3261E">${esc(x.error)}</span>` : ''}</div></td>
        <td>${badge(x.status)}</td>
        <td>${['scheduled', 'queued'].includes(x.status) ? `<button class="btn ghost sm" data-smsstop="${x.id}">Stop</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : '<div class="tiny muted">No SMS sent yet.</div>'}</div>`;
  };

  /* ---------- Messages page ---------- */
  AW.page('messages', {
    title: 'Messages', icon: 'send', perm: 'portal_send',
    render: (r) => {
      const f = AW.ui.msgf || 'Ready to send'; const all = AW.all('messages').sort(AW.by('at', 'desc'));
      const list = f === 'All' ? all : all.filter((m) => (f === 'Ready to send' ? ['Ready to send', 'Part sent'].includes(statusOf(m)) : statusOf(m) === f));
      const cnt = (s) => all.filter((m) => (s === 'Ready to send' ? ['Ready to send', 'Part sent'].includes(statusOf(m)) : statusOf(m) === s)).length;
      const ms = AW.msgSet();
      return AW.top('Messages', 'Every SMS and WhatsApp message the app prepares for customers, and whether it was sent.') +
        `<div class="card ink" style="margin-bottom:16px"><div class="row wrap" style="gap:18px;align-items:flex-start"><div class="grow" style="min-width:240px"><div class="k" style="color:#F6C945;font-weight:700;letter-spacing:1px;font-size:11px">${AW.srv ? 'HOW SENDING WORKS' : 'PREVIEW'}</div><p style="margin:6px 0 0;color:#E9DFC6;font-size:13.5px">${AW.srv ? (smsOn() ? `SMS go out by themselves through NextSMS from <b>${esc(ms.sender)}</b>, and you see below whether they arrived. For WhatsApp, press Send and WhatsApp opens with the message written.` : `Press Send and this phone or computer opens WhatsApp or SMS with the message written. When the NextSMS account is connected, SMS go out by themselves from <b>${esc(ms.sender)}</b>.`) : `After hosting, these go out by themselves: SMS from <b>${esc(ms.sender)}</b> through Beem Africa, WhatsApp from your business number. In this test app you press Send, and the app opens WhatsApp or SMS with the message written.`}</p></div>
          <div class="col" style="gap:4px;min-width:240px">${EVENTS.map(([k, t]) => `<div class="row tiny" style="color:#E9DFC6;gap:8px"><span class="grow">${esc(t)}</span><b style="color:#F6C945">${ms.ch[k].join(' + ') || 'Off'}</b></div>`).join('')}<div class="tiny" style="color:#9C927C;margin-top:4px">Report links work for ${ms.linkDays} days. Change these in Settings.</div></div></div></div>
        ${AW.srv ? smsCard() : ''}
        <div class="row wrap" style="gap:6px;margin-bottom:12px">${['Ready to send', 'Sent', 'Skipped', 'All'].map((s) => `<button class="chip ${f === s ? 'on' : ''}" data-mf="${s}">${s}${s !== 'All' ? ` <b>${cnt(s)}</b>` : ''}</button>`).join('')}</div>
        <div class="card">${list.length ? `<div class="col" style="gap:0">${list.slice(0, 120).map((m) => { const lk = m.linkId && AW.get('links', m.linkId); const exp = lk && Date.now() > lk.expires; return `<div class="row wrap msgrow" style="gap:12px;padding:14px 0;border-bottom:1px solid var(--line,#EFE6CF);align-items:flex-start">
            <div style="width:150px"><b style="font-size:13px">${esc(evName(m.event))}</b><div class="tiny muted">${AW.fmtShort(m.at)} ${AW.fmtTime(m.at)}</div><div style="margin-top:4px">${AW.statusBadge(statusOf(m))}</div></div>
            <div class="grow" style="min-width:220px"><b>${esc(m.name)}</b> <span class="tiny muted">${esc(m.phone)} · ${m.lang === 'sw' ? 'Swahili' : 'English'}</span><div class="tiny" style="margin-top:4px;color:var(--ink-2,#4A4434)">${esc(m.text || AW.msgText(m))}</div>${m.channels.includes('SMS') ? `<div style="margin-top:2px">${AW.smsSizeTag(m.text || AW.msgText(m))}</div>` : ''}${lk ? `<div class="tiny muted" style="margin-top:4px">${exp ? 'Link expired' : `Link works until ${AW.fmtDate(lk.expires)}`} · <a href="#/r/${esc(lk.token)}">open link</a></div>` : ''}${Object.keys(m.sent || {}).length ? `<div class="tiny muted" style="margin-top:4px">${Object.entries(m.sent).map(([ch, at]) => `${ch} sent ${AW.fmtShort(at)} ${AW.fmtTime(at)}`).join(' · ')}${m.sentBy ? ' by ' + esc(m.sentBy) : ''}</div>` : ''}</div>
            <div class="row wrap" style="gap:6px">${m.status === 'Skipped' ? '' : m.channels.map((ch) => chBtn(m, ch, true)).join('')}${statusOf(m) === 'Ready to send' ? `<button class="btn ghost sm" data-skip="${m.id}">Skip</button>` : ''}</div></div>`; }).join('')}</div>` : AW.empty(f === 'Ready to send' ? 'Nothing waiting to be sent' : 'No messages here', 'Messages are prepared when a customer is registered, a booking is confirmed, an inspection is done and a car is ready.')}</div>`;
    },
    after: (root) => {
      root.querySelectorAll('[data-mf]').forEach((b) => (b.onclick = () => { AW.ui.msgf = b.dataset.mf; AW.render(); }));
      root.querySelectorAll('[data-skip]').forEach((b) => (b.onclick = async () => { const m = AW.clone(AW.get('messages', b.dataset.skip)); m.status = 'Skipped'; await AW.put('messages', m); AW.toast('Skipped'); }));
      AW.bindSendButtons(root);
      root.querySelectorAll('[data-smsreload]').forEach((b) => (b.onclick = () => { AW.ui.smsLog = null; AW.render(); }));
      root.querySelectorAll('[data-smsstop]').forEach((b) => (b.onclick = async () => { const j = await AW.srv.smsCancel(Number(b.dataset.smsstop)); AW.toast(j.ok ? 'SMS stopped' : (j.error || 'Could not stop it')); AW.ui.smsLog = null; AW.render(); }));
    }
  });

  /* waiting list on the dashboard */
  const waiting0 = AW.waiting;
  AW.waiting = () => { const out = waiting0(); const n = AW.all('messages').filter((m) => ['Ready to send', 'Part sent'].includes(statusOf(m))).length; if (n) out.unshift({ kind: 'Message', text: `${n} customer message${n > 1 ? 's' : ''} ready to send`, link: '#/messages', perm: 'portal_send' }); return out; };

  /* settings card */
  const cards0 = AW.settingsExtraCards, collect0 = AW.collectExtra;
  AW.settingsExtraCards = (st) => { const ms = AW.msgSet(); return cards0(st) + `<div class="card" style="grid-column:1/-1"><div class="row wrap" style="margin-bottom:12px"><h2 style="margin:0" class="grow">Customer messages</h2><a class="btn line sm" href="#/messages">${icon('send', 14)} Open Messages</a></div>
    <div class="grid" style="grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px">${AW.field(AW.srv && AW.srv.sms && AW.srv.sms.sender ? 'SMS sender name (set by NextSMS)' : 'SMS sender name (max 11 letters)', 'msgSender', ms.sender, AW.srv && AW.srv.sms && AW.srv.sms.sender ? 'maxlength="11" readonly' : 'maxlength="11"')}${AW.field('Report links work for (days)', 'msgDays', ms.linkDays, 'type="number" min="1" max="365"')}</div>
    <div class="tw"><table class="t"><thead><tr><th>When</th><th>What it sends</th><th>SMS</th><th>WhatsApp</th></tr></thead><tbody>${EVENTS.map(([k, t, d]) => `<tr><td><b>${esc(t)}</b></td><td class="tiny muted">${esc(d)}</td>${['SMS', 'WhatsApp'].map((ch) => `<td><input type="checkbox" name="msgch_${k}_${ch}" ${ms.ch[k].includes(ch) ? 'checked' : ''} aria-label="${esc(t)} by ${ch}"></td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-top:12px">${AW.field('No reminder SMS from (hour)', 'msgQf', ms.quietFrom, 'type="number" min="0" max="23"')}${AW.field('until (hour)', 'msgQt', ms.quietTo, 'type="number" min="0" max="23"')}${AW.field('Booking reminder, day before at (hour)', 'msgBh', ms.bookingHour, 'type="number" min="7" max="21"')}${AW.field('Service reminder, days before due', 'msgSd', ms.serviceDays, 'type="number" min="1" max="30"')}${AW.field('Warn me when SMS credit is below', 'msgLow', ms.lowCredit, 'type="number" min="0"')}</div>
    <p class="tiny muted" style="margin-bottom:0">Each customer gets messages in their own language (English or Swahili), set on the customer. The bill and the service report are separate files.</p></div>`; };
  const cards1 = AW.settingsExtraCards;
  AW.settingsExtraCards = (st) => { const tpl = ((st.msg || {}).tpl) || {}; return cards1(st) + `<div class="card" style="grid-column:1/-1"><h2 style="margin:0 0 4px">Message wording</h2>
    <p class="tiny muted" style="margin:0 0 12px">Write your own text for each message, in English and Swahili. Leave a box empty to use the app's text. Words in curly brackets, like {name}, are filled in by the app.</p>
    ${AW.MSG_TPL_EVENTS.map(([k, t]) => `<details style="border-top:1px solid var(--line,#EDE6D3);padding:10px 0"><summary style="cursor:pointer;font-weight:600">${esc(t)}${(tpl[k] || {}).en || (tpl[k] || {}).sw ? ' <span class="tiny" style="color:#A67C0E">· your own text</span>' : ''}</summary>
      <div class="tiny muted" style="margin:8px 0">You can use: ${AW.MSG_BLANKS[k].map((b) => `<code>{${b}}</code>`).join(' ')}</div>
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px">${[['en', 'English'], ['sw', 'Swahili']].map(([l, ln]) => `<label class="field"><span>${ln}</span><textarea class="in" rows="3" name="tpl_${k}_${l}" data-tplbox maxlength="600" placeholder="Empty: the app's own text is used">${esc((tpl[k] || {})[l] || '')}</textarea><span data-tplsize>${AW.smsSizeTag((tpl[k] || {})[l] || '')}</span></label>`).join('')}</div></details>`).join('')}</div>`; };
  document.addEventListener('input', (e) => { const t = e.target; if (t && t.matches && t.matches('[data-tplbox]')) { const tag = t.parentElement.querySelector('[data-tplsize]'); if (tag) tag.innerHTML = AW.smsSizeTag(t.value); } });
  AW.collectExtra = (o, st) => {
    collect0(o, st);
    if (o.msgSender === undefined) return;
    const tpl = {}; AW.MSG_TPL_EVENTS.forEach(([k]) => { const en = String(o[`tpl_${k}_en`] || '').trim().slice(0, 600), sw = String(o[`tpl_${k}_sw`] || '').trim().slice(0, 600); if (en || sw) tpl[k] = { en, sw }; });
    const ch = {}; EVENTS.forEach(([k]) => { ch[k] = ['SMS', 'WhatsApp'].filter((c) => o[`msgch_${k}_${c}`]); });
    const cl = (v, lo, hi, d) => Math.min(hi, Math.max(lo, nOr(v, d)));
    st.msg = { sender: String(o.msgSender || '').replace(/[^A-Za-z0-9 ]/g, '').trim().slice(0, 11) || DEF.sender, linkDays: Math.min(365, Math.max(1, Number(o.msgDays) || DEF.linkDays)), ch, quietFrom: cl(o.msgQf, 0, 23, 21), quietTo: cl(o.msgQt, 0, 23, 7), bookingHour: cl(o.msgBh, 7, 21, 18), serviceDays: cl(o.msgSd, 1, 30, 7), lowCredit: cl(o.msgLow, 0, 100000, 100), tpl };
  };
})();
