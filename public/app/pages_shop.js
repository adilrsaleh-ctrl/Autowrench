/* AutoWrench parts shop counter: sell, hold, quotes, special orders, lost sales, returns, cash drawers, shop reports, dashboard details */
(function () {
  'use strict';
  const AW = window.AW, { esc, icon, tzs, num, sum, by } = AW;
  const ui = (k, d) => (AW.ui[k] = AW.ui[k] || d);
  const refocus = (sel) => { const n = document.querySelector(sel); if (n) { n.focus(); n.setSelectionRange && n.setSelectionRange(n.value.length, n.value.length); } };
  const liveSearch = (root, sel, s, key) => { const q = root.querySelector(sel); if (q) q.oninput = () => { s[key || 'q'] = q.value; clearTimeout(s.t); s.t = setTimeout(() => { AW.render(); refocus(sel); }, 220); }; };
  const thumb = (p) => p && p.photo ? `<img src="${p.photo}" alt="" class="thumb" data-zoom="${p.id}">` : `<span class="thumb ph">${icon('camera', 15)}</span>`;
  const stockTxt = (p) => p.qty > 0 ? `<span class="badge ${p.alertOn && p.qty <= p.alert ? 'warn' : ''}">${p.qty} in stock</span>` : `<span class="badge line">Not in stock</span>`;
  const bindZoom = (root) => root.querySelectorAll('[data-zoom]').forEach((im) => (im.onclick = (e) => { e.stopPropagation(); AW.viewPhoto(AW.part(im.dataset.zoom).photo); }));
  const seg = (cur, opts, attr) => `<div class="seg">${opts.map(([k, t]) => `<button class="${cur === k ? 'on' : ''}" data-${attr}="${k}">${t}</button>`).join('')}</div>`;
  const PERIODS = [['day', 'Today'], ['week', 'This week'], ['month', 'This month'], ['year', 'This year']];
  const pname = (p) => (PERIODS.find((x) => x[0] === p) || ['', 'Today'])[1];

  /* =================== quick registration at the counter =================== */
  AW.quickCustomer = (onSave, preset) => {
    AW.modal(AW.mhead('Register walk-in customer', 'Only name and phone. Cars can be added later.') + `<div class="grid" style="grid-template-columns:1fr 1fr;gap:10px" data-qc>${AW.field('Full name', 'name', (preset && preset.name) || '')}${AW.phoneField('Phone (required)', 'phone', (preset && preset.phone) || '')}</div><div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn line" data-close>Cancel</button><button class="btn dark" data-qs>Register</button></div>`, { bind: (m) => {
      m.querySelector('[data-qs]').onclick = async () => {
        const o = AW.formData(m.querySelector('[data-qc]')); if (!o.name.trim()) return AW.toast('Enter the name'); if (!AW.phoneOk(o.phone)) return AW.toast('Enter the 9-digit phone number after +255');
        const ex = AW.all('customers').find((c) => AW.phoneKey(c.phone) === AW.phoneKey(o.phone));
        if (ex) { AW.closeModal(); AW.toast(`Already registered: ${ex.name}`); return onSave && onSave(ex); }
        const c = await AW.put('customers', { name: o.name.trim(), phone: AW.fullPhone(o.phone), email: '', cars: [], type: 'retail', code: Math.random().toString(36).slice(2, 8).toUpperCase(), createdAt: Date.now(), by: AW.me.id });
        AW.closeModal(); AW.toast('Customer registered'); if (onSave) onSave(c);
      };
    } });
  };
  AW.fundiPinOk = (f) => new Promise((res) => {
    const m = AW.modal(AW.mhead('Fundi confirms with PIN', `${f.name} · ${f.code}`) + `<p class="tiny muted" style="margin-top:0">The fundi types their own 4-digit PIN to confirm this purchase is theirs.</p>${AW.field('Fundi PIN', 'pin', '', 'type="password" inputmode="numeric" maxlength="4" autocomplete="off"')}<div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn line" data-close>Cancel</button><button class="btn dark" data-ok>Confirm</button></div>`);
    const done = (v) => { AW.closeModal(); res(v); };
    m.querySelector('[data-ok]').onclick = async () => { const v = m.querySelector('[name=pin]').value; if (AW.srv ? (await AW.srv.checkPin(v, '', 'fundi', f.id)).ok : v === String(f.pin)) done(true); else { AW.toast('Wrong PIN'); m.querySelector('[name=pin]').value = ''; } };
    m.querySelector('[name=pin]').onkeydown = (e) => { if (e.key === 'Enter') m.querySelector('[data-ok]').click(); };
    m.querySelectorAll('[data-close]').forEach((b) => (b.onclick = () => done(false)));
  });

  /* =================== special order + lost sale =================== */
  const lostSale = async (o) => { await AW.put('lost', Object.assign({ at: Date.now(), by: AW.me.id }, o)); AW.toast('Logged as a lost sale. It shows in parts shop reports.'); };
  AW.specialModal = (p, preset) => {
    const st = AW.set(); preset = preset || {};
    AW.modal(AW.mhead('Special order', 'For a part not in stock. Take a deposit and tell the customer when it arrives.') + `<div class="col" data-so>
      <div class="grid" style="grid-template-columns:1.4fr 1fr;gap:10px">${AW.field('Part', 'part', p ? p.type + ' ' + p.number : (preset.q || ''))}${AW.field('Quantity', 'qty', 1, 'type="number" min="1" inputmode="numeric"')}</div>
      <div class="grid" style="grid-template-columns:1fr 1fr;gap:10px">${AW.field('Customer name', 'name', preset.name || '')}${AW.phoneField('Phone', 'phone', preset.phone || '')}</div>
      <div class="grid" style="grid-template-columns:1fr 1fr 1fr;gap:10px">${AW.field('Price each (TZS)', 'price', p && p.price ? p.price : '', 'type="number" min="0" inputmode="numeric"')}${AW.field('Deposit (TZS)', 'deposit', '', 'type="number" min="0" inputmode="numeric"')}${AW.select('Deposit paid by', 'method', st.payMethods, st.payMethods[0])}</div>
      ${AW.field('Expected (date)', 'eta', AW.dayKey(Date.now() + 7 * AW.DAY), 'type="date"')}</div>
      <div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn line" data-close>Cancel</button><button class="btn dark" data-sos>Save special order</button></div>`, { bind: (m) => {
      m.querySelector('[data-sos]').onclick = async () => {
        const o = AW.formData(m.querySelector('[data-so]')); if (!o.part.trim() || !o.name.trim()) return AW.toast('Enter the part and the customer name');
        const dep = Number(o.deposit) || 0;
        const so = await AW.put('specials', { no: AW.nextNo('specials', 'SO-'), partId: p ? p.id : '', part: o.part.trim(), qty: Number(o.qty) || 1, price: Number(o.price) || 0, name: o.name.trim(), phone: AW.fullPhone(o.phone), custId: preset.custId || '', eta: o.eta, status: 'Ordered', deposits: dep > 0 ? [{ method: o.method, amount: dep, at: Date.now(), by: AW.me.id }] : [], at: Date.now(), by: AW.me.id });
        AW.closeModal(); AW.toast(`${so.no} saved${dep ? ' · deposit ' + tzs(dep) : ''}`);
      };
    } });
  };

  /* =================== SELL PARTS (counter) =================== */
  const newCart = () => ({ cart: [], who: 'walk', custId: '', walkId: '', fundiId: '', fundiOk: false, carIdx: 0, plateQ: '', fq: '', q: '', make: '', model: '', variantId: '', forCar: true, pays: [], specialId: '', quoteId: '', reserveIds: [] });
  /* parts customers reserved on the website: kept aside until 'until', paid here when collected */
  const resLive = () => AW.all('reserves').filter((x) => x.status === 'Reserved').sort(by('until'));
  const pos = () => ui('pos', newCart());
  const cartLines = (s) => s.cart.map((l) => Object.assign({}, l, { p: AW.part(l.id) })).filter((l) => l.p);
  const cartTotals = (s) => { const lines = cartLines(s); const sub = sum(lines, (l) => (l.price - (l.disc || 0)) * l.qty); const vat = AW.vatOf(sub); return { lines, sub, vat, total: sub + vat, disc: sum(lines, (l) => (l.disc || 0) * l.qty) }; };
  const buyer = (s) => {
    if (s.who === 'walk' && s.fundiId) { const f = AW.fundi(s.fundiId); return f ? { kind: 'fundi', f, name: f.name, phone: f.phone, custId: f.custId || '' } : null; }
    if (s.who === 'walk' && s.walkId) { const c = AW.get('customers', s.walkId); return c ? { kind: 'cust', c, name: c.name, phone: c.phone, custId: c.id } : null; }
    if (s.who === 'cust' && s.custId) { const c = AW.get('customers', s.custId); return c ? { kind: 'cust', c, name: c.name, phone: c.phone, custId: c.id, car: (c.cars || [])[s.carIdx] } : null; }
    return null;
  };
  AW.loadCart = (o) => { AW.ui.pos = Object.assign(newCart(), o); AW.go('#/orders'); };

  AW.page('orders', {
    title: 'Sell parts', icon: 'cart', perm: 'sell',
    render: () => {
      const s = pos(); const st = AW.set();
      const c = s.who === 'cust' && s.custId && AW.get('customers', s.custId); const car = c ? (c.cars || [])[s.carIdx] : null;
      const vId = s.who === 'cust' && car ? car.variantId : s.who === 'model' ? s.variantId : '';
      let list; const q = s.q.trim().toLowerCase();
      if (q) list = AW.parts().filter((p) => (p.number + ' ' + p.type + ' ' + (p.other || '') + ' ' + (p.brand || '')).toLowerCase().includes(q) || AW.slug(p.number).includes(AW.slug(q)));
      else if (vId && s.forCar) list = AW.partsFor(vId);
      else list = AW.stock();
      list = list.slice().sort(by((p) => (vId && (p.fits || []).includes(vId) ? -1e6 : 0) - (p.qty || 0))).slice(0, 60);
      const T = cartTotals(s); const lines = T.lines;
      const v = vId && AW.variant(vId); const b = buyer(s);
      const custRes = s.plateQ ? AW.all('customers').filter((x) => (x.cars || []).some((cc) => AW.slug(cc.plate).includes(AW.slug(s.plateQ))) || x.name.toLowerCase().includes(s.plateQ.toLowerCase())).slice(0, 5) : [];
      const fq = s.fq.trim(); const fres = fq ? AW.fundis().filter((f) => f.status !== 'Blocked' && ((f.code || '').toLowerCase().includes(fq.toLowerCase()) || f.name.toLowerCase().includes(fq.toLowerCase()) || (AW.phoneKey(fq).length >= 4 && AW.phoneKey(f.phone).includes(AW.phoneKey(fq))))).slice(0, 5) : [];
      const wres = fq ? AW.all('customers').filter((x) => x.name.toLowerCase().includes(fq.toLowerCase()) || (AW.phoneKey(fq).length >= 4 && AW.phoneKey(x.phone).includes(AW.phoneKey(fq)))).slice(0, 4) : [];
      const models = s.make ? AW.models(s.make) : []; const vs = s.make && s.model ? AW.variants().filter((x) => x.make === s.make && x.model === s.model) : [];
      const holds = AW.all('holds').sort(by('at', 'desc'));
      const paid = sum(s.pays, (p) => Number(p.amount) || 0); const left = T.total - paid;
      const fundi = s.fundiId && AW.fundi(s.fundiId);
      const special = s.specialId && AW.get('specials', s.specialId); const depLeft = special ? sum(special.deposits || [], (d) => d.amount) : 0;
      return AW.top('Sell parts', 'Find the part by car, by part number or by name. Selling takes it out of stock.', `${AW.can('returns') ? `<a class="btn line" href="#/returns">${icon('back', 15)} Return</a>` : ''}${AW.can('quotes') ? `<a class="btn line" href="#/quotes">${icon('inv', 15)} Quotes and special orders</a>` : ''}`) +
        (resLive().length ? `<div class="card" style="padding:12px 16px;margin-bottom:14px;border-color:var(--gold)"><div class="row wrap" style="gap:8px;margin-bottom:8px"><b class="tiny" style="letter-spacing:1px">RESERVED ON THE WEBSITE</b><span class="tiny muted">Keep these aside. The customer pays when they collect.</span></div><div class="list">${resLive().map((x) => { const late = x.until <= Date.now(); return `<div class="li wrap"><span class="av">${esc(AW.initials(x.name || '?'))}</span><div class="grow" style="min-width:160px"><b class="ell">${esc(x.name || '')}</b><div class="tiny muted ell">${esc(x.phone || '')} · ${esc(x.type || '')} ${esc(x.number || '')}${x.qty > 1 ? ' × ' + x.qty : ''}${x.plate ? ' · ' + esc(x.plate) : ''}</div></div><span class="badge ${late ? 'warn' : 'gold'}">${late ? 'Time is up ' : 'Until '}${AW.fmtShort(x.until)}</span><b style="white-space:nowrap">${num(x.total)}</b><button class="btn dark sm" data-ressell="${x.id}">Sell now</button><button class="btn ghost sm" data-resoff="${x.id}">${late ? 'Back on shelf' : 'Cancel'}</button></div>`; }).join('')}</div></div>` : '') +
        (holds.length ? `<div class="card cream" style="padding:12px 16px;margin-bottom:14px"><div class="row wrap" style="gap:8px"><b class="tiny" style="letter-spacing:1px">ON HOLD</b>${holds.map((h) => `<span class="chip">${esc(h.label)} · ${num(h.total)} <button class="btn ghost sm" style="min-height:22px;padding:0 6px" data-resume="${h.id}">Resume</button><button class="btn ghost sm icon" style="width:22px;min-height:22px" data-rmhold="${h.id}" aria-label="Delete">${icon('x', 12)}</button></span>`).join('')}</div></div>` : '') +
        `<div class="grid" style="grid-template-columns:minmax(0,1.5fr) minmax(300px,1fr);align-items:start" data-posgrid>
        <div class="col" style="gap:14px">
          <div class="card cream" style="padding:16px"><div class="row wrap" style="margin-bottom:12px"><b class="grow">Who is buying?</b>${seg(s.who, [['walk', 'Walk-in or mechanic'], ['cust', 'Customer (plate)'], ['model', 'Choose car model']], 'who')}</div>
            ${s.who === 'walk' ? (b ? `<div class="row wrap"><span class="av" style="${b.kind === 'fundi' ? 'background:var(--ink);color:var(--gold)' : ''}">${esc(AW.initials(b.name))}</span><div class="grow"><b>${esc(b.name)}</b> ${b.kind === 'fundi' ? `<span class="badge ink">${esc(b.f.code)}</span> <span class="badge gold">${esc(AW.tierOf(b.f).name)} · ${AW.tierOf(b.f).rate}% of profit</span>${b.f.status !== 'Active' ? ` <span class="badge warn">${esc(b.f.status)}: commission on hold</span>` : ''}${s.fundiOk ? ` <span class="badge">${icon('check', 11)} PIN confirmed</span>` : ''}` : '<span class="badge">Customer</span>'}<div class="tiny muted">${esc(b.phone || '')}</div></div><button class="btn ghost sm" data-unbuyer>Change</button></div>`
              : `<div class="tiny muted" style="margin-bottom:8px">Sell without registering, or find or register the customer or mechanic so the sale is saved to them.</div>${AW.searchBox('fq', 'Mechanic code, phone or name, or customer name', s.fq)}
              ${fres.length || wres.length ? `<div class="list" style="margin-top:6px">${fres.map((f) => `<button class="li pickrow" data-fundi="${f.id}"><span class="badge ink">${esc(f.code)}</span><b class="grow">${esc(f.name)}</b><span class="tiny muted">${esc(f.garage || '')} · ${esc(f.status)}</span></button>`).join('')}${wres.map((x) => `<button class="li pickrow" data-walk="${x.id}"><span class="badge">Customer</span><b class="grow">${esc(x.name)}</b><span class="tiny muted">${esc(x.phone || '')}</span></button>`).join('')}</div>` : ''}
              <div class="row wrap" style="gap:8px;margin-top:10px"><button class="btn line sm" data-regcust>${icon('user', 14)} Register customer</button>${AW.can('fundi_edit') || AW.can('sell') ? `<button class="btn dark sm" data-regfundi>${icon('wrench', 14)} Register mechanic (fundi)</button>` : ''}</div>`) : ''}
            ${s.who === 'cust' ? (c ? `<div class="row wrap"><span class="av">${esc(AW.initials(c.name))}</span><div class="grow"><b>${esc(c.name)}</b><div class="row wrap" style="gap:6px;margin-top:6px">${(c.cars || []).map((x, i) => `<button class="chip ${i === s.carIdx ? 'on' : ''}" data-car="${i}">${esc(AW.carLabel(x))}</button>`).join('')}</div></div><button class="btn ghost sm" data-unc>Change</button></div>${v ? `<div class="tiny muted" style="margin-top:8px">${esc(AW.vlabel(v))} · ${esc(v.years)}</div>` : `<div class="tiny" style="margin-top:8px;color:var(--bronze)">This car has no variant chosen, so parts cannot be matched. Search by number instead.</div>`}` : `${AW.searchBox('pq2', 'Plate number or name', s.plateQ)}<div class="list">${custRes.map((x) => `<button class="li pickrow" data-cust="${x.id}"><b class="grow">${esc(x.name)}</b><span class="tiny muted">${esc((x.cars || []).map((cc) => cc.plate).join(', '))}</span></button>`).join('')}</div>${s.plateQ && !custRes.length ? `<div class="tiny muted" style="margin-top:8px">Not found. <button class="btn ghost sm" data-regc>Register a new customer</button></div>` : ''}`) : ''}
            ${s.who === 'model' ? `<div class="grid" style="grid-template-columns:repeat(3,1fr);gap:8px"><select class="in" data-smake><option value="">Make</option>${AW.makes().map((m) => `<option ${m === s.make ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select><select class="in" data-smodel><option value="">Model</option>${models.map((m) => `<option ${m === s.model ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select><select class="in" data-svar><option value="">Variant</option>${vs.map((x) => `<option value="${x.id}" ${x.id === s.variantId ? 'selected' : ''}>${esc(String(x.chassis).split(' / ')[0])} · ${esc(x.engine)} · ${esc(x.years)}</option>`).join('')}</select></div>` : ''}
          </div>
          <div class="row wrap">${AW.searchBox('pq', 'Part number, part name or brand', s.q)}${vId ? `<button class="chip ${s.forCar ? 'on' : ''}" data-forcar>${icon('car', 13)} Only parts for this car</button>` : ''}</div>
          <div class="card" style="padding:8px 14px">${list.length ? `<div class="list">${list.map((p) => { const inCart = s.cart.find((l) => l.id === p.id); return `<div class="li" style="flex-wrap:wrap">${thumb(p)}<div class="grow" style="min-width:0"><b style="font-weight:600">${esc(p.type)}</b><div class="tiny muted">${esc(p.number)}${p.brand ? ' · ' + esc(p.brand) : ''}${p.bin ? ' · <b style="color:var(--ink)">Bin ' + esc(p.bin) + '</b>' : ''}${vId && (p.fits || []).includes(vId) ? ' · <b style="color:var(--ink)">fits this car</b>' : ''}</div></div><div style="text-align:right">${stockTxt(p)}<div class="num" style="font-weight:700;margin-top:3px">${p.price ? num(p.price) : '<span class="tiny muted">No price</span>'}</div></div><button class="btn ${inCart ? 'dark' : 'line'} sm" data-addc="${p.id}" ${p.price ? '' : 'disabled'}>${inCart ? icon('check', 14) + ' ' + inCart.qty : icon('plus', 14) + ' Add'}</button>${p.qty > 0 ? '' : `<div class="row wrap" style="gap:4px;flex-basis:100%;padding-left:54px;margin-top:-2px">${AW.can('quotes') ? `<button class="btn ghost sm" style="min-height:24px;padding:0 6px" data-spec="${p.id}">Special order</button>` : ''}<button class="btn ghost sm" style="min-height:24px;padding:0 6px" data-lost="${p.id}">Log lost sale</button></div>`}</div>`; }).join('')}</div>` : `${AW.empty(vId && !q ? 'No parts matched to this car yet' : 'No parts found', vId && !q ? 'Search by part number, or match parts to this car in the Parts catalogue.' : 'Not in the shop? Log it as a lost sale, or take a special order.')}${q ? `<div class="row" style="justify-content:center;gap:8px;margin:-6px 0 14px"><button class="btn line sm" data-lostq>Log lost sale</button>${AW.can('quotes') ? `<button class="btn dark sm" data-specq>Special order</button>` : ''}</div>` : ''}`}</div>
        </div>
        <div class="card ink cartc" style="position:sticky;top:16px"><div class="row" style="margin-bottom:12px"><h2 style="margin:0;color:var(--ivory)" class="grow">Order</h2>${lines.length ? `<button class="btn ghost sm" style="color:#B9AE96" data-hold>${icon('clock', 14)} Hold</button><button class="btn ghost sm" style="color:#B9AE96" data-clear>Clear</button>` : ''}</div>
          ${special ? `<div class="tiny" style="color:var(--gold);margin-bottom:10px">Collecting special order ${esc(special.no)} · deposit ${tzs(depLeft)} already paid</div>` : ''}
          ${lines.length ? `<div class="col" style="gap:12px">${lines.map((l, i) => { const free = AW.freeDiscount(l.price, l.p.cost || 0); return `<div><div class="row" style="gap:10px;align-items:flex-start"><div class="grow"><div style="font-weight:600" class="ell">${esc(l.p.type)}</div><div class="tiny" style="color:#9C927C">${esc(l.p.number)} · ${num(l.price)} each${l.qty > (l.p.qty || 0) ? ` · <span style="color:var(--gold)">only ${Math.max(0, l.p.qty || 0)} in stock</span>` : ''}</div></div><div class="qtyc"><button data-dec="${i}" aria-label="Less">−</button><b class="num">${l.qty}</b><button data-inc="${i}" aria-label="More">+</button></div><b class="num" style="min-width:74px;text-align:right">${num((l.price - (l.disc || 0)) * l.qty)}</b></div>
            <div class="row tiny" style="gap:6px;margin-top:4px;color:#9C927C"><span>Discount each</span><input class="in" style="width:90px;min-height:28px;padding:2px 8px;background:rgba(255,248,230,.08);color:#FFF8E6;border-color:rgba(255,248,230,.15)" type="number" min="0" inputmode="numeric" value="${l.disc || ''}" placeholder="0" data-disc="${i}"><span class="grow">${l.disc ? (l.okBy ? `approved by ${esc(AW.staffName(l.okBy))}` : '') : `up to ${num(free)} without manager`}</span></div></div>`; }).join('')}</div>
          <div style="border-top:1px solid rgba(255,248,230,.12);margin:14px 0 10px;padding-top:12px" class="col"><div class="row tiny"><span class="grow" style="color:#B9AE96">Subtotal</span><span class="num">${tzs(T.sub)}</span></div>${T.disc ? `<div class="row tiny"><span class="grow" style="color:#B9AE96">Discount given</span><span class="num">−${num(T.disc)}</span></div>` : ''}${T.vat ? `<div class="row tiny"><span class="grow" style="color:#B9AE96">VAT ${st.vatRate}%</span><span class="num">${tzs(T.vat)}</span></div>` : ''}<div class="row"><b class="grow">Total</b><b class="num" style="font-size:24px;color:var(--gold)">${tzs(T.total)}</b></div>${fundi ? `<div class="row tiny" style="margin-top:4px"><span class="grow" style="color:#B9AE96">Commission for ${esc(fundi.name.split(' ')[0])} (${AW.tierOf(fundi).rate}% of profit)</span><span class="num">${num(sum(lines, (l) => AW.calcLine({ ref: l.id, price: l.price - (l.disc || 0), listPrice: l.price, disc: l.disc || 0, cost: l.p.cost || 0, qty: l.qty }, { tier: AW.tierOf(fundi), attrib: 'own' }).amount))}</span></div>` : ''}</div>
          ${AW.can('payments') ? `<div class="tiny" style="color:#B9AE96;margin-bottom:6px">Payment${s.pays.length > 1 ? 's (split)' : ''}</div>
            <div class="col" style="gap:6px;margin-bottom:8px">${s.pays.map((p, i) => `<div class="row" style="gap:6px"><select class="in" style="min-height:36px;background:rgba(255,248,230,.08);color:#FFF8E6;border-color:rgba(255,248,230,.15)" data-pm="${i}">${st.payMethods.concat(special ? ['Deposit'] : []).map((m) => `<option ${p.method === m ? 'selected' : ''} style="color:#000">${esc(m)}</option>`).join('')}</select><input class="in num" style="min-height:36px;width:120px;background:rgba(255,248,230,.08);color:#FFF8E6;border-color:rgba(255,248,230,.15)" type="number" min="0" inputmode="numeric" value="${p.amount}" data-pa="${i}">${s.pays.length > 1 ? `<button class="btn ghost sm icon" style="color:#B9AE96" data-prm="${i}" aria-label="Remove">${icon('x', 13)}</button>` : ''}</div>`).join('')}</div>
            <div class="row tiny" style="margin-bottom:12px"><button class="btn ghost sm" style="color:var(--gold);padding:0" data-padd>${icon('plus', 13)} Split payment</button><span class="grow"></span>${left > 0 ? `<span style="color:var(--gold)">${num(left)} still to pay</span>` : left < 0 ? `<span style="color:var(--gold)">Change ${num(-left)}</span>` : '<span style="color:#B9AE96">Fully paid</span>'}</div>` : ''}
          <button class="btn gold" style="width:100%;min-height:48px;font-size:15px" data-sell>${icon('check', 17)} Sell ${lines.length} item${lines.length > 1 ? 's' : ''}</button>
          ${AW.can('quotes') ? `<button class="btn ghost sm" style="width:100%;margin-top:8px;color:#CFC4A8" data-quote>${icon('inv', 14)} Save as quotation instead</button>` : ''}` : `<p style="color:#B9AE96;margin:0 0 4px">Add parts from the list. The total, VAT and payment appear here.</p>`}
        </div></div>`;
    },
    after: (root) => {
      const s = pos(); const st = AW.set();
      const T0 = cartTotals(s);
      // keep one payment line that covers the total unless the cashier split it
      if (AW.can('payments')) { if (!s.pays.length) s.pays = [{ method: st.payMethods[0], amount: T0.total }]; else if (s.pays.length === 1 && !s.payTouched) s.pays[0].amount = T0.total; }
      root.querySelectorAll('[data-who]').forEach((b) => (b.onclick = () => { s.who = b.dataset.who; AW.render(); }));
      liveSearch(root, '#pq', s, 'q'); liveSearch(root, '#pq2', s, 'plateQ'); liveSearch(root, '#fq', s, 'fq');
      root.querySelectorAll('[data-cust]').forEach((b) => (b.onclick = () => { s.custId = b.dataset.cust; const cc = AW.get('customers', s.custId); s.carIdx = Math.max(0, (cc.cars || []).findIndex((x) => AW.slug(x.plate).includes(AW.slug(s.plateQ)))); s.plateQ = ''; AW.render(); }));
      root.querySelectorAll('[data-car]').forEach((b) => (b.onclick = () => { s.carIdx = Number(b.dataset.car); AW.render(); }));
      const un = root.querySelector('[data-unc]'); if (un) un.onclick = () => { s.custId = ''; AW.render(); };
      const ub = root.querySelector('[data-unbuyer]'); if (ub) ub.onclick = () => { s.fundiId = ''; s.walkId = ''; s.fundiOk = false; AW.render(); };
      root.querySelectorAll('[data-fundi]').forEach((b) => (b.onclick = () => { s.fundiId = b.dataset.fundi; s.walkId = ''; s.fundiOk = false; s.fq = ''; AW.render(); }));
      root.querySelectorAll('[data-walk]').forEach((b) => (b.onclick = () => { s.walkId = b.dataset.walk; s.fundiId = ''; s.fq = ''; AW.render(); }));
      const rc = root.querySelector('[data-regcust]'); if (rc) rc.onclick = () => AW.quickCustomer((c) => { s.walkId = c.id; s.fundiId = ''; s.fq = ''; AW.render(); }, /\d/.test(s.fq) ? { phone: s.fq } : { name: s.fq });
      const rf = root.querySelector('[data-regfundi]'); if (rf) rf.onclick = () => AW.quickFundi((f) => { s.fundiId = f.id; s.walkId = ''; s.fundiOk = true; s.fq = ''; AW.render(); }, /\d/.test(s.fq) ? { phone: s.fq } : { name: s.fq });
      const rg = root.querySelector('[data-regc]'); if (rg) rg.onclick = () => AW.customerModal(null, { plate: s.plateQ, onSave: (c) => { s.custId = c.id; s.plateQ = ''; AW.render(); } });
      const mk = root.querySelector('[data-smake]'); if (mk) mk.onchange = () => { s.make = mk.value; s.model = ''; s.variantId = ''; AW.render(); };
      const md = root.querySelector('[data-smodel]'); if (md) md.onchange = () => { s.model = md.value; s.variantId = ''; AW.render(); };
      const sv = root.querySelector('[data-svar]'); if (sv) sv.onchange = () => { s.variantId = sv.value; AW.render(); };
      const fc = root.querySelector('[data-forcar]'); if (fc) fc.onclick = () => { s.forCar = !s.forCar; AW.render(); };
      root.querySelectorAll('[data-addc]').forEach((b) => (b.onclick = () => { const p = AW.part(b.dataset.addc); const l = s.cart.find((x) => x.id === p.id); if (l) l.qty++; else s.cart.push({ id: p.id, qty: 1, price: p.price, disc: 0 }); AW.render(); }));
      root.querySelectorAll('[data-inc]').forEach((b) => (b.onclick = () => { s.cart[Number(b.dataset.inc)].qty++; AW.render(); }));
      root.querySelectorAll('[data-dec]').forEach((b) => (b.onclick = () => { const l = s.cart[Number(b.dataset.dec)]; l.qty--; if (l.qty <= 0) s.cart.splice(Number(b.dataset.dec), 1); AW.render(); }));
      root.querySelectorAll('[data-disc]').forEach((el) => (el.onchange = async () => {
        const l = s.cart[Number(el.dataset.disc)]; const p = AW.part(l.id); const d = Math.max(0, Math.min(l.price, Number(el.value) || 0)); const free = AW.freeDiscount(l.price, p.cost || 0);
        if (d > free) {
          const who = await AW.approve('discount_approve', 'Discount above the limit', `${p.type} ${p.number}: ${num(d)} off each. A cashier can give up to ${num(free)} alone (under ${AW.shopSet().discountProfitPct}% of the profit).`);
          if (!who) { l.disc = 0; l.okBy = ''; AW.toast('Discount not approved'); return AW.render(); }
          l.okBy = who;
        } else l.okBy = '';
        l.disc = d; AW.render();
      }));
      const cl = root.querySelector('[data-clear]'); if (cl) cl.onclick = () => { AW.ui.pos = newCart(); AW.render(); };
      root.querySelectorAll('[data-pm]').forEach((el) => (el.onchange = () => { s.pays[Number(el.dataset.pm)].method = el.value; }));
      root.querySelectorAll('[data-pa]').forEach((el) => (el.onchange = () => { s.payTouched = true; s.pays[Number(el.dataset.pa)].amount = Number(el.value) || 0; AW.render(); }));
      root.querySelectorAll('[data-prm]').forEach((b) => (b.onclick = () => { s.pays.splice(Number(b.dataset.prm), 1); AW.render(); }));
      const pa = root.querySelector('[data-padd]'); if (pa) pa.onclick = () => { s.payTouched = true; const T = cartTotals(s); const left = T.total - sum(s.pays, (p) => Number(p.amount) || 0); s.pays.push({ method: st.payMethods[1] || st.payMethods[0], amount: Math.max(0, left) }); AW.render(); };
      root.querySelectorAll('[data-spec]').forEach((b) => (b.onclick = () => { const bb = buyer(s); AW.specialModal(AW.part(b.dataset.spec), bb ? { name: bb.name, phone: bb.phone, custId: bb.custId } : {}); }));
      root.querySelectorAll('[data-lost]').forEach((b) => (b.onclick = () => { const p = AW.part(b.dataset.lost); const v = s.who === 'model' ? AW.variant(s.variantId) : null; lostSale({ partId: p.id, text: p.type + ' ' + p.number, car: v ? AW.vlabel(v) : '' }); }));
      const lq = root.querySelector('[data-lostq]'); if (lq) lq.onclick = () => lostSale({ text: s.q });
      const sq = root.querySelector('[data-specq]'); if (sq) sq.onclick = () => { const bb = buyer(s); AW.specialModal(null, Object.assign({ q: s.q }, bb ? { name: bb.name, phone: bb.phone, custId: bb.custId } : {})); };
      root.querySelectorAll('[data-ressell]').forEach((b) => (b.onclick = () => { const x = AW.get('reserves', b.dataset.ressell); const p = x && AW.part(x.partId); if (!p) return AW.toast('This part is no longer in the list'); if (s.cart.length) return AW.toast('Hold or clear the current order first'); AW.ui.pos = Object.assign(newCart(), { who: 'walk', walkId: x.custId || '', reserveIds: [x.id], cart: [{ id: p.id, qty: x.qty || 1, price: x.price || p.price, disc: 0 }] }); AW.render(); }));
      root.querySelectorAll('[data-resoff]').forEach((b) => (b.onclick = async () => { const x = AW.get('reserves', b.dataset.resoff); if (!x) return; if (await AW.confirm('Cancel this reservation?', `${x.type} ${x.number} goes back on the shelf for other customers. The customer is not sent a message.`, 'Yes, cancel')) { await AW.put('reserves', Object.assign({}, x, { status: 'Cancelled', cancelledAt: Date.now(), cancelledBy: AW.me.id })); AW.toast('Reservation cancelled'); } }));
      root.querySelectorAll('[data-resume]').forEach((b) => (b.onclick = () => { const h = AW.get('holds', b.dataset.resume); if (s.cart.length) return AW.toast('Hold or clear the current order first'); AW.ui.pos = Object.assign(newCart(), h.state); AW.del('holds', h.id); AW.render(); }));
      root.querySelectorAll('[data-rmhold]').forEach((b) => (b.onclick = async () => { if (await AW.confirm('Delete this held order?', 'The parts go back to the shelf list.', 'Delete')) AW.del('holds', b.dataset.rmhold); }));
      const hd = root.querySelector('[data-hold]'); if (hd) hd.onclick = async () => { const bb = buyer(s); const T = cartTotals(s); const state = JSON.parse(JSON.stringify(Object.assign({}, s, { t: null }))); await AW.put('holds', { label: bb ? bb.name.split(' ')[0] : 'Walk-in ' + AW.fmtTime(Date.now()), total: T.total, state, at: Date.now(), by: AW.me.id }); AW.ui.pos = newCart(); AW.toast('Order on hold. Resume it from the top of this page.'); AW.render(); };
      const qt = root.querySelector('[data-quote]'); if (qt) qt.onclick = async () => {
        const T = cartTotals(s); const bb = buyer(s);
        const qo = await AW.put('quotes', { no: AW.nextNo('quotes', 'QT-'), name: bb ? bb.name : 'Walk-in', phone: bb ? bb.phone : '', custId: bb ? bb.custId : '', fundiId: s.fundiId || '', lines: T.lines.map((l) => ({ ref: l.id, name: l.p.type + ' ' + l.p.number, qty: l.qty, price: l.price, disc: l.disc || 0 })), subtotal: T.sub, vat: T.vat, total: T.total, validTo: AW.dayKey(Date.now() + 7 * AW.DAY), status: 'Open', at: Date.now(), by: AW.me.id });
        AW.ui.pos = newCart(); AW.toast(`Quotation ${qo.no} saved`); AW.go('#/quotes?q=' + qo.id);
      };
      bindZoom(root);
      const sell = root.querySelector('[data-sell]'); if (sell) sell.onclick = async () => {
        const T = cartTotals(s); const bb = buyer(s); const f = bb && bb.kind === 'fundi' ? bb.f : null;
        const paid = sum(s.pays, (p) => Number(p.amount) || 0);
        if (AW.can('payments') && paid < T.total) return AW.toast(`${tzs(T.total - paid)} is still to pay. Nothing is sold on credit.`);
        if (f && f.status === 'Blocked') return AW.toast(f.name + ' is blocked');
        if (f && !s.fundiOk) { const ok = await AW.fundiPinOk(f); if (!ok) return; s.fundiOk = true; }
        const short = s.cart.filter((l) => l.qty > ((AW.part(l.id) || {}).qty || 0));
        if (short.length && !(await AW.confirm('Not enough stock', `${short.length} part${short.length > 1 ? 's have' : ' has'} less stock than you are selling. Sell anyway? Stock will go below zero until you record a purchase.`, 'Sell anyway'))) return;
        const lines = T.lines.map((l) => ({ kind: 'part', ref: l.id, name: l.p.type + ' ' + l.p.number, qty: l.qty, price: l.price - (l.disc || 0), listPrice: l.price, disc: l.disc || 0, discOk: l.okBy || '', cost: l.p.cost || 0 }));
        let rest = T.total; const pays = [];
        s.pays.forEach((p) => { const a = Math.min(rest, Number(p.amount) || 0); if (a > 0) { pays.push({ method: p.method, amount: a, at: Date.now(), by: AW.me.id }); rest -= a; } });
        const car = bb && bb.car;
        const inv = await AW.put('invoices', { no: AW.nextNo('invoices', 'INV-'), kind: 'parts', ctype: f ? 'fundi' : bb ? 'customer' : 'walkin', custId: bb ? bb.custId || '' : '', name: bb ? bb.name : 'Walk-in', phone: bb ? bb.phone || '' : '', plate: car ? car.plate : '', vehicle: car ? [car.make, car.model].join(' ') : '', lines, subtotal: T.sub, vat: T.vat, total: T.total, discount: T.disc, cost: sum(lines, (l) => l.cost * l.qty), payments: AW.can('payments') ? pays : [], at: Date.now(), by: AW.me.id, fundiId: f ? f.id : '', fundiCode: f ? f.code : '', attrib: f ? 'own' : '', specialId: s.specialId || '', quoteId: s.quoteId || '' });
        for (const l of lines) await AW.takeStock(l.ref, l.qty);
        if (s.specialId) { const so = AW.get('specials', s.specialId); if (so) await AW.put('specials', Object.assign({}, so, { status: 'Collected', invId: inv.id, collectedAt: Date.now() })); }
        for (const rid of s.reserveIds || []) { const rx = AW.get('reserves', rid); if (rx) await AW.put('reserves', Object.assign({}, rx, { status: 'Collected', invId: inv.id, collectedAt: Date.now() })); }
        if (s.quoteId) { const qo = AW.get('quotes', s.quoteId); if (qo) await AW.put('quotes', Object.assign({}, qo, { status: 'Sold', invId: inv.id })); }
        if (f) await AW.accrueInvoice(inv);
        AW.ui.pos = newCart(); AW.render(); soldModal(inv, AW.can('payments') ? Math.max(0, paid - T.total) : 0);
      };
    }
  });
  const soldModal = (inv, change) => {
    const f = inv.fundiId && AW.fundi(inv.fundiId); const comm = f ? sum(AW.all('commissions').filter((c) => c.invId === inv.id), (c) => c.amount) : 0;
    change = change || 0;
    AW.modal(AW.mhead('Sold', `${inv.no} · ${tzs(inv.total)}`) + `<div class="card cream" style="padding:14px;margin-bottom:14px"><div class="row"><b class="grow">${esc(inv.name)}</b><b class="num">${tzs(inv.total)}</b></div><div class="tiny muted">${(inv.payments || []).map((p) => esc(p.method) + ' ' + num(p.amount)).join(' · ')}${change > 0 ? ' · change ' + num(change) : ''}</div>${f ? `<div class="tiny" style="margin-top:6px">Commission for ${esc(f.name)}: <b class="num">${tzs(comm)}</b> pending${f.status !== 'Active' ? ' (on hold until the manager approves this fundi)' : ', ready to pay after ' + AW.fundiSet().returnDays + ' day'}</div>` : ''}</div>
      <div class="row wrap" style="gap:8px;justify-content:flex-end"><button class="btn line" data-r80>${icon('print', 15)} Receipt 80 mm</button>${AW.can('invoices_view') ? `<a class="btn line" href="#/invoice/${inv.id}">${icon('inv', 15)} A4 invoice</a>` : ''}${f && f.phone ? `<a class="btn line" href="${AW.waLink(f.phone, AW.fundiMsg(f, 'sale', { no: inv.no, total: inv.total, comm }))}" target="_blank" rel="noopener" data-wa>${icon('send', 15)} Tell the fundi</a>` : ''}<button class="btn gold" data-close>Next sale</button></div>`, { nofocus: true, bind: (m) => {
      m.querySelector('[data-r80]').onclick = () => AW.saveFile(`${inv.no}-receipt.html`, AW.receipt80(inv));
      const wa = m.querySelector('[data-wa]'); if (wa) wa.addEventListener('click', () => AW.logComm(f, 'WhatsApp', 'Sale message ' + inv.no));
    } });
  };

  /* =================== QUOTATIONS + SPECIAL ORDERS =================== */
  const docA4 = (title, o) => { const st = AW.set(); const e = esc; return `<!doctype html><html><head><meta charset="utf-8"><title>${e(o.no)}</title><style>body{font:13px/1.5 Arial,sans-serif;color:#15130F;max-width:760px;margin:30px auto;padding:0 20px}h1{font-size:26px;margin:0}table{width:100%;border-collapse:collapse;margin-top:18px}th,td{padding:8px;border-bottom:1px solid #E8DFC8;text-align:left}th{background:#15130F;color:#F6C945}.r{text-align:right}.tot td{font-weight:700;font-size:15px}.muted{color:#6E6552}</style></head><body onload="print()"><div style="display:flex;justify-content:space-between;align-items:flex-start"><div><h1>${e(st.bizName)}</h1><div class="muted">${e(st.address || '')} · ${e(st.phone || '')}${st.tin ? ' · TIN ' + e(st.tin) : ''}</div></div><div style="text-align:right"><h1 style="color:#B8892B">${e(title)}</h1><div>${e(o.no)} · ${AW.fmtDate(o.at)}</div>${o.validTo ? `<div class="muted">Valid until ${AW.fmtDate(new Date(o.validTo + 'T12:00:00').getTime())}</div>` : ''}</div></div><p><b>For:</b> ${e(o.name || 'Walk-in')} ${e(o.phone || '')}</p><table><tr><th>Item</th><th class="r">Qty</th><th class="r">Price</th><th class="r">Amount</th></tr>${o.lines.map((l) => `<tr><td>${e(l.name)}</td><td class="r">${l.qty}</td><td class="r">${AW.num(l.price - (l.disc || 0))}</td><td class="r">${AW.num((l.price - (l.disc || 0)) * l.qty)}</td></tr>`).join('')}<tr><td colspan="3" class="r">Subtotal</td><td class="r">${AW.num(o.subtotal)}</td></tr>${o.vat ? `<tr><td colspan="3" class="r">VAT</td><td class="r">${AW.num(o.vat)}</td></tr>` : ''}<tr class="tot"><td colspan="3" class="r">Total TZS</td><td class="r">${AW.num(o.total)}</td></tr></table><p class="muted" style="margin-top:30px">Prices in Tanzanian shillings. This is not a tax invoice.</p></body></html>`; };
  AW.page('quotes', {
    title: 'Quotes and special orders', navTitle: 'Quotes and special orders', icon: 'inv', perm: 'quotes',
    render: (r) => {
      const s = ui('qs', { tab: 'quotes' }); if (r.q.tab) s.tab = r.q.tab;
      const qs = AW.all('quotes').sort(by('at', 'desc')); const sos = AW.all('specials').sort(by('at', 'desc'));
      const today = AW.today();
      return AW.top('Quotes and special orders', 'Quotations and proforma invoices for parts, and parts ordered for a customer with a deposit.') +
        `<div class="row" style="margin-bottom:14px">${seg(s.tab, [['quotes', `Quotations (${qs.filter((q) => q.status === 'Open').length})`], ['special', `Special orders (${sos.filter((x) => x.status !== 'Collected' && x.status !== 'Cancelled').length})`]], 'tab')}</div>` +
        (s.tab === 'quotes' ? `<div class="card">${qs.length ? `<div class="tw"><table class="t"><thead><tr><th>No.</th><th>Date</th><th>For</th><th>Items</th><th class="r">Total</th><th>Status</th><th></th></tr></thead><tbody>${qs.map((q) => { const exp = q.status === 'Open' && q.validTo < today; return `<tr class="${r.q.q === q.id ? 'hl' : ''}"><td><b>${esc(q.no)}</b></td><td class="tiny">${AW.fmtDate(q.at)}</td><td>${esc(q.name)}<div class="tiny muted">${esc(q.phone || '')}</div></td><td class="tiny">${esc(q.lines.map((l) => l.qty + ' × ' + l.name).join(', '))}</td><td class="r num"><b>${num(q.total)}</b></td><td><span class="badge ${q.status === 'Sold' ? 'ink' : exp ? 'line' : 'gold'}">${exp ? 'Expired' : esc(q.status)}</span></td><td style="white-space:nowrap"><button class="btn ghost sm" data-qdl="${q.id}" data-kind="Quotation">Quotation</button><button class="btn ghost sm" data-qdl="${q.id}" data-kind="Proforma invoice">Proforma</button>${q.status === 'Open' && AW.can('sell') ? `<button class="btn dark sm" data-qsell="${q.id}">Sell</button>` : ''}</td></tr>`; }).join('')}</tbody></table></div>` : AW.empty('No quotations yet', 'In Sell parts, add parts and press "Save as quotation instead".')}</div>`
        : `<div class="row" style="margin-bottom:12px"><button class="btn gold" data-newso>${icon('plus', 15)} New special order</button></div><div class="card">${sos.length ? `<div class="tw"><table class="t"><thead><tr><th>No.</th><th>Part</th><th>Customer</th><th class="r">Price</th><th class="r">Deposit</th><th>Expected</th><th>Status</th><th></th></tr></thead><tbody>${sos.map((x) => { const dep = sum(x.deposits || [], (d) => d.amount); return `<tr><td><b>${esc(x.no)}</b><div class="tiny muted">${AW.fmtDate(x.at)}</div></td><td>${esc(x.part)} <span class="tiny muted">× ${x.qty}</span></td><td>${esc(x.name)}<div class="tiny muted">${esc(x.phone || '')}</div></td><td class="r num">${num(x.price * x.qty)}</td><td class="r num">${num(dep)}</td><td class="tiny">${x.eta ? AW.fmtShort(x.eta) : '—'}</td><td>${AW.statusBadge(x.status)}</td><td style="white-space:nowrap">${x.status === 'Ordered' ? `<button class="btn line sm" data-arr="${x.id}">Arrived</button><button class="btn ghost sm" data-socancel="${x.id}">Cancel</button>` : ''}${x.status === 'Arrived' ? `${x.phone ? `<a class="btn line sm" target="_blank" rel="noopener" href="${AW.waLink(x.phone, `Habari ${x.name.split(' ')[0]}, your part ${x.part} has arrived at ${AW.set().bizName}. Come to collect it. / Kipuri chako kimefika.`)}">${icon('send', 13)} Tell customer</a>` : ''}${x.partId && AW.can('sell') ? `<button class="btn dark sm" data-collect="${x.id}">Collect and sell</button>` : ''}` : ''}</td></tr>`; }).join('')}</tbody></table></div>` : AW.empty('No special orders yet', 'Take one from Sell parts when a part is not in stock.')}</div>`);
    },
    after: (root) => {
      const s = ui('qs');
      root.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { s.tab = b.dataset.tab; AW.go('#/quotes'); }));
      root.querySelectorAll('[data-qdl]').forEach((b) => (b.onclick = () => { const q = AW.get('quotes', b.dataset.qdl); AW.saveFile(`${q.no}-${b.dataset.kind.split(' ')[0].toLowerCase()}.html`, docA4(b.dataset.kind, q)); }));
      root.querySelectorAll('[data-qsell]').forEach((b) => (b.onclick = () => { const q = AW.get('quotes', b.dataset.qsell); const w = q.fundiId ? { who: 'walk', fundiId: q.fundiId } : q.custId ? { who: 'walk', walkId: q.custId } : {}; AW.loadCart(Object.assign(w, { quoteId: q.id, cart: q.lines.filter((l) => AW.part(l.ref)).map((l) => ({ id: l.ref, qty: l.qty, price: l.price, disc: l.disc || 0 })) })); }));
      const n = root.querySelector('[data-newso]'); if (n) n.onclick = () => AW.specialModal(null);
      root.querySelectorAll('[data-arr]').forEach((b) => (b.onclick = async () => { const x = AW.get('specials', b.dataset.arr); await AW.put('specials', Object.assign({}, x, { status: 'Arrived', arrivedAt: Date.now() })); AW.toast('Marked as arrived. Tell the customer.'); }));
      root.querySelectorAll('[data-socancel]').forEach((b) => (b.onclick = async () => { if (await AW.confirm('Cancel this special order?', 'If a deposit was paid, refund it to the customer and record it as an expense in Money.', 'Cancel order')) { const x = AW.get('specials', b.dataset.socancel); AW.put('specials', Object.assign({}, x, { status: 'Cancelled' })); } }));
      root.querySelectorAll('[data-collect]').forEach((b) => (b.onclick = () => { const x = AW.get('specials', b.dataset.collect); const dep = sum(x.deposits || [], (d) => d.amount); const p = AW.part(x.partId); AW.loadCart({ who: x.custId ? 'walk' : 'walk', walkId: x.custId || '', specialId: x.id, cart: [{ id: x.partId, qty: x.qty, price: x.price || p.price, disc: 0 }], pays: dep ? [{ method: 'Deposit', amount: dep }, { method: AW.set().payMethods[0], amount: Math.max(0, (x.price || p.price) * x.qty - dep) }] : [], payTouched: !!dep }); }));
    }
  });

  /* =================== RETURNS AND EXCHANGES =================== */
  AW.page('returns', {
    title: 'Returns and exchanges', navTitle: 'Returns', icon: 'back', perm: 'returns',
    render: () => {
      const s = ui('ret', { q: '', inv: '', sel: {}, reason: '', restock: true, method: 'Cash' });
      const inv = s.inv && AW.get('invoices', s.inv);
      const res = s.q && !inv ? AW.all('invoices').filter((i) => i.kind === 'parts' && ((i.no || '').toLowerCase().includes(s.q.toLowerCase()) || (i.name || '').toLowerCase().includes(s.q.toLowerCase()) || AW.phoneKey(i.phone).includes(AW.phoneKey(s.q) || '#'))).sort(by('at', 'desc')).slice(0, 8) : [];
      const rets = AW.all('returns').sort(by('at', 'desc')).slice(0, 30);
      const sh = AW.shopSet(); const st = AW.set();
      let body = '';
      if (inv) {
        const done = inv.returned || {};
        const amt = sum(Object.entries(s.sel), ([i, q]) => (inv.lines[i].price || 0) * q) ;
        const vat = AW.vatOf(amt);
        body = `<div class="card"><div class="row" style="margin-bottom:10px"><div class="grow"><h2 style="margin:0">${esc(inv.no)} · ${esc(inv.name)}</h2><div class="tiny muted">${AW.fmtDate(inv.at)} · ${tzs(inv.total)}${inv.fundiCode ? ' · fundi ' + esc(inv.fundiCode) : ''}</div></div><button class="btn ghost sm" data-reinv>Change</button></div>
          <div class="list">${inv.lines.map((l, i) => { const max = (l.qty || 1) - (done[i] || 0); return `<div class="li"><div class="grow"><b>${esc(l.name)}</b><div class="tiny muted">Sold ${l.qty} × ${num(l.price)}${done[i] ? ` · ${done[i]} already returned` : ''}</div></div>${max > 0 ? `<label class="row tiny" style="gap:6px">Return <input class="in" style="width:70px;min-height:34px" type="number" min="0" max="${max}" value="${s.sel[i] || 0}" data-rq="${i}"> of ${max}</label>` : '<span class="badge line">All returned</span>'}</div>`; }).join('')}</div>
          <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-top:14px">
            <label class="field"><span>Reason</span><select class="in" data-reason><option value="">Choose a reason</option>${sh.returnReasons.map((x) => `<option ${s.reason === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
            <label class="field"><span>Refund by</span><select class="in" data-method>${st.payMethods.concat(['Store credit']).map((m) => `<option ${s.method === m ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></label>
            <label class="field"><span>Part goes</span><select class="in" data-restock><option value="1" ${s.restock ? 'selected' : ''}>Back to stock (good condition)</option><option value="0" ${!s.restock ? 'selected' : ''}>Not to stock (faulty or scrap)</option></select></label>
          </div>
          <div class="row" style="margin-top:16px"><div class="grow"><div class="tiny muted">Refund</div><b class="num" style="font-size:22px">${tzs(amt + vat)}</b>${inv.fundiId ? `<div class="tiny muted">The fundi's commission on these items is taken back automatically.</div>` : ''}</div><button class="btn dark" data-dorefund ${amt > 0 ? '' : 'disabled'}>${icon('check', 15)} Make credit note</button></div>
          <p class="tiny muted" style="margin-bottom:0">For an exchange: make the return here, then sell the new part in Sell parts.</p></div>`;
      } else body = `<div class="card cream">${AW.searchBox('rq', 'Invoice number, customer name or phone', s.q)}<div class="list" style="margin-top:8px">${res.map((i) => `<button class="li pickrow" data-pick="${i.id}"><b>${esc(i.no)}</b><span class="grow">${esc(i.name)} <span class="tiny muted">${AW.fmtDate(i.at)}</span></span><b class="num">${num(i.total)}</b></button>`).join('')}</div>${s.q && !res.length ? '<p class="tiny muted">No parts shop invoice found.</p>' : ''}</div>`;
      return AW.top('Returns and exchanges', 'Find the sale, choose what comes back, and give a refund or store credit. A manager approves refunds.') + body +
        `<div class="card" style="margin-top:16px"><h2>Recent credit notes</h2>${rets.length ? `<div class="tw"><table class="t"><thead><tr><th>Credit note</th><th>Date</th><th>Invoice</th><th>Customer</th><th>Reason</th><th>Refund</th><th class="r">Amount</th><th>Approved by</th></tr></thead><tbody>${rets.map((x) => `<tr><td><b>${esc(x.no)}</b></td><td class="tiny">${AW.fmtDate(x.at)}</td><td>${esc(x.invNo)}</td><td>${esc(x.name || '')}</td><td class="tiny">${esc(x.reason)}${x.restock ? '' : ' · not restocked'}</td><td class="tiny">${esc(x.refundMethod)}</td><td class="r num"><b>${num(x.amount)}</b></td><td class="tiny">${esc(AW.staffName(x.approvedBy))}</td></tr>`).join('')}</tbody></table></div>` : AW.empty('No returns yet')}</div>`;
    },
    after: (root) => {
      const s = ui('ret');
      liveSearch(root, '#rq', s, 'q');
      root.querySelectorAll('[data-pick]').forEach((b) => (b.onclick = () => { s.inv = b.dataset.pick; s.sel = {}; AW.render(); }));
      const ri = root.querySelector('[data-reinv]'); if (ri) ri.onclick = () => { s.inv = ''; s.sel = {}; AW.render(); };
      root.querySelectorAll('[data-rq]').forEach((el) => (el.onchange = () => { s.sel[el.dataset.rq] = Math.max(0, Math.min(Number(el.max), Number(el.value) || 0)); if (!s.sel[el.dataset.rq]) delete s.sel[el.dataset.rq]; AW.render(); }));
      const rs = root.querySelector('[data-reason]'); if (rs) rs.onchange = () => { s.reason = rs.value; };
      const me = root.querySelector('[data-method]'); if (me) me.onchange = () => { s.method = me.value; };
      const rk = root.querySelector('[data-restock]'); if (rk) rk.onchange = () => { s.restock = rk.value === '1'; };
      const go = root.querySelector('[data-dorefund]'); if (go) go.onclick = async () => {
        const inv = AW.get('invoices', s.inv); if (!s.reason) return AW.toast('Choose the reason');
        const entries = Object.entries(s.sel).filter(([, q]) => q > 0); if (!entries.length) return;
        const net = sum(entries, ([i, q]) => inv.lines[i].price * q); const vat = AW.vatOf(net); const amount = net + vat;
        const who = await AW.approve('returns_approve', 'Refund approval', `${inv.no}: refund ${tzs(amount)} by ${s.method}. Reason: ${s.reason}.`); if (!who) return AW.toast('Refund not approved');
        const no = AW.nextNo('returns', 'CN-');
        const lines = entries.map(([i, q]) => ({ idx: Number(i), ref: inv.lines[i].ref, name: inv.lines[i].name, qty: q, price: inv.lines[i].price, cost: inv.lines[i].cost || 0 }));
        const restockCost = s.restock ? sum(lines, (l) => l.cost * l.qty) : 0;
        await AW.put('returns', { no, invId: inv.id, invNo: inv.no, name: inv.name, custId: inv.custId || '', fundiId: inv.fundiId || '', attrib: inv.attrib || '', lines, net, vat, amount, restock: s.restock, restockCost, reason: s.reason, refundMethod: s.method, at: Date.now(), by: AW.me.id, approvedBy: who });
        if (s.restock) for (const l of lines) await AW.receiveStock(l.ref, l.qty, l.cost);
        const fresh = AW.get('invoices', inv.id); const rd = Object.assign({}, fresh.returned || {}); lines.forEach((l) => (rd[l.idx] = (rd[l.idx] || 0) + l.qty));
        await AW.put('invoices', Object.assign({}, fresh, { returned: rd }));
        if (inv.fundiId) for (const l of lines) await AW.reverseFor(fresh, l.idx, l.qty, no);
        AW.ui.ret = { q: '', inv: '', sel: {}, reason: '', restock: true, method: 'Cash' }; AW.toast(`Credit note ${no} · ${tzs(amount)}`); AW.render();
      };
    }
  });

  /* =================== CASH DRAWERS =================== */
  const zReport = (sh) => { const t = AW.shiftTotals(sh); const st = AW.set(); const e = esc; return `<!doctype html><html><head><meta charset="utf-8"><title>Z-report</title><style>@page{size:80mm auto;margin:3mm}body{width:74mm;margin:0 auto;font:12px/1.4 'Courier New',monospace}h1{font-size:15px;text-align:center;margin:0}table{width:100%}td.r{text-align:right}hr{border:0;border-top:1px dashed #000}</style></head><body onload="print()"><h1>${e(st.bizName)}</h1><div style="text-align:center">Z-REPORT · ${e(AW.drawerName(sh.drawer))}</div><hr><div>Opened ${AW.fmtDate(sh.openAt)} ${AW.fmtTime(sh.openAt)} by ${e(AW.staffName(sh.openBy))}</div><div>Closed ${sh.closeAt ? AW.fmtDate(sh.closeAt) + ' ' + AW.fmtTime(sh.closeAt) + ' by ' + e(AW.staffName(sh.closeBy)) : 'still open (X-report)'}</div><hr><table><tr><td>Sales</td><td class="r">${t.count}</td></tr><tr><td>Sales value</td><td class="r">${AW.num(t.total)}</td></tr>${Object.entries(t.byM).map(([m, v]) => `<tr><td>${e(m)}</td><td class="r">${AW.num(v)}</td></tr>`).join('')}</table><hr><table><tr><td>Starting cash</td><td class="r">${AW.num(sh.float)}</td></tr><tr><td>Cash sales</td><td class="r">${AW.num(t.cash)}</td></tr><tr><td>Cash in</td><td class="r">${AW.num(t.ins)}</td></tr><tr><td>Cash out</td><td class="r">−${AW.num(t.outs)}</td></tr><tr><td>Cash refunds</td><td class="r">−${AW.num(t.refundCash)}</td></tr><tr><td><b>Expected cash</b></td><td class="r"><b>${AW.num(t.expected)}</b></td></tr>${sh.closeAt ? `<tr><td>Counted</td><td class="r">${AW.num(sh.counted)}</td></tr><tr><td><b>Difference</b></td><td class="r"><b>${AW.num(sh.counted - sh.expected)}</b></td></tr>` : ''}</table><hr>${Object.entries(t.byStaff).map(([n, v]) => `<div>${e(n)}: ${AW.num(v)}</div>`).join('')}${sh.approvedBy ? `<hr><div>Difference approved by ${e(AW.staffName(sh.approvedBy))}</div>` : ''}</body></html>`; };
  const moveModal = (sh, kind) => AW.modal(AW.mhead(kind === 'in' ? 'Cash put in the drawer' : 'Cash taken out', AW.drawerName(sh.drawer)) + `<div class="col" data-mv>${AW.field('Amount (TZS)', 'amount', '', 'type="number" min="1" inputmode="numeric"')}${AW.field('Why', 'note', '', 'placeholder="' + (kind === 'in' ? 'e.g. More change from the bank' : 'e.g. Paid for transport, money to the owner') + '"')}</div><div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn line" data-close>Cancel</button><button class="btn dark" data-mvs>Save</button></div>`, { bind: (m) => {
    m.querySelector('[data-mvs]').onclick = async () => { const o = AW.formData(m.querySelector('[data-mv]')); const a = Number(o.amount) || 0; if (a <= 0 || !o.note.trim()) return AW.toast('Enter the amount and why'); const x = AW.get('shifts', sh.id); await AW.put('shifts', Object.assign({}, x, { moves: (x.moves || []).concat({ kind, amount: a, note: o.note.trim(), at: Date.now(), by: AW.me.id }) })); AW.closeModal(); AW.toast('Saved'); };
  } });
  AW.page('tills', {
    title: 'Cash drawers', icon: 'money', perm: 'shift',
    render: () => {
      const drawers = AW.shopSet().drawers; const hist = AW.all('shifts').filter((x) => x.closeAt).sort(by('closeAt', 'desc')).slice(0, 20);
      return AW.top('Cash drawers', 'Two drawers: the parts shop and the workshop. Workshop bills, including the parts used on the job, are paid into the workshop drawer.') +
        `<div class="grid g2" style="margin-bottom:16px">${drawers.map((d) => { const sh = AW.openShift(d.id); if (!sh) return `<div class="card cream"><h2>${esc(d.name)}</h2><p class="tiny muted">Closed. Count the starting cash (change) and open it.</p><div class="row" style="gap:8px"><input class="in" type="number" min="0" inputmode="numeric" placeholder="Starting cash (TZS)" data-float="${d.id}"><button class="btn dark" data-open="${d.id}">Open drawer</button></div></div>`;
          const t = AW.shiftTotals(sh); return `<div class="card ${d.id === 'shop' ? 'ink' : 'gold'}"><div class="row"><h2 class="grow" style="margin:0;${d.id === 'shop' ? 'color:var(--ivory)' : ''}">${esc(d.name)}</h2><span class="badge ${d.id === 'shop' ? 'gold' : 'ink'}">Open</span></div><div class="tiny" style="opacity:.75;margin:4px 0 12px">Since ${AW.fmtShort(sh.openAt)} ${AW.fmtTime(sh.openAt)} · ${esc(AW.staffName(sh.openBy))}</div><div class="k tiny" style="opacity:.75">Cash that should be in the drawer</div><div class="num" style="font:700 30px Saira">${tzs(t.expected)}</div><div class="tiny" style="opacity:.8;margin-top:6px">Start ${num(sh.float)} + cash sales ${num(t.cash)} + in ${num(t.ins)} − out ${num(t.outs)} − refunds ${num(t.refundCash)}</div><div class="tiny" style="opacity:.8;margin-top:6px">${t.count} sales · ${Object.entries(t.byM).map(([m, v]) => esc(m) + ' ' + num(v)).join(' · ') || 'no payments yet'}</div><div class="row wrap" style="gap:6px;margin-top:14px"><button class="btn line sm" data-in="${sh.id}">Cash in</button><button class="btn line sm" data-out="${sh.id}">Cash out</button><button class="btn line sm" data-x="${sh.id}">X-report</button><span class="grow"></span><button class="btn ${d.id === 'shop' ? 'gold' : 'dark'} sm" data-close-sh="${sh.id}">Close and count</button></div></div>`; }).join('')}</div>
        <div class="card"><h2>Closed drawers</h2>${hist.length ? `<div class="tw"><table class="t"><thead><tr><th>Drawer</th><th>Opened</th><th>Closed</th><th class="r">Expected</th><th class="r">Counted</th><th class="r">Difference</th><th>Approved by</th><th></th></tr></thead><tbody>${hist.map((x) => { const dif = (x.counted || 0) - (x.expected || 0); return `<tr><td>${esc(AW.drawerName(x.drawer))}</td><td class="tiny">${AW.fmtShort(x.openAt)} ${AW.fmtTime(x.openAt)}</td><td class="tiny">${AW.fmtShort(x.closeAt)} ${AW.fmtTime(x.closeAt)} · ${esc(AW.staffName(x.closeBy))}</td><td class="r num">${num(x.expected)}</td><td class="r num">${num(x.counted)}</td><td class="r num" style="${dif ? 'color:var(--bronze);font-weight:700' : ''}">${dif > 0 ? '+' : ''}${num(dif)}</td><td class="tiny">${x.approvedBy ? esc(AW.staffName(x.approvedBy)) : dif ? '—' : 'Not needed'}</td><td>${AW.can('shift_approve') ? `<button class="btn ghost sm" data-z="${x.id}">Z-report</button>` : ''}</td></tr>`; }).join('')}</tbody></table></div>` : AW.empty('No closed drawers yet')}</div>`;
    },
    after: (root) => {
      root.querySelectorAll('[data-open]').forEach((b) => (b.onclick = async () => { const f = Number(root.querySelector(`[data-float="${b.dataset.open}"]`).value) || 0; if (AW.openShift(b.dataset.open)) return; await AW.put('shifts', { drawer: b.dataset.open, float: f, openAt: Date.now(), openBy: AW.me.id, moves: [] }); AW.toast('Drawer open'); }));
      root.querySelectorAll('[data-in]').forEach((b) => (b.onclick = () => moveModal(AW.get('shifts', b.dataset.in), 'in')));
      root.querySelectorAll('[data-out]').forEach((b) => (b.onclick = () => moveModal(AW.get('shifts', b.dataset.out), 'out')));
      root.querySelectorAll('[data-x]').forEach((b) => (b.onclick = () => AW.saveFile('x-report.html', zReport(AW.get('shifts', b.dataset.x)))));
      root.querySelectorAll('[data-z]').forEach((b) => (b.onclick = () => { const x = AW.get('shifts', b.dataset.z); AW.saveFile(`z-report-${x.drawer}-${AW.dayKey(x.closeAt)}.html`, zReport(x)); }));
      root.querySelectorAll('[data-close-sh]').forEach((b) => (b.onclick = () => {
        const sh = AW.get('shifts', b.dataset.closeSh); const t = AW.shiftTotals(sh);
        AW.modal(AW.mhead('Close and count', AW.drawerName(sh.drawer)) + `<p class="tiny muted" style="margin-top:0">Count the cash in the drawer and type the total. The app shows any difference.</p>${AW.field('Cash counted (TZS)', 'counted', '', 'type="number" min="0" inputmode="numeric"')}<div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn line" data-close>Cancel</button><button class="btn dark" data-cs>Close drawer</button></div>`, { bind: (m) => {
          m.querySelector('[data-cs]').onclick = async () => {
            const v = m.querySelector('[name=counted]').value; if (v === '') return AW.toast('Type the cash you counted'); const counted = Number(v) || 0; const dif = counted - t.expected;
            let approvedBy = '';
            if (dif !== 0) { AW.closeModal(); approvedBy = await AW.approve('shift_approve', 'Cash difference', `${AW.drawerName(sh.drawer)}: expected ${tzs(t.expected)}, counted ${tzs(counted)}. Difference ${dif > 0 ? '+' : ''}${num(dif)}.`); if (!approvedBy) return AW.toast('Not closed. A manager must approve the difference.'); }
            await AW.put('shifts', Object.assign({}, AW.get('shifts', sh.id), { closeAt: Date.now(), closeBy: AW.me.id, counted, expected: t.expected, approvedBy }));
            if (dif !== 0) await AW.note('Cash', `${AW.drawerName(sh.drawer)} closed with a difference of ${num(dif)} TZS`, '#/tills');
            AW.closeModal(); AW.toast('Drawer closed');
          };
        } });
      }));
    }
  });

  /* =================== PARTS SHOP REPORTS =================== */
  AW.page('shopreports', {
    title: 'Parts shop reports', navTitle: 'Shop reports', icon: 'chart', perm: 'shop_reports',
    render: () => {
      const s = ui('sr', { p: 'month' }); const from = AW.periodStart(s.p), to = Date.now() + 1; const costOk = AW.can('stock_cost');
      const sp = AW.splitStats(from, to).shop; const inv = AW.all('invoices').filter((i) => i.kind === 'parts' && i.at >= from && i.at < to);
      const wsLines = []; AW.all('invoices').filter((i) => i.kind === 'workshop' && i.at >= from && i.at < to).forEach((i) => (i.lines || []).filter((l) => l.kind === 'part').forEach((l) => wsLines.push(l)));
      const add = (o, k, v) => (o[k] = (o[k] || 0) + v);
      const byCashier = {}, byGroup = {}, byBrand = {}, byType = {}, byFundi = {}, qtyPart = {}, profGroup = {};
      inv.forEach((i) => { add(byCashier, (i.by && AW.staffName(i.by) !== '—') ? AW.staffName(i.by) : 'Not recorded', i.total); add(byType, { fundi: 'Fundis', customer: 'Registered customers', walkin: 'Walk-in' }[i.ctype] || (i.custId ? 'Registered customers' : 'Walk-in'), i.total); if (i.fundiId) add(byFundi, i.fundiId, i.total);
        (i.lines || []).forEach((l) => { const p = AW.part(l.ref) || {}; const g = p.group || 'Other'; add(byGroup, g, l.price * l.qty); add(byBrand, p.brand || 'No brand', l.price * l.qty); add(qtyPart, l.ref, l.qty); add(profGroup, g, (l.price - (l.cost || 0)) * l.qty); }); });
      wsLines.forEach((l) => add(qtyPart, l.ref, l.qty));
      const top = (o, n, lab) => Object.entries(o).map(([k, v]) => ({ label: lab ? lab(k) : k, v })).sort(by('v', 'desc')).slice(0, n || 8);
      const sold60 = new Set(); AW.all('invoices').filter((i) => i.at >= Date.now() - 60 * AW.DAY).forEach((i) => (i.lines || []).forEach((l) => sold60.add(l.ref)));
      const slow = AW.stock().filter((p) => p.qty > 0 && !sold60.has(p.id)).sort(by((p) => -(p.qty * (p.cost || 0)))).slice(0, 12);
      const outs = AW.stock().filter((p) => p.inInventory && (p.qty || 0) <= 0).slice(0, 15);
      const lost = AW.all('lost').filter((x) => x.at >= from).sort(by('at', 'desc'));
      const comm = AW.all('commissions').filter((c) => c.at >= from && c.at < to && c.status !== 'skipped'); const commAmt = sum(comm, (c) => c.amount - (c.reversed || 0));
      const liab = sum(AW.all('ledger').filter((e) => e.bucket), (e) => e.amount);
      const wsShop = sum(wsLines, (l) => (l.shopPrice != null ? l.shopPrice : l.price) * l.qty), wsCost = sum(wsLines, (l) => (l.cost || 0) * l.qty), wsExtra = sum(wsLines, (l) => (l.price - (l.shopPrice != null ? l.shopPrice : l.price)) * l.qty);
      const rets = AW.all('returns').filter((r) => r.at >= from && r.at < to);
      const card = (t, rows, fmt) => `<div class="card"><h2>${t}</h2>${rows.length ? AW.hbars(rows, fmt || ((v) => tzs(v))) : AW.empty('Nothing in this period')}</div>`;
      return AW.top('Parts shop reports', 'Sales, profit, fast and slow parts, stock-outs, lost sales and fundi commission for the parts shop.', seg(s.p, PERIODS, 'p')) +
        `<div class="grid g4" style="margin-bottom:16px"><a class="card gold kpi lift" href="#/details?k=sales&p=${s.p}&b=parts" style="text-decoration:none;color:inherit"><div class="k">Parts sales</div><div class="v">${tzs(sp.sales)}</div><div class="s">${inv.length} sales · includes parts used on workshop jobs at shop price</div></a>${costOk ? `<a class="card ink kpi lift" href="#/details?k=profit&p=${s.p}&b=parts" style="text-decoration:none"><div class="k">Parts profit</div><div class="v">${tzs(sp.profit)}</div><div class="s">${sp.sales ? Math.round(sp.profit / sp.sales * 100) : 0}% margin</div></a>` : ''}<div class="card champ kpi"><div class="k">Returns</div><div class="v">${tzs(sum(rets, (r) => r.amount))}</div><div class="s">${rets.length} credit notes</div></div>${AW.can('commission_view') ? `<a class="card cream kpi lift" href="#/commission" style="text-decoration:none;color:inherit"><div class="k">Fundi commission</div><div class="v">${tzs(commAmt)}</div><div class="s">${sp.sales ? (commAmt / sp.sales * 100).toFixed(1) : 0}% of sales · ${sp.profit ? (commAmt / sp.profit * 100).toFixed(1) : 0}% of profit · owed now ${num(liab)}</div></a>` : ''}</div>
        <div class="grid g2" style="margin-bottom:16px">${card('Sales by cashier', top(byCashier))}${card('Sales by buyer type', top(byType))}${card('Sales by category', top(byGroup))}${costOk ? card('Profit by category', top(profGroup)) : card('Sales by brand', top(byBrand))}${card('Sales by fundi', top(byFundi, 8, (k) => (AW.fundi(k) || { name: '—' }).name))}${card('Fast movers (pieces sold)', top(qtyPart, 8, (k) => { const p = AW.part(k); return p ? p.type + ' ' + p.number : k; }), (v) => num(v) + ' pcs')}</div>
        <div class="grid g2" style="margin-bottom:16px">
          <div class="card cream"><h2>Parts given to workshop jobs</h2><div class="tiny muted" style="margin-bottom:10px">The shop keeps its normal profit; the extra ${AW.shopSet().workshopAddPct}% of the profit is workshop profit.</div><div class="grid g3"><div><div class="tiny muted">At shop price</div><b class="num">${tzs(wsShop)}</b></div>${costOk ? `<div><div class="tiny muted">Shop profit</div><b class="num">${tzs(wsShop - wsCost)}</b></div>` : ''}<div><div class="tiny muted">Extra to workshop</div><b class="num">${tzs(wsExtra)}</b></div></div></div>
          <div class="card"><h2>Lost sales <span class="badge">${lost.length}</span></h2>${lost.length ? `<div class="list" style="max-height:260px;overflow:auto">${lost.map((x) => `<div class="li"><div class="grow"><b>${esc(x.text || '—')}</b><div class="tiny muted">${esc(x.car || '')}</div></div><span class="tiny muted">${AW.fmtShort(x.at)} · ${esc(AW.staffName(x.by))}</span></div>`).join('')}</div>` : AW.empty('No lost sales logged', 'In Sell parts, log parts people ask for that you do not have.')}</div>
          <div class="card"><h2>Slow movers <span class="tiny muted">(in stock, not sold in 60 days)</span></h2>${slow.length ? `<div class="list">${slow.map((p) => `<div class="li"><div class="grow"><b>${esc(p.type)}</b><div class="tiny muted">${esc(p.number)}</div></div><span class="badge">${p.qty} pcs</span>${costOk ? `<span class="num tiny">${num(p.qty * (p.cost || 0))}</span>` : ''}</div>`).join('')}</div>` : AW.empty('No slow movers')}</div>
          <div class="card"><h2>Out of stock <span class="badge">${outs.length}</span></h2>${outs.length ? `<div class="list">${outs.map((p) => `<div class="li"><div class="grow"><b>${esc(p.type)}</b><div class="tiny muted">${esc(p.number)}</div></div><span class="badge line">${p.qty || 0}</span></div>`).join('')}</div>` : AW.empty('Nothing is out of stock')}</div>
        </div>`;
    },
    after: (root) => { const s = ui('sr'); root.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => { s.p = b.dataset.p; AW.render(); })); }
  });

  /* =================== DETAILS behind every dashboard figure =================== */
  AW.page('details', {
    title: 'Details', icon: 'chart', perm: 'dash', nav: false,
    render: (r) => {
      const k = r.q.k || 'sales', p = r.q.p || 'day', b = r.q.b || ''; const money = AW.can('dash_money');
      if (!money && k !== 'orders') return AW.top('Details') + AW.empty('You do not have access to money figures');
      const from = p === 'yesterday' ? AW.periodStart('day') - AW.DAY : AW.periodStart(p), to = p === 'yesterday' ? AW.periodStart('day') : Date.now() + 1;
      const sp = AW.splitStats(from, to); const all = AW.all('invoices').filter((i) => i.at >= from && i.at < to && (!b || i.kind === b)).sort(by('at', 'desc'));
      const title = { sales: 'Sales', profit: 'Profit', orders: 'Orders' }[k] || 'Sales'; const label = p === 'yesterday' ? 'Yesterday' : pname(p);
      const tot = { sales: sum(all, (i) => i.total), paid: sum(all, AW.invPaid), due: sum(all, AW.invDue), cost: sum(all, (i) => i.cost || 0) };
      const pay = {}; all.forEach((i) => (i.payments || []).forEach((x) => (pay[x.method] = (pay[x.method] || 0) + x.amount)));
      const hours = {}; all.forEach((i) => { const h = new Date(i.at).getHours(); hours[h] = (hours[h] || 0) + (k === 'profit' ? AW.invProfit(i) : i.total); });
      const items = {}; all.forEach((i) => (i.lines || []).forEach((l) => { const v = k === 'profit' ? (l.price - (l.cost || 0)) * l.qty : l.price * l.qty; items[l.name] = (items[l.name] || 0) + v; }));
      const topItems = Object.entries(items).map(([label, v]) => ({ label, v })).sort(by('v', 'desc')).slice(0, 8);
      const tabs = [['day', 'Today'], ['yesterday', 'Yesterday'], ['week', 'This week'], ['month', 'This month'], ['year', 'This year']];
      const ks = [['sales', 'Sales'], ['profit', 'Profit'], ['orders', 'Orders']].filter((x) => money || x[0] === 'orders');
      const href = (o) => '#/details?' + Object.entries(Object.assign({ k, p, b }, o)).filter(([, v]) => v).map(([a, v]) => a + '=' + v).join('&');
      return AW.top(`${title} · ${label}`, b === 'workshop' ? 'Workshop only' : b === 'parts' ? 'Parts shop only' : 'Workshop and parts shop', `<a class="btn line" href="#/dash">${icon('back', 15)} Dashboard</a>`) +
        `<div class="dsel">${[["What", ks.map(([x, t]) => [x === k, href({ k: x }), t]), "d1"], ["When", tabs.map(([x, t]) => [x === p, href({ p: x }), t]), "d2"], ["Business", [["", "Both"], ["workshop", "Workshop"], ["parts", "Parts shop"]].map(([x, t]) => [x === b, href({ b: x || null }), t]), "d3"]].map(([lab, items, cls]) => `<div class="dgrp ${cls}"><span>${lab}</span>${items.map(([on, h, t]) => `<a class="${on ? 'on' : ''}" href="${h}">${t}</a>`).join('')}</div>`).join('')}</div>
        <div class="grid g4" style="margin-bottom:16px">
          ${money ? `<div class="card gold kpi"><div class="k">Sales</div><div class="v">${tzs(b ? (b === 'parts' ? sp.shop.sales : sp.workshop.sales) : sp.shop.sales + sp.workshop.sales)}</div><div class="s">Before VAT · workshop ${num(sp.workshop.sales)} · parts ${num(sp.shop.sales)}</div></div>
          <div class="card ink kpi"><div class="k">Profit</div><div class="v">${tzs(b ? (b === 'parts' ? sp.shop.profit : sp.workshop.profit) : sp.shop.profit + sp.workshop.profit)}</div><div class="s">Workshop ${num(sp.workshop.profit)} · parts ${num(sp.shop.profit)}</div></div>` : ''}
          <div class="card cream kpi"><div class="k">Orders</div><div class="v">${all.length}</div><div class="s">${all.filter((i) => i.kind === 'workshop').length} workshop · ${all.filter((i) => i.kind === 'parts').length} parts shop</div></div>
          ${money ? `<div class="card champ kpi"><div class="k">Paid / not paid</div><div class="v" style="font-size:22px">${tzs(tot.paid)}</div><div class="s">${tot.due ? num(tot.due) + ' not paid yet' : 'Everything paid'}</div></div>` : ''}
        </div>
        ${money ? `<div class="grid g3" style="margin-bottom:16px"><div class="card"><h2>${k === 'profit' ? 'Most profit from' : 'Top items'}</h2>${topItems.length ? AW.hbars(topItems, (v) => tzs(v)) : AW.empty('Nothing yet')}</div><div class="card cream"><h2>By payment method</h2>${Object.keys(pay).length ? AW.hbars(Object.entries(pay).map(([label, v]) => ({ label, v })).sort(by('v', 'desc')), (v) => tzs(v)) : AW.empty('No payments')}</div><div class="card"><h2>By hour</h2>${Object.keys(hours).length ? AW.hbars(Object.entries(hours).sort((a, c) => a[0] - c[0]).map(([h, v]) => ({ label: AW.hhmm(Number(h)), v })), (v) => tzs(v)) : AW.empty('Nothing yet')}</div></div>` : ''}
        <div class="card"><h2>Every ${k === 'orders' ? 'order' : 'sale'} <span class="badge">${all.length}</span></h2>${all.length ? `<div class="tw"><table class="t"><thead><tr><th>Time</th><th>No.</th><th>Customer</th><th>Where</th><th>Items</th>${money ? `<th class="r">Total</th>${AW.can('stock_cost') ? '<th class="r">Profit</th>' : ''}<th>Paid</th>` : ''}<th>By</th></tr></thead><tbody>${all.map((i) => `<tr class="click" data-inv="${i.id}"><td class="tiny" style="white-space:nowrap">${p === 'day' || p === 'yesterday' ? AW.fmtTime(i.at) : AW.fmtShort(i.at) + ' ' + AW.fmtTime(i.at)}</td><td><b>${esc(i.no)}</b></td><td>${esc(i.name || 'Walk-in')}${i.plate ? `<div class="tiny muted">${esc(i.plate)}</div>` : ''}${i.fundiCode ? `<div class="tiny muted">Fundi ${esc(i.fundiCode)}</div>` : ''}</td><td><span class="badge ${i.kind === 'workshop' ? 'ink' : 'gold'}">${i.kind === 'workshop' ? 'Workshop' : 'Parts'}</span></td><td class="tiny">${esc((i.lines || []).map((l) => (l.qty > 1 ? l.qty + ' × ' : '') + l.name).join(', '))}</td>${money ? `<td class="r num"><b>${num(i.total)}</b></td>${AW.can('stock_cost') ? `<td class="r num">${num(AW.invProfit(i))}</td>` : ''}<td>${AW.invDue(i) ? `<span class="badge warn">${num(AW.invDue(i))} due</span>` : `<span class="tiny">${esc((i.payments || []).map((x) => x.method).join(', '))}</span>`}</td>` : ''}<td class="tiny">${esc(AW.staffName(i.by))}</td></tr>`).join('')}</tbody></table></div>` : AW.empty('No sales in this period')}</div>`;
    },
    after: (root) => { root.querySelectorAll('[data-inv]').forEach((b) => (b.onclick = () => { if (AW.can('invoices_view')) AW.go('#/invoice/' + b.dataset.inv); })); }
  });
})();
