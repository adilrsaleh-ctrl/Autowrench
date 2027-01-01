/* AutoWrench service history (test app): next service per job card, portal History tab, A4 PDF report.
   Loaded after portal.js. One set of helpers (AW.svcHistory) feeds the portal and the PDF, so the numbers always match. */
(function () {
  'use strict';
  const AW = window.AW, { esc, num, sum, by } = AW;
  const DAY = 864e5;
  AW.WORK_TYPES = ['Servicing', 'Brakes', 'Tyres and suspension', 'Electrical', 'Other'];

  const SW = {
    'Service history': 'Historia ya huduma', 'Next service due': 'Huduma ijayo', 'Service overdue': 'Huduma imepitwa na muda', 'whichever comes first': 'kipi kitakachotangulia',
    'visits': 'ziara', 'visit': 'ziara', 'in total': 'jumla', 'Spent on this vehicle': 'Matumizi kwa gari hili', 'of it in': 'kati yake mwaka', 'Open printable report': 'Fungua ripoti ya kuchapisha',
    'Leave out my phone numbers': 'Usionyeshe namba zangu za simu', 'All work': 'Kazi zote', 'Servicing': 'Huduma (service)', 'Brakes': 'Breki', 'Tyres and suspension': 'Matairi na suspension',
    'Electrical': 'Umeme', 'Other': 'Nyingine', 'Parts and labour': 'Vipuri na ufundi', 'Total paid, including VAT': 'Jumla iliyolipwa, pamoja na VAT', "Technician's note.": 'Maelezo ya fundi.',
    'No visits on record yet. Your visits will appear here after your first job at our workshop.': 'Bado hakuna ziara zilizorekodiwa. Ziara zako zitaonekana hapa baada ya kazi yako ya kwanza kwenye karakana yetu.',
    'No visits of this type.': 'Hakuna ziara za aina hii.', 'or at': 'au', 'Making the report\u2026': 'Inatengeneza ripoti\u2026', 'Report saved': 'Ripoti imehifadhiwa', 'Add a car to see its history.': 'Ongeza gari kuona historia yake.',
    'Recommended, not yet done': 'Imependekezwa, bado haijafanyika', 'days left': 'siku zimebaki', 'Book now': 'Weka nafasi sasa', 'Service added. Choose a day to finish booking.': 'Huduma imeongezwa. Chagua siku kukamilisha.', 'Next due': 'Inayofuata', 'Visits by odometer reading, in km': 'Ziara kwa odometer, km',
    'Printable report': 'Ripoti ya kuchapisha', 'A4 PDF with every visit, for your records or a buyer.': 'PDF ya A4 yenye kila ziara, kwa kumbukumbu zako au kwa mnunuzi.',
  };
  const Tw = (s, T) => (AW.ui.portal && AW.ui.portal.lang === 'sw' && SW[s]) || (T ? T(s) : s);

  /* ---------- settings: months and quick km choices ---------- */
  AW.svcSet = () => { const v = AW.set().svc || {}; const kms = (Array.isArray(v.kms) ? v.kms : [4000, 5000, 10000, 15000]).map(Number).filter((x) => x > 0); return { months: Math.max(1, Number(v.months) || 3), kms: kms.length ? kms : [4000, 5000, 10000, 15000] }; };
  const cards0 = AW.settingsExtraCards, collect0 = AW.collectExtra;
  AW.settingsExtraCards = (st) => { const v = AW.svcSet(); return cards0(st) + `<div class="card cream"><h2>Servicing</h2><div class="grid" style="grid-template-columns:1fr 1fr;gap:10px">${AW.field('Next service after (months)', 'svcMonths', v.months, 'type="number" min="1" max="24"')}${AW.field('Quick km choices on the job card', 'svcKms', v.kms.join(', '), 'inputmode="numeric"')}</div><p class="tiny muted" style="margin-bottom:0">Next service is due at the km staff choose on the job card, or after these months, whichever comes first. Separate km choices with commas.</p></div>`; };
  AW.collectExtra = (o, st) => { collect0(o, st); if (o.svcMonths === undefined) return; const kms = String(o.svcKms || '').split(/[^\d]+/).map(Number).filter((x) => x > 0); st.svc = { months: Math.min(24, Math.max(1, Number(o.svcMonths) || 3)), kms: [...new Set(kms)].sort((a, b) => a - b) }; };

  /* ---------- the calculation ---------- */
  const addMonths = (t, m) => { const d = new Date(t); const day = d.getDate(); d.setHours(0, 0, 0, 0); d.setDate(1); d.setMonth(d.getMonth() + m); const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(day, last)); return d.getTime(); };
  AW.svcNext = (workType, at, km, after) => (workType !== 'Servicing' || !at) ? { on: null, km: null } : { on: addMonths(at, AW.svcSet().months), km: km != null && after > 0 ? km + after : null };
  AW.svcWorkType = (j) => j.workType || ((j.lines || []).some((l) => l.kind === 'service' && /\b(minor|major|full|basic|interim|general) service\b|\boil (and filter )?change\b/i.test(String(l.name || ''))) ? 'Servicing' : 'Other');
  AW.svcTitle = (j) => j.title || (j.lines || []).filter((l) => l.kind === 'service').map((l) => l.name).join(', ') || (j.lines || []).map((l) => l.name).slice(0, 2).join(', ') || 'Workshop visit';
  AW.svcDate = (j) => j.releasedAt || j.createdAt || 0;
  const unusual = (km) => km > 0 && (km < 1000 || km > 20000);

  /* A servicing job card needs km and the interval before the car can be released (closed). */
  AW.svcNeedsKm = (j) => AW.svcWorkType(j) === 'Servicing';
  AW.svcReleaseBlocked = (j) => { if (AW.svcWorkType(j) !== 'Servicing') return false; if (j.km && j.nextAfter > 0) return false; AW.toast('Enter the kilometres and "Next service after (km)" before releasing a servicing job'); return true; };
  /* Saved when the car is released, so later setting changes never alter it. */
  AW.svcStamp = (j) => { if (j.svcStamped) return; const n = AW.svcNext(AW.svcWorkType(j), j.releasedAt || Date.now(), j.km || null, j.nextAfter || null); j.workType = AW.svcWorkType(j); j.nextOn = n.on; j.nextKm = n.km; j.svcStamped = true; };

  AW.svcHistory = (c, plate) => {
    const p = AW.slug(plate || '');
    const visits = AW.all('jobs').filter((j) => j.custId === c.id && j.status === 'Released' && p && AW.slug(j.plate) === p).sort(by(AW.svcDate, 'desc'));
    const year = new Date().getFullYear();
    const total = sum(visits, AW.jobTotal), yearTotal = sum(visits.filter((j) => new Date(AW.svcDate(j)).getFullYear() === year), AW.jobTotal);
    const withKm = visits.find((j) => j.km); const lastKm = withKm ? { km: withKm.km, at: AW.svcDate(withKm) } : null;
    const s = visits.find((j) => AW.svcWorkType(j) === 'Servicing');
    const next = s ? { on: s.nextOn || addMonths(AW.svcDate(s), AW.svcSet().months), km: s.nextKm || (s.km && s.nextAfter > 0 ? s.km + s.nextAfter : null) } : null;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const overdue = !!next && (today.getTime() > next.on || (next.km != null && lastKm != null && lastKm.km >= next.km));
    return { visits, total, yearTotal, year, lastKm, next, overdue };
  };
  const dateTxt = (t) => AW.fmtDate(t);
  /* sample data only: a steady odometer per car, about 45 km a day */
  AW.sampleKm = (plate, at) => { let hsh = 0; for (const ch of String(plate || '')) hsh = (hsh * 31 + ch.charCodeAt(0)) % 99991; return 40000 + (hsh % 90) * 1000 + Math.round((at - 1.7e12) / DAY * 45); };
  AW.svcNextText = (n, T) => !n ? '' : dateTxt(n.on) + (n.km ? ` ${Tw('or at', T)} ${num(n.km)} km` : '');

  /* ---------- staff job card fields ---------- */
  AW.svcJobFields = (j) => {
    const wt = AW.svcWorkType(j), v = AW.svcSet(); const n = AW.svcNext(wt, Date.now(), j.km || null, j.nextAfter || null);
    return `<label class="field" style="margin-top:10px"><span>Type of work</span><select class="in" data-jwt>${AW.WORK_TYPES.map((t) => `<option ${t === wt ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      ${wt === 'Servicing' ? `<label class="field" style="margin-top:10px"><span>Next service after (km)</span><input class="in" type="number" min="1" step="1" inputmode="numeric" data-jnext value="${j.nextAfter || ''}" placeholder="Choose from the oil used"></label>
      <div class="row wrap" style="gap:6px;margin-top:8px">${v.kms.map((k) => `<button type="button" class="btn sm ${Number(j.nextAfter) === k ? 'gold' : 'line'}" data-jq="${k}">${num(k)} km</button>`).join('')}</div>
      <div class="tiny" style="margin-top:10px;font-weight:700">${n.km ? `Next service due: ${num(n.km)} km or ${dateTxt(n.on)}, whichever comes first` : `Next service due: ${dateTxt(n.on)}. Enter the kilometres and the km interval to add the km reading.`}</div>
      <div class="tiny muted">Required before the car is released. Only released jobs show in the customer's history.</div>` : ''}`;
  };
  AW.svcJobBind = (root, j, save) => {
    const wt = root.querySelector('[data-jwt]'); if (wt) wt.onchange = () => { j.workType = wt.value; if (wt.value !== 'Servicing') delete j.nextAfter; save(); };
    const set = async (val) => {
      const k = Math.floor(Number(val));
      if (!(k > 0) || String(val).trim() === '' || !/^\d+$/.test(String(val).trim())) { AW.toast('Enter a whole number of km above 0'); return AW.render(); }
      if (unusual(k) && !(await AW.confirm('Unusual interval', `${num(k)} km is unusual for an oil change. Is it correct?`, 'Yes, it is correct'))) return AW.render();
      if (j.svcStamped) delete j.svcStamped;
      j.nextAfter = k; save();
    };
    const nx = root.querySelector('[data-jnext]'); if (nx) nx.onchange = () => set(nx.value);
    root.querySelectorAll('[data-jq]').forEach((b) => (b.onclick = () => set(b.dataset.jq)));
  };

  /* ---------- portal: History tab ---------- */
  const CSS = `.sh-hero{position:relative;overflow:hidden}.sh-hero:after{content:"";position:absolute;right:-60px;top:-80px;width:220px;height:220px;border-radius:50%;background:radial-gradient(circle,rgba(246,201,69,.22),transparent 70%);pointer-events:none}
.sh-top{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}.sh-name{font:600 24px/1.15 Fraunces,serif;color:#FFF8E6;overflow-wrap:anywhere;min-width:0}.sh-sub{color:#A99F88;font-size:12.5px;margin-top:4px;overflow-wrap:anywhere}
.sh-plate{flex:none;background:linear-gradient(180deg,#FFE066,#F8C912);color:#15130F;border:2px solid #15130F;box-shadow:0 0 0 1px rgba(248,201,18,.5),0 8px 20px rgba(0,0,0,.35);border-radius:7px;padding:3px 10px;font:700 16px Saira,sans-serif;letter-spacing:.04em;white-space:nowrap}
.sh-stats{display:grid;grid-template-columns:minmax(0,.7fr) minmax(0,1fr) minmax(0,1fr);gap:8px;margin-top:16px}.sh-stat{background:rgba(255,248,230,.05);border:1px solid rgba(255,240,200,.09);border-radius:16px;padding:10px;min-width:0}.sh-stat b{display:block;font:700 clamp(13px,3.9vw,18px) Saira,sans-serif;color:#FFF8E6;overflow-wrap:anywhere}.sh-stat span{font:600 10px Inter;letter-spacing:1.1px;text-transform:uppercase;color:#A99F88}
.sh-next{margin-top:12px;border-radius:24px;padding:18px;background:linear-gradient(135deg,#FFF1BE,#EFCB6B 45%,#C8963A);color:#15130F;box-shadow:0 14px 36px rgba(233,185,58,.28),inset 0 1px 0 rgba(255,255,255,.6)}.sh-next.over{background:linear-gradient(150deg,#2A2418,#15130F);color:#FFF8E6;border:1.5px solid #E9B93A;box-shadow:0 14px 36px rgba(0,0,0,.45)}
.sh-book{all:unset;box-sizing:border-box;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:50px;margin-top:16px;border-radius:999px;background:#15130F;color:#F6C945;font:700 14px Inter;box-shadow:0 10px 24px rgba(0,0,0,.3);transition:transform .15s}.sh-book:hover{transform:translateY(-1px)}.sh-book:focus-visible{outline:2px solid #15130F;outline-offset:3px}.sh-next.over .sh-book{background:linear-gradient(135deg,#FFF1BE,#EFCB6B 45%,#C8963A);color:#15130F}
.sh-next small{font:700 10.5px Inter;letter-spacing:1.4px;text-transform:uppercase;opacity:.75}.sh-next .big{font:700 26px/1.15 Saira,sans-serif;margin:4px 0 2px;overflow-wrap:anywhere}.sh-next .or{font-size:13px;opacity:.85}
.sh-bar{height:8px;border-radius:99px;background:rgba(21,19,15,.18);margin-top:14px;overflow:hidden}.sh-next.over .sh-bar{background:rgba(255,248,230,.12)}.sh-bar i{display:block;height:100%;border-radius:99px;background:#15130F}.sh-next.over .sh-bar i{background:#E9B93A}.sh-barl{display:flex;justify-content:space-between;gap:8px;font-size:11.5px;margin-top:6px;opacity:.8}
.sh-track{position:relative;height:66px;margin:6px 14px 0}.sh-track .ln{position:absolute;left:0;right:0;top:27px;height:2px;background:linear-gradient(90deg,rgba(246,201,69,.25),#F6C945)}.sh-pt{position:absolute;top:0;transform:translateX(-50%);text-align:center;white-space:nowrap}.sh-pt b{display:block;font:600 10.5px Saira,sans-serif;color:#E9DFC6}.sh-pt i{display:block;width:12px;height:12px;margin:5px auto;border-radius:50%;background:#15130F;border:2px solid #F6C945}.sh-pt.last i{background:#F6C945;box-shadow:0 0 0 5px rgba(246,201,69,.18)}.sh-pt.due i{border-style:dashed;background:transparent}.sh-pt small{font-size:10px;color:#A99F88}.sh-pt.due b,.sh-pt.due small{color:#F6C945}
.sh-chips{display:flex;gap:6px;flex-wrap:wrap;margin:16px 0 4px}.sh-chips .pt-chip{min-height:40px}
.sh-list{position:relative;margin-top:10px}.sh-v{position:relative;padding-left:22px}.sh-v:before{content:"";position:absolute;left:6px;top:0;bottom:0;width:1.5px;background:rgba(255,240,200,.12)}.sh-v:last-child:before{bottom:auto;height:30px}.sh-v .dot{position:absolute;left:0;top:22px;width:14px;height:14px;border-radius:50%;background:#15130F;border:2px solid rgba(246,201,69,.6)}.sh-v.first .dot{background:#F6C945;border-color:#F6C945;box-shadow:0 0 0 5px rgba(246,201,69,.15)}
.sh-card{all:unset;box-sizing:border-box;display:block;width:100%;cursor:pointer;margin-bottom:10px;border-radius:20px;padding:14px 16px;background:linear-gradient(150deg,rgba(255,248,230,.09),rgba(255,248,230,.025));border:1px solid rgba(255,240,200,.11);min-height:44px}.sh-card.open{border-color:rgba(246,201,69,.45)}
.sh-row{display:flex;gap:10px;align-items:flex-start}.sh-row .t{flex:1;min-width:0}.sh-row .t b{display:block;color:#FFF8E6;font:600 15px Inter;overflow-wrap:anywhere}.sh-meta{color:#A99F88;font-size:12px;margin-top:3px}.sh-type{display:inline-block;margin-top:7px;padding:2px 9px;border-radius:99px;font:600 10.5px Inter;color:#F6C945;background:rgba(246,201,69,.12)}
.sh-lines{margin-top:12px;padding-top:10px;border-top:1px solid rgba(255,240,200,.1)}.sh-lines div{display:flex;gap:10px;padding:5px 0;font-size:13px;color:#E9DFC6}.sh-lines div span:first-child{flex:1;min-width:0;overflow-wrap:anywhere}.sh-lines .tot{font-weight:700;color:#FFF8E6;border-top:1px solid rgba(255,240,200,.1);margin-top:4px;padding-top:8px}.sh-note{margin-top:8px;font-size:12.5px;color:#A99F88}.sh-note b{color:#E9DFC6}
.sh-rep{margin-top:16px}.sh-rep h4{margin:0 0 4px;font:600 18px Fraunces,serif;color:#FFF8E6}.sh-sw{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:48px;margin:10px 0 12px;color:#E9DFC6;font-size:13.5px;cursor:pointer}.sh-sw input{position:absolute;opacity:0;width:1px;height:1px}.sh-sw i{flex:none;position:relative;width:46px;height:28px;border-radius:99px;background:rgba(255,248,230,.14);transition:background .2s}.sh-sw i:after{content:"";position:absolute;left:3px;top:3px;width:22px;height:22px;border-radius:50%;background:#FFF8E6;transition:transform .2s}.sh-sw input:checked+i{background:#E9B93A}.sh-sw input:checked+i:after{transform:translateX(18px)}.sh-sw input:focus-visible+i{outline:2px solid #F6C945;outline-offset:2px}
.sh-empty{text-align:center;padding:26px 18px}.sh-cars{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}.sh-cars .pt-chip{min-height:44px}`;
  const inject = () => { if (!document.getElementById('sh-css')) { const el = document.createElement('style'); el.id = 'sh-css'; el.textContent = CSS; document.head.appendChild(el); } };

  AW.svcHistoryView = (c, s, T) => {
    inject();
    const cars = c.cars || []; if (!cars.length) return `<h2 style="font-size:26px;margin:0 0 12px">${Tw('Service history', T)}</h2><div class="pt-g sh-empty pt-mut">${Tw('Add a car to see its history.', T)}</div>`;
    const idx = Math.min(s.shCar || 0, cars.length - 1); const car = cars[idx]; const h = AW.svcHistory(c, car.plate);
    const list = s.shType ? h.visits.filter((j) => AW.svcWorkType(j) === s.shType) : h.visits;
    const v = car.variantId && AW.variant ? AW.variant(car.variantId) : null;
    const spec = [car.year || (v && AW.yrs ? AW.yrs(v) : ''), v && v.engine, car.grade, car.colour].filter(Boolean).join(' \u00b7 ');
    let x = `<h2 style="font-size:26px;margin:0 0 4px">${Tw('Service history', T)}</h2><div class="pt-mut" style="margin-bottom:14px;overflow-wrap:anywhere">${esc(c.name)} \u00b7 ${esc(c.phone || '')}${c.phone2 ? ' \u00b7 ' + esc(c.phone2) : ''}</div>`;
    if (cars.length > 1) x += `<div class="sh-cars">${cars.map((cc, i) => `<button class="pt-chip ${i === idx ? 'on' : ''}" data-shcar="${i}">${esc(cc.plate || cc.model || 'Car')}</button>`).join('')}</div>`;
    x += `<div class="pt-g sh-hero"><div class="sh-top"><div style="min-width:0"><div class="sh-name">${esc([car.make, car.model].filter(Boolean).join(' ') || 'Car')}</div>${spec ? `<div class="sh-sub">${esc(spec)}</div>` : ''}</div>${car.plate ? `<span class="sh-plate">${esc(car.plate)}</span>` : ''}</div>
      <div class="sh-stats"><div class="sh-stat"><b>${h.visits.length}</b><span>${Tw(h.visits.length === 1 ? 'visit' : 'visits', T)}</span></div><div class="sh-stat"><b>${num(h.total)}</b><span>TZS ${Tw('in total', T)}</span></div><div class="sh-stat"><b>${num(h.yearTotal)}</b><span>TZS ${h.year}</span></div></div>`;
    const pts = h.visits.filter((j) => j.km).slice(0, 5).reverse();
    if (pts.length) {
      const steps = pts.length - 1 + (h.next && h.next.km ? 1 : 0); const pos = (i) => steps ? (i / steps) * 100 : 50;
      x += `<div class="pt-lbl" style="margin-top:18px">${Tw('Visits by odometer reading, in km', T)}</div><div class="sh-track"><span class="ln"></span>${pts.map((j, i) => `<div class="sh-pt ${i === pts.length - 1 ? 'last' : ''}" style="left:${pos(i)}%"><b>${(j.km / 1000).toFixed(1)}k</b><i></i><small>${new Date(AW.svcDate(j)).toLocaleDateString('en-GB', { month: 'short', year: '2-digit' })}</small></div>`).join('')}${h.next && h.next.km ? `<div class="sh-pt due" style="left:100%"><b>${(h.next.km / 1000).toFixed(1)}k</b><i></i><small>${Tw('Next due', T)}</small></div>` : ''}</div>`;
    }
    x += `</div>`;
    if (h.next) {
      let bar = '';
      if (h.next.km && h.lastKm) { const s0 = h.visits.find((j) => AW.svcWorkType(j) === 'Servicing'); const from = (s0 && s0.km) || h.lastKm.km; const pct = Math.max(4, Math.min(100, ((h.lastKm.km - from) / Math.max(1, h.next.km - from)) * 100)); bar = `<div class="sh-bar"><i style="width:${pct}%"></i></div><div class="sh-barl"><span>${num(h.lastKm.km)} km</span><span>${num(h.next.km)} km</span></div>`; }
      const days = Math.round((h.next.on - Date.now()) / DAY);
      x += `<div class="sh-next ${h.overdue ? 'over' : ''}"><small>${Tw(h.overdue ? 'Service overdue' : 'Next service due', T)}</small><div class="big">${esc(dateTxt(h.next.on))}</div><div class="or">${h.next.km ? `${Tw('or at', T)} ${num(h.next.km)} km, ${Tw('whichever comes first', T)}` : ''}${!h.overdue && days >= 0 ? `${h.next.km ? ' \u00b7 ' : ''}${days} ${Tw('days left', T)}` : ''}</div>${bar}<button class="sh-book" data-shbook>${Tw('Book now', T)} <span aria-hidden="true">\u2192</span></button></div>`;
    }
    if (h.visits.length) x += `<div class="sh-chips">${[''].concat(AW.WORK_TYPES).map((t) => `<button class="pt-chip ${(s.shType || '') === t ? 'on' : ''}" data-shtype="${t}">${Tw(t || 'All work', T)}</button>`).join('')}</div>`;
    x += list.length ? `<div class="sh-list">${list.map((j, i) => { const open = s.shOpen === j.id; const lines = (j.lines || []).filter((l) => l.approved !== false); const note = (j.inspection || {}).notes;
      return `<div class="sh-v ${i === 0 ? 'first' : ''}"><span class="dot"></span><button class="sh-card ${open ? 'open' : ''}" data-shopen="${j.id}" aria-expanded="${open}"><div class="sh-row"><div class="t"><b>${esc(AW.svcTitle(j))}</b><div class="sh-meta">${dateTxt(AW.svcDate(j))}${j.km ? ' \u00b7 ' + num(j.km) + ' km' : ''}${j.no ? ' \u00b7 ' + esc(j.no) : ''}</div><span class="sh-type">${Tw(AW.svcWorkType(j), T)}</span></div><span class="pt-price" style="font-size:15px">${num(AW.jobTotal(j))}</span></div>
        ${open ? `<div class="sh-lines">${lines.map((l) => `<div><span>${esc(l.name)}${l.qty > 1 ? ' \u00d7 ' + l.qty : ''}</span><span>${num((l.price || 0) * (l.qty || 1))}</span></div>`).join('')}<div class="tot"><span>${Tw('Total paid, including VAT', T)}</span><span>TZS ${num(AW.jobTotal(j))}</span></div>${note ? `<div class="sh-note"><b>${Tw("Technician's note.", T)}</b> ${esc(note)}</div>` : ''}</div>` : ''}</button></div>`; }).join('')}</div>`
      : `<div class="pt-g sh-empty pt-mut" style="margin-top:12px">${Tw(h.visits.length ? 'No visits of this type.' : 'No visits on record yet. Your visits will appear here after your first job at our workshop.', T)}</div>`;
    x += `<div class="pt-g sh-rep"><h4>${Tw('Printable report', T)}</h4><div class="pt-mut">${Tw('A4 PDF with every visit, for your records or a buyer.', T)}</div><label class="sh-sw"><span>${Tw('Leave out my phone numbers', T)}</span><input type="checkbox" data-shhide ${s.shHide ? 'checked' : ''}><i></i></label><button class="pt-cta" style="width:100%" data-shpdf>${Tw('Open printable report', T)}</button></div>`;
    return x;
  };
  AW.svcHistoryBind = (root, c, s, rr) => {
    root.querySelectorAll('[data-shcar]').forEach((b) => (b.onclick = () => { s.shCar = Number(b.dataset.shcar); s.shOpen = null; rr(); }));
    root.querySelectorAll('[data-shtype]').forEach((b) => (b.onclick = () => { s.shType = b.dataset.shtype; rr(); }));
    root.querySelectorAll('[data-shopen]').forEach((b) => (b.onclick = () => { s.shOpen = s.shOpen === b.dataset.shopen ? null : b.dataset.shopen; rr(); }));
    const hd = root.querySelector('[data-shhide]'); if (hd) hd.onchange = () => { s.shHide = hd.checked; };
    const pdf = root.querySelector('[data-shpdf]'); if (pdf) pdf.onclick = async () => {
      const car = (c.cars || [])[Math.min(s.shCar || 0, (c.cars || []).length - 1)] || {};
      try { AW.toast(Tw('Making the report\u2026')); const ok = await AW.svcPdf(c, car, !!s.shHide); if (ok) AW.toast(Tw('Report saved')); } catch (e) { AW.toast('Could not make the PDF: ' + (e.message || e)); }
    };
    const bk = root.querySelector('[data-shbook]'); if (bk) bk.onclick = () => {
      const idx = Math.min(s.shCar || 0, (c.cars || []).length - 1); const car = (c.cars || [])[idx] || {};
      const last = AW.svcHistory(c, car.plate).visits.find((j) => AW.svcWorkType(j) === 'Servicing');
      const same = last && (last.lines || []).find((l) => l.kind === 'service' && l.ref && AW.service(l.ref) && /service|oil/i.test(l.name || ''));
      const minor = AW.services().find((x) => /^minor service$/i.test(x.name || ''));
      const id = (same && same.ref) || (minor && minor.id);
      s.carIdx = idx; if (id && !s.svc.includes(id)) s.svc = s.svc.concat(id);
      s.tab = 'basket'; s.step = 'basket'; rr(); window.scrollTo(0, 0);
      AW.toast(Tw('Service added. Choose a day to finish booking.'));
    };
  };

  /* ---------- A4 PDF ---------- */
  const loadScript = (src, test) => test() ? Promise.resolve() : new Promise((res, rej) => { const el = document.createElement('script'); el.src = src; el.onload = () => (test() ? res() : rej(new Error('Library did not start'))); el.onerror = () => rej(new Error('Could not load ' + src)); document.head.appendChild(el); });
  const libPDF = () => loadScript('vendor/jspdf.umd.min.js', () => !!(window.jspdf && window.jspdf.jsPDF)).then(() => loadScript('vendor/jspdf.plugin.autotable.min.js', () => !!(window.jspdf.jsPDF.API && window.jspdf.jsPDF.API.autoTable))).then(() => window.jspdf.jsPDF);
  AW.svcPdfFileName = (car) => `service-history-${String(car.plate || 'car').toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '')}-${new Date().toISOString().slice(0, 10)}.pdf`;
  AW.svcPdf = async (c, car, hidePhones) => {
    const jsPDF = await libPDF(); const h = AW.svcHistory(c, car.plate); const st = AW.set();
    const doc = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'portrait' }); const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(); const M = 40;
    doc.setFillColor(21, 19, 15); doc.rect(0, 0, W, 96, 'F');
    doc.setTextColor(246, 201, 69); doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.text(st.bizName || 'Auto Wrench', M, 36);
    doc.setTextColor(255, 255, 255); doc.setFontSize(22); doc.text('Vehicle service history', M, 66);
    const pl = String(car.plate || ''); doc.setFontSize(18); const pw = doc.getTextWidth(pl) + 24;
    if (pl) { doc.setFillColor(248, 201, 18); doc.setDrawColor(21, 19, 15); doc.setLineWidth(2); doc.roundedRect(W - M - pw, 32, pw, 34, 4, 4, 'FD'); doc.setTextColor(21, 19, 15); doc.text(pl, W - M - pw + 12, 56); }
    const not = 'Not given', hid = 'Not shown'; const v = car.variantId && AW.variant ? AW.variant(car.variantId) : null;
    const facts = [
      [['Customer', c.name || ''], ['Phone', hidePhones ? hid : (c.phone || not)], ['Alternative phone', hidePhones ? hid : (c.phone2 || not)]],
      [['Vehicle', [car.make, car.model].filter(Boolean).join(' ') + (car.year ? ', ' + car.year : '') || 'Car'], ['Chassis number', car.vin || (v && v.chassis) || not], ['Engine', car.engine || (v && v.engine) || not]],
      [['Last odometer reading', h.lastKm ? num(h.lastKm.km) + ' km, ' + dateTxt(h.lastKm.at) : not], ['Colour', car.colour || not], ['Report date', dateTxt(Date.now())]],
    ];
    let y = 124; const cw = (W - 2 * M) / 3;
    facts.forEach((row) => { row.forEach(([k, val], i) => { doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(92, 86, 86); doc.text(k, M + i * cw, y); doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor(29, 27, 27); doc.text(doc.splitTextToSize(String(val), cw - 12).slice(0, 2), M + i * cw, y + 13); }); y += 38; });
    doc.setFillColor(248, 201, 18); doc.roundedRect(M, y - 6, W - 2 * M, 52, 5, 5, 'F'); doc.setTextColor(21, 19, 15);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.text(h.overdue ? 'Service overdue' : 'Next service due', M + 14, y + 10);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.text(h.next ? dateTxt(h.next.on) + (h.next.km ? ' or ' + num(h.next.km) + ' km' : '') : 'No service on record yet', M + 14, y + 30);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text(h.next && h.next.km ? 'whichever comes first' : '', W / 2 + 10, y + 22);
    y += 70;
    const first = h.visits[h.visits.length - 1], last = h.visits[0];
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(29, 27, 27);
    doc.text(h.visits.length ? `${h.visits.length} visit${h.visits.length === 1 ? '' : 's'}, ${h.visits.length === 1 ? dateTxt(AW.svcDate(first)) : dateTxt(AW.svcDate(first)) + ' to ' + dateTxt(AW.svcDate(last))}` : '0 visits', M, y);
    const body = h.visits.map((j) => [dateTxt(AW.svcDate(j)) + '\n' + (j.no || ''), j.km ? num(j.km) : '', AW.svcTitle(j) + '. ' + (j.lines || []).filter((l) => l.approved !== false && l.kind === 'part').map((l) => l.name).join(', '), j.tech && AW.staffName ? AW.staffName(j.tech) : '', num(AW.jobTotal(j))]);
    doc.autoTable({
      startY: y + 10, margin: { left: M, right: M, bottom: 50 }, head: [['Date', 'Odometer', 'Work and parts', 'Technician', 'TZS']],
      body: body.length ? body : [[{ content: 'No visits on record yet.', colSpan: 5 }]],
      foot: body.length ? [['Total', '', 'Including VAT and labour', '', num(h.total)]] : undefined, showFoot: 'lastPage', showHead: 'everyPage', rowPageBreak: 'avoid',
      theme: 'plain', styles: { font: 'helvetica', fontSize: 9, cellPadding: { top: 6, bottom: 6, left: 0, right: 6 }, textColor: [29, 27, 27], lineColor: [222, 218, 218], overflow: 'linebreak' },
      headStyles: { fontStyle: 'bold', lineWidth: { bottom: 1.5 }, lineColor: [29, 27, 27] }, bodyStyles: { lineWidth: { bottom: 0.5 } }, footStyles: { fontStyle: 'bold', fontSize: 10.5 },
      columnStyles: { 0: { cellWidth: 78 }, 1: { cellWidth: 62 }, 3: { cellWidth: 90 }, 4: { cellWidth: 70, halign: 'right', cellPadding: { top: 6, bottom: 6, left: 0, right: 0 } } },
      didParseCell: (d) => { if (d.column.index === 4 && d.section !== 'body') d.cell.styles.halign = 'right'; },
    });
    let fy = doc.lastAutoTable.finalY + 24; if (fy > H - 70) { doc.addPage(); fy = 60; }
    doc.setDrawColor(189, 183, 183); doc.setLineWidth(0.5); doc.line(M, fy - 10, W - M, fy - 10);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(92, 86, 86);
    doc.text(`This report covers work done at ${st.bizName || 'Auto Wrench'} only. Repairs done at other garages are not included.`, M, fy + 2);
    const n = doc.getNumberOfPages(); for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFontSize(8); doc.setTextColor(92, 86, 86); doc.text(`Page ${i} of ${n}`, W - M, H - 24, { align: 'right' }); }
    return AW.saveBlob(AW.svcPdfFileName(car), doc.output('blob'));
  };
})();
