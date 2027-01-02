/* AutoWrench website: the live parts of the customer website (book a service, my account, parts for my car).
   Runs inside the website's own page (resources/views/site2/app.blade.php) with the app's data helpers
   (data, cars, core, biz, shop, svchist). The server sends only the public lists plus the signed-in customer's own records. */
(function () {
  'use strict';
  const AW = window.AW; if (!AW) return;
  const { esc, num, sum, by } = AW;
  const root = document.getElementById('sa'); if (!root) return;
  const MODE = root.dataset.mode, LANG = root.dataset.lang === 'sw' ? 'sw' : 'en', DAYS = Number(root.dataset.days) || 3, WA = root.dataset.wa || '';
  AW.ui.portal = Object.assign(AW.ui.portal || {}, { lang: LANG });
  if (!document.getElementById('toasts')) { const t = document.createElement('div'); t.id = 'toasts'; t.setAttribute('aria-live', 'polite'); document.body.appendChild(t); }
  if (!AW.saveBlob) AW.saveBlob = async (name, blob) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); return true; };

  const SW = {
    'Overview': 'Muhtasari', 'History': 'Historia', 'Bills': 'Bili', 'Bookings': 'Miadi', 'Parts kept for me': 'Vipuri nilivyowekewa', 'My cars': 'Magari yangu',
    'Your car': 'Gari lako', 'Services': 'Huduma', 'Day and time': 'Siku na saa', 'Confirm': 'Thibitisha', 'Next': 'Endelea', 'Back': 'Rudi',
    'Which car is it for?': 'Ni kwa gari gani?', 'Add another car': 'Ongeza gari jingine', 'Add a car': 'Ongeza gari', 'Save car': 'Hifadhi gari', 'Cancel': 'Ghairi',
    'Frame number': 'Namba ya chasisi', 'e.g. NZE121-3123456': 'mf. NZE121-3123456', 'Find my car': 'Tafuta gari langu', 'It is on your registration card as Chassis or Frame number. If you do not know it, choose the car below.': 'Iko kwenye kadi ya usajili kama Chassis au Frame number. Kama huijui, chagua gari hapa chini.', 'Found: :car': 'Imepatikana: :car', 'Found :n versions of :car. Choose yours below.': 'Matoleo :n ya :car yamepatikana. Chagua lako hapa chini.', 'This is a :make made around :y. Choose the model and engine below.': 'Hii ni :make ya mwaka :y hivi. Chagua modeli na injini hapa chini.', 'This is a :make. Choose the model and engine below.': 'Hii ni :make. Chagua modeli na injini hapa chini.', 'We could not read this number. Choose the car below.': 'Hatukuweza kusoma namba hii. Chagua gari hapa chini.', 'Make': 'Aina', 'Model': 'Modeli', 'Year and engine': 'Mwaka na injini', 'Grade': 'Daraja', 'e.g. G, Sport': 'mf. G, Sport', 'now': 'sasa', 'old list, please choose again': 'orodha ya zamani, chagua tena', 'My car is not in the list': 'Gari langu halipo kwenye orodha', "Type your car's year and engine": 'Andika mwaka na injini ya gari lako', 'e.g. 2012, 1.5 petrol 1NZ-FE': 'mf. 2012, 1.5 petroli 1NZ-FE', 'We will add your car to the list.': 'Tutaongeza gari lako kwenye orodha.', 'Each line is one version: the years it was made, the engine and the chassis code. It is on your registration card.': 'Kila mstari ni toleo moja: miaka lilipotengenezwa, injini na namba ya chasisi. Vipo kwenye kadi ya usajili wa gari.', 'Engine and years': 'Injini na miaka', 'Not sure': 'Sina uhakika', 'Plate number': 'Namba ya gari', 'Year': 'Mwaka', 'optional': 'si lazima', 'Choose': 'Chagua',
    'What does your car need?': 'Gari lako linahitaji nini?', 'All': 'Zote', 'Search services': 'Tafuta huduma', 'Search part name or number': 'Tafuta jina au namba ya kipuri',
    'Labour': 'Ufundi', 'Parts': 'Vipuri', 'Time': 'Muda', 'Total': 'Jumla', 'Estimate': 'Makadirio', 'services': 'huduma', 'service': 'huduma',
    'Parts needed for your car': 'Vipuri vinavyohitajika kwa gari lako', 'In stock': 'Kipo', 'Not available': 'Hakipo', 'Not matched to your car yet': 'Bado hakijalinganishwa na gari lako',
    'Choose a day': 'Chagua siku', 'Free times': 'Nafasi zilizo wazi', 'No free time on this day. Choose another day.': 'Hakuna nafasi siku hii. Chagua siku nyingine.',
    'Anything we should know?': 'Kuna jambo tunalopaswa kujua?', 'For example: noise when braking': 'Kwa mfano: kelele ninapofunga breki',
    'Check and confirm': 'Hakiki na uthibitishe', 'Confirm booking': 'Thibitisha miadi', 'Sending…': 'Inatuma…', 'Booking sent': 'Miadi imetumwa',
    'We have your booking': 'Tumepokea miadi yako', 'We will confirm it by SMS soon. You can see it in My account.': 'Tutaithibitisha kwa SMS hivi karibuni. Unaweza kuiona kwenye Akaunti yangu.',
    'See my bookings': 'Ona miadi yangu', 'Back to home': 'Rudi mwanzo', 'Could not send. Try again.': 'Imeshindikana kutuma. Jaribu tena.',
    'Parts are only an estimate. We tell you the exact price before we fit anything.': 'Bei ya vipuri ni makadirio. Tutakuambia bei kamili kabla ya kufunga chochote.',
    'Car in the workshop': 'Gari liko karakana', 'No car in the workshop right now': 'Hakuna gari karakana kwa sasa', 'Next service': 'Huduma ijayo', 'Service overdue': 'Huduma imepitwa na muda',
    'Book this service': 'Weka miadi ya huduma hii', 'Coming up': 'Zinazokuja', 'No bookings coming up.': 'Hakuna miadi inayokuja.', 'Book a service': 'Weka miadi ya huduma',
    'Find parts for my car': 'Tafuta vipuri vya gari langu', 'Waiting for your answer': 'Inasubiri jibu lako', 'Approve': 'Kubali', 'Decline': 'Kataa', 'Approved': 'Imekubaliwa', 'Declined': 'Imekataliwa',
    'Inspection': 'Ukaguzi', 'Checked in': 'Limepokelewa', 'Working': 'Kazi inaendelea', 'Waiting parts': 'Inasubiri vipuri', 'Quality check': 'Ukaguzi wa mwisho', 'Ready': 'Tayari', 'Released': 'Limetolewa',
    'Waiting approval': 'Inasubiri idhini', 'Requested': 'Imeombwa', 'Confirmed': 'Imethibitishwa', 'Arrived': 'Limefika', 'Cancelled': 'Imeghairiwa', 'Reserved': 'Imewekwa', 'Collected': 'Imechukuliwa', 'Expired': 'Muda umeisha',
    'Your car is ready. Come and collect it.': 'Gari lako liko tayari. Karibu ulichukue.', 'Paid': 'Imelipwa', 'Due': 'Inadaiwa', 'No bills yet.': 'Bado hakuna bili.', 'No bookings yet.': 'Bado hakuna miadi.',
    'Visits': 'Ziara', 'Spent on this car': 'Matumizi kwa gari hili', 'Last km': 'Km za mwisho', 'Service history line': 'Mstari wa historia ya huduma', 'Next': 'Ijayo', 'Each dot is a visit, with the km on the car. The dashed dot is the next service.': 'Kila nukta ni ziara, na km za gari. Nukta ya mistari ni huduma ijayo.', 'Download service history (PDF)': 'Pakua historia ya huduma (PDF)',
    'No visits yet. Your visits appear here after your first job with us.': 'Bado hakuna ziara. Ziara zako zitaonekana hapa baada ya kazi ya kwanza.',
    'Reserve': 'Niwekee', 'Kept for you until :d': 'Umewekewa hadi :d', 'Pay at the shop when you collect it.': 'Lipa dukani unapochukua.', 'Reserved for :days days': 'Tunakiweka siku :days',
    'Register to reserve': 'Jisajili ili uwekewe', 'Ask for price': 'Uliza bei', 'Ask us': 'Tuulize', 'We will call you about it.': 'Tutakupigia kuhusu hilo.',
    'No parts kept for you.': 'Hakuna vipuri ulivyowekewa.', 'Choose a part and press Reserve. We keep it aside and you pay at the shop.': 'Chagua kipuri na ubonyeze Niwekee. Tunakiweka pembeni na unalipa dukani.',
    'I do not need it': 'Sikihitaji', 'Choose your car': 'Chagua gari lako', 'Another car': 'Gari jingine', 'parts fit this car': 'vipuri vinafaa gari hili', 'part fits this car': 'kipuri kinafaa gari hili',
    'Choose the engine and years to see only the parts for your version.': 'Chagua injini na miaka kuona vipuri vya toleo lako tu.',
    'Fits some versions of this model': 'Kinafaa baadhi ya matoleo ya modeli hii', 'Fits all cars': 'Kinafaa magari yote',
    'We are still adding parts for this car. Tell us what you need.': 'Bado tunaongeza vipuri vya gari hili. Tuambie unachohitaji.',
    "Can't find your part?": 'Hukipati kipuri chako?', 'Tell us the part and we will find it for you.': 'Tuambie kipuri na tutakutafutia.', 'Which part do you need?': 'Unahitaji kipuri gani?', 'Send': 'Tuma', 'Sent. We will call you.': 'Imetumwa. Tutakupigia.',
    'Choose your car above to see the parts that fit.': 'Chagua gari lako juu kuona vipuri vinavyofaa.', 'Nothing found': 'Hakuna kilichopatikana',
    'Sign out': 'Toka', 'Messages in': 'Ujumbe kwa', 'English': 'Kiingereza', 'Swahili': 'Kiswahili', 'Saved': 'Imehifadhiwa', 'This car is already in your list.': 'Gari hili tayari liko kwenye orodha yako.',
    'Fill in the make, model and plate number.': 'Jaza aina, modeli na namba ya gari.', 'Add your car first.': 'Ongeza gari lako kwanza.', 'Choose at least one service.': 'Chagua angalau huduma moja.',
    'Bill': 'Bili', 'Open': 'Fungua', 'Close': 'Funga', 'km': 'km', 'or at': 'au', 'Today': 'Leo', 'Tomorrow': 'Kesho', 'Booked for': 'Miadi ya', 'minutes': 'dakika',
    'Kept aside for you': 'Vimewekwa kwa ajili yako', 'See all': 'Ona zote', 'Reserved. We keep it for you until :d.': 'Imewekwa. Tunakuwekea hadi :d.',
    'Something went wrong. Please try again.': 'Kuna tatizo. Tafadhali jaribu tena.', 'Register or sign in to book.': 'Jisajili au ingia ili uweke miadi.',
    'Things we found': 'Tulichokiona', 'Good': 'Nzuri', 'Needs attention': 'Inahitaji kuangaliwa', 'Urgent': 'Haraka', 'Free': 'Bure', 'Loading…': 'Inapakia…',
    'Your phone': 'Simu yako', 'Language for our messages': 'Lugha ya ujumbe wetu', 'Cars': 'Magari', 'Remove': 'Ondoa', 'Remove this car from your list?': 'Ondoa gari hili kwenye orodha yako?',
  };
  const T = (s, v) => { let x = (LANG === 'sw' && SW[s]) || s; if (v) Object.keys(v).forEach((k) => { x = x.split(':' + k).join(v[k]); }); return x; };
  const I = (k, s) => AW.icon(k, s || 18);
  const P = (n) => 'TZS ' + num(n || 0);
  const Q = new URLSearchParams(location.search);
  const svcLine = (hh, title) => { if (!hh.visits.length) return ''; const pts = hh.visits.slice(0, 6).reverse(); const nx = hh.next; const steps = pts.length - 1 + (nx ? 1 : 0); const pos = (i) => steps ? 4 + (i / steps) * 92 : 50; const dt = (t) => new Date(t).toLocaleDateString(LANG === 'sw' ? 'sw-TZ' : 'en-GB', { month: 'short', year: '2-digit' });
    return `<div class="sa-card dk sa-line"><div class="sa-tiny" style="color:#E9DFC6;overflow-wrap:anywhere">${T('Service history line')}${title ? ' · ' + esc(title) : ''}</div><div class="trk"><span class="ln"></span>${pts.map((j, i) => `<div class="pt ${i === pts.length - 1 ? 'last' : ''}" style="left:${pos(i)}%"><b>${j.km ? (j.km / 1000).toFixed(1) + 'k' : '·'}</b><i></i><small>${dt(AW.svcDate(j))}</small></div>`).join('')}${nx ? `<div class="pt due ${hh.overdue ? 'od' : ''}" style="left:${pos(steps)}%"><b>${nx.km ? (nx.km / 1000).toFixed(1) + 'k' : T('Next')}</b><i></i><small>${nx.on ? dt(nx.on) : T('Next')}</small></div>` : ''}</div><div class="sa-tiny" style="color:#A99F88">${T('Each dot is a visit, with the km on the car. The dashed dot is the next service.')}</div></div>`; };
  const S = { tab: ['home', 'hist', 'bills', 'bookings', 'kept', 'cars'].includes(Q.get('tab')) ? Q.get('tab') : 'home', carIdx: 0, hCar: 0, open: {}, adding: false, add: {}, pcar: {}, pg: '', pq: '', step: 1, svc: Q.get('s') ? [Q.get('s')] : [], cat: 'All', q: '', date: '', start: null, note: '', sent: null, busy: false };
  if (Q.get('make')) S.pcar = { make: Q.get('make'), model: Q.get('model') || '' };
  const me = () => (AW.srv && AW.srv.cust ? AW.get('customers', AW.srv.cust) : null);
  const dt = (d, o) => new Date(typeof d === 'number' ? d : d + 'T00:00:00').toLocaleDateString(LANG === 'sw' ? 'sw-TZ' : 'en-GB', o || { weekday: 'short', day: 'numeric', month: 'short' });
  const dtl = (d) => dt(d, { weekday: 'long', day: 'numeric', month: 'long' });
  const carName = (car) => car ? [car.make, car.model].filter(Boolean).join(' ') : '';
  AW.nowWord = T('now'); AW.oldWord = T('old list, please choose again');
  const vLabel = (id) => { const v = id && AW.variant(id); return v ? AW.vopt(v) : ''; };
  const xsrf = () => { const m = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]+)/); return m ? decodeURIComponent(m[1]) : ''; };
  const post = async (url, body) => { try { const r = await fetch('/api/' + url, { method: 'POST', credentials: 'same-origin', headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest', 'X-XSRF-TOKEN': xsrf() }, body: JSON.stringify(body) }); let j = {}; try { j = await r.json(); } catch (e) {} return Object.assign({ _status: r.status }, j); } catch (e) { return { _status: 0, error: T('Something went wrong. Please try again.') }; } };
  const stLabel = (s) => T(s);
  const badge = (s) => { const cls = ['Confirmed', 'Ready', 'Released', 'Collected', 'Paid', 'Arrived', 'Approved'].includes(s) ? 'ok' : ['Cancelled', 'Expired', 'Declined'].includes(s) ? 'no' : 'gd'; return `<span class="sa-b ${cls}">${esc(stLabel(s))}</span>`; };
  const empty = (icon, title, text, btn) => `<div class="sa-card sa-empty"><div class="sa-ico">${I(icon, 24)}</div><h3>${esc(title)}</h3>${text ? `<p>${esc(text)}</p>` : ''}${btn || ''}</div>`;

  /* ---------- car form (used by booking, my cars and parts) ---------- */
  const carForm = (o, prefix, withPlate) => {
    const models = o.make ? AW.models(o.make) : []; if (o.variantId && o.variantId !== 'none') o.variantId = AW.vPick(o.variantId); const vs = o.make && o.model ? AW.vlist(o.make, o.model, o.variantId) : []; const gr = o.make && o.model ? AW.grades(o.make, o.model) : [];
    const ff = o.frame && o._ff ? AW.frameFind(o.frame) : null;
    const frameBox = `<label class="sa-f"><span>${T('Frame number')} (${T('optional')})</span><div style="display:flex;gap:8px;flex-wrap:wrap"><input data-${prefix}="frame" value="${esc(o.frame || '')}" maxlength="30" autocomplete="off" style="text-transform:uppercase;flex:1 1 180px;min-width:0" placeholder="${esc(T('e.g. NZE121-3123456'))}"><button type="button" class="sa-btn ol sm" data-${prefix}ff>${I('search', 14)} ${T('Find my car')}</button></div><small class="sa-hint">${T('It is on your registration card as Chassis or Frame number. If you do not know it, choose the car below.')}</small></label>`
      + (ff ? `<p class="sa-tiny" style="margin:-4px 0 10px;padding:10px 12px;background:#FBF1D2;border-radius:12px;color:#6B5312;overflow-wrap:anywhere">${esc(AW.frameSay(ff, T))}</p>${ff.matches.length > 1 ? `<div class="sa-chips" style="margin:-2px 0 12px">${ff.matches.map((v, i) => `<button type="button" class="sa-chip ${v.id === o.variantId ? 'on' : ''}" data-${prefix}fp="${i}" style="white-space:normal;text-align:left">${esc(v.make + ' ' + v.model + ' · ' + AW.vopt(v))}</button>`).join('')}</div>` : ''}` : '');
    return `${frameBox}<div class="sa-2"><label class="sa-f"><span>${T('Make')}</span><select data-${prefix}="make"><option value="">${T('Choose')}</option>${AW.makes().map((m) => `<option ${m === o.make ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></label>
      <label class="sa-f"><span>${T('Model')}</span><select data-${prefix}="model" ${o.make ? '' : 'disabled'}><option value="">${T('Choose')}</option>${models.map((m) => `<option ${m === o.model ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></label></div>
      ${o.make && o.model ? `<label class="sa-f"><span>${T('Year and engine')}</span><select data-${prefix}="variantId"><option value="">${T('Not sure')}</option>${vs.map((v) => `<option value="${esc(v.id)}" ${v.id === o.variantId ? 'selected' : ''}>${esc(AW.vopt(v))}</option>`).join('')}${withPlate ? `<option value="none" ${o.variantId === 'none' ? 'selected' : ''}>${T('My car is not in the list')}</option>` : ''}</select><small class="sa-hint">${T('Each line is one version: the years it was made, the engine and the chassis code. It is on your registration card.')}</small></label>` : ''}
      ${withPlate && o.variantId === 'none' ? `<label class="sa-f"><span>${T("Type your car's year and engine")}</span><input data-${prefix}="notListed" value="${esc(o.notListed || '')}" maxlength="80" placeholder="${esc(T('e.g. 2012, 1.5 petrol 1NZ-FE'))}"><small class="sa-hint">${T('We will add your car to the list.')}</small></label>` : ''}
      ${withPlate ? `<div class="sa-2"><label class="sa-f"><span>${T('Plate number')}</span><input data-${prefix}="plate" value="${esc(o.plate || '')}" maxlength="20" autocomplete="off" style="text-transform:uppercase" placeholder="T 123 ABC"></label>${o.make && o.model ? `<label class="sa-f"><span>${T('Grade')} (${T('optional')})</span><input data-${prefix}="grade" value="${esc(o.grade || '')}" maxlength="40" list="sa-grl" placeholder="${esc(gr.slice(0, 2).join(', ') || T('e.g. G, Sport'))}"><datalist id="sa-grl">${gr.map((g) => `<option value="${esc(g)}">`).join('')}</datalist></label>` : ''}</div>` : ''}`;
  };
  const bindCarForm = (el, prefix, o, after) => {
    el.querySelectorAll(`[data-${prefix}]`).forEach((f) => {
      const k = f.getAttribute('data-' + prefix);
      const ev = f.tagName === 'SELECT' ? 'change' : 'input';
      f.addEventListener(ev, () => { o[k] = f.value; if (k === 'make') { o.model = ''; o.variantId = ''; } if (k === 'model') o.variantId = ''; if (k === 'frame') o._ff = false; if (f.tagName === 'SELECT') after(); });
    });
    const use = (v) => { o.make = v.make; o.model = v.model; o.variantId = v.id; };
    const fb = el.querySelector(`[data-${prefix}ff]`);
    if (fb) fb.addEventListener('click', (e) => { e.preventDefault(); o._ff = true; const f = AW.frameFind(o.frame); if (f.matches.length === 1) use(f.matches[0]); else if (f.matches.length > 1) { const ms = [...new Set(f.matches.map((v) => v.make + '|' + v.model))]; if (ms.length === 1) { o.make = f.matches[0].make; o.model = f.matches[0].model; o.variantId = ''; } } else if (f.make) { o.make = f.make; o.model = ''; o.variantId = ''; } after(); });
    el.querySelectorAll(`[data-${prefix}fp]`).forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); const f = AW.frameFind(o.frame); const v = f.matches[Number(b.getAttribute('data-' + prefix + 'fp'))]; if (v) { use(v); after(); } }));
  };
  const saveNewCar = async (o) => {
    const c = me(); if (!c) return false;
    const plate = String(o.plate || '').toUpperCase().replace(/\s+/g, ' ').trim();
    if (!o.make || !o.model || plate.length < 3) { AW.toast(T('Fill in the make, model and plate number.')); return false; }
    if ((c.cars || []).some((x) => AW.slug(x.plate) === AW.slug(plate))) { AW.toast(T('This car is already in your list.')); return false; }
    const car = { make: o.make, model: o.model, plate }; if (o.variantId && o.variantId !== 'none') car.variantId = o.variantId; if (String(o.grade || '').trim()) car.grade = String(o.grade).trim().slice(0, 40); const fr = String(o.frame || '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 30); if (fr.length >= 5) car.frame = fr;
    const typed = o.variantId === 'none' ? String(o.notListed || '').trim().slice(0, 80) : ''; if (typed) car.notListed = typed;
    const nc = Object.assign({}, c, { cars: (c.cars || []).concat(car) });
    const saved = await AW.put('customers', nc); if (!saved) return false;
    AW.note(typed ? 'Car not in the list' : 'Customer added a car', `${c.name} (${c.phone}) added ${carName(car)} ${plate} on the website.` + (typed ? ` Their version is not in the list. They typed: "${typed}". Add it in Car matching and pick it on their car.` : ''), typed ? '#/matching' : '#/customers');
    AW.toast(T('Saved')); return true;
  };

  /* ---------- parts helpers ---------- */
  const partFor = (vId, type) => { if (!vId) return null; const ps = AW.partsFor(vId, type).sort(by((p) => -(p.qty || 0))); return ps[0] || null; };
  const myReserves = () => { const c = me(); return c ? AW.all('reserves').filter((x) => x.custId === c.id).sort(by('at', 'desc')) : []; };
  const resState = (x) => x.status === 'Reserved' && x.until <= Date.now() ? 'Expired' : x.status;
  const activeRes = (partId) => myReserves().find((x) => x.partId === partId && resState(x) === 'Reserved');

  /* =================== BOOK A SERVICE =================== */
  function bookView() {
    const c = me(); if (!c) return empty('user', T('Register or sign in to book.'), '', `<a class="sa-btn gold" href="/register">${I('user')} Register</a>`);
    if (S.sent) { const b = S.sent; return `<div class="sa-card sa-ok"><div class="sa-ico">${I('check', 32)}</div><h2>${T('We have your booking')}</h2><p class="sa-mut" style="max-width:440px">${esc(dtl(b.date))} · ${AW.hhmm(b.start)} · ${esc(b.plate || '')}</p><p class="sa-mut" style="max-width:440px;margin-top:8px">${T('We will confirm it by SMS soon. You can see it in My account.')}</p><div class="sa-acts" style="justify-content:center"><a class="sa-btn dk" href="/account?tab=bookings">${I('cal')} ${T('See my bookings')}</a><a class="sa-btn ol" href="/">${T('Back to home')}</a></div></div>`; }
    const cars = c.cars || []; if (S.carIdx >= cars.length) S.carIdx = 0;
    const car = cars[S.carIdx] || null; const vId = car && car.variantId;
    const steps = [T('Your car'), T('Services'), T('Day and time'), T('Confirm')];
    if (!car && S.step > 1) S.step = 1;
    let h = `<div class="sa-steps">${steps.map((t, i) => `<div class="${i + 1 === S.step ? 'on' : i + 1 < S.step ? 'done' : ''}"><span>${i + 1}. ${esc(t)}</span></div>`).join('')}</div>`;
    const svcs = S.svc.map(AW.service).filter(Boolean); const mins = sum(svcs, (x) => x.minutes) || 60;
    const partsOf = () => { const out = []; svcs.forEach((x) => (x.parts || []).forEach((t) => { const p = partFor(vId, t); if (p && p.qty > 0 && !out.some((o) => o.id === p.id)) out.push(p); })); return out; };
    const pEst = sum(partsOf(), (p) => AW.workshopPartPrice(p) || 0), lab = sum(svcs, (x) => x.price);
    const summary = `<div class="sa-card sa-sum"><div class="sa-lbl">${T('Estimate')}</div>
      ${car ? `<div class="sa-row"><span class="sa-ico lt">${I('car')}</span><div class="g"><b>${esc(car.plate)}</b><div class="sa-tiny">${esc(carName(car))}</div></div></div>` : ''}
      ${svcs.map((x) => `<div class="sa-row"><div class="g"><b style="font-size:14px">${esc(x.name)}</b><div class="sa-tiny">${AW.fmtMin(x.minutes)}</div></div><span class="sa-price" style="font-size:15px">${P(x.price)}</span></div>`).join('') || `<div class="sa-row sa-mut">${T('Choose at least one service.')}</div>`}
      ${pEst ? `<div class="sa-row"><div class="g"><b style="font-size:14px">${T('Parts')}</b><div class="sa-tiny">${T('Parts are only an estimate. We tell you the exact price before we fit anything.')}</div></div><span class="sa-price" style="font-size:15px">${P(pEst)}</span></div>` : ''}
      ${S.start != null && S.date ? `<div class="sa-row"><span class="sa-ico lt">${I('cal')}</span><div class="g"><b>${esc(dt(S.date))} · ${AW.hhmm(S.start)}</b></div></div>` : ''}
      <div class="sa-row"><div class="g"><span class="sa-mut">${T('Total')}</span></div><span class="sa-big" style="font-size:24px">${P(lab + pEst)}</span></div>${S.step === 2 ? `<button class="sa-btn gold full" data-go="3" style="margin-top:12px" ${svcs.length ? '' : 'disabled'}>${T('Next')} ${I('next')}</button>` : ''}</div>`;
    const bar = (btn) => `<div class="sa-bar"><div class="g"><span class="sa-tiny">${svcs.length} ${svcs.length === 1 ? T('service') : T('services')}</span><b>${P(lab + pEst)}</b></div>${btn}</div>`;
    if (S.step === 1) {
      h += `<div class="sa-split"><div><div class="sa-card"><h2>${T('Which car is it for?')}</h2><div style="margin-top:14px">${cars.map((x, i) => `<button class="sa-pick ${i === S.carIdx && !S.adding ? 'on' : ''}" data-car="${i}"><span class="sa-ico">${I('car')}</span><span class="g"><b>${esc(x.plate)}</b><span class="sa-tiny">${esc(carName(x))}${x.variantId ? ' · ' + esc(vLabel(x.variantId)) : ''}</span></span><span class="sa-tick">${I('check')}</span></button>`).join('')}
        ${S.adding || !cars.length ? `<div class="sa-card" style="background:#FBF8F0;box-shadow:none;margin:6px 0 0"><h3 style="margin-bottom:12px">${T('Add a car')}</h3>${carForm(S.add, 'ac', true)}<div class="sa-acts"><button class="sa-btn dk" data-savecar>${I('check')} ${T('Save car')}</button>${cars.length ? `<button class="sa-btn ol" data-noadd>${T('Cancel')}</button>` : ''}</div></div>` : `<button class="sa-btn ol" data-addcar>${I('plus')} ${T('Add another car')}</button>`}</div></div>
        ${car && !S.adding ? `<button class="sa-btn gold full" data-go="2">${T('Next')} ${I('next')}</button>` : ''}</div>${summary}</div>`;
      return h;
    }
    if (S.step === 2) {
      let list = AW.services().filter((x) => x.online !== false); const cats = [...new Set(list.map((x) => x.cat))];
      if (!S.catSet) { S.catSet = 1; const first = svcs[0] ? svcs[0].cat : cats[0]; if (S.cat === 'All' && !S.q) S.cat = first || 'All'; }
      const q = S.q.trim().toLowerCase(); if (q) list = list.filter((x) => (x.name + ' ' + x.cat).toLowerCase().includes(q)); if (S.cat !== 'All') list = list.filter((x) => x.cat === S.cat);
      const groups = (S.cat === 'All' ? cats : [S.cat]).map((k) => [k, list.filter((x) => x.cat === k)]).filter((g) => g[1].length);
      h += `<div class="sa-split"><div><div class="sa-card"><h2>${T('What does your car need?')}</h2><p class="sa-mut" style="margin-bottom:14px">${esc(car.plate)} · ${esc(carName(car))}</p>
        <label class="sa-search">${I('search')}<input id="saq" placeholder="${T('Search services')}" value="${esc(S.q)}" autocomplete="off"></label>
        <div class="sa-chips">${['All'].concat(cats).map((k) => `<button class="sa-chip ${S.cat === k ? 'on' : ''}" data-cat="${esc(k)}">${esc(k === 'All' ? T('All') : k)}</button>`).join('')}</div>
        ${groups.map(([k, xs]) => `<div class="sa-lbl">${esc(k)}</div>${xs.map((x) => { const on = S.svc.includes(x.id); const rows = on ? (x.parts || []).map((t) => ({ t, p: partFor(vId, t) })) : [];
          return `<button class="sa-pick ${on ? 'on' : ''}" data-svc="${x.id}"><span class="sa-tick">${I('check')}</span><span class="g"><b>${esc(x.name)}</b><span class="sa-tiny">${AW.fmtMin(x.minutes)}</span></span><span class="sa-price">${x.price ? P(x.price) : T('Free')}</span></button>${rows.length ? `<div style="margin:-4px 0 12px 40px" class="sa-tiny">${T('Parts needed for your car')}: ${rows.map((o) => `${esc(o.t)} ${o.p ? (o.p.qty > 0 ? `<span class="sa-b ok">${T('In stock')}</span>` : `<span class="sa-b no">${T('Not available')}</span>`) : vId ? `<span class="sa-b no">${T('Not matched to your car yet')}</span>` : ''}`).join(' · ')}</div>` : ''}`; }).join('')}`).join('') || `<p class="sa-mut">${T('Nothing found')}</p>`}
        </div><div class="sa-acts"><button class="sa-btn ol" data-go="1">${I('back')} ${T('Back')}</button><button class="sa-btn gold" data-go="3" ${svcs.length ? '' : 'disabled'}>${T('Next')} ${I('next')}</button></div></div>${summary}</div>${bar(`<button class="sa-btn gold sm" data-go="3" ${svcs.length ? '' : 'disabled'}>${T('Next')}</button>`)}`;
      return h;
    }
    if (S.step === 3) {
      const days = []; for (let i = 0; i < 14; i++) days.push(AW.dayKey(AW.addDays(new Date(), i)));
      if (!S.date) S.date = days.find((d) => AW.freeSlots(d, S.svc).length) || days[0];
      const slots = AW.freeSlots(S.date, S.svc); if (S.start != null && !slots.includes(S.start)) S.start = null;
      const dn = (d, i) => i === 0 ? T('Today') : i === 1 ? T('Tomorrow') : new Date(d + 'T00:00:00').toLocaleDateString(LANG === 'sw' ? 'sw-TZ' : 'en-GB', { weekday: 'short' });
      h += `<div class="sa-split"><div><div class="sa-card"><h2>${T('Choose a day')}</h2><div class="sa-days" style="margin-top:14px">${days.map((d, i) => `<button class="sa-day ${d === S.date ? 'on' : ''}" data-day="${d}"><span>${esc(dn(d, i))}</span><b>${new Date(d + 'T00:00:00').getDate()}</b><span>${esc(new Date(d + 'T00:00:00').toLocaleDateString(LANG === 'sw' ? 'sw-TZ' : 'en-GB', { month: 'short' }))}</span></button>`).join('')}</div>
        <div class="sa-lbl">${T('Free times')} · ${esc(dtl(S.date))}</div>${slots.length ? `<div class="sa-times">${slots.map((x) => `<button class="sa-time ${x === S.start ? 'on' : ''}" data-start="${x}">${AW.hhmm(x)}</button>`).join('')}</div>` : `<p class="sa-mut">${T('No free time on this day. Choose another day.')}</p>`}
        <label class="sa-f" style="margin-top:20px"><span>${T('Anything we should know?')} (${T('optional')})</span><textarea id="sanote" maxlength="300" placeholder="${T('For example: noise when braking')}">${esc(S.note)}</textarea></label>
        </div><div class="sa-acts"><button class="sa-btn ol" data-go="2">${I('back')} ${T('Back')}</button><button class="sa-btn gold" data-go="4" ${S.start == null ? 'disabled' : ''}>${T('Next')} ${I('next')}</button></div></div>${summary}</div>${bar(`<button class="sa-btn gold sm" data-go="4" ${S.start == null ? 'disabled' : ''}>${T('Next')}</button>`)}`;
      return h;
    }
    h += `<div class="sa-split"><div><div class="sa-card dk"><div class="sa-tiny" style="letter-spacing:1.4px;text-transform:uppercase">${T('Booked for')}</div><div class="sa-big" style="color:#F6C945;margin:8px 0 6px">${esc(dtl(S.date))}</div><div style="font:600 20px Saira">${AW.hhmm(S.start)} · ${AW.fmtMin(mins)}</div><div class="sa-mut" style="margin-top:10px">${esc(car.plate)} · ${esc(carName(car))}</div></div>
      <div class="sa-card"><h2>${T('Check and confirm')}</h2>${svcs.map((x) => `<div class="sa-row"><span class="sa-ico lt">${I('wrench')}</span><div class="g"><b>${esc(x.name)}</b><div class="sa-tiny">${AW.fmtMin(x.minutes)}</div></div><span class="sa-price">${P(x.price)}</span></div>`).join('')}
      ${partsOf().map((p) => `<div class="sa-row"><span class="sa-ico lt">${I('box')}</span><div class="g"><b>${esc(p.type)}</b><div class="sa-tiny">${esc(p.number)}${p.brand ? ' · ' + esc(p.brand) : ''}</div></div><span class="sa-price">${P(AW.workshopPartPrice(p))}</span></div>`).join('')}
      ${S.note ? `<div class="sa-row"><span class="sa-ico lt">${I('edit')}</span><div class="g sa-mut">${esc(S.note)}</div></div>` : ''}
      <p class="sa-tiny" style="margin-top:10px">${T('Parts are only an estimate. We tell you the exact price before we fit anything.')}</p></div>
      <div class="sa-acts"><button class="sa-btn ol" data-go="3">${I('back')} ${T('Back')}</button><button class="sa-btn gold" data-confirm ${S.busy ? 'disabled' : ''}>${I('check')} ${S.busy ? T('Sending…') : T('Confirm booking')}</button></div></div>${summary}</div>${bar(`<button class="sa-btn gold sm" data-confirm ${S.busy ? 'disabled' : ''}>${T('Confirm')}</button>`)}`;
    return h;
  }
  async function sendBooking() {
    const c = me(); const car = (c.cars || [])[S.carIdx]; if (!car || S.busy) return;
    S.busy = true; draw();
    const svcs = S.svc.map(AW.service).filter(Boolean); const mins = sum(svcs, (x) => x.minutes) || 60; const vId = car.variantId;
    const carTxt = [car.make, car.model, vId ? String((AW.variant(vId) || {}).chassis || '').split(' / ')[0] : '', car.plate].filter(Boolean).join(' ');
    const parts = []; const notes = [];
    svcs.forEach((x) => (x.parts || []).forEach((t) => { const p = partFor(vId, t); if (!p) notes.push({ title: 'Missing part', text: `${t} is not matched for ${carTxt} (booked: ${x.name})`, link: '#/catalogue' }); else if (!(p.qty > 0)) notes.push({ title: 'Missing part', text: `${t} ${p.number} is not in stock for ${carTxt} (booked: ${x.name}, ${AW.fmtShort(S.date)})`, link: '#/inventory' }); else if (!parts.some((o) => o.id === p.id)) parts.push({ id: p.id, name: p.type + ' ' + p.number, price: AW.workshopPartPrice(p) }); }));
    notes.push({ title: 'Booking', text: `Online booking from ${c.name} ${car.plate || ''} for ${AW.fmtShort(S.date)} at ${AW.hhmm(S.start)}${S.note ? '. Customer says: ' + S.note : ''}`, link: '#/bookings' });
    const j = await AW.srv.book({ lang: LANG, car, notes: notes.slice(0, 12), booking: { plate: car.plate || '', vehicle: carName(car), variantId: vId || '', svcIds: S.svc, parts, minutes: mins, date: S.date, start: S.start, bay: AW.pickBay(S.svc, S.date, S.start, mins), tech: AW.pickTech(S.date, S.start, mins) || '', note: S.note || '' } });
    S.busy = false;
    if (j._status !== 200) { AW.toast(j.error || T('Could not send. Try again.')); draw(); return; }
    S.sent = j.booking; S.svc = []; S.step = 1; S.note = ''; S.start = null; AW.toast(T('Booking sent')); draw(); window.scrollTo(0, 0);
  }

  /* =================== MY ACCOUNT =================== */
  const TRACK = ['Checked in', 'Inspection', 'Waiting approval', 'Working', 'Quality check', 'Ready'];
  const trackIdx = (s) => s === 'Estimate' ? 1 : s === 'Waiting parts' ? 3 : Math.max(0, TRACK.indexOf(s));
  function jobCard(j) {
    const k = trackIdx(j.status); const waiting = (j.lines || []).some((l) => l.approved == null) && j.status === 'Waiting approval';
    const ins = (j.inspection || {}).items || {}; const found = Object.entries(ins).filter(([, v]) => v && v !== 'OK');
    return `<div class="sa-card dk"><div class="sa-row sa-wrap" style="padding:0;border:0"><span class="sa-ico" style="background:#F6C945;color:#15130F">${I('wrench')}</span><div class="g"><div class="sa-tiny" style="letter-spacing:1.3px;text-transform:uppercase">${T('Car in the workshop')}</div><b style="font:600 20px Saira;color:#fff">${esc(j.plate || '')} · ${esc(j.vehicle || '')}</b></div>${badge(j.status)}</div>
      <div class="sa-track">${TRACK.map((t, i) => `<div class="${i < k ? 'done' : i === k ? 'on' : ''}"><span>${esc(T(t))}</span></div>`).join('')}</div>
      ${j.status === 'Ready' ? `<p style="color:#F6C945;font-weight:600;margin-top:8px">${T('Your car is ready. Come and collect it.')}</p>` : ''}
      ${(j.lines || []).length ? `<div class="sa-lbl" style="color:#BDB6A6">${T('Estimate')}${waiting ? ' · ' + T('Waiting for your answer') : ''}</div>${j.lines.map((l, i) => `<div class="sa-row sa-m" style="border-color:rgba(255,255,255,.08);${l.approved === false ? 'opacity:.5' : ''}"><div class="g"><b style="color:#fff">${esc(l.name)}</b><div class="sa-tiny">${l.qty > 1 ? l.qty + ' × ' : ''}${P(l.price)}</div></div><div class="r">${l.approved == null && j.status === 'Waiting approval' ? `<div style="display:flex;gap:6px"><button class="sa-btn gold sm" data-ap="${j.id}:${i}">${T('Approve')}</button><button class="sa-btn ol sm" data-de="${j.id}:${i}">${T('Decline')}</button></div>` : l.approved === false ? `<span class="sa-b no">${T('Declined')}</span>` : `<span class="sa-price" style="color:#fff">${P((l.price || 0) * (l.qty || 1))}</span>`}</div></div>`).join('')}
        <div class="sa-row" style="border-color:rgba(255,255,255,.08)"><div class="g sa-mut">${T('Total')}</div><span class="sa-big" style="font-size:22px;color:#F6C945">${P(AW.jobTotal(j))}</span></div>` : ''}
      ${found.length || (j.inspection || {}).notes ? `<div class="sa-lbl" style="color:#BDB6A6">${T('Things we found')}</div>${found.map(([kk, v]) => `<div class="sa-row" style="border-color:rgba(255,255,255,.08);padding:8px 0"><div class="g" style="color:#E8E2D4;font-size:14px">${esc(String(kk).replace(/_/g, ' '))}</div><span class="sa-b ${v === 'Urgent' ? 'warn' : 'gd'}">${esc(T(v === 'Urgent' ? 'Urgent' : v === 'OK' ? 'Good' : 'Needs attention'))}</span></div>`).join('')}${j.inspection.notes ? `<p class="sa-mut" style="margin-top:8px">${esc(j.inspection.notes)}</p>` : ''}` : ''}</div>`;
  }
  function accountView() {
    const c = me(); if (!c) { location.href = '/login'; return ''; }
    const cars = c.cars || []; const jobs = AW.all('jobs').filter((j) => j.custId === c.id);
    const inv = AW.all('invoices').filter((i) => i.custId === c.id).sort(by('at', 'desc'));
    const bks = AW.all('bookings').filter((b) => b.custId === c.id);
    const up = bks.filter((b) => b.date >= AW.today() && !['Cancelled', 'Arrived'].includes(b.status)).sort(by((b) => b.date + String(b.start).padStart(5, '0')));
    const res = myReserves(); const resOn = res.filter((x) => resState(x) === 'Reserved');
    const tabs = [['home', 'Overview', 'dash'], ['hist', 'History', 'clock'], ['bills', 'Bills', 'inv', 0], ['bookings', 'Bookings', 'cal', up.length], ['kept', 'Parts kept for me', 'box', resOn.length], ['cars', 'My cars', 'car']];
    let h = `<div class="sa-tabs" role="tablist">${tabs.map(([k, t, ic, n]) => `<button role="tab" class="${S.tab === k ? 'on' : ''}" data-tab="${k}">${I(ic, 16)}${T(t)}${n ? `<i>${n}</i>` : ''}</button>`).join('')}</div>`;
    if (S.tab === 'home') {
      const active = jobs.filter((j) => !['Released', 'Cancelled'].includes(j.status)).sort(by('createdAt', 'desc'));
      h += active.map(jobCard).join('');
      const nexts = cars.map((car) => ({ car, h: AW.svcHistory(c, car.plate) })).filter((o) => o.h.next);
      h += cars.map((car) => svcLine(AW.svcHistory(c, car.plate), car.plate)).join('');
      h += `<div class="sa-grid">`;
      h += nexts.length ? nexts.map(({ car, h: hh }) => `<div class="sa-card ${hh.overdue ? 'dk' : 'gd'}"><div class="sa-tiny" style="letter-spacing:1.3px;text-transform:uppercase;font-weight:700">${hh.overdue ? T('Service overdue') : T('Next service')}</div><div class="sa-big" style="margin:8px 0 4px">${esc(AW.fmtDate(hh.next.on))}</div><div class="sa-mut">${hh.next.km ? `${T('or at')} ${num(hh.next.km)} km · ` : ''}${esc(car.plate)}</div><div class="sa-acts"><a class="sa-btn dk sm" href="/book">${I('cal')} ${T('Book this service')}</a></div></div>`).join('')
        : `<div class="sa-card gd"><div class="sa-tiny" style="letter-spacing:1.3px;text-transform:uppercase;font-weight:700">AutoWrench</div><div class="sa-big" style="margin:8px 0 6px">${T('What does your car need?')}</div><div class="sa-acts"><a class="sa-btn dk" href="/book">${I('cal')} ${T('Book a service')}</a><a class="sa-btn ol" href="/parts">${I('box')} ${T('Find parts for my car')}</a></div></div>`;
      h += `<div class="sa-card"><div class="sa-lbl">${T('Coming up')}</div>${up.length ? up.slice(0, 4).map((b) => `<div class="sa-row sa-m"><span class="sa-ico lt">${I('cal')}</span><div class="g"><b>${esc(dt(b.date))} · ${AW.hhmm(b.start)}</b><div class="sa-tiny">${esc(b.plate || '')} · ${esc((b.svcIds || []).map((id) => (AW.service(id) || {}).name).filter(Boolean).join(', '))}</div></div><div class="r">${badge(b.status)}</div></div>`).join('') : `<p class="sa-mut">${T('No bookings coming up.')}</p>`}
        ${resOn.length ? `<div class="sa-lbl">${T('Kept aside for you')}</div>${resOn.slice(0, 3).map((x) => `<div class="sa-row"><span class="sa-ico lt">${I('box')}</span><div class="g"><b>${esc(x.type)}</b><div class="sa-tiny">${T('Kept for you until :d', { d: dt(x.until) })}</div></div><span class="sa-price" style="font-size:15px">${P(x.total)}</span></div>`).join('')}` : ''}</div></div>`;
      h += `<div class="sa-grid3"><a class="sa-card" href="/book" style="display:block"><span class="sa-ico">${I('cal')}</span><h3 style="margin-top:12px">${T('Book a service')}</h3></a><a class="sa-card" href="/parts" style="display:block"><span class="sa-ico">${I('box')}</span><h3 style="margin-top:12px">${T('Find parts for my car')}</h3></a><button class="sa-card" data-tab="bills" style="display:block;text-align:left;cursor:pointer;font:inherit;color:inherit;width:100%"><span class="sa-ico">${I('inv')}</span><h3 style="margin-top:12px">${T('Bills')} · ${inv.length}</h3></button></div>`;
    }
    if (S.tab === 'hist') {
      if (!cars.length) return h + empty('car', T('Add your car first.'), '', `<button class="sa-btn dk" data-tab="cars">${I('plus')} ${T('Add a car')}</button>`);
      if (S.hCar >= cars.length) S.hCar = 0; const car = cars[S.hCar]; const hh = AW.svcHistory(c, car.plate);
      h += cars.length > 1 ? `<div class="sa-chips">${cars.map((x, i) => `<button class="sa-chip ${i === S.hCar ? 'on' : ''}" data-hcar="${i}">${I('car', 14)} ${esc(x.plate)}</button>`).join('')}</div>` : '';
      h += `<div class="sa-grid3"><div class="sa-card dk"><div class="sa-tiny">${T('Visits')}</div><div class="sa-big" style="color:#F6C945">${hh.visits.length}</div></div><div class="sa-card"><div class="sa-tiny">${T('Spent on this car')}</div><div class="sa-big">${P(hh.total)}</div></div><div class="sa-card ${hh.next ? (hh.overdue ? 'dk' : 'gd') : ''}"><div class="sa-tiny">${hh.next ? (hh.overdue ? T('Service overdue') : T('Next service')) : T('Last km')}</div><div class="sa-big" style="font-size:22px">${hh.next ? esc(AW.fmtDate(hh.next.on)) : hh.lastKm ? num(hh.lastKm.km) + ' km' : '—'}</div>${hh.next && hh.next.km ? `<div class="sa-tiny">${T('or at')} ${num(hh.next.km)} km</div>` : ''}</div></div>`;
      h += svcLine(hh);
      h += hh.visits.length ? hh.visits.map((j) => { const o = !!S.open[j.id]; return `<div class="sa-visit"><button data-open="${j.id}"><span class="sa-ico lt">${I('wrench')}</span><span class="g"><b>${esc(AW.svcTitle(j))}</b><span class="sa-tiny">${esc(AW.fmtDate(AW.svcDate(j)))}${j.km ? ' · ' + num(j.km) + ' km' : ''}</span></span><span class="sa-price">${P(AW.jobTotal(j))}</span></button>${o ? `<div class="in">${(j.lines || []).filter((l) => l.approved !== false).map((l) => `<div class="sa-row"><div class="g" style="font-size:14px">${esc(l.name)}${l.qty > 1 ? ' × ' + l.qty : ''}</div><span style="font-size:14px;white-space:nowrap">${P((l.price || 0) * (l.qty || 1))}</span></div>`).join('')}${j.techNote || j.note ? `<p class="sa-mut" style="margin-top:6px">${esc(j.techNote || j.note)}</p>` : ''}</div>` : ''}</div>`; }).join('') + `<div class="sa-acts"><button class="sa-btn dk" data-pdf>${I('down')} ${T('Download service history (PDF)')}</button></div>`
        : empty('clock', T('No visits yet. Your visits appear here after your first job with us.'));
    }
    if (S.tab === 'bills') {
      h += inv.length ? inv.map((i) => { const due = AW.invDue(i); const o = !!S.open[i.id]; return `<div class="sa-visit"><button data-open="${i.id}"><span class="sa-ico lt">${I('inv')}</span><span class="g"><b>${esc(i.no || T('Bill'))}</b><span class="sa-tiny">${esc(AW.fmtDate(i.at))}${i.plate ? ' · ' + esc(i.plate) : ''}</span></span><span style="display:flex;flex-direction:column;align-items:flex-end;gap:5px;flex:none"><span class="sa-price">${P(i.total)}</span>${due > 0 ? `<span class="sa-b warn">${T('Due')} ${P(due)}</span>` : `<span class="sa-b ok">${T('Paid')}</span>`}</span></button>${o ? `<div class="in">${(i.lines || []).map((l) => `<div class="sa-row"><div class="g" style="font-size:14px">${esc(l.name)}${l.qty > 1 ? ' × ' + l.qty : ''}</div><span style="font-size:14px;white-space:nowrap">${P((l.price || 0) * (l.qty || 1))}</span></div>`).join('')}${i.vat ? `<div class="sa-row"><div class="g sa-mut">VAT</div><span>${P(i.vat)}</span></div>` : ''}<div class="sa-row"><div class="g"><b>${T('Total')}</b></div><b>${P(i.total)}</b></div></div>` : ''}</div>`; }).join('') : empty('inv', T('No bills yet.'));
    }
    if (S.tab === 'bookings') {
      const all = bks.slice().sort(by((b) => b.date + String(b.start).padStart(5, '0'), 'desc'));
      h += all.length ? `<div class="sa-card">${all.map((b) => `<div class="sa-row sa-m"><span class="sa-ico lt">${I('cal')}</span><div class="g"><b>${esc(dt(b.date))} · ${AW.hhmm(b.start)}</b><div class="sa-tiny">${esc(b.plate || '')} · ${esc((b.svcIds || []).map((id) => (AW.service(id) || {}).name).filter(Boolean).join(', '))}</div></div><div class="r">${badge(b.status)}</div></div>`).join('')}</div><a class="sa-btn gold" href="/book">${I('plus')} ${T('Book a service')}</a>`
        : empty('cal', T('No bookings yet.'), '', `<a class="sa-btn gold" href="/book">${I('cal')} ${T('Book a service')}</a>`);
    }
    if (S.tab === 'kept') {
      h += res.length ? res.map((x) => { const s = resState(x); return `<div class="sa-pcard"><span class="sa-ico lt">${I('box')}</span><div class="g"><b>${esc(x.type)}</b><div class="sa-tiny">${esc(x.number)}${x.brand ? ' · ' + esc(x.brand) : ''}${x.qty > 1 ? ' · × ' + x.qty : ''}</div><div class="sa-tiny" style="margin-top:6px">${s === 'Reserved' ? T('Kept for you until :d', { d: dt(x.until) }) + '. ' + T('Pay at the shop when you collect it.') : esc(AW.fmtDate(x.at))}</div></div><div class="r"><span class="sa-price">${P(x.total)}</span>${badge(s)}${s === 'Reserved' ? `<button class="sa-btn warn sm" data-unres="${x.id}">${T('I do not need it')}</button>` : ''}</div></div>`; }).join('') + `<a class="sa-btn dk" href="/parts">${I('box')} ${T('Find parts for my car')}</a>`
        : empty('box', T('No parts kept for you.'), T('Choose a part and press Reserve. We keep it aside and you pay at the shop.'), `<a class="sa-btn gold" href="/parts">${I('box')} ${T('Find parts for my car')}</a>`);
    }
    if (S.tab === 'cars') {
      h += `<div class="sa-card">${cars.map((x, i) => `<div class="sa-row"><span class="sa-ico">${I('car')}</span><div class="g"><b>${esc(x.plate)}</b><div class="sa-tiny">${esc(carName(x))}${x.variantId ? ' · ' + esc(vLabel(x.variantId)) : ''}${x.year ? ' · ' + esc(x.year) : ''}${x.frame ? ' · ' + esc(x.frame) : ''}</div></div><a class="sa-btn ol sm" href="/parts?car=${i}">${I('box', 14)} ${T('Parts')}</a></div>`).join('') || `<p class="sa-mut">${T('Add your car first.')}</p>`}</div>
        ${S.adding ? `<div class="sa-card"><h3 style="margin-bottom:12px">${T('Add a car')}</h3>${carForm(S.add, 'ac', true)}<div class="sa-acts"><button class="sa-btn dk" data-savecar>${I('check')} ${T('Save car')}</button><button class="sa-btn ol" data-noadd>${T('Cancel')}</button></div></div>` : `<button class="sa-btn dk" data-addcar>${I('plus')} ${T('Add a car')}</button>`}
        <div class="sa-card" style="margin-top:16px"><div class="sa-row" style="padding:0"><span class="sa-ico lt">${I('user')}</span><div class="g"><b>${esc(c.name)}</b><div class="sa-tiny">${esc(c.phone || '')}</div></div></div><div class="sa-lbl">${T('Language for our messages')}</div><div class="sa-chips"><button class="sa-chip ${c.lang !== 'sw' ? 'on' : ''}" data-clang="en">${T('English')}</button><button class="sa-chip ${c.lang === 'sw' ? 'on' : ''}" data-clang="sw">${T('Swahili')}</button></div>
        <form method="post" action="/logout" style="margin-top:8px"><input type="hidden" name="_token" value="${esc(xsrfToken())}"><button class="sa-btn ol">${I('logout')} ${T('Sign out')}</button></form></div>`;
    }
    return h;
  }
  const xsrfToken = () => { const m = document.querySelector('meta[name="csrf-token"]'); return m ? m.content : ''; };

  /* =================== PARTS FOR MY CAR =================== */
  function partsView() {
    const c = me(); const cars = c ? (c.cars || []) : [];
    if (Q.get('car') != null && S._carQ == null) { S._carQ = 1; const i = Number(Q.get('car')); if (cars[i]) { S.pcarIdx = i; } }
    if (S.pcarIdx == null && cars.length && !Q.get('make')) S.pcarIdx = 0;
    const own = S.pcarIdx != null && S.pcarIdx >= 0 ? cars[S.pcarIdx] : null;
    const car = own || S.pcar;
    const vIds = car.variantId && car.variantId !== 'none' ? AW.vx(car.variantId) : car.make && car.model ? AW.variants().filter((v) => v.make === car.make && v.model === car.model).map((v) => v.id) : [];
    let h = `<div class="sa-card"><h2>${T('Choose your car')}</h2>`;
    if (cars.length) h += `<div class="sa-chips" style="margin-top:12px">${cars.map((x, i) => `<button class="sa-chip ${S.pcarIdx === i ? 'on' : ''}" data-pcar="${i}">${I('car', 14)} ${esc(x.plate)} · ${esc(x.model || '')}</button>`).join('')}<button class="sa-chip ${S.pcarIdx === -1 ? 'on' : ''}" data-pcar="-1">${I('plus', 14)} ${T('Another car')}</button></div>`;
    if (!own) h += `<div style="margin-top:12px">${carForm(S.pcar, 'pc', false)}</div>`;
    else h += `<p class="sa-mut">${esc(carName(own))}${own.variantId ? ' · ' + esc(vLabel(own.variantId)) : ''}</p>`;
    h += `</div>`;
    if (!vIds.length) return h + empty('car', T('Choose your car above to see the parts that fit.'));
    const q = S.pq.trim().toLowerCase(); const qs = AW.slug(q);
    /* the server sends only the parts for this car (part_fits table); if it can't be reached, work it out here */
    const key = car.variantId && car.variantId !== 'none' ? 'v=' + car.variantId : 'm=' + car.make + '|' + car.model;
    if (!S.pf || S.pf.key !== key) { S.pf = { key, data: null }; loadFits(key, car); }
    if (!S.pf.data) return h + `<div class="sa-card"><p class="sa-mut">${T('Loading…')}</p></div>`;
    const all = S.pf.data.parts;
    let list = all.slice();
    const groups = [...new Set(list.map((p) => p.group || 'Other'))].sort();
    if (S.pg && !groups.includes(S.pg)) S.pg = '';
    if (S.pg) list = list.filter((p) => (p.group || 'Other') === S.pg);
    if (q) list = list.filter((p) => (p.type + ' ' + p.number + ' ' + (p.brand || '') + ' ' + (p.desc || '')).toLowerCase().includes(q) || (qs.length >= 3 && AW.slug(p.number).includes(qs)));
    list.sort(by((p) => (p.qty > 0 ? 0 : 1) + (p.universal ? 0.5 : 0) + String(p.type)));
    const fitN = S.pf.data.fitN;
    h += `<div class="sa-card"><div class="sa-row" style="padding:0 0 14px;border:0"><div class="g"><h2 style="margin:0">${esc(carName(car))}</h2><div class="sa-tiny">${fitN} ${fitN === 1 ? T('part fits this car') : T('parts fit this car')}</div></div></div>
      ${!car.variantId ? `<p class="sa-tiny" style="margin:-4px 0 14px;padding:10px 12px;background:#FBF1D2;border-radius:12px;color:#6B5312">${T('Choose the engine and years to see only the parts for your version.')}</p>` : ''}
      <label class="sa-search">${I('search')}<input id="sapq" placeholder="${T('Search part name or number')}" value="${esc(S.pq)}" autocomplete="off"></label>
      ${groups.length > 1 ? `<div class="sa-chips"><button class="sa-chip ${!S.pg ? 'on' : ''}" data-pg="">${T('All')}</button>${groups.map((g) => `<button class="sa-chip ${S.pg === g ? 'on' : ''}" data-pg="${esc(g)}">${esc(g)}</button>`).join('')}</div>` : ''}
      ${!fitN ? `<p class="sa-mut" style="margin-bottom:12px">${T('We are still adding parts for this car. Tell us what you need.')}</p>` : ''}
      ${list.length ? list.map((p) => { const mine = activeRes(p.id); const some = !car.variantId && p.some;
        const act = mine ? `<span class="sa-b dk">${I('check', 13)} ${T('Kept for you until :d', { d: dt(mine.until) })}</span>` : p.qty > 0 && p.price > 0 ? (c ? `<button class="sa-btn gold sm" data-res="${esc(p.id)}">${I('box', 14)} ${T('Reserve')}</button>` : `<a class="sa-btn gold sm" href="/register">${T('Register to reserve')}</a>`) : !(p.price > 0) && p.qty > 0 ? `<button class="sa-btn ol sm" data-ask="${esc(p.type + ' ' + p.number)}">${T('Ask for price')}</button>` : `<button class="sa-btn ol sm" data-ask="${esc(p.type + ' ' + p.number)}">${T('Ask us')}</button>`;
        return `<div class="sa-pcard">${p.photo ? `<img class="sa-ph" src="${esc(p.photo)}" alt="" loading="lazy">` : `<span class="sa-ico lt" style="width:54px;height:54px;border-radius:12px">${I('box', 22)}</span>`}<div class="g"><b>${esc(p.type)}</b><div class="sa-tiny">${esc(p.number)}${p.brand ? ' · ' + esc(p.brand) : ''}</div>${p.desc ? `<div class="sa-tiny" style="margin-top:3px">${esc(p.desc)}</div>` : ''}<div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">${p.qty > 0 ? `<span class="sa-b ok">${I('check', 12)} ${T('In stock')}</span>` : `<span class="sa-b no">${T('Not available')}</span>`}${p.universal ? `<span class="sa-b gd">${T('Fits all cars')}</span>` : some ? `<span class="sa-b gd">${T('Fits some versions of this model')}</span>` : ''}</div></div><div class="r"><span class="sa-price">${p.price > 0 ? P(p.price) : ''}</span>${act}</div></div>`; }).join('') : `<p class="sa-mut">${T('Nothing found')}</p>`}
      </div>
      <div class="sa-card dk"><h3 style="color:#fff">${T("Can't find your part?")}</h3><p class="sa-mut" style="margin:6px 0 14px">${T('Tell us the part and we will find it for you.')}</p><div style="display:flex;gap:10px;flex-wrap:wrap"><input class="sa-in" id="saask" placeholder="${T('Which part do you need?')}" maxlength="120" style="flex:1 1 220px;background:#1F1C16;border-color:#3A3325;color:#fff"><button class="sa-btn gold" data-asknow>${I('send')} ${T('Send')}</button>${WA ? `<a class="sa-btn ol" href="https://wa.me/${esc(WA)}?text=${encodeURIComponent('Hello AutoWrench, I need a part for my ' + carName(car) + ': ')}" rel="noopener">WhatsApp</a>` : ''}</div></div>`;
    return h;
  }
  /* parts for one car from the server; falls back to the parts list this page already has */
  const localFits = (car) => {
    const vIds = car.variantId && car.variantId !== 'none' ? AW.vx(car.variantId) : AW.variants().filter((v) => v.make === car.make && v.model === car.model).map((v) => v.id);
    const parts = AW.parts().filter((p) => !p.hidden && (p.universal || vIds.some((v) => AW.fitSet(p).has(v)))).map((p) => Object.assign({}, p, { some: !p.universal && vIds.length > 1 && !vIds.every((v) => AW.fitSet(p).has(v)) }));
    return { parts, fitN: parts.filter((p) => !p.universal).length };
  };
  async function loadFits(key, car) {
    let data = null;
    try {
      const qs = car.variantId && car.variantId !== 'none' ? 'variant=' + encodeURIComponent(car.variantId) : 'make=' + encodeURIComponent(car.make) + '&model=' + encodeURIComponent(car.model);
      const r = await fetch('/api/parts-for?' + qs, { headers: { Accept: 'application/json' }, credentials: 'same-origin' });
      if (r.ok) data = await r.json();
    } catch (e) { /* offline: use the local list */ }
    if (!data || !Array.isArray(data.parts)) data = localFits(car);
    if (S.pf && S.pf.key === key) { S.pf.data = data; draw(); }
  }
  async function reserve(partId) {
    const c = me(); const p = AW.part(partId); if (!c || !p) return;
    const own = S.pcarIdx != null && S.pcarIdx >= 0 ? (c.cars || [])[S.pcarIdx] : null; const car = own || S.pcar;
    const j = await post('reserve', { partId, qty: 1, plate: own ? own.plate : '', vehicle: [carName(car), car.variantId ? vLabel(car.variantId) : ''].filter(Boolean).join(' · ') });
    if (j._status !== 200) { AW.toast(j.error || T('Something went wrong. Please try again.')); if (j._status === 409) { S.pf = null; await AW.srv.boot(); } draw(); return; }
    S.pf = null; await AW.srv.boot(); AW.toast(T('Reserved. We keep it for you until :d.', { d: dt(j.reserve.until) })); draw();
  }
  const ask = (what) => { const c = me(); const own = S.pcarIdx != null && S.pcarIdx >= 0 && c ? (c.cars || [])[S.pcarIdx] : null; const car = own || S.pcar;
    AW.note('Customer wants part', `${c ? c.name + ' (' + c.phone + ')' : 'A visitor on the website'} asked for ${what} for ${[carName(car), car.variantId ? vLabel(car.variantId) : '', own ? own.plate : ''].filter(Boolean).join(' ') || 'a car not chosen'}.${c ? '' : ' They are not registered, so ask them to call or WhatsApp.'}`, '#/inventory');
    AW.toast(c ? T('Sent. We will call you.') : T('Sent. We will call you.')); };

  /* =================== drawing and buttons =================== */
  function draw() {
    let html = '';
    try { html = MODE === 'book' ? bookView() : MODE === 'account' ? accountView() : partsView(); } catch (e) { console.error(e); html = empty('x', T('Something went wrong. Please try again.')); }
    root.innerHTML = html; bind();
  }
  const on = (sel, fn) => root.querySelectorAll(sel).forEach((el) => el.addEventListener('click', (e) => { e.preventDefault(); fn(el); }));
  function bind() {
    on('[data-tab]', (b) => { S.tab = b.dataset.tab; S.adding = false; history.replaceState(null, '', location.pathname + (S.tab === 'home' ? '' : '?tab=' + S.tab)); draw(); });
    on('[data-car]', (b) => { S.carIdx = Number(b.dataset.car); S.adding = false; draw(); });
    on('[data-addcar]', () => { S.adding = true; S.add = {}; draw(); });
    on('[data-noadd]', () => { S.adding = false; draw(); });
    on('[data-savecar]', async (b) => { b.disabled = true; const before = (me().cars || []).length; if (await saveNewCar(S.add)) { S.adding = false; S.add = {}; S.carIdx = before; } draw(); });
    bindCarForm(root, 'ac', S.add, draw);
    bindCarForm(root, 'pc', S.pcar, () => { S.pg = ''; draw(); });
    on('[data-go]', (b) => { if (b.disabled) return; const n = Number(b.dataset.go); if (n === 3 && !S.svc.length) return AW.toast(T('Choose at least one service.')); S.step = n; draw(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
    on('[data-cat]', (b) => { S.cat = b.dataset.cat; draw(); });
    on('[data-svc]', (b) => { const id = b.dataset.svc; S.svc = S.svc.includes(id) ? S.svc.filter((x) => x !== id) : S.svc.concat(id); S.start = null; draw(); });
    on('[data-day]', (b) => { S.date = b.dataset.day; S.start = null; draw(); });
    on('[data-start]', (b) => { S.start = Number(b.dataset.start); draw(); });
    on('[data-confirm]', () => sendBooking());
    on('[data-hcar]', (b) => { S.hCar = Number(b.dataset.hcar); draw(); });
    on('[data-open]', (b) => { const id = b.dataset.open; S.open[id] = !S.open[id]; draw(); });
    on('[data-pcar]', (b) => { S.pcarIdx = Number(b.dataset.pcar); if (S.pcarIdx === -1) S.pcar = {}; S.pg = ''; draw(); });
    on('[data-pg]', (b) => { S.pg = b.dataset.pg; draw(); });
    on('[data-res]', (b) => { b.disabled = true; reserve(b.dataset.res); });
    on('[data-ask]', (b) => { ask(b.dataset.ask); b.outerHTML = `<span class="sa-b ok">${I('check', 12)} ${T('Sent. We will call you.')}</span>`; });
    on('[data-asknow]', () => { const i = root.querySelector('#saask'); const v = (i && i.value || '').trim(); if (v.length < 2) return i && i.focus(); ask(v); i.value = ''; });
    on('[data-unres]', async (b) => { b.disabled = true; const j = await post('reserve-cancel', { id: b.dataset.unres }); if (j._status === 200) { await AW.srv.boot(); AW.toast(T('Saved')); } else AW.toast(j.error || T('Something went wrong. Please try again.')); draw(); });
    on('[data-clang]', async (b) => { const c = me(); if (!c || c.lang === b.dataset.clang) return; await AW.put('customers', Object.assign({}, c, { lang: b.dataset.clang })); AW.toast(T('Saved')); draw(); });
    const answer = async (v, yes) => { const [jid, i] = v.split(':'); const j = AW.get('jobs', jid); if (!j) return; const nj = JSON.parse(JSON.stringify(j)); nj.lines[Number(i)].approved = yes; if (nj.status === 'Waiting approval' && nj.lines.every((l) => l.approved != null)) { nj.status = 'Working'; AW.note('Estimate', `${nj.name} answered the estimate for ${nj.plate}`, '#/job/' + nj.id); } await AW.put('jobs', nj); draw(); };
    on('[data-ap]', (b) => answer(b.dataset.ap, true));
    on('[data-de]', (b) => answer(b.dataset.de, false));
    on('[data-pdf]', async (b) => { const c = me(); const car = (c.cars || [])[S.hCar]; if (!car) return; b.disabled = true;
      try { await loadJs('/app/vendor/jspdf.umd.min.js', () => window.jspdf && window.jspdf.jsPDF); await loadJs('/app/vendor/jspdf.plugin.autotable.min.js', () => window.jspdf.jsPDF.API && window.jspdf.jsPDF.API.autoTable); await AW.svcPdf(c, car, false); } catch (e) { console.error(e); AW.toast(T('Something went wrong. Please try again.')); } b.disabled = false; });
    const sq = root.querySelector('#saq'); if (sq) sq.addEventListener('input', () => { S.q = sq.value; clearTimeout(S.t); S.t = setTimeout(() => { draw(); const n = root.querySelector('#saq'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 200); });
    const pq = root.querySelector('#sapq'); if (pq) pq.addEventListener('input', () => { S.pq = pq.value; clearTimeout(S.t); S.t = setTimeout(() => { draw(); const n = root.querySelector('#sapq'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 200); });
    const nt = root.querySelector('#sanote'); if (nt) nt.addEventListener('input', () => { S.note = nt.value.slice(0, 300); });
  }
  const loadJs = (src, test) => test() ? Promise.resolve() : new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = () => (test() ? res() : rej(new Error('lib'))); s.onerror = rej; document.head.appendChild(s); });

  /* redraw when data changes, but never while someone is typing */
  let dirty = false;
  const typing = () => { const a = document.activeElement; return a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && root.contains(a); };
  AW.onChange(() => { if (typing()) { dirty = true; return; } draw(); });
  document.addEventListener('focusout', () => setTimeout(() => { if (dirty && !typing()) { dirty = false; draw(); } }, 150));
  AW.render = draw;
  (async () => { await AW.initStore(); if (MODE !== 'parts' && !me()) { location.href = '/login'; return; } draw(); })();
})();
