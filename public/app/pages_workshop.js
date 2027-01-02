/* AutoWrench workshop pages: dashboard, notifications, bookings, jobs, board, inspections, estimates, invoices, services */
(function () {
  'use strict';
  const AW = window.AW, { esc, icon, tzs, num, sum, by } = AW;
  const ui = (k, d) => (AW.ui[k] = AW.ui[k] || d);

  /* ---------- small charts (SVG, gold/black only) ---------- */
  AW.stackChart = (rows, opts) => {
    opts = opts || {}; const H = opts.h || 190, W = 640, pad = 28, n = rows.length || 1, bw = (W - pad) / n;
    const max = Math.max(1, ...rows.map((r) => (r.a || 0) + (r.b || 0)));
    const nice = (v) => v >= 1e6 ? (v / 1e6).toFixed(v >= 1e7 ? 0 : 1) + 'M' : v >= 1e3 ? Math.round(v / 1e3) + 'k' : String(v);
    const grid = [0.25, 0.5, 0.75, 1].map((f) => { const y = H - 20 - (H - 34) * f; return `<line x1="${pad}" x2="${W}" y1="${y}" y2="${y}" stroke="#EFE6CF" stroke-dasharray="3 4"/><text x="0" y="${y + 4}" font-size="10" fill="#A99F88">${nice(max * f)}</text>`; }).join('');
    const bars = rows.map((r, i) => { const x = pad + i * bw + bw * 0.18, w = bw * 0.64, ha = (H - 34) * (r.a || 0) / max, hb = (H - 34) * (r.b || 0) / max, y0 = H - 20;
      return `<g class="${opts.lively ? 'gbar' : ''}" style="animation-delay:${i * 25}ms"><title>${esc(r.label)}: ${esc(opts.aName || 'A')} ${num(r.a)}${r.b != null ? ', ' + esc(opts.bName || 'B') + ' ' + num(r.b) : ''}</title><rect x="${x}" y="${y0 - ha}" width="${w}" height="${Math.max(0, ha)}" rx="3" fill="#15130F"/><rect x="${x}" y="${y0 - ha - hb}" width="${w}" height="${Math.max(0, hb - 2)}" rx="3" fill="#E9B93A"/>${n <= 16 || i % Math.ceil(n / 12) === 0 ? `<text x="${x + w / 2}" y="${H - 4}" font-size="10" text-anchor="middle" fill="#7A7058">${esc(r.label)}</text>` : ''}</g>`; }).join('');
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block;overflow:visible" role="img" aria-label="${esc(opts.label || 'Chart')}">${grid}${bars}</svg>` +
      (opts.aName ? `<div class="row tiny muted" style="gap:16px;margin-top:8px"><span class="row" style="gap:6px"><i style="width:10px;height:10px;border-radius:3px;background:#15130F"></i>${esc(opts.aName)}</span>${opts.bName ? `<span class="row" style="gap:6px"><i style="width:10px;height:10px;border-radius:3px;background:#E9B93A"></i>${esc(opts.bName)}</span>` : ''}</div>` : '');
  };
  AW.hbars = (rows, fmt) => { const max = Math.max(1, ...rows.map((r) => r.v)); return `<div class="col" style="gap:11px">${rows.map((r, i) => `<div><div class="row tiny" style="margin-bottom:5px"><b class="grow ell" style="font-size:12.5px">${esc(r.label)}</b><span class="num muted">${fmt ? fmt(r.v) : num(r.v)}</span></div><div class="bar"><i class="gw" style="width:${Math.max(2, r.v / max * 100)}%;animation-delay:${i * 40}ms"></i></div></div>`).join('')}</div>`; };
  AW.ring = (pct, size, label) => `<div class="ring" style="--p:${pct};width:${size}px;height:${size}px"><div><b class="num">${label != null ? label : pct + '%'}</b></div></div>`;

  /* ---------- shared: status badge ---------- */
  /* ask for a free bay when the wanted one is in use; resolves bay id, '' (wait) or null (cancel) */
  AW.pickBayModal = (msg, svcIds, alt) => new Promise((res) => {
    let done = false; const fin = (v) => { if (done) return; done = true; AW.closeModal(); res(v); };
    const ok = AW.baysForServices(svcIds).filter((b) => !AW.bayJob(b));
    AW.modal(AW.mhead('The bay is in use', msg) + `<label class="field"><span>Put the car in</span><select class="in" data-pb>${ok.map((b) => `<option value="${b}" ${b === alt ? 'selected' : ''}>${esc(AW.bayName(b))}</option>`).join('')}<option value="" ${ok.length ? '' : 'selected'}>Waiting, no bay yet</option></select></label><div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn line" data-pbx>Cancel</button><button class="btn dark" data-pbok>Continue</button></div>`, { nofocus: true, onclose: () => fin(null), bind: (m) => { m.querySelector('[data-pbx]').onclick = () => fin(null); m.querySelector('[data-pbok]').onclick = () => fin(m.querySelector('[data-pb]').value); } });
  });
  AW.statusBadge = (s) => { const cls = { 'Working': 'gold', 'Ready': 'ink', 'Released': 'line', 'Waiting parts': 'warn', 'Waiting approval': 'warn', 'Requested': 'warn', 'Cancelled': 'line', 'Paid': 'ink', 'Unpaid': 'warn', 'Part paid': 'warn', 'Pending': 'warn', 'Partly received': 'warn', 'Received': 'ink', 'Ordered': 'warn', 'Arrived': 'gold', 'Collected': 'ink', 'Approved': 'gold', 'Open': 'gold', 'Sold': 'ink', 'Ready to send': 'warn', 'Part sent': 'warn', 'Sent': 'ink', 'Skipped': 'line' }[s] || ''; return `<span class="badge ${cls}">${esc(s)}</span>`; };

  /* ---------- vehicle picker (make > model > variant) ---------- */
  AW.carFields = (car) => {
    car = car || {}; const makes = AW.makes(); const make = car.make || ''; const models = make ? AW.models(make) : []; const model = car.model || '';
    const cur = AW.vPick(car.variantId); const vs = make && model ? AW.vlist(make, model, cur) : []; const gr = make && model ? AW.grades(make, model) : [];
    const ff = String(car.frame || '').replace(/[^A-Za-z0-9]/g, '').length >= 3 ? AW.frameFind(car.frame) : null;
    return `<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px">
      ${AW.field('Plate number', 'plate', car.plate, 'placeholder="T 123 ABC" style="text-transform:uppercase"')}
      <label class="field" style="grid-column:1/-1"><span>Frame (chassis) number <span class="muted">(optional)</span></span><div class="row" style="gap:8px"><input class="in grow" name="frame" value="${esc(car.frame || '')}" maxlength="30" autocomplete="off" style="text-transform:uppercase;min-width:0" placeholder="e.g. NZE121-3123456"><button type="button" class="btn line sm" data-frfind>${icon('search', 14)} Find car</button></div>${ff ? `<div class="tiny" style="margin-top:6px;color:var(--bronze);overflow-wrap:anywhere">${esc(AW.frameSay(ff))}</div>${ff.matches.length > 1 ? `<div class="row wrap" style="gap:6px;margin-top:6px">${ff.matches.map((v, i) => `<button type="button" class="chip ${v.id === AW.vPick(car.variantId) ? 'on' : ''}" data-frpick="${i}" style="white-space:normal;text-align:left">${esc(v.make + ' ' + v.model + ' · ' + AW.vopt(v))}</button>`).join('')}</div>` : ''}` : ''}</label>
      <label class="field"><span>Make</span><select class="in" name="make" data-carmake><option value="">Choose make</option>${makes.map((m) => `<option ${m === make ? 'selected' : ''}>${esc(m)}</option>`).join('')}<option value="Other" ${make === 'Other' ? 'selected' : ''}>Other</option></select></label>
      <label class="field"><span>Model</span>${make === 'Other' ? `<input class="in" name="model" value="${esc(model)}">` : `<select class="in" name="model" data-carmodel><option value="">Choose model</option>${models.map((m) => `<option ${m === model ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select>`}</label>
      <label class="field" style="grid-column:1/-1"><span>Year and engine</span><select class="in" name="variantId"><option value="">Not sure</option>${vs.map((v) => `<option value="${v.id}" ${v.id === cur ? 'selected' : ''}>${esc(AW.vopt(v))}</option>`).join('')}</select></label>
      ${make && model ? `<label class="field"><span>Grade <span class="muted">(optional)</span></span><input class="in" name="grade" list="grl-${esc(AW.slug(make + model))}" value="${esc(car.grade || '')}" placeholder="${esc(gr.slice(0, 2).join(', ') || 'e.g. G, Sport')}"><datalist id="grl-${esc(AW.slug(make + model))}">${gr.map((g) => `<option value="${esc(g)}">`).join('')}</datalist></label>` : ''}
    </div>`;
  };
  AW.bindCarFields = (root, rerender) => {
    const mk = root.querySelector('[data-carmake]'), md = root.querySelector('[data-carmodel]');
    if (mk) mk.onchange = () => rerender(Object.assign(AW.formData(root), { model: '', variantId: '' }));
    if (md) md.onchange = () => rerender(Object.assign(AW.formData(root), { variantId: '' }));
    const use = (v) => ({ make: v.make, model: v.model, variantId: v.id });
    const fb = root.querySelector('[data-frfind]');
    if (fb) fb.onclick = () => { const o = AW.formData(root); o.frame = String(o.frame || '').toUpperCase().replace(/[^A-Z0-9-]/g, ''); const f = AW.frameFind(o.frame); const ms = [...new Set(f.matches.map((v) => v.make + '|' + v.model))];
      rerender(Object.assign(o, f.matches.length === 1 ? use(f.matches[0]) : ms.length === 1 ? { make: f.matches[0].make, model: f.matches[0].model, variantId: '' } : f.make ? { make: f.make, model: '', variantId: '' } : {})); };
    root.querySelectorAll('[data-frpick]').forEach((b) => { b.onclick = () => { const o = AW.formData(root); const v = AW.frameFind(o.frame).matches[Number(b.dataset.frpick)]; if (v) rerender(Object.assign(o, use(v))); }; });
  };

  /* ---------- new work: booking or job card (Start New Order flow) ---------- */
  AW.newWork = (kind, preset) => {
    const st = { kind, step: preset && preset.custId ? 2 : 1, q: '', custId: preset && preset.custId || '', carIdx: 0, svc: [], newCust: null, date: AW.today(), start: null, tech: '', bay: '', svcQ: '', svcCat: '', mech: false };
    const draw = () => {
      const c = st.custId ? AW.get('customers', st.custId) : null;
      let h = AW.mhead(kind === 'booking' ? 'New booking' : 'Start a new job', st.step === 1 ? 'Search by plate number, name or phone' : '');
      if (st.step === 1 && !st.newCust) {
        const q = AW.slug(st.q), ql = st.q.trim().toLowerCase();
        const res = st.q ? AW.all('customers').filter((x) => (x.cars || []).some((car) => AW.slug(car.plate).includes(q)) || x.name.toLowerCase().includes(ql) || (x.phone || '').replace(/\s/g, '').includes(ql.replace(/\s/g, ''))).slice(0, 8) : [];
        h += AW.searchBox('nwq', 'Plate number, name or phone', st.q) + `<div class="list" style="margin-top:10px;min-height:60px">${res.map((x) => `<button class="li" style="all:unset;box-sizing:border-box;display:flex;gap:12px;align-items:center;padding:11px 6px;border-bottom:1px solid #F1EBDB;cursor:pointer;width:100%" data-cust="${x.id}"><span class="av" style="width:34px;height:34px;font-size:12px">${esc(AW.initials(x.name))}</span><div class="grow"><b>${esc(x.name)}</b><div class="tiny muted">${esc((x.cars || []).map(AW.carLabel).join('  ·  '))}</div></div>${icon('next', 16)}</button>`).join('') || (st.q ? `<div class="muted tiny" style="padding:14px 4px">No customer found for "${esc(st.q)}".</div>` : '')}</div>
          <div class="row wrap" style="margin-top:14px"><button class="btn gold" data-newc>${icon('plus', 16)} New customer</button>${kind === 'job' ? '' : ''}</div>`;
      } else if (st.step === 1 && st.newCust) {
        h += `<div class="col" data-nc><div class="grid" style="grid-template-columns:1fr 1fr;gap:10px">${AW.field('Full name', 'name', st.newCust.name)}${AW.phoneField('Phone (required)', 'phone', st.newCust.phone)}</div>${AW.field('Email (optional)', 'email', st.newCust.email)}${AW.carFields(st.newCust)}</div>
          <div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn line" data-ncback>Back</button><button class="btn dark" data-ncsave>Save customer and continue</button></div>`;
      } else {
        const car = (c.cars || [])[st.carIdx] || {};
        const svcCats = [...new Set(AW.services().map((s) => s.cat).filter(Boolean))]; if (st.svcCat && !svcCats.includes(st.svcCat)) st.svcCat = '';
        const svcs = AW.services().filter((s) => (!st.svcCat || s.cat === st.svcCat) && (!st.svcQ || (s.name + ' ' + s.cat).toLowerCase().includes(st.svcQ.toLowerCase())));
        const chosen = st.svc.map(AW.service).filter(Boolean); const mins = sum(chosen, (s) => s.minutes) || 60;
        const slots = kind === 'booking' ? AW.freeSlots(st.date, st.svc) : [];
        if (kind === 'booking' && (st.start == null || !slots.includes(st.start))) st.start = slots[0] != null ? slots[0] : null;
        const bayOk = AW.baysForServices(st.svc);
        if (kind === 'job') { if (st.bay !== 'none' && (!st.bay || !bayOk.includes(st.bay) || AW.bayJob(st.bay))) st.bay = AW.freeBayFor(st.svc) || 'none'; }
        else if (!st.bay || !bayOk.includes(st.bay)) st.bay = st.start != null ? AW.pickBay(st.svc, st.date, st.start, mins) || bayOk[0] : bayOk[0];
        if (!st.tech) st.tech = (kind === 'booking' && st.start != null ? AW.pickTech(st.date, st.start, mins) : '') || (AW.techs()[0] || {}).id || '';
        h += `<div class="card cream" style="padding:14px;margin-bottom:14px"><div class="row"><span class="av">${esc(AW.initials(c.name))}</span><div class="grow"><b>${esc(c.name)}</b><div class="tiny muted">${esc(c.phone || '')}</div></div>${preset && preset.custId ? '' : `<button class="btn ghost sm" data-chg>Change</button>`}</div>
          <div class="row wrap" style="margin-top:12px;gap:6px">${(c.cars || []).map((x, i) => `<button class="chip ${i === st.carIdx && !st.addCar ? 'on' : ''}" data-car="${i}">${icon('car', 14)} ${esc(AW.carLabel(x))}</button>`).join('')}${st.addCar ? '' : `<button class="btn line sm" data-addcar>${icon('plus', 14)} Add new car</button>`}</div>
          ${st.addCar ? `<div data-ac style="margin-top:12px;padding:12px;border:1px dashed var(--line);border-radius:14px;background:#fff"><b style="display:block;margin-bottom:8px">New car for ${esc(c.name)}</b>${AW.carFields(st.addCar)}<div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn line sm" data-acx>Cancel</button><button class="btn dark sm" data-acs>Save car</button></div></div>` : ''}
          ${car.variantId && !st.addCar ? `<div class="tiny muted" style="margin-top:8px">${esc(AW.vj(car.make + ' ' + car.model, AW.vopt(AW.variant(car.variantId)), car.grade))}</div>` : ''}</div>
          <div class="field" style="margin-bottom:8px"><span>Services</span></div><div class="row wrap" style="gap:6px;margin-bottom:10px"><button class="chip ${st.svcCat ? '' : 'on'}" data-scat="">All</button>${svcCats.map((g) => { const n = st.svc.filter((id) => (AW.service(id) || {}).cat === g).length; return `<button class="chip ${st.svcCat === g ? 'on' : ''}" data-scat="${esc(g)}">${esc(g)}${n ? ` <b>${n}</b>` : ''}</button>`; }).join('')}</div>${AW.searchBox('svq', 'Search services', st.svcQ)}
          <div style="max-height:230px;overflow:auto;margin:8px 0 12px;border:1px solid var(--line);border-radius:14px;padding:4px 10px;background:#fff">${svcs.map((s) => `<label class="li" style="cursor:pointer"><input type="checkbox" data-svc="${s.id}" ${st.svc.includes(s.id) ? 'checked' : ''} style="accent-color:#15130F;width:17px;height:17px"><div class="grow"><b style="font-weight:600">${esc(s.name)}</b><div class="tiny muted">${esc(s.cat)} · ${AW.fmtMin(s.minutes)}${s.machine ? ' · ' + esc(s.machine) : ''}</div></div><span class="num">${s.price ? tzs(s.price) : 'Free'}</span></label>`).join('')}</div>
          <div class="row tiny muted" style="margin-bottom:12px"><span class="grow">${chosen.length} chosen · about ${AW.fmtMin(mins)}</span><b class="num" style="color:var(--ink);font-size:14px">${tzs(sum(chosen, (s) => s.price))}</b></div>
          <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px">
            ${kind === 'booking' ? `<label class="field"><span>Day</span><input class="in" type="date" data-date value="${st.date}" min="${AW.today()}"></label><label class="field"><span>Free times</span><select class="in" data-start>${slots.map((h) => `<option value="${h}" ${h === st.start ? 'selected' : ''}>${AW.hhmm(h)}</option>`).join('') || '<option value="">No free time this day</option>'}</select></label>` : ''}
            <label class="field"><span>Bay</span><select class="in" data-bay>${AW.bays().map((b) => { const used = kind === 'job' && AW.bayJob(b.id); const ok = bayOk.includes(b.id) && !used; return `<option value="${b.id}" ${b.id === st.bay ? 'selected' : ''} ${ok ? '' : 'disabled'}>${esc(b.name)}${used ? ` (in use: ${esc(used.plate || used.no)})` : bayOk.includes(b.id) ? '' : ' (not for these services)'}</option>`; }).join('')}${kind === 'job' ? `<option value="none" ${st.bay === 'none' ? 'selected' : ''}>Waiting, no bay yet</option>` : ''}</select>${kind === 'job' && st.bay === 'none' ? `<div class="tiny muted" style="margin-top:4px">${bayOk.length && bayOk.every((b) => AW.bayJob(b)) ? 'All bays for these services are in use.' : ''} The car waits. Give it a bay on the job card when one is free.</div>` : ''}</label>
            <label class="field"><span>Referred by a fundi? (code or phone)</span><input class="in" data-fq value="${esc(st.fundiQ || '')}" placeholder="e.g. FD1002 (optional)"></label>
            <label class="field"><span>Technician</span><select class="in" data-tech><option value="">Not assigned</option>${AW.techs().map((t) => `<option value="${t.id}" ${t.id === st.tech ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></label>
          </div>
          <div class="row" style="justify-content:flex-end;margin-top:18px"><button class="btn line" data-close>Cancel</button><button class="btn dark" data-save ${(!st.svc.length && kind === 'booking') || (kind === 'booking' && st.start == null) ? 'disabled' : ''}>${kind === 'booking' ? 'Save booking' : 'Create job card'}</button></div>`;
      }
      return h;
    };
    const m = AW.modal('<div data-nw></div>', { wide: true, nofocus: true });
    const box = m.querySelector('[data-nw]');
    const paint = (focusSel) => {
      box.innerHTML = draw();
      const f = focusSel && box.querySelector(focusSel); if (f) { f.focus(); const v = f.value; f.value = ''; f.value = v; }
      const q = box.querySelector('#nwq'); if (q) q.oninput = () => { st.q = q.value; paint('#nwq'); };
      box.querySelectorAll('[data-cust]').forEach((b) => (b.onclick = () => { st.custId = b.dataset.cust; const cc = AW.get('customers', st.custId); const pq = AW.slug(st.q); const idx = (cc.cars || []).findIndex((x) => pq && AW.slug(x.plate).includes(pq)); st.carIdx = Math.max(0, idx); st.step = 2; paint(); }));
      const nc = box.querySelector('[data-newc]'); if (nc) nc.onclick = () => { st.newCust = { plate: /\d/.test(st.q) ? st.q.toUpperCase() : '', name: /\d/.test(st.q) ? '' : st.q }; paint('[name=name]'); };
      const ncb = box.querySelector('[data-ncback]'); if (ncb) ncb.onclick = () => { st.newCust = null; paint(); };
      const ncr = box.querySelector('[data-nc]'); if (ncr) AW.bindCarFields(ncr, (o) => { st.newCust = o; paint(); });
      const ncs = box.querySelector('[data-ncsave]'); if (ncs) ncs.onclick = async () => {
        const o = AW.formData(ncr); if (!o.name.trim()) return AW.toast('Enter the customer name'); if (!AW.phoneOk(o.phone)) return AW.toast('Enter the customer\'s 9-digit phone number after +255. A customer cannot be registered without it.');
        if (o.plate && AW.custByPlate(o.plate)) return AW.toast('That plate is already registered to ' + AW.custByPlate(o.plate).name);
        const cust = await AW.put('customers', { name: o.name.trim(), phone: AW.fullPhone(o.phone), email: o.email.trim(), cars: o.plate ? [{ plate: o.plate.toUpperCase().trim(), make: o.make, model: o.model, variantId: o.variantId, grade: (o.grade || '').trim() }] : [], code: Math.random().toString(36).slice(2, 8).toUpperCase(), createdAt: Date.now() });
        st.custId = cust.id; st.newCust = null; st.step = 2; AW.toast('Customer registered'); paint();
      };
      const chg = box.querySelector('[data-chg]'); if (chg) chg.onclick = () => { st.step = 1; st.custId = ''; paint('#nwq'); };
      box.querySelectorAll('[data-car]').forEach((b) => (b.onclick = () => { st.carIdx = Number(b.dataset.car); st.addCar = null; paint(); }));
      const adc = box.querySelector('[data-addcar]'); if (adc) adc.onclick = () => { st.addCar = { plate: '', make: '', model: '', variantId: '' }; paint('[data-ac] [name=plate]'); };
      const acr = box.querySelector('[data-ac]'); if (acr) AW.bindCarFields(acr, (o) => { st.addCar = o; paint(); });
      const acx = box.querySelector('[data-acx]'); if (acx) acx.onclick = () => { st.addCar = null; paint(); };
      const acs = box.querySelector('[data-acs]'); if (acs) acs.onclick = async () => {
        const o = AW.formData(acr); const plate = (o.plate || '').toUpperCase().trim();
        if (!plate) return AW.toast('Enter the plate number');
        const other = AW.custByPlate(plate); if (other) return AW.toast('That plate is already registered to ' + other.name);
        const cc = AW.clone(AW.get('customers', st.custId)); cc.cars = (cc.cars || []).concat({ plate, make: o.make || '', model: o.model || '', variantId: o.variantId || '', grade: (o.grade || '').trim() });
        await AW.put('customers', cc); st.carIdx = cc.cars.length - 1; st.addCar = null; AW.toast('Car added to ' + cc.name); paint();
      };
      box.querySelectorAll('[data-scat]').forEach((b) => (b.onclick = () => { st.svcCat = b.dataset.scat; paint(); }));
      const sq = box.querySelector('#svq'); if (sq) sq.oninput = () => { st.svcQ = sq.value; paint('#svq'); };
      box.querySelectorAll('[data-svc]').forEach((b) => (b.onchange = () => { const id = b.dataset.svc; st.svc = b.checked ? st.svc.concat(id) : st.svc.filter((x) => x !== id); st.bay = ''; paint(); }));
      const dt = box.querySelector('[data-date]'); if (dt) dt.onchange = () => { st.date = dt.value || AW.today(); st.start = null; st.bay = ''; paint(); };
      const sl = box.querySelector('[data-start]'); if (sl) sl.onchange = () => { st.start = Number(sl.value); st.bay = ''; st.tech = ''; paint(); };
      const by_ = box.querySelector('[data-bay]'); if (by_) by_.onchange = () => { st.bay = by_.value; if (kind === 'job') draw(); };
      const te = box.querySelector('[data-tech]'); if (te) te.onchange = () => { st.tech = te.value; };
      const fq = box.querySelector('[data-fq]'); if (fq) fq.oninput = () => { st.fundiQ = fq.value; };
      const sv = box.querySelector('[data-save]'); if (sv) sv.onclick = async () => {
        const c = AW.get('customers', st.custId), car = (c.cars || [])[st.carIdx] || {};
        let fu = null;
        if ((st.fundiQ || '').trim()) { fu = AW.fundiByCode(st.fundiQ); if (!fu) return AW.toast('No fundi found with that code or phone'); if (fu.status === 'Blocked') return AW.toast(fu.name + ' is blocked'); if (AW.phoneKey(fu.phone) && (AW.phoneKey(fu.phone) === AW.phoneKey(c.phone) || AW.phoneKey(fu.payNumber) === AW.phoneKey(c.phone))) { AW.audit('Blocked self-referral', `${fu.name} tried to refer their own car ${car.plate || ''}`, { fundiId: fu.id }); return AW.toast('A fundi cannot refer their own car'); } }
        const ref = fu ? { fundiId: fu.id, fundiCode: fu.code } : {};
        const chosen = st.svc.map(AW.service).filter(Boolean); const mins = sum(chosen, (s) => s.minutes) || 60;
        if (kind === 'booking') {
          const nb = await AW.put('bookings', { custId: c.id, name: c.name, phone: c.phone, plate: car.plate || '', vehicle: [car.make, car.model].filter(Boolean).join(' '), variantId: car.variantId || '', svcIds: st.svc, minutes: mins, date: st.date, start: st.start, bay: st.bay, tech: st.tech, status: 'Confirmed', source: 'Staff', createdAt: Date.now(), ...ref });
          AW.closeModal(); AW.toast('Booking saved for ' + AW.fmtShort(st.date) + ' at ' + AW.hhmm(st.start));
          const bm = AW.all('messages').find((x) => x.event === 'booking' && x.refId === nb.id); if (bm) setTimeout(() => AW.sendMsgModal(bm), 120);
        } else {
          const bay = st.bay === 'none' ? '' : st.bay; const busy = AW.bayInUse(bay); if (busy) { AW.toast(busy + '. Choose another bay.'); st.bay = ''; return draw(); }
          const j = await AW.makeJob(c, car, chosen, bay, st.tech, '', ref);
          AW.closeModal(); AW.go('#/job/' + j.id);
        }
      };
    };
    paint('#nwq');
  };
  AW.makeJob = (c, car, svcs, bay, tech, bookingId, ref) => AW.put('jobs', {
    ...(ref || {}),
    no: AW.nextNo('jobs', 'JOB-'), custId: c.id, name: c.name, phone: c.phone || '', plate: car.plate || '', variantId: car.variantId || '', vehicle: [car.make, car.model].filter(Boolean).join(' '),
    lines: svcs.map((s) => ({ kind: 'service', ref: s.id, name: s.name, qty: 1, price: s.price, cost: 0, minutes: s.minutes, approved: true })), tech: tech || '', bay: bay || '', status: 'Checked in',
    timer: { acc: 0, run: false }, inspection: { items: {}, notes: '', photos: [] }, createdAt: Date.now(), bookingId: bookingId || ''
  });

  /* =================== DASHBOARD =================== */
  AW.page('dash', {
    title: 'Dashboard', icon: 'dash', perm: 'dash',
    render: () => {
      const me = AW.me, hr = new Date().getHours(), money = AW.can('dash_money');
      const d0 = AW.periodStart('day'), now = Date.now() + 1;
      const tday = AW.stats(d0, now), wk = AW.stats(AW.periodStart('week'), now), mo = AW.stats(AW.periodStart('month'), now);
      const yday = AW.stats(d0 - 86400000, d0);
      const liveJobs = AW.all('jobs').filter((j) => !['Released'].includes(j.status) && (AW.can('jobs_all') || j.tech === me.id));
      const waiting = AW.waiting();
      const todaysB = AW.all('bookings').filter((b) => b.date === AW.today() && b.status !== 'Cancelled').sort(by('start'));
      const days = []; for (let i = 13; i >= 0; i--) { const a = d0 - i * 86400000; const w = AW.stats(a, a + 86400000, 'workshop'), p = AW.stats(a, a + 86400000, 'parts'); days.push({ label: AW.fmtShort(a).replace(' ', ' '), a: w.sales, b: p.sales }); }
      const groups = {}; AW.stock().forEach((p) => { groups[p.group] = (groups[p.group] || 0) + Math.max(0, p.qty || 0); });
      const grows = Object.entries(groups).map(([label, v]) => ({ label, v })).sort(by('v', 'desc')).slice(0, 7);
      const chg = (a, b) => b ? Math.round((a - b) / b * 100) : null;
      const delta = chg(tday.sales, yday.sales);
      const kpi = (cls, k, v, s, pre, href) => `<a class="card ${cls} kpi lift" href="${href || '#/details'}" title="Open details"><div class="row"><div class="k grow">${k}</div><span style="opacity:.55">${icon('next', 14)}</span></div><div class="v" data-count="${v}" data-pre="${pre || ''}">${pre || ''}${num(v)}</div><div class="s">${s}</div></a>`;
      return AW.top(`${hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening'}, ${me.name.split(' ')[0]}`, new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
        `${AW.can('sell') ? `<a class="btn line" href="#/orders">${icon('cart', 16)} Sell parts</a>` : ''}${AW.can('bookings_edit') ? `<button class="btn line" data-nb>${icon('cal', 16)} New booking</button>` : ''}${AW.can('jobs_edit') ? `<button class="btn gold" data-nj>${icon('plus', 16)} New job</button>` : ''}`) +
        `<div class="grid g4" style="margin-bottom:16px">
          ${money ? kpi('gold', 'Sales today', tday.sales, delta == null ? 'No sales yesterday to compare' : `${delta >= 0 ? '▲' : '▼'} ${Math.abs(delta)}% on yesterday`, 'TZS ', '#/details?k=sales&p=day') : ''}
          ${money ? kpi('ink', 'Profit today', tday.profit, `Workshop ${num(AW.stats(d0, now, 'workshop').profit)} · Parts ${num(AW.stats(d0, now, 'parts').profit)}`, 'TZS ', '#/details?k=profit&p=day') : ''}
          ${kpi('cream', 'Orders today', tday.count, `${tday.inv.filter((i) => i.kind === 'workshop').length} workshop · ${tday.inv.filter((i) => i.kind === 'parts').length} parts shop`, '', '#/details?k=orders&p=day')}
          ${kpi('champ', 'Cars in the workshop', liveJobs.length, `${liveJobs.filter((j) => j.status === 'Working').length} being worked on · ${todaysB.length} booked today`, '', AW.can('board') ? '#/board' : '#/jobs')}
        </div>
        <div class="grid" style="grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);margin-bottom:16px" data-dash2>
          <div class="card"><div class="row" style="margin-bottom:12px"><h2 style="margin:0" class="grow">Workshop right now</h2><a class="btn ghost sm" href="#/board">Open board ${icon('next', 14)}</a></div>
            ${liveJobs.length ? `<div class="col" style="gap:0">${liveJobs.slice(0, 6).map((j) => { const p = AW.jobProgress(j); return `<a class="li" href="#/job/${j.id}" style="text-decoration:none;color:inherit"><div class="bay-tag">${esc(AW.bayName(j.bay))}</div><div class="grow"><div class="row" style="gap:8px"><b>${esc(j.plate)}</b><span class="muted tiny ell">${esc(j.vehicle)} · ${esc(AW.staffName(j.tech))}</span></div><div class="bar" style="margin-top:7px;height:6px"><i data-pct="${j.id}" style="width:${p.pct}%"></i></div></div><div style="text-align:right;min-width:86px"><div class="num" style="font-weight:700;font-size:15px" ${j.timer && j.timer.run ? `data-left="${j.id}"` : ''}>${AW.clock(p.left / 1000)}</div>${AW.statusBadge(j.status)}</div></a>`; }).join('')}</div>` : AW.empty('No cars in the workshop', 'Start a job card when a car arrives.')}
          </div>
          <div class="card ink"><div class="row" style="margin-bottom:10px"><h2 style="margin:0;color:var(--ivory)" class="grow">Waiting for you</h2><span class="badge gold">${waiting.length}</span></div>
            ${waiting.length ? `<div class="col" style="gap:8px">${waiting.slice(0, 6).map((w) => `<a href="${w.link}" class="wait"><span class="badge" style="background:rgba(246,201,69,.16);color:var(--gold)">${esc(w.kind)}</span><span class="grow" style="font-size:12.5px">${esc(w.text)}</span></a>`).join('')}</div>${waiting.length > 6 ? `<a class="btn ghost sm" style="color:var(--gold);margin-top:8px" href="#/notes">See all ${waiting.length}</a>` : ''}` : `<p style="color:#B9AE96;margin:0">Nothing is waiting. Everything is handled.</p>`}
          </div>
        </div>
        <div class="grid g2" style="margin-bottom:16px">
          ${money ? `<div class="card"><div class="row" style="margin-bottom:6px"><h2 style="margin:0" class="grow">Sales, last 14 days</h2><span class="tiny muted">TZS</span></div>${AW.stackChart(days, { lively: true, aName: 'Workshop', bName: 'Parts shop', label: 'Sales last 14 days' })}</div>
          <div class="card champ"><h2>This week and month</h2><div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px">
            ${[['Week', wk], ['Month', mo]].map(([k, s]) => `<a class="mini lift" href="#/details?k=sales&p=${k.toLowerCase()}" style="display:block;text-decoration:none;color:inherit;border-radius:14px"><div class="tiny muted" style="font-weight:600;letter-spacing:1px">${k.toUpperCase()}</div><div class="num" style="font-size:18px;font-weight:700;margin:4px 0;white-space:nowrap" data-count="${s.sales}" data-pre="TZS ">TZS ${num(s.sales)}</div><div class="tiny">Profit <b class="num">${num(s.profit)}</b></div><div class="tiny">${s.count} orders</div><div class="tiny" style="margin-top:4px;color:var(--bronze)">Details ${icon('next', 11)}</div></a>`).join('')}
          </div><div class="tiny muted" style="margin-top:12px">Profit uses the average cost of each part.</div></div>` : ''}
          ${AW.can('stock_view') ? `<div class="card"><div class="row" style="margin-bottom:12px"><h2 style="margin:0" class="grow">Stock by part group</h2><a class="btn ghost sm" href="#/inventory">Inventory ${icon('next', 14)}</a></div>${grows.length ? AW.hbars(grows, (v) => num(v) + ' pcs') : AW.empty('No stock yet', 'Add quantities in Inventory.')}</div>` : ''}
          ${AW.can('bookings_view') ? `<div class="card cream"><div class="row" style="margin-bottom:8px"><h2 style="margin:0" class="grow">Today's bookings</h2><a class="btn ghost sm" href="#/bookings">All bookings ${icon('next', 14)}</a></div>${todaysB.length ? `<div class="list">${todaysB.slice(0, 6).map((b) => `<div class="li"><b class="num" style="width:46px">${AW.hhmm(b.start)}</b><div class="grow"><b>${esc(b.plate || b.name)}</b><div class="tiny muted ell">${esc((b.svcIds || []).map((id) => (AW.service(id) || {}).name).join(', '))}</div></div><span class="tiny muted">${esc(AW.staffName(b.tech))}</span></div>`).join('')}</div>` : AW.empty('No bookings today')}</div>` : ''}
        </div>`;
    },
    after: (root) => {
      AW.countUp(root);
      const nj = root.querySelector('[data-nj]'); if (nj) nj.onclick = () => AW.newWork('job');
      const nb = root.querySelector('[data-nb]'); if (nb) nb.onclick = () => AW.newWork('booking');
    }
  });

  /* =================== NOTIFICATIONS =================== */
  AW.page('notes', {
    title: 'Notifications', icon: 'bell', perm: 'notes',
    render: () => {
      const w = AW.waiting(); const notes = AW.all('notes').filter((n) => AW.me.owner || n.kind !== 'Login').sort(by('at', 'desc')).slice(0, 80);
      const unread = notes.filter((n) => !n.done).length;
      return AW.top('Notifications', 'Everything waiting for action, plus messages such as staff logins.', unread ? `<button class="btn line" data-allread>${icon('check', 16)} Mark all as read</button>` : '') +
        `<div class="grid g2"><div class="card"><h2>Waiting for action <span class="badge gold" style="margin-left:6px">${w.length}</span></h2>${w.length ? `<div class="list">${w.map((x) => `<a class="li" href="${x.link}" style="text-decoration:none;color:inherit"><span class="badge warn" style="min-width:76px;justify-content:center">${esc(x.kind)}</span><span class="grow">${esc(x.text)}</span>${icon('next', 16)}</a>`).join('')}</div>` : AW.empty('Nothing waiting', 'Low stock, purchases to approve, estimates and unpaid bills appear here and clear when handled.')}</div>
        <div class="card cream"><h2>Messages</h2>${notes.length ? `<div class="list">${notes.map((n) => `<div class="li" style="${n.done ? 'opacity:.55' : ''}"><span class="av" style="width:30px;height:30px;background:${n.kind === 'Login' ? 'var(--ink)' : ''};color:${n.kind === 'Login' ? 'var(--gold)' : ''}">${icon(n.kind === 'Login' ? 'user' : 'bell', 14)}</span><div class="grow"><div>${esc(n.text)}</div><div class="tiny muted">${esc(n.kind)} · ${AW.fmtShort(n.at)} ${AW.fmtTime(n.at)}</div></div>${n.done ? '' : `<button class="btn ghost sm" data-read="${n.id}">Mark read</button>`}</div>`).join('')}</div>` : AW.empty('No messages yet')}</div></div>`;
    },
    after: (root) => {
      root.querySelectorAll('[data-read]').forEach((b) => (b.onclick = () => { const n = AW.get('notes', b.dataset.read); AW.put('notes', Object.assign({}, n, { done: true })); }));
      const a = root.querySelector('[data-allread]'); if (a) a.onclick = () => AW.putMany('notes', AW.all('notes').filter((n) => !n.done).map((n) => Object.assign({}, n, { done: true })));
    }
  });

  /* =================== BOOKINGS (one row per technician) =================== */
  const bookingModal = (b) => {
    const svcs = (b.svcIds || []).map(AW.service).filter(Boolean); const can = AW.can('bookings_edit');
    AW.modal(AW.mhead(`${b.plate || b.name}`, `${AW.fmtDate(b.date)} · ${AW.hhmm(b.start)} to ${AW.hhmm(b.start + (b.minutes || 60) / 60)}`) +
      `<div class="grid" style="grid-template-columns:1fr 1fr;gap:12px;margin-bottom:14px"><div><div class="tiny muted">Customer</div><b>${esc(b.name || '')}</b><div class="tiny">${esc(b.phone || '')}</div></div><div><div class="tiny muted">Car</div><b>${esc(b.vehicle || '')}</b><div class="tiny">${esc(b.plate || '')}</div></div></div>
      <div class="list" style="margin-bottom:14px">${svcs.map((s) => `<div class="li"><span class="grow">${esc(s.name)}</span><span class="tiny muted">${AW.fmtMin(s.minutes)}</span><b class="num">${s.price ? tzs(s.price) : 'Free'}</b></div>`).join('')}${(b.parts || []).map((p) => `<div class="li"><span class="grow">${esc(p.name)} <span class="tiny muted">(part)</span></span><b class="num">${tzs(p.price)}</b></div>`).join('')}</div>
      <div class="row wrap" style="gap:8px;margin-bottom:6px">${AW.statusBadge(b.status)}<span class="badge line">${esc(b.source || 'Staff')}</span><span class="badge">${esc(AW.bayName(b.bay))}</span><span class="badge">${esc(AW.staffName(b.tech))}</span></div>
      ${b.note ? `<p class="tiny muted">${esc(b.note)}</p>` : ''}
      ${can ? `<div class="grid" style="grid-template-columns:1fr 1fr;gap:10px;margin-top:12px"><label class="field"><span>Bay</span><select class="in" data-bbay>${AW.bays().map((x) => `<option value="${x.id}" ${x.id === b.bay ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label><label class="field"><span>Technician</span><select class="in" data-btech><option value="">Not assigned</option>${AW.techs().map((t) => `<option value="${t.id}" ${t.id === b.tech ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></label></div>
      <div class="row wrap" style="justify-content:flex-end;margin-top:18px">${b.status !== 'Cancelled' ? `<button class="btn line" data-bcancel>Cancel booking</button>` : ''}${b.status === 'Requested' ? `<button class="btn dark" data-bconfirm>Confirm booking</button>` : ''}${AW.can('jobs_edit') && b.status !== 'Cancelled' && !b.jobId ? `<button class="btn gold" data-bstart>${icon('play', 14)} Car arrived: start job</button>` : ''}${b.jobId ? `<a class="btn dark" href="#/job/${b.jobId}">Open job card</a>` : ''}</div>` : ''}`, { nofocus: true, bind: (m) => {
      const save = (patch) => AW.put('bookings', Object.assign({}, b, patch));
      const bb = m.querySelector('[data-bbay]'); if (bb) bb.onchange = () => { b.bay = bb.value; save({}); };
      const bt = m.querySelector('[data-btech]'); if (bt) bt.onchange = () => { b.tech = bt.value; save({}); };
      const bc = m.querySelector('[data-bcancel]'); if (bc) bc.onclick = async () => { if (await AW.confirm('Cancel this booking?', 'The time becomes free again.', 'Cancel booking')) save({ status: 'Cancelled' }); };
      const bo = m.querySelector('[data-bconfirm]'); if (bo) bo.onclick = async () => { await save({ status: 'Confirmed' }); AW.closeModal(); AW.toast('Booking confirmed'); const bm = AW.all('messages').find((x) => x.event === 'booking' && x.refId === b.id); if (bm) setTimeout(() => AW.sendMsgModal(bm), 120); };
      const bs = m.querySelector('[data-bstart]'); if (bs) bs.onclick = async () => {
        if (AW.bayJob(b.bay)) { const alt = AW.freeBayFor(b.svcIds); const pick = await AW.pickBayModal(AW.bayInUse(b.bay), b.svcIds, alt); if (pick == null) return; b.bay = pick; }
        let c = b.custId && AW.get('customers', b.custId); const car = c ? ((c.cars || []).find((x) => AW.slug(x.plate) === AW.slug(b.plate)) || (c.cars || [])[0] || {}) : { plate: b.plate };
        if (!c) c = { id: '', name: b.name, phone: b.phone };
        const j = await AW.makeJob(c, car, svcs, b.bay, b.tech, b.id, b.fundiId ? { fundiId: b.fundiId, fundiCode: b.fundiCode } : null);
        if (b.parts && b.parts.length) { j.lines = j.lines.concat(b.parts.map((p) => { const pp = AW.part(p.id) || {}; return { kind: 'part', ref: p.id, name: p.name, qty: 1, price: pp.price ? AW.workshopPartPrice(pp) : p.price, shopPrice: pp.price || p.price, cost: pp.cost || 0, approved: true }; })); await AW.put('jobs', j); }
        await save({ status: 'Arrived', jobId: j.id }); AW.closeModal(); AW.go('#/job/' + j.id);
      };
    } });
  };
  AW.page('bookings', {
    title: 'Bookings', icon: 'cal', perm: 'bookings_view',
    render: () => {
      const s = ui('bk', { date: AW.today() }); const st = AW.set(); const from = st.openFrom, to = st.openTo, span = to - from;
      const list = AW.all('bookings').filter((b) => b.date === s.date && b.status !== 'Cancelled').sort(by('start'));
      const bayIds = AW.bays().map((x) => x.id); const rows = AW.bays().map((x) => ({ id: x.id, name: x.name })).concat(list.some((b) => !bayIds.includes(b.bay)) ? [{ id: '', name: 'No bay' }] : []);
      const days = []; for (let i = -1; i < 8; i++) days.push(AW.dayKey(AW.addDays(new Date(), i)));
      const hours = []; for (let h = from; h < to; h++) hours.push(h);
      return AW.top('Bookings', `${list.length} booked on ${AW.fmtDate(s.date)} · one row per bay · open ${from}:00 to ${to}:00`, AW.can('bookings_edit') ? `<button class="btn gold" data-nb>${icon('plus', 16)} New booking</button>` : '') +
        `<div class="row wrap" style="margin-bottom:14px;gap:6px">${days.map((d) => { const n = AW.all('bookings').filter((b) => b.date === d && b.status !== 'Cancelled').length; const x = new Date(d + 'T00:00:00'); return `<button class="daychip ${d === s.date ? 'on' : ''}" data-day="${d}"><span>${x.toLocaleDateString('en-GB', { weekday: 'short' })}</span><b class="num">${x.getDate()}</b><i>${n || ''}</i></button>`; }).join('')}<input type="date" class="in" style="width:auto;min-height:52px" data-pick value="${s.date}"></div>
        <div class="card" style="padding:16px 16px 10px"><div class="tl-wrap"><div class="tl" style="--cols:${span}">
          <div class="tl-h"><div></div><div class="tl-hours">${hours.map((h) => `<span>${h}:00</span>`).join('')}</div></div>
          ${rows.length ? rows.map((r) => `<div class="tl-r"><div class="tl-name"><span class="av" style="width:28px;height:28px;font-size:10.5px">${esc((r.name.match(/\d+/) || [AW.initials(r.name)])[0])}</span><b class="ell">${esc(r.name)}</b></div><div class="tl-track">${hours.map(() => '<i></i>').join('')}${list.filter((b) => (r.id ? b.bay === r.id : !bayIds.includes(b.bay))).map((b, i) => { const l = (b.start - from) / span * 100, w = Math.max(4, (b.minutes || 60) / 60 / span * 100); return `<button class="tl-b ${b.status === 'Requested' ? 'req' : ''} s${i % 4}" style="left:${l}%;width:${w}%" data-bk="${b.id}" title="${esc(b.plate)}"><b class="ell">${esc(b.plate || b.name)}</b><span class="ell">${esc((b.svcIds || []).map((id) => (AW.service(id) || {}).name).join(', '))}</span><em>${esc(b.tech ? AW.staffName(b.tech).split(' ')[0] : 'No technician')}</em></button>`; }).join('')}</div></div>`).join('') : `<div class="muted tiny" style="padding:16px">Add bays in Settings to see one row per bay.</div>`}
        </div></div></div>
        <div class="card cream" style="margin-top:16px"><h2>List for the day</h2>${list.length ? `<div class="tw"><table class="t"><thead><tr><th>Time</th><th>Car</th><th>Customer</th><th>Services</th><th>Bay</th><th>Technician</th><th>Status</th></tr></thead><tbody>${list.map((b) => `<tr class="click" data-bk="${b.id}"><td class="num"><b>${AW.hhmm(b.start)}</b></td><td><b>${esc(b.plate)}</b><div class="tiny muted">${esc(b.vehicle || '')}</div></td><td>${esc(b.name || '')}</td><td class="tiny">${esc((b.svcIds || []).map((id) => (AW.service(id) || {}).name).join(', '))}</td><td>${esc(AW.bayName(b.bay))}</td><td>${esc(AW.staffName(b.tech))}</td><td>${AW.statusBadge(b.status)}${b.source === 'Online' ? ' <span class="badge line">Online</span>' : ''}</td></tr>`).join('')}</tbody></table></div>` : AW.empty('No bookings on this day')}</div>`;
    },
    after: (root) => {
      const s = ui('bk');
      root.querySelectorAll('[data-day]').forEach((b) => (b.onclick = () => { s.date = b.dataset.day; AW.render(); }));
      const p = root.querySelector('[data-pick]'); if (p) p.onchange = () => { s.date = p.value || AW.today(); AW.render(); };
      root.querySelectorAll('[data-bk]').forEach((b) => (b.onclick = () => bookingModal(AW.get('bookings', b.dataset.bk))));
      const nb = root.querySelector('[data-nb]'); if (nb) nb.onclick = () => AW.newWork('booking');
    }
  });

  /* =================== JOB CARDS =================== */
  const myJobs = () => AW.all('jobs').filter((j) => AW.can('jobs_all') || j.tech === AW.me.id);
  const myJobsAll = () => AW.allRaw('jobs').filter((j) => AW.can('jobs_all') || j.tech === AW.me.id);
  const jobCard = (j) => { const p = AW.jobProgress(j); return `<a class="card jobc lift" ${j.status === 'Cancelled' ? 'style="opacity:.55"' : ''} href="#/job/${j.id}"><div class="row"><b style="font-size:16px" class="num">${esc(j.plate || '—')}</b><span class="grow tiny muted ell">${esc(j.vehicle || '')}</span>${AW.statusBadge(j.status)}</div><div class="tiny muted" style="margin:6px 0 10px" class="ell">${esc(j.name || '')} · ${esc(j.no)}</div><div class="tiny ell" style="margin-bottom:10px">${esc((j.lines || []).filter((l) => l.kind === 'service').map((l) => l.name).join(', ') || 'No services yet')}</div><div class="bar" style="height:6px"><i data-pct="${j.id}" style="width:${p.pct}%"></i></div><div class="row tiny" style="margin-top:8px"><span class="grow muted">${esc(AW.bayName(j.bay))} · ${esc(AW.staffName(j.tech))}</span><b class="num" ${j.timer && j.timer.run ? `data-left="${j.id}"` : ''}>${AW.clock(p.left / 1000)}</b></div></a>`; };
  AW.page('jobs', {
    title: 'Job cards', icon: 'jobs', perm: ['jobs_all', 'jobs_own'], also: ['job'],
    render: () => {
      const s = ui('jobs', { f: 'Open', q: '' });
      let list = myJobsAll();
      const counts = { Open: list.filter((j) => !['Released', 'Cancelled'].includes(j.status)).length, Released: list.filter((j) => j.status === 'Released').length, Cancelled: list.filter((j) => j.status === 'Cancelled').length };
      if (s.f === 'Open') list = list.filter((j) => !['Released', 'Cancelled'].includes(j.status)); else if (s.f === 'All') list = list.filter((j) => j.status !== 'Cancelled'); else list = list.filter((j) => j.status === s.f);
      if (s.q) { const q = s.q.toLowerCase(); list = list.filter((j) => (j.plate + ' ' + j.name + ' ' + j.vehicle + ' ' + j.no).toLowerCase().includes(q)); }
      list.sort(by('createdAt', 'desc'));
      const fs = ['Open', 'Checked in', 'Inspection', 'Estimate', 'Waiting approval', 'Working', 'Waiting parts', 'Quality check', 'Ready', 'Released', 'Cancelled', 'All'];
      return AW.top('Job cards', AW.can('jobs_all') ? 'Every car from check-in to release.' : 'The jobs given to you.', AW.can('jobs_edit') ? `<button class="btn gold" data-nj>${icon('plus', 16)} Start a new job</button>` : '') +
        `<div class="row wrap" style="margin-bottom:12px">${AW.searchBox('jq', 'Search plate, customer or job number', s.q)}</div><div class="row wrap" style="gap:6px;margin-bottom:16px">${fs.map((f) => `<button class="chip ${s.f === f ? 'on' : ''}" data-f="${f}">${f}${counts[f] != null ? ` <span class="n">${counts[f]}</span>` : ''}</button>`).join('')}</div>` +
        (list.length ? `<div class="grid g3">${list.slice(0, 60).map(jobCard).join('')}</div>` : AW.empty('No job cards here', AW.can('jobs_edit') ? 'Press "Start a new job" when a car arrives.' : ''));
    },
    after: (root) => {
      const s = ui('jobs');
      root.querySelectorAll('[data-f]').forEach((b) => (b.onclick = () => { s.f = b.dataset.f; AW.render(); }));
      const q = root.querySelector('#jq'); if (q) q.oninput = () => { s.q = q.value; clearTimeout(s.t); s.t = setTimeout(() => { AW.render(); const n = document.querySelector('#jq'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 250); };
      const nj = root.querySelector('[data-nj]'); if (nj) nj.onclick = () => AW.newWork('job');
    }
  });

  /* ---------- job detail ---------- */
  const INSPECT = ['Engine oil level and leaks', 'Coolant level', 'Brake pads and discs', 'Brake fluid', 'Tyres and pressure', 'Lights and indicators', 'Battery and terminals', 'Suspension and steering', 'Belts and hoses', 'Wipers and washer', 'Exhaust', 'Dashboard warning lights'];
  AW.INSPECT = INSPECT;
  AW.insKey = (k) => String(k).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  AW.insVal = (items, k) => (items || {})[AW.insKey(k)] || (items || {})[k];
  const addLineModal = (j, kind) => {
    const st = { q: '' };
    const car = AW.variant(j.variantId);
    const draw = () => {
      let rows;
      if (kind === 'service') rows = AW.services().filter((s) => !st.q || (s.name + s.cat).toLowerCase().includes(st.q.toLowerCase())).slice(0, 40).map((s) => `<button class="li pickrow" data-add="${s.id}"><div class="grow"><b>${esc(s.name)}</b><div class="tiny muted">${esc(s.cat)} · ${AW.fmtMin(s.minutes)}</div></div><b class="num">${s.price ? tzs(s.price) : 'Free'}</b></button>`);
      else {
        let ps = AW.parts(); const q = st.q.toLowerCase();
        if (q) ps = ps.filter((p) => (p.number + ' ' + p.type + ' ' + (p.other || '')).toLowerCase().includes(q)); else ps = car ? AW.partsFor(car.id) : AW.stock();
        ps.sort(by((p) => -(p.qty || 0)));
        rows = ps.slice(0, 40).map((p) => `<button class="li pickrow" data-add="${p.id}">${p.photo ? `<img src="${p.photo}" alt="" class="thumb">` : `<span class="thumb ph">${icon('box', 16)}</span>`}<div class="grow"><b>${esc(p.type)}</b><div class="tiny muted">${esc(p.number)}${AW.fitsCar(p, j.variantId) ? ' · fits this car' : ''}</div></div><div style="text-align:right"><b class="num">${p.price ? tzs(AW.workshopPartPrice(p)) : 'No price'}</b><div class="tiny ${p.qty > 0 ? '' : 'muted'}">${p.qty > 0 ? p.qty + ' in stock' : 'Not in stock'}</div></div></button>`);
      }
      return AW.mhead(kind === 'service' ? 'Add a service' : 'Add a part', kind === 'part' && car ? 'Showing parts matched to ' + AW.vlabel(car) : '') + AW.searchBox('alq', kind === 'service' ? 'Search services' : 'Search part number or part type', st.q) + `<div class="list" style="margin-top:10px;max-height:52vh;overflow:auto">${rows.join('') || AW.empty(kind === 'part' ? 'No matched parts for this car yet' : 'Nothing found', kind === 'part' ? 'Search by part number, or match parts to this car in the Parts catalogue.' : '')}</div>`;
    };
    const m = AW.modal('<div data-al></div>', { wide: true, nofocus: true }); const box = m.querySelector('[data-al]');
    const paint = (f) => { box.innerHTML = draw(); const q = box.querySelector('#alq'); q.oninput = () => { st.q = q.value; paint(true); }; if (f) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
      box.querySelectorAll('[data-add]').forEach((b) => (b.onclick = () => {
        const id = b.dataset.add; let line;
        if (kind === 'service') { const s = AW.service(id); line = { kind, ref: id, name: s.name, qty: 1, price: s.price, cost: 0, minutes: s.minutes, approved: j.status === 'Waiting approval' ? null : true }; }
        else { const p = AW.part(id); line = { kind, ref: id, name: p.type + ' ' + p.number, qty: 1, price: AW.workshopPartPrice(p), shopPrice: p.price || 0, cost: p.cost || 0, approved: j.status === 'Waiting approval' ? null : true }; }
        j.lines = (j.lines || []).concat(line); AW.put('jobs', j); AW.closeModal(); AW.toast('Added: ' + line.name);
      }));
    };
    paint(true);
  };
  /* ---------- cancel / reopen a job card ---------- */
  AW.JOB_CANCEL_REASONS = ['Customer changed their mind', 'Customer took the car elsewhere', 'Wrong car or customer', 'Duplicate job card', 'Other'];
  const isOwner = () => !!(AW.me && (AW.me.owner || AW.me.role === 'Owner'));
  AW.canCancelJob = () => isOwner() || !!(AW.me && AW.me.role === 'Manager');
  AW.canReopenJob = isOwner;
  AW.jobCancelBanner = (j) => { const c = j.cancel || {}; return `<div class="card" style="margin:0 0 16px;border:1px solid var(--bronze)"><div class="row wrap" style="gap:10px"><div class="grow"><b>This job card was cancelled</b><div class="tiny muted" style="margin-top:4px">${esc(c.reason || 'No reason given')}${c.note ? ': ' + esc(c.note) : ''}</div><div class="tiny muted">${c.at ? AW.fmtDate(c.at) + ' · ' : ''}by ${esc(AW.staffName(c.by) || 'staff')}${c.invoiceNo ? ' · invoice ' + esc(c.invoiceNo) + ' cancelled, parts put back in stock' : ''}</div></div>${AW.canReopenJob() ? `<button class="btn line" data-jreopen>Open it again</button>` : ''}</div></div>`; };
  AW.cancelJob = async (j) => {
    if (!AW.canCancelJob()) return AW.toast('Only the owner or a manager can cancel a job card');
    const inv = j.invoiceId && AW.get('invoices', j.invoiceId);
    if (inv && AW.invPaid(inv) > 0) { AW.modal(AW.mhead('This job card can\'t be cancelled yet') + `<p class="muted" style="margin:0 0 18px">The customer has paid ${tzs(AW.invPaid(inv))} on invoice ${esc(inv.no)}. Give the money back first, so the cash drawer stays correct. Then you can cancel the job card.</p><div class="row" style="justify-content:flex-end"><button class="btn dark" data-close>OK</button></div>`, { nofocus: true }); return; }
    const st = { reason: '', note: '' };
    const parts = inv ? (inv.lines || []).filter((l) => l.kind === 'part') : [];
    const m = AW.modal(AW.mhead('Cancel this job card?', `${esc(j.no)} · ${esc(j.plate || '')}`) + `<div class="tiny muted" style="margin-bottom:8px">Why is it cancelled?</div><div class="row wrap" style="gap:6px;margin-bottom:12px" data-reasons>${AW.JOB_CANCEL_REASONS.map((r) => `<button class="chip" data-r="${esc(r)}">${esc(r)}</button>`).join('')}</div><label class="field"><span>Note (optional)</span><textarea class="in" data-cnote placeholder="Anything to remember"></textarea></label>${inv ? `<p class="tiny muted" style="margin:12px 0 0">Invoice ${esc(inv.no)} is cancelled too${parts.length ? ' and its parts go back into stock' : ''}.</p>` : ''}<p class="tiny muted" style="margin:8px 0 0">The customer gets no message.</p><div class="row" style="justify-content:flex-end;margin-top:18px"><button class="btn line" data-close>Keep the job</button><button class="btn dark" data-cyes disabled>Cancel job card</button></div>`, { nofocus: true });
    const yes = m.querySelector('[data-cyes]');
    m.querySelectorAll('[data-r]').forEach((b) => (b.onclick = () => { st.reason = b.dataset.r; m.querySelectorAll('[data-r]').forEach((x) => x.classList.toggle('on', x === b)); yes.disabled = false; }));
    yes.onclick = async () => {
      yes.disabled = true; st.note = m.querySelector('[data-cnote]').value.trim();
      if (st.reason === 'Other' && !st.note) { yes.disabled = false; return AW.toast('Please write the reason in the note'); }
      const at = Date.now();
      if (inv) {
        for (const l of parts) await AW.takeStock(l.ref, -(l.qty || 1));
        await AW.put('invoices', Object.assign(inv, { void: true, voidAt: at, voidBy: AW.me.id, voidReason: 'Job card cancelled: ' + st.reason }));
      }
      if (j.timer && j.timer.run) j.timer = { acc: AW.jobElapsed(j), run: false };
      j.cancel = { reason: st.reason, note: st.note, by: AW.me.id, at, prevStatus: j.status, invoiceId: inv ? inv.id : '', invoiceNo: inv ? inv.no : '' };
      j.cancelLog = (j.cancelLog || []).concat([{ do: 'cancel', reason: st.reason, by: AW.me.id, at }]);
      j.invoiceId = ''; j.status = 'Cancelled';
      await AW.put('jobs', j); AW.closeModal(); AW.toast('Job card cancelled'); AW.render();
    };
  };
  AW.reopenJob = async (j) => {
    if (!AW.canReopenJob()) return;
    if (!(await AW.confirm('Open this job card again?', 'It goes back to the job list. If it had an invoice, make a new one when the work is done.', 'Open it again'))) return;
    const prev = (j.cancel || {}).prevStatus || 'Checked in';
    j.status = ['Ready', 'Released', 'Cancelled'].includes(prev) ? 'Quality check' : prev;
    if (AW.bayJob(j.bay, j.id)) { AW.toast(AW.bayInUse(j.bay, j.id) + '. This car now waits with no bay.'); j.bay = ''; }
    j.cancelLog = (j.cancelLog || []).concat([{ do: 'reopen', by: AW.me.id, at: Date.now() }]);
    delete j.cancel; delete j.releasedAt;
    await AW.put('jobs', j); AW.toast('Job card opened again'); AW.render();
  };
  AW.page('job', {
    title: 'Job card', icon: 'jobs', perm: ['jobs_all', 'jobs_own'], nav: false,
    render: (r) => {
      const j = AW.get('jobs', r.arg); if (!j) return AW.top('Job card') + AW.empty('This job card was not found');
      if (!AW.can('jobs_all') && j.tech !== AW.me.id) return AW.top('Job card') + AW.empty('This job is not assigned to you');
      const cancelled = j.status === 'Cancelled';
      const p = AW.jobProgress(j), edit = AW.can('jobs_edit') && !cancelled, prices = AW.canAny('estimates', 'invoices_view'), run = j.timer && j.timer.run;
      const ins = j.inspection || { items: {} }; const car = AW.variant(j.variantId);
      const total = AW.jobTotal(j); const inv = j.invoiceId && AW.get('invoices', j.invoiceId);
      const stepIdx = AW.JOB_STEPS.indexOf(j.status);
      return AW.top(`${j.plate || 'No plate'} · ${j.vehicle || ''}`, `${esc(j.no)} · ${esc(j.name || 'Walk-in')}${j.phone ? ' · ' + esc(j.phone) : ''}${car ? ' · ' + esc(AW.vopt(car)) : ''}`, `<a class="btn line" href="#/jobs">${icon('back', 16)} All jobs</a>${AW.canCancelJob() && !cancelled ? `<button class="btn ghost" data-jcancel>${icon('trash', 15)} Cancel job card</button>` : ''}`) +
        (cancelled ? AW.jobCancelBanner(j) : '') +
        `<div class="steps" ${cancelled ? 'style="opacity:.45;pointer-events:none"' : ''}>${AW.JOB_STEPS.map((s, i) => `<button class="step ${i < stepIdx ? 'done' : ''} ${i === stepIdx ? 'on' : ''}" ${edit ? `data-step="${s}"` : 'disabled'}><i>${i < stepIdx ? icon('check', 12, 3) : i + 1}</i><span>${s}</span></button>`).join('')}</div>
        <div class="grid" style="grid-template-columns:minmax(0,1fr) minmax(0,1.7fr);margin-top:16px" data-jgrid>
          <div class="col" style="gap:16px">
            <div class="card ink timer"><div class="row"><div class="kpi grow"><div class="k">Time left</div><div class="v num" style="font-size:40px" ${run ? `data-left="${j.id}"` : ''}>${AW.clock(p.left / 1000)}</div><div class="s">Worked <span class="num" data-elapsed="${j.id}">${AW.clock(AW.jobElapsed(j) / 1000)}</span> of ${AW.fmtMin(AW.jobMinutes(j))}</div></div><div class="ring big" data-pct="${j.id}" data-ring="1" style="--p:${p.pct}"><div><b class="num" data-pct="${j.id}">${p.pct}%</b></div></div></div>
              ${AW.can('timer') && !cancelled ? `<div class="row wrap" style="margin-top:16px;gap:8px">${run ? `<button class="btn gold" data-pause>${icon('pause', 15)} Pause</button><button class="btn" style="background:rgba(255,248,230,.1);color:var(--ivory)" data-waitparts>Waiting for parts</button>` : `<button class="btn gold" data-start ${['Ready', 'Released'].includes(j.status) ? 'disabled' : ''}>${icon('play', 15)} ${AW.jobElapsed(j) ? 'Continue' : 'Start work'}</button>`}<button class="btn" style="background:rgba(255,248,230,.1);color:var(--ivory)" data-done ${['Quality check', 'Ready', 'Released'].includes(j.status) ? 'disabled' : ''}>${icon('check', 15)} Work done</button></div>` : ''}
              <div class="row tiny" style="margin-top:14px;color:#B9AE96;gap:14px"><span>${icon('bay', 14)} ${esc(AW.bayName(j.bay))}</span><span>${icon('user', 14)} ${esc(AW.staffName(j.tech))}</span></div>
            </div>
            ${edit ? `<div class="card"><h2>Bay and technician</h2><div class="grid" style="grid-template-columns:1fr 1fr;gap:10px"><label class="field"><span>Bay</span><select class="in" data-jbay>${AW.bays().map((b) => { const used = b.id !== j.bay && AW.bayJob(b.id, j.id); return `<option value="${b.id}" ${b.id === j.bay ? 'selected' : ''} ${used ? 'disabled' : ''}>${esc(b.name)}${used ? ` (in use: ${esc(used.plate || used.no)})` : ''}</option>`; }).join('')}<option value="" ${!j.bay ? 'selected' : ''}>Waiting, no bay yet</option></select></label><label class="field"><span>Technician</span><select class="in" data-jtech><option value="">Not assigned</option>${AW.techs().map((t) => `<option value="${t.id}" ${t.id === j.tech ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></label></div><label class="field" style="margin-top:10px"><span>Kilometres on the car${AW.svcNeedsKm && AW.svcNeedsKm(j) ? '' : ' (optional)'}</span><input class="in" type="number" min="0" inputmode="numeric" data-jkm value="${j.km || ''}" placeholder="e.g. 85000"></label>${AW.svcJobFields ? AW.svcJobFields(j) : ''}</div>` : ''}
            ${AW.can('inspect') || (ins.photos || []).length ? `<div class="card cream"><div class="row" style="margin-bottom:10px"><h2 style="margin:0" class="grow">Inspection</h2>${AW.can('inspect') && !cancelled ? `<button class="btn line sm" data-photo>${icon('camera', 14)} Add photo</button>` : ''}</div>
              <div class="col" style="gap:6px">${INSPECT.map((k) => { const v = AW.insVal(ins.items, k); return `<div class="row insp"><span class="grow tiny" style="font-size:12.5px">${esc(k)}</span><div class="seg sm">${['OK', 'Attention', 'Urgent'].map((o) => `<button class="${v === o ? 'on ' + o.toLowerCase() : ''}" ${AW.can('inspect') && !cancelled ? `data-ins="${esc(k)}" data-v="${o}"` : 'disabled'}>${o}</button>`).join('')}</div></div>`; }).join('')}</div>
              ${(ins.photos || []).length ? `<div class="row wrap" style="margin-top:12px;gap:8px">${ins.photos.map((ph, i) => `<button class="pthumb" data-view="${i}"><img src="${ph}" alt="Inspection photo ${i + 1}"></button>`).join('')}</div>` : ''}
              <label class="field" style="margin-top:12px"><span>Notes for the customer</span><textarea class="in" data-insnote ${AW.can('inspect') && !cancelled ? '' : 'disabled'} placeholder="What you found">${esc(ins.notes || '')}</textarea></label></div>` : ''}
          </div>
          <div class="col" style="gap:16px">
            <div class="card"><div class="row wrap" style="margin-bottom:12px"><h2 style="margin:0" class="grow">Work and parts${j.status === 'Waiting approval' ? ' <span class="badge warn">Waiting for customer</span>' : ''}</h2>${edit ? `<button class="btn line sm" data-addsvc>${icon('plus', 14)} Service</button><button class="btn line sm" data-addpart>${icon('plus', 14)} Part</button>` : ''}</div>
              ${(j.lines || []).length ? `<div class="tw"><table class="t"><thead><tr><th>Item</th><th class="r">Qty</th>${prices ? '<th class="r">Price</th><th class="r">Total</th>' : ''}<th>Customer</th><th></th></tr></thead><tbody>${j.lines.map((l, i) => { const pp = l.kind === 'part' ? AW.part(l.ref) : null; return `<tr style="${l.approved === false ? 'opacity:.45' : ''}"><td><div class="row" style="gap:8px">${l.kind === 'part' && pp && pp.photo ? `<img src="${pp.photo}" class="thumb sm" alt="">` : `<span class="badge ${l.kind === 'service' ? 'ink' : ''}">${l.kind === 'service' ? 'Service' : 'Part'}</span>`}<div><b style="font-weight:600">${esc(l.name)}</b>${l.kind === 'part' && pp ? `<div class="tiny ${pp.qty > 0 ? 'muted' : ''}" style="${pp.qty > 0 ? '' : 'color:var(--bronze)'}">${pp.qty > 0 ? pp.qty + ' in stock' : 'Not in stock'}</div>` : l.minutes ? `<div class="tiny muted">${AW.fmtMin(l.minutes)}</div>` : ''}</div></div></td><td class="r num">${edit && !inv ? `<input class="in qty" type="number" min="1" value="${l.qty || 1}" data-qty="${i}">` : l.qty || 1}</td>${prices ? `<td class="r num">${num(l.price)}</td><td class="r num"><b>${num((l.price || 0) * (l.qty || 1))}</b></td>` : ''}<td>${l.approved === true ? '<span class="badge ink">Approved</span>' : l.approved === false ? '<span class="badge line">Declined</span>' : `<span class="badge warn">Waiting</span>`}${edit && !inv ? ` <button class="btn ghost sm" data-appr="${i}" title="Change approval">${icon('edit', 13)}</button>` : ''}</td><td>${edit && !inv ? `<button class="btn ghost sm icon" data-rm="${i}" aria-label="Remove">${icon('trash', 15)}</button>` : ''}</td></tr>`; }).join('')}</tbody></table></div>
              ${prices ? `<div class="row" style="justify-content:flex-end;margin-top:12px;gap:18px"><span class="muted">Approved total</span><b class="num" style="font-size:20px">${tzs(total)}</b></div>` : ''}` : AW.empty('No work added yet', 'Add services and parts. Prices come from your service list and stock.')}
              ${edit && !inv ? `<div class="row wrap" style="justify-content:flex-end;margin-top:14px;gap:8px">${AW.can('estimates') && j.status !== 'Waiting approval' ? `<button class="btn line" data-sendest>${icon('send', 15)} Send estimate for approval</button>` : ''}${j.status === 'Waiting approval' ? `<button class="btn line" data-approveall>${icon('check', 15)} Customer approved all</button>` : ''}</div>` : ''}
            </div>
            ${car ? `<div class="card cream"><div class="row" style="margin-bottom:8px"><h2 style="margin:0" class="grow">Parts matched to this car</h2><span class="tiny muted">${esc(AW.vlabel(car))}</span></div>${(() => { const ps = AW.partsFor(car.id).sort(by((x) => -(x.qty || 0))).slice(0, 8); return ps.length ? `<div class="list">${ps.map((x) => `<div class="li">${x.photo ? `<img src="${x.photo}" class="thumb sm" alt="">` : ''}<div class="grow"><b style="font-weight:600">${esc(x.type)}</b><div class="tiny muted">${esc(x.number)}</div></div><span class="tiny">${x.qty > 0 ? x.qty + ' in stock' : 'Not in stock'}</span></div>`).join('')}</div>` : `<p class="tiny muted" style="margin:0">No part numbers matched to this car yet. Match them in the Parts catalogue.</p>`; })()}</div>` : ''}
            ${AW.canAny('invoices_make', 'invoices_view') && !cancelled ? `<div class="card champ"><div class="row wrap"><div class="grow"><h2 style="margin:0 0 4px">Bill</h2><div class="tiny">${inv ? `${esc(inv.no)} · ${AW.invDue(inv) ? 'Not fully paid: ' + tzs(AW.invDue(inv)) + ' due' : 'Paid in full'}` : 'No invoice yet. Make it when the work is done.'}</div></div>${inv ? `<a class="btn dark" href="#/invoice/${inv.id}">${icon('inv', 15)} Open invoice</a>` : AW.can('invoices_make') ? `<button class="btn dark" data-mkinv ${(j.lines || []).some((l) => l.approved !== false) ? '' : 'disabled'}>${icon('inv', 15)} Make invoice</button>` : ''}${inv && j.status !== 'Released' && AW.can('jobs_edit') ? `<button class="btn gold" data-release>Release the car</button>` : ''}</div></div>` : ''}
            ${AW.jobMsgCard && !cancelled ? AW.jobMsgCard(j) : ''}
          </div>
        </div>`;
    },
    after: (root, r) => {
      const j = AW.get('jobs', r.arg); if (!j) return;
      const save = () => AW.put('jobs', j);
      root.querySelectorAll('[data-step]').forEach((b) => (b.onclick = () => { const s = b.dataset.step; if (!AW.BAY_FREE.includes(s) && AW.BAY_FREE.includes(j.status) && AW.bayInUse(j.bay, j.id)) return AW.toast(AW.bayInUse(j.bay, j.id) + '. Move this car to a free bay first.'); if (s === 'Released' && AW.svcReleaseBlocked && AW.svcReleaseBlocked(j)) return; if (s === 'Released' && AW.svcStamp) AW.svcStamp(j); if (s === 'Working') return AW.timerStart(j); if (['Waiting parts', 'Quality check', 'Ready', 'Released', 'Waiting approval'].includes(s) && j.timer && j.timer.run) return AW.timerPause(j, s); j.status = s; save(); }));
      const on = (sel, fn) => { const el = root.querySelector(sel); if (el) el.onclick = fn; };
      on('[data-start]', () => AW.timerStart(j));
      on('[data-jcancel]', () => AW.cancelJob(j));
      on('[data-jreopen]', () => AW.reopenJob(j));
      on('[data-pause]', () => AW.timerPause(j));
      on('[data-waitparts]', () => { AW.timerPause(j, 'Waiting parts'); AW.toast('Paused: waiting for parts'); });
      on('[data-done]', () => { AW.timerPause(j, 'Quality check'); AW.toast('Sent to quality check'); });
      const jb = root.querySelector('[data-jbay]'); if (jb) jb.onchange = () => { const busy = !AW.BAY_FREE.includes(j.status) && AW.bayInUse(jb.value, j.id); if (busy) { jb.value = j.bay; return AW.toast(busy + '. Choose another bay.'); } j.bay = jb.value; save(); };
      const jt = root.querySelector('[data-jtech]'); if (jt) jt.onchange = () => { j.tech = jt.value; save(); };
      const jk = root.querySelector('[data-jkm]'); if (jk) jk.onchange = () => { j.km = Math.max(0, Number(jk.value) || 0) || null; save(); AW.toast('Kilometres saved'); };
      if (AW.svcJobBind) AW.svcJobBind(root, j, save);
      root.querySelectorAll('[data-ins]').forEach((b) => (b.onclick = () => { j.inspection = j.inspection || { items: {} }; j.inspection.items = j.inspection.items || {}; j.inspection.items[AW.insKey(b.dataset.ins)] = b.dataset.v; delete j.inspection.items[b.dataset.ins]; if (j.status === 'Checked in') j.status = 'Inspection'; save(); }));
      const nt = root.querySelector('[data-insnote]'); if (nt) nt.onchange = () => { j.inspection = j.inspection || { items: {} }; j.inspection.notes = nt.value; save(); };
      on('[data-photo]', () => AW.photoInput((url) => { j.inspection = j.inspection || { items: {} }; j.inspection.photos = (j.inspection.photos || []).concat(url).slice(-8); save(); AW.toast('Photo added. The customer sees it in their portal.'); }));
      root.querySelectorAll('[data-view]').forEach((b) => (b.onclick = () => AW.viewPhoto(j.inspection.photos[Number(b.dataset.view)])));
      on('[data-addsvc]', () => addLineModal(j, 'service'));
      on('[data-addpart]', () => addLineModal(j, 'part'));
      root.querySelectorAll('[data-qty]').forEach((el) => (el.onchange = () => { j.lines[Number(el.dataset.qty)].qty = Math.max(1, Number(el.value) || 1); save(); }));
      root.querySelectorAll('[data-rm]').forEach((b) => (b.onclick = () => { j.lines.splice(Number(b.dataset.rm), 1); save(); }));
      root.querySelectorAll('[data-appr]').forEach((b) => (b.onclick = () => { const l = j.lines[Number(b.dataset.appr)]; l.approved = l.approved === true ? false : l.approved === false ? null : true; save(); }));
      on('[data-sendest]', () => { j.lines.forEach((l) => { if (l.approved !== false) l.approved = null; }); if (j.timer && j.timer.run) j.timer = { acc: AW.jobElapsed(j), run: false }; j.status = 'Waiting approval'; save(); AW.toast('Estimate sent. The customer approves line by line in the portal.'); });
      on('[data-approveall]', () => { j.lines.forEach((l) => { if (l.approved == null) l.approved = true; }); j.status = 'Working'; save(); });
      on('[data-mkinv]', async () => { const inv = await AW.invoiceFromJob(j); AW.go('#/invoice/' + inv.id); });
      if (AW.jobMsgBind) AW.jobMsgBind(root, j);
      on('[data-release]', async () => { if (AW.svcReleaseBlocked && AW.svcReleaseBlocked(j)) return; const inv = AW.get('invoices', j.invoiceId); if (inv && AW.invDue(inv) > 0 && !(await AW.confirm('The bill is not fully paid', `${tzs(AW.invDue(inv))} is still due. Release the car anyway?`, 'Release anyway'))) return; if (j.timer && j.timer.run) j.timer = { acc: AW.jobElapsed(j), run: false }; j.status = 'Released'; j.releasedAt = Date.now(); if (AW.svcStamp) AW.svcStamp(j); save(); AW.toast('Car released'); });
    }
  });
  AW.viewPhoto = (src) => { const m = AW.modal(`<div class="zoomwrap"><img src="${src}" alt="" data-z style="transform:scale(1)"></div><div class="row" style="justify-content:center;margin-top:12px"><button class="btn line icon" data-zo aria-label="Zoom out">−</button><button class="btn line icon" data-zi aria-label="Zoom in">${icon('plus', 16)}</button><button class="btn dark" data-close>Close</button></div>`, { wide: true, nofocus: true }); let z = 1; const im = m.querySelector('[data-z]'); m.querySelector('[data-zi]').onclick = () => { z = Math.min(4, z + 0.5); im.style.transform = `scale(${z})`; }; m.querySelector('[data-zo]').onclick = () => { z = Math.max(1, z - 0.5); im.style.transform = `scale(${z})`; }; };

  /* make invoice from job: approved lines only, stock taken for parts */
  AW.invoiceFromJob = async (j) => {
    const lines = (j.lines || []).filter((l) => l.approved !== false).map((l) => { const pp = l.kind === 'part' ? AW.part(l.ref) || {} : null; const o = { kind: l.kind, ref: l.ref, name: l.name, qty: l.qty || 1, price: l.price || 0, cost: pp ? (pp.cost || l.cost || 0) : 0 }; if (pp) o.shopPrice = l.shopPrice != null ? l.shopPrice : Math.min(o.price, pp.price || o.price); return o; });
    const sub = sum(lines, (l) => l.price * l.qty), vat = AW.vatOf(sub);
    const inv = await AW.put('invoices', { no: AW.nextNo('invoices', 'INV-'), kind: 'workshop', custId: j.custId || '', name: j.name || 'Walk-in', phone: j.phone || '', plate: j.plate || '', vehicle: j.vehicle || '', lines, subtotal: sub, vat, total: sub + vat, cost: sum(lines, (l) => l.cost * l.qty), payments: [], at: Date.now(), jobId: j.id, by: AW.me.id, fundiId: j.fundiId || '', fundiCode: j.fundiCode || '', attrib: j.fundiId ? 'workshop' : '' });
    for (const l of lines) if (l.kind === 'part') await AW.takeStock(l.ref, l.qty);
    j.invoiceId = inv.id; if (!['Ready', 'Released'].includes(j.status)) { if (j.timer && j.timer.run) j.timer = { acc: AW.jobElapsed(j), run: false }; j.status = 'Ready'; }
    await AW.put('jobs', j); return inv;
  };

  /* =================== WORKSHOP BOARD =================== */
  AW.page('board', {
    title: 'Workshop board', icon: 'board', perm: 'board',
    render: () => {
      const jobs = myJobs().filter((j) => j.status !== 'Released');
      const cols = ['Checked in', 'Inspection', 'Estimate', 'Waiting approval', 'Working', 'Waiting parts', 'Quality check', 'Ready'];
      return AW.top('Workshop board', 'Live: every bay with its car, technician and countdown. Waiting for parts pauses the timer.') +
        `<div class="grid g4" data-bays style="margin-bottom:18px">${AW.bays().map((b, i) => { const j = jobs.find((x) => x.bay === b.id && ['Working', 'Waiting parts', 'Quality check', 'Inspection', 'Checked in', 'Estimate', 'Waiting approval'].includes(x.status)); const p = j ? AW.jobProgress(j) : null; return `<${j ? `a href="#/job/${j.id}"` : 'div'} class="card baycard ${['ink', 'gold', 'champ', 'cream'][i % 4]} lift"><div class="row"><b style="font:600 11px Inter;letter-spacing:1.4px;opacity:.75" class="grow">${esc(b.name.toUpperCase())}</b>${j ? AW.statusBadge(j.status) : '<span class="badge line">Free</span>'}</div>${j ? `<div class="row" style="margin-top:12px;align-items:flex-end"><div class="grow"><div class="num" style="font-size:20px;font-weight:700">${esc(j.plate)}</div><div class="tiny ell" style="opacity:.75">${esc(j.vehicle)} · ${esc(AW.staffName(j.tech))}</div><div class="tiny ell" style="opacity:.75">${esc((j.lines || []).filter((l) => l.kind === 'service').map((l) => l.name).join(', '))}</div></div><div class="ring" data-pct="${j.id}" data-ring="1" style="--p:${p.pct}"><div><b class="num" data-pct="${j.id}">${p.pct}%</b></div></div></div><div class="row tiny" style="margin-top:10px"><span class="grow" style="opacity:.75">${j.timer && j.timer.run ? 'Time left' : 'Paused'}</span><b class="num" style="font-size:16px" ${j.timer && j.timer.run ? `data-left="${j.id}"` : ''}>${AW.clock(p.left / 1000)}</b></div>` : `<div style="margin-top:22px;opacity:.6" class="tiny">No car in this bay.</div>`}</${j ? 'a' : 'div'}>`; }).join('')}</div>
        ${(() => { const w = jobs.filter((j) => !j.bay && !AW.BAY_FREE.includes(j.status)); return w.length ? `<div class="card cream" style="margin-bottom:18px"><div class="row" style="margin-bottom:8px"><b class="grow">Waiting for a bay</b><span class="badge warn">${w.length}</span></div><div class="row wrap" style="gap:8px">${w.map((j) => `<a class="btn line sm" href="#/job/${j.id}">${esc(j.plate || j.no)}</a>`).join('')}</div><div class="tiny muted" style="margin-top:8px">Open the job card and choose a bay when one is free.</div></div>` : ''; })()}
        <div class="kanban">${cols.map((c) => { const js = jobs.filter((j) => j.status === c); return `<div class="kcol"><div class="row" style="margin-bottom:10px"><b class="grow tiny" style="letter-spacing:1px;font-size:11px">${c.toUpperCase()}</b><span class="badge line">${js.length}</span></div>${js.map((j) => `<a class="kcard" href="#/job/${j.id}"><b class="num">${esc(j.plate)}</b><div class="tiny muted ell">${esc(j.vehicle)}</div><div class="tiny ell" style="margin-top:4px">${esc(AW.staffName(j.tech))} · ${esc(AW.bayName(j.bay))}</div></a>`).join('') || '<div class="tiny muted" style="padding:6px 2px">Empty</div>'}</div>`; }).join('')}</div>`;
    }
  });

  /* =================== INSPECTIONS + ESTIMATES (job lists by stage) =================== */
  const stageList = (title, sub, statuses, extra) => {
    const js = myJobs().filter((j) => statuses.includes(j.status)).sort(by('createdAt', 'desc'));
    const done = myJobs().filter((j) => !statuses.includes(j.status) && extra.doneTest(j)).sort(by('createdAt', 'desc')).slice(0, 12);
    return AW.top(title, sub) + `<div class="card"><h2>To do <span class="badge gold">${js.length}</span></h2>${js.length ? `<div class="tw"><table class="t"><thead><tr><th>Car</th><th>Customer</th><th>${extra.col}</th><th>Status</th><th></th></tr></thead><tbody>${js.map((j) => `<tr class="click" onclick="location.hash='#/job/${j.id}'"><td><b>${esc(j.plate)}</b><div class="tiny muted">${esc(j.vehicle)}</div></td><td>${esc(j.name)}</td><td>${extra.cell(j)}</td><td>${AW.statusBadge(j.status)}</td><td>${icon('next', 16)}</td></tr>`).join('')}</tbody></table></div>` : AW.empty('Nothing to do here')}</div>
      <div class="card cream" style="margin-top:16px"><h2>Done recently</h2>${done.length ? `<div class="list">${done.map((j) => `<a class="li" href="#/job/${j.id}" style="color:inherit;text-decoration:none"><b class="num" style="width:110px">${esc(j.plate)}</b><span class="grow tiny">${esc(j.name)} · ${extra.cell(j)}</span>${AW.statusBadge(j.status)}</a>`).join('')}</div>` : AW.empty('Nothing yet')}</div>`;
  };
  AW.page('inspections', { title: 'Inspections', icon: 'ins', perm: 'inspect', render: () => stageList('Inspections', 'Every car gets an inspection before an estimate. Photos show in the customer portal.', ['Checked in', 'Inspection'], { col: 'Checked items', cell: (j) => { const it = (j.inspection || {}).items || {}; const n = Object.keys(it).length, u = Object.values(it).filter((v) => v !== 'OK').length; return `${n} of ${INSPECT.length}${u ? ` · <b style="color:var(--bronze)">${u} need work</b>` : ''}`; }, doneTest: (j) => Object.keys((j.inspection || {}).items || {}).length > 0 }) });
  AW.page('estimates', { title: 'Estimates', icon: 'est', perm: 'estimates', render: () => stageList('Estimates', 'Prices for the work. The customer approves or declines each line in the portal.', ['Estimate', 'Waiting approval'], { col: 'Estimate', cell: (j) => `<b class="num">${tzs(sum((j.lines || []).filter((l) => l.approved !== false), (l) => l.price * (l.qty || 1)))}</b> · ${(j.lines || []).filter((l) => l.approved === true).length}/${(j.lines || []).length} approved`, doneTest: (j) => (j.lines || []).length > 0 }) });

  /* =================== INVOICES =================== */
  AW.page('invoices', {
    title: 'Invoices', icon: 'inv', perm: 'invoices_view', also: ['invoice'],
    render: () => {
      const s = ui('inv', { f: 'All', q: '' });
      let list = AW.all('invoices');
      if (s.f === 'Workshop') list = list.filter((i) => i.kind === 'workshop'); if (s.f === 'Parts shop') list = list.filter((i) => i.kind === 'parts'); if (s.f === 'Not paid') list = list.filter((i) => AW.invDue(i) > 0);
      if (s.q) { const q = s.q.toLowerCase(); list = list.filter((i) => (i.no + ' ' + i.name + ' ' + i.plate).toLowerCase().includes(q)); }
      list.sort(by('at', 'desc'));
      const due = sum(AW.all('invoices'), AW.invDue);
      return AW.top('Invoices', `A4 bills for the workshop and the parts shop.${due ? ` <b style="color:var(--bronze)">${tzs(due)} not paid yet.</b>` : ''}`) +
        `<div class="row wrap" style="margin-bottom:12px">${AW.searchBox('iq', 'Search invoice number, customer or plate', s.q)}<div class="seg">${['All', 'Workshop', 'Parts shop', 'Not paid'].map((f) => `<button class="${s.f === f ? 'on' : ''}" data-f="${f}">${f}</button>`).join('')}</div></div>
        <div class="card">${list.length ? `<div class="tw"><table class="t"><thead><tr><th>Invoice</th><th>Date</th><th>Customer</th><th>From</th><th class="r">Total</th><th>Payment</th></tr></thead><tbody>${list.slice(0, 150).map((i) => { const d = AW.invDue(i); return `<tr class="click" onclick="location.hash='#/invoice/${i.id}'"><td><b>${esc(i.no)}</b></td><td class="tiny">${AW.fmtDate(i.at)}</td><td>${esc(i.name || '')}<div class="tiny muted">${esc(i.plate || '')}</div></td><td><span class="badge ${i.kind === 'workshop' ? 'ink' : 'gold'}">${i.kind === 'workshop' ? 'Workshop' : 'Parts shop'}</span></td><td class="r num"><b>${num(i.total)}</b></td><td>${AW.statusBadge(d <= 0 ? 'Paid' : AW.invPaid(i) > 0 ? 'Part paid' : 'Unpaid')}</td></tr>`; }).join('')}</tbody></table></div>` : AW.empty('No invoices', 'Invoices are made from job cards and parts sales.')}</div>`;
    },
    after: (root) => {
      const s = ui('inv');
      root.querySelectorAll('[data-f]').forEach((b) => (b.onclick = () => { s.f = b.dataset.f; AW.render(); }));
      const q = root.querySelector('#iq'); if (q) q.oninput = () => { s.q = q.value; clearTimeout(s.t); s.t = setTimeout(() => { AW.render(); const n = document.querySelector('#iq'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 250); };
    }
  });
  AW.payModal = (inv) => {
    const st = AW.set(); const due = AW.invDue(inv);
    AW.modal(AW.mhead('Take payment', `${inv.no} · ${tzs(due)} due`) + `<div class="row wrap" style="gap:6px;margin-bottom:14px" data-methods>${st.payMethods.map((m, i) => `<button class="chip ${i === 0 ? 'on' : ''}" data-m="${esc(m)}">${esc(m)}</button>`).join('')}</div>${AW.field('Amount (TZS)', 'amount', due, 'type="number" min="1" inputmode="numeric"')}<div style="margin-top:10px">${AW.field('Reference (optional)', 'ref', '', 'placeholder="M-Pesa code, card slip, bank ref"')}</div><div class="row" style="justify-content:flex-end;margin-top:18px"><button class="btn line" data-close>Cancel</button><button class="btn dark" data-paysave>Save payment</button></div>`, { bind: (m) => {
      let method = st.payMethods[0];
      m.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => { method = b.dataset.m; m.querySelectorAll('[data-m]').forEach((x) => x.classList.toggle('on', x === b)); }));
      m.querySelector('[data-paysave]').onclick = async () => { const o = AW.formData(m); let a = Number(o.amount) || 0; if (a <= 0) return AW.toast('Enter the amount'); const due = AW.invDue(inv); if (due <= 0) { AW.closeModal(); return AW.toast('This invoice is already fully paid'); } let change = 0; if (a > due) { if (!/cash/i.test(method)) return AW.toast(`Only ${tzs(due)} is due. Enter ${num(due)} or less.`); change = a - due; a = due; } inv.payments = (inv.payments || []).concat({ method, amount: a, ref: o.ref, at: Date.now(), by: AW.me.id }); await AW.put('invoices', inv); AW.closeModal(); AW.toast(change ? `${tzs(a)} received by ${method}. Give change ${tzs(change)}.` : `${tzs(a)} received by ${method}`); };
    } });
  };
  AW.page('invoice', {
    title: 'Invoice', icon: 'inv', perm: 'invoices_view', nav: false,
    render: (r) => {
      const i = AW.get('invoices', r.arg); if (!i) return AW.top('Invoice') + AW.empty('Invoice not found');
      const st = AW.set(), paid = AW.invPaid(i), due = AW.invDue(i);
      const wa = `https://wa.me/${String(i.phone || (AW.get('customers', i.custId) || {}).phone || '').replace(/\D/g, '')}?text=${encodeURIComponent(`${st.bizName} invoice ${i.no}: ${tzs(i.total)}. ${due ? 'Amount due ' + tzs(due) + '.' : 'Paid in full. Thank you!'}`)}`;
      return AW.top(i.no, `${i.kind === 'workshop' ? 'Workshop' : 'Parts shop'} · ${AW.fmtDate(i.at)}`, `<a class="btn line" href="#/invoices">${icon('back', 16)} Invoices</a><button class="btn line" data-dl>${icon('print', 16)} Download A4 to print</button><a class="btn line" href="${wa}" target="_blank" rel="noopener">${icon('send', 16)} WhatsApp</a>${due > 0 && !i.void && AW.can('payments') ? `<button class="btn gold" data-pay>${icon('money', 16)} Take payment</button>` : ''}`) +
        (i.void ? `<div class="card" style="margin-bottom:16px;border:1px solid var(--bronze)"><b>This invoice was cancelled</b><div class="tiny muted">${esc(i.voidReason || '')}${i.voidAt ? ' · ' + AW.fmtDate(i.voidAt) : ''}. It is not counted in sales.</div></div>` : '') + `<div class="a4 card"><div class="row" style="align-items:flex-start;margin-bottom:26px"><img src="logo.png" alt="" style="width:64px;height:64px;border-radius:50%"><div class="grow" style="margin-left:6px"><div style="font:italic 700 20px 'Chakra Petch';letter-spacing:.5px">${esc(st.bizName.toUpperCase())}</div><div class="tiny muted">Service and spare parts · ${esc(st.address || '')}</div><div class="tiny muted">${esc([st.phone, st.email].filter(Boolean).join(' · '))}${st.tin ? ' · TIN ' + esc(st.tin) : ''}</div></div><div style="text-align:right"><div class="serif" style="font-size:28px">Invoice</div><div class="num"><b>${esc(i.no)}</b></div><div class="tiny muted">${AW.fmtDate(i.at)}</div></div></div>
          <div class="grid" style="grid-template-columns:1fr 1fr;gap:14px;margin-bottom:20px"><div class="mini"><div class="tiny muted">BILL TO</div><b>${esc(i.name || 'Walk-in')}</b><div class="tiny">${esc(i.phone || (AW.get('customers', i.custId) || {}).phone || '')}</div></div><div class="mini"><div class="tiny muted">${i.plate ? 'VEHICLE' : 'SALE'}</div><b>${esc(i.plate || 'Parts counter')}</b><div class="tiny">${esc(i.vehicle || '')}</div></div></div>
          <table class="t"><thead><tr><th>#</th><th>Description</th><th class="r">Qty</th><th class="r">Unit price</th><th class="r">Amount</th></tr></thead><tbody>${i.lines.map((l, k) => `<tr><td class="muted">${k + 1}</td><td>${esc(l.name)} <span class="tiny muted">${l.kind === 'service' ? '(service)' : '(part)'}</span></td><td class="r num">${l.qty}</td><td class="r num">${num(l.price)}</td><td class="r num">${num(l.price * l.qty)}</td></tr>`).join('')}</tbody></table>
          <div class="row" style="justify-content:flex-end;margin-top:16px"><div style="min-width:260px" class="col"><div class="row"><span class="grow muted">Subtotal</span><span class="num">${tzs(i.subtotal)}</span></div>${i.vat ? `<div class="row"><span class="grow muted">VAT</span><span class="num">${tzs(i.vat)}</span></div>` : ''}<div class="row" style="border-top:1.5px solid var(--ink);padding-top:8px"><b class="grow">Total</b><b class="num" style="font-size:20px">${tzs(i.total)}</b></div><div class="row"><span class="grow muted">Paid</span><span class="num">${tzs(paid)}</span></div><div class="row"><b class="grow">${due > 0 ? 'Amount due' : 'Balance'}</b><b class="num" style="color:${due > 0 ? 'var(--bronze)' : 'inherit'}">${tzs(due)}</b></div></div></div>
          ${(i.payments || []).length ? `<div style="margin-top:20px"><div class="tiny muted" style="font-weight:600;letter-spacing:1px;margin-bottom:6px">PAYMENTS</div>${i.payments.map((p) => `<div class="row tiny" style="padding:4px 0"><span class="grow">${AW.fmtDate(p.at)} ${AW.fmtTime(p.at)} · ${esc(p.method)}${p.ref ? ' · ' + esc(p.ref) : ''}</span><b class="num">${tzs(p.amount)}</b></div>`).join('')}</div>` : ''}
          <div class="tiny muted" style="margin-top:28px;text-align:center">Thank you for choosing ${esc(st.bizName)}. Payments: ${esc(st.payMethods.join(', '))}.</div></div>`;
    },
    after: (root, r) => {
      const b = root.querySelector('[data-pay]'); if (b) b.onclick = () => AW.payModal(AW.get('invoices', r.arg));
      const d = root.querySelector('[data-dl]'); if (d) d.onclick = async () => {
        const i = AW.get('invoices', r.arg); const a4 = root.querySelector('.a4').cloneNode(true); const logo = a4.querySelector('img');
        try { const c = document.createElement('canvas'); const im = root.querySelector('.a4 img'); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext('2d').drawImage(im, 0, 0); logo.src = c.toDataURL('image/png'); } catch (e) {}
        const css = [...document.querySelectorAll('style')].map((x) => x.textContent).join('\n');
        const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(i.no)}</title><link href="https://fonts.googleapis.com/css2?family=Chakra+Petch:ital,wght@1,700&family=Fraunces:opsz,wght@9..144,500&family=Saira:wght@600;700&family=Inter:wght@400;600;700&display=swap" rel="stylesheet"><style>${css}\nbody{background:#fff}@page{size:A4;margin:14mm}.a4{box-shadow:none;max-width:none;padding:0}</style></head><body onload="setTimeout(function(){window.print()},400)">${a4.outerHTML}</body></html>`;
        const dl = window.claude && window.claude.use ? await window.claude.use('downloads') : null;
        if (!dl) return AW.toast('Downloading is not available here');
        try { await dl.save({ filename: i.no + '.html', data: html }); AW.toast('Saved. Open the file to print it on A4.'); } catch (e) { if (e && e.code !== 'cancelled' && e.code !== 'declined') AW.toast('Could not save the file'); }
      };
    }
  });

  /* =================== SERVICES (with bays) =================== */
  const serviceModal = (s) => {
    const isNew = !s; s = s ? AW.clone(s) : { name: '', cat: AW.serviceCats()[0], price: 0, minutes: 30, bays: 'all', online: true, machine: '', parts: [] };
    const st = { newCat: false, partQ: '' };
    const draw = () => {
      const cats = AW.serviceCats(); const bays = AW.bays(); const specific = Array.isArray(s.bays);
      const types = st.partQ ? AW.allTypes().filter((x) => x.t.toLowerCase().includes(st.partQ.toLowerCase())).slice(0, 8) : [];
      return AW.mhead(isNew ? 'Add a service' : 'Edit service', isNew ? 'It appears in job cards, bookings and the customer portal.' : '') +
        `<div class="col" data-sf>${AW.field('Service name', 'name', s.name, 'placeholder="e.g. Brake caliper service"')}
        <div class="grid" style="grid-template-columns:1fr 1fr;gap:10px">${AW.field('Price (TZS)', 'price', s.price, 'type="number" min="0" inputmode="numeric"')}${AW.field('Time it takes (minutes)', 'minutes', s.minutes, 'type="number" min="5" step="5"')}</div>
        <div class="row tiny" style="gap:6px;flex-wrap:wrap">${[15, 30, 45, 60, 90, 120, 180, 240].map((m) => `<button class="chip ${Number(s.minutes) === m ? 'on' : ''}" data-min="${m}">${AW.fmtMin(m)}</button>`).join('')}</div>
        ${st.newCat ? AW.field('New category', 'cat', '', 'placeholder="e.g. Hybrid"') : `<label class="field"><span>Category</span><select class="in" name="cat">${cats.map((c) => `<option ${c === s.cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>`}<button class="btn ghost sm" style="align-self:flex-start;margin-top:-4px" data-newcat>${st.newCat ? 'Choose an existing category' : '+ New category'}</button>
        <div class="field"><span>Machine needed</span></div><div class="row wrap" style="gap:6px">${[''].concat(AW.machines(), s.machine && !AW.machines().includes(s.machine) ? [s.machine] : []).map((m) => `<button class="chip ${s.machine === m ? 'on' : ''}" data-mach="${esc(m)}">${m || 'None'}</button>`).join('')}</div>
        <div class="field" style="margin-top:6px"><span>Which bays can do it</span></div>
        <div class="seg"><button class="${!specific ? 'on' : ''}" data-baymode="all">Enter in all bays</button><button class="${specific ? 'on' : ''}" data-baymode="some">Enter in specific bays</button></div>
        ${specific ? `<div class="row wrap" style="gap:6px">${bays.map((b) => `<button class="chip ${s.bays.includes(b.id) ? 'on' : ''}" data-bay="${b.id}">${icon(s.bays.includes(b.id) ? 'check' : 'plus', 13)} ${esc(b.name)}</button>`).join('')}</div><div class="tiny muted">Bookings and job cards for this service are put into these bays automatically.</div>` : `<div class="tiny muted">Any free bay can take this service.</div>`}
        <div class="field" style="margin-top:6px"><span>Parts this service needs (customers see if they are in stock for their car)</span></div>
        <div class="row wrap" style="gap:6px">${(s.parts || []).map((t, i) => `<span class="chip on">${esc(t)} <button class="btn ghost sm icon" style="width:20px;min-height:20px;color:var(--gold)" data-rmp="${i}" aria-label="Remove">${icon('x', 12)}</button></span>`).join('') || '<span class="tiny muted">None</span>'}</div>
        <label class="search" style="flex:none">${icon('search', 16)}<input class="in" id="ptq" placeholder="Add a part type, e.g. Oil filter" value="${esc(st.partQ)}"></label>
        ${types.length ? `<div class="row wrap" style="gap:6px">${types.map((x) => `<button class="chip" data-addp="${esc(x.t)}">${icon('plus', 12)} ${esc(x.t)}</button>`).join('')}</div>` : ''}
        <div class="row" style="margin-top:6px"><button class="toggle ${s.online ? 'on' : ''}" data-online aria-label="Show in online booking"></button><span>Customers can book it online</span></div></div>
        <div class="row" style="justify-content:flex-end;margin-top:20px">${!isNew ? `<button class="btn ghost" data-hide style="margin-right:auto">${icon('trash', 15)} Remove service</button>` : ''}<button class="btn line" data-close>Cancel</button><button class="btn dark" data-ssave>${isNew ? 'Add service' : 'Save changes'}</button></div>`;
    };
    const m = AW.modal('<div data-sm></div>', { nofocus: !isNew }); const box = m.querySelector('[data-sm]');
    const keep = () => { const f = box.querySelector('[data-sf]'); if (!f) return; const o = AW.formData(f); s.name = o.name; s.price = Number(o.price) || 0; s.minutes = Number(o.minutes) || 30; if (o.cat !== undefined) s.cat = o.cat; };
    const paint = (focus) => {
      box.innerHTML = draw();
      box.querySelectorAll('[data-min]').forEach((b) => (b.onclick = () => { keep(); s.minutes = Number(b.dataset.min); paint(); }));
      box.querySelector('[data-newcat]').onclick = () => { keep(); st.newCat = !st.newCat; if (!st.newCat) s.cat = AW.serviceCats()[0]; paint('[name=cat]'); };
      box.querySelectorAll('[data-mach]').forEach((b) => (b.onclick = () => { keep(); s.machine = b.dataset.mach; paint(); }));
      box.querySelectorAll('[data-baymode]').forEach((b) => (b.onclick = () => { keep(); s.bays = b.dataset.baymode === 'all' ? 'all' : (Array.isArray(s.bays) ? s.bays : []); paint(); }));
      box.querySelectorAll('[data-bay]').forEach((b) => (b.onclick = () => { keep(); const id = b.dataset.bay; s.bays = s.bays.includes(id) ? s.bays.filter((x) => x !== id) : s.bays.concat(id); paint(); }));
      box.querySelectorAll('[data-rmp]').forEach((b) => (b.onclick = () => { keep(); s.parts.splice(Number(b.dataset.rmp), 1); paint(); }));
      box.querySelectorAll('[data-addp]').forEach((b) => (b.onclick = () => { keep(); s.parts = (s.parts || []).filter((t) => t !== b.dataset.addp).concat(b.dataset.addp); st.partQ = ''; paint(); }));
      const pq = box.querySelector('#ptq'); pq.oninput = () => { keep(); st.partQ = pq.value; paint('#ptq'); };
      box.querySelector('[data-online]').onclick = () => { keep(); s.online = !s.online; paint(); };
      const hd = box.querySelector('[data-hide]'); if (hd) hd.onclick = async () => { if (await AW.confirm('Remove this service?', 'It will no longer appear in job cards, bookings or the portal. Old invoices keep it.', 'Remove')) { await AW.saveService(Object.assign({}, s, { hidden: true })); AW.toast('Service removed'); } };
      box.querySelector('[data-ssave]').onclick = async () => {
        keep(); if (!s.name.trim()) return AW.toast('Enter the service name'); if (!String(s.cat || '').trim()) return AW.toast('Choose or type a category');
        if (Array.isArray(s.bays) && !s.bays.length) return AW.toast('Tap at least one bay, or choose all bays');
        if (isNew) { s.addedByYou = true; s.createdAt = Date.now(); }
        await AW.saveService(s); AW.closeModal(); AW.toast(isNew ? 'Service added' : 'Service saved');
      };
      if (focus) { const f = box.querySelector(focus); if (f) { f.focus(); f.setSelectionRange && f.setSelectionRange(f.value.length, f.value.length); } }
    };
    paint(isNew ? '[name=name]' : null);
  };
  AW.page('services', {
    title: 'Services', icon: 'wrench', perm: 'services_view',
    render: () => {
      const s = ui('svc', { cat: 'All', q: '' }); const edit = AW.can('services_edit');
      let list = AW.services(); const cats = AW.serviceCats();
      if (s.cat !== 'All') list = list.filter((x) => x.cat === s.cat);
      if (s.q) list = list.filter((x) => (x.name + ' ' + x.cat).toLowerCase().includes(s.q.toLowerCase()));
      const groups = (s.cat === 'All' ? cats : [s.cat]).map((c) => [c, list.filter((x) => x.cat === c)]).filter((g) => g[1].length);
      return AW.top('Services', `${AW.services().length} services with fixed prices. Each service goes into all bays or the bays you choose.`, edit ? `<button class="btn gold" data-add>${icon('plus', 16)} Add a service</button>` : '') +
        `<div class="row wrap" style="margin-bottom:12px">${AW.searchBox('sq', 'Search services', s.q)}</div><div class="row wrap" style="gap:6px;margin-bottom:16px">${['All'].concat(cats).map((c) => `<button class="chip ${s.cat === c ? 'on' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}</div>` +
        (groups.length ? groups.map(([c, xs]) => `<div class="card" style="margin-bottom:14px"><div class="row" style="margin-bottom:6px"><h2 style="margin:0" class="grow serif" >${esc(c)}</h2><span class="tiny muted">${xs.length} services</span></div><div class="tw"><table class="t"><thead><tr><th>Service</th><th>Time</th><th>Machine</th><th>Bays</th><th>Online</th><th class="r">Price</th>${edit ? '<th></th>' : ''}</tr></thead><tbody>${xs.map((x) => `<tr class="${edit ? 'click' : ''}" ${edit ? `data-edit="${x.id}"` : ''}><td><b style="font-weight:600">${esc(x.name)}</b>${x.addedByYou ? ' <span class="badge gold">Added by you</span>' : ''}${(x.parts || []).length ? `<div class="tiny muted ell" style="max-width:320px">Parts: ${esc(x.parts.join(', '))}</div>` : ''}</td><td class="tiny">${AW.fmtMin(x.minutes)}</td><td class="tiny">${esc(x.machine || '—')}</td><td>${Array.isArray(x.bays) ? x.bays.map((b) => `<span class="badge ink" style="margin:1px">${esc(AW.bayName(b))}</span>`).join('') : '<span class="badge line">All bays</span>'}</td><td>${x.online ? '<span class="badge">Yes</span>' : '<span class="badge line">No</span>'}</td><td class="r num"><b>${x.price ? num(x.price) : 'Free'}</b></td>${edit ? `<td>${icon('edit', 15)}</td>` : ''}</tr>`).join('')}</tbody></table></div></div>`).join('') : AW.empty('No services found'));
    },
    after: (root) => {
      const s = ui('svc');
      root.querySelectorAll('[data-cat]').forEach((b) => (b.onclick = () => { s.cat = b.dataset.cat; AW.render(); }));
      const q = root.querySelector('#sq'); if (q) q.oninput = () => { s.q = q.value; clearTimeout(s.t); s.t = setTimeout(() => { AW.render(); const n = document.querySelector('#sq'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 250); };
      const a = root.querySelector('[data-add]'); if (a) a.onclick = () => serviceModal(null);
      root.querySelectorAll('[data-edit]').forEach((b) => (b.onclick = () => serviceModal(AW.service(b.dataset.edit))));
    }
  });
})();
