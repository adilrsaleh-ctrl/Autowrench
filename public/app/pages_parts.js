/* AutoWrench parts shop pages: sell, inventory, car matching, purchases, suppliers, most sold, parts catalogue */
(function () {
  'use strict';
  const AW = window.AW, { esc, icon, tzs, num, sum, by } = AW;
  const ui = (k, d) => (AW.ui[k] = AW.ui[k] || d);
  const refocus = (sel) => { const n = document.querySelector(sel); if (n) { n.focus(); n.setSelectionRange && n.setSelectionRange(n.value.length, n.value.length); } };
  const liveSearch = (root, sel, s, key) => { const q = root.querySelector(sel); if (q) q.oninput = () => { s[key || 'q'] = q.value; clearTimeout(s.t); s.t = setTimeout(() => { AW.render(); refocus(sel); }, 220); }; };
  const thumb = (p, cls) => p && p.photo ? `<img src="${p.photo}" alt="" class="thumb ${cls || ''}" data-zoom="${p.id}">` : `<span class="thumb ph ${cls || ''}">${icon('camera', 15)}</span>`;
  const stockTxt = (p) => p.qty > 0 ? `<span class="badge ${p.alertOn && p.qty <= p.alert ? 'warn' : ''}">${p.qty} in stock</span>` : `<span class="badge line">Not in stock</span>`;
  const bindZoom = (root) => root.querySelectorAll('[data-zoom]').forEach((im) => (im.onclick = (e) => { e.stopPropagation(); AW.viewPhoto(AW.part(im.dataset.zoom).photo); }));
  const fitsSummary = (p) => { const vs = (p.fits || []).map(AW.variant).filter(Boolean); if (!vs.length) return 'Not matched to any car yet'; const models = [...new Set(vs.map((v) => v.make + ' ' + v.model))]; return models.slice(0, 4).join(', ') + (models.length > 4 ? ` +${models.length - 4} more` : '') + ` · ${vs.length} variant${vs.length > 1 ? 's' : ''}`; };

  /* =================== MATCH WITH: make > model > variants =================== */
  AW.matchModal = (part, onDone) => {
    const sel = new Set((part.fits || []).flatMap(AW.vx)); /* old merged ids show as the new lines they became */ const st = { makes: new Set(), models: new Set(), eng: '' };
    [...sel].map(AW.variant).filter(Boolean).forEach((v) => { st.makes.add(v.make); st.models.add(v.make + '|' + v.model); });
    const key = (mk, md) => mk + '|' + md;
    const engCodes = (e) => (String(e || '').match(/\b(?:\d[A-Z]{1,3}(?:-[A-Z]{1,5})?|[A-Z]{1,4}\d{1,3}[A-Z]{0,4}(?:-[A-Z]{1,5})?)\b/g) || []).filter((c) => /[A-Z]/.test(c) && c.length >= 3);
    const engOk = (v) => !st.eng || engCodes(v.engine).includes(st.eng);
    const vsOf = (k) => { const [mk, md] = k.split('|'); return AW.vlist(mk, md); };
    const draw = () => {
      const makes = AW.makes(); const chosenMakes = makes.filter((m) => st.makes.has(m));
      const models = [...st.models].filter((k) => st.makes.has(k.split('|')[0]));
      const allVs = models.flatMap(vsOf); const engines = [...new Set(allVs.flatMap((v) => engCodes(v.engine)))].sort().slice(0, 24);
      const cnt = (fn) => [...sel].map(AW.variant).filter((v) => v && fn(v)).length;
      return AW.mhead('Match with cars', `${part.type} · ${part.number}`) +
        `<div class="row wrap" style="gap:8px;margin-bottom:12px"><span class="badge ink">${sel.size} variant${sel.size === 1 ? '' : 's'} chosen</span>${[...new Set([...sel].map(AW.variant).filter(Boolean).map((v) => v.make + ' ' + v.model))].slice(0, 8).map((t) => `<span class="badge">${esc(t)}</span>`).join('')}${sel.size ? `<button class="btn ghost sm" data-clear>Clear all</button>` : ''}</div>
        <div class="field"><span>1. Makes: tap as many as you need</span></div><div class="row wrap" style="gap:6px;margin:6px 0 12px">${makes.map((m) => `<button class="chip ${st.makes.has(m) ? 'on' : ''}" data-mk="${esc(m)}" aria-pressed="${st.makes.has(m)}">${st.makes.has(m) ? icon('check', 12, 3) : ''}${esc(m)}${cnt((v) => v.make === m) ? ` <span class="n">${cnt((v) => v.make === m)}</span>` : ''}</button>`).join('')}</div>
        ${chosenMakes.length ? `<div class="field"><span>2. Models: tap as many as you need</span></div>${chosenMakes.map((mk) => { const allMd = AW.models(mk).every((md) => st.models.has(key(mk, md))); return `<div class="row" style="gap:8px;margin:8px 0 4px"><span class="tiny muted grow" style="font-weight:700;letter-spacing:1px">${esc(mk.toUpperCase())}</span><button class="btn ${allMd ? 'dark' : 'line'} sm" data-mkall="${esc(mk)}" aria-pressed="${allMd}">${allMd ? icon('check', 13) + ' All models' : 'All models'}</button></div><div class="row wrap" style="gap:6px;margin-bottom:6px">${AW.models(mk).map((md) => { const k = key(mk, md); const on = st.models.has(k); const n = cnt((v) => v.make === mk && v.model === md); return `<button class="chip ${on ? 'on' : ''}" data-md="${esc(k)}" aria-pressed="${on}">${on ? icon('check', 12, 3) : ''}${esc(md)}${n ? ` <span class="n">${n}</span>` : ''}</button>`; }).join('')}</div>`; }).join('')}` : `<p class="tiny muted">Choose one or more makes to start.</p>`}
        ${models.length ? `<div class="row wrap" style="margin:14px 0 8px;gap:8px"><div class="field grow"><span>3. Variants of the ${models.length} chosen model${models.length === 1 ? '' : 's'}</span></div><button class="btn line sm" data-allall>Tick every variant</button></div>
          ${engines.length > 1 ? `<div class="row wrap" style="gap:6px;margin-bottom:8px"><span class="tiny muted">Filter by engine:</span><button class="chip ${!st.eng ? 'on' : ''}" data-eng="">All</button>${engines.map((e) => `<button class="chip ${st.eng === e ? 'on' : ''}" data-eng="${esc(e)}">${esc(e)}</button>`).join('')}${st.eng ? `<button class="btn ghost sm" data-tickeng>Tick all ${esc(st.eng)}</button>` : ''}</div>` : ''}
          <div class="vlist">${models.map((k) => { const vs = vsOf(k).filter(engOk); if (!vs.length) return ''; const allOn = vs.every((v) => sel.has(v.id)); return `<div class="row" style="gap:8px;margin:6px 0 2px;position:sticky;top:0;background:var(--ivory,#FFF8E6);z-index:1;padding:4px 0"><b class="grow">${esc(k.replace('|', ' '))}</b><span class="tiny muted">${vs.filter((v) => sel.has(v.id)).length} of ${vs.length}</span><button class="btn ${allOn ? 'dark' : 'line'} sm" data-modall="${esc(k)}">${allOn ? icon('check', 13) + ' All variants' : 'All variants'}</button></div>${vs.map((v) => `<label class="vrow ${sel.has(v.id) ? 'on' : ''}"><input type="checkbox" data-v="${v.id}" ${sel.has(v.id) ? 'checked' : ''}><div class="grow"><b>${esc(v.chassis)}</b> <span class="tiny muted">${esc(v.gen || '')}</span><div class="tiny">${esc(AW.vj(v.engine, v.desc, v.drive, v.years))}</div></div></label>`).join('')}`; }).join('')}</div>` : ''}
        <div class="row wrap" style="margin-top:16px"><button class="btn ghost sm" data-missing>${icon('bell', 14)} Car not in the list? Tell the owner</button><span class="grow"></span><button class="btn line" data-close>Cancel</button><button class="btn dark" data-msave>Save matches</button></div>`;
    };
    const m = AW.modal('<div data-mm></div>', { wide: true, nofocus: true }); const box = m.querySelector('[data-mm]');
    const paint = () => {
      const vl = box.querySelector('.vlist'); const sc = vl ? vl.scrollTop : 0;
      box.innerHTML = draw();
      const vl2 = box.querySelector('.vlist'); if (vl2) vl2.scrollTop = sc;
      box.querySelectorAll('[data-close]').forEach((b) => (b.onclick = () => AW.closeModal()));
      box.querySelectorAll('[data-mk]').forEach((b) => (b.onclick = () => { const k = b.dataset.mk; if (st.makes.has(k)) st.makes.delete(k); else st.makes.add(k); paint(); }));
      box.querySelectorAll('[data-md]').forEach((b) => (b.onclick = () => { const k = b.dataset.md; if (st.models.has(k)) st.models.delete(k); else st.models.add(k); paint(); }));
      box.querySelectorAll('[data-mkall]').forEach((b) => (b.onclick = () => { const mk = b.dataset.mkall; const ks = AW.models(mk).map((md) => key(mk, md)); const all = ks.every((k) => st.models.has(k)); ks.forEach((k) => (all ? st.models.delete(k) : st.models.add(k))); paint(); }));
      box.querySelectorAll('[data-eng]').forEach((b) => (b.onclick = () => { st.eng = b.dataset.eng; paint(); }));
      const shownModels = () => [...st.models].filter((k) => st.makes.has(k.split('|')[0]));
      box.querySelectorAll('[data-modall]').forEach((b) => (b.onclick = () => { const vs = vsOf(b.dataset.modall).filter(engOk); const allOn = vs.every((v) => sel.has(v.id)); vs.forEach((v) => (allOn ? sel.delete(v.id) : sel.add(v.id))); paint(); }));
      const aa = box.querySelector('[data-allall]'); if (aa) aa.onclick = () => { shownModels().flatMap(vsOf).filter(engOk).forEach((v) => sel.add(v.id)); paint(); };
      const te = box.querySelector('[data-tickeng]'); if (te) te.onclick = () => { shownModels().flatMap(vsOf).filter(engOk).forEach((v) => sel.add(v.id)); paint(); };
      const cl = box.querySelector('[data-clear]'); if (cl) cl.onclick = () => { sel.clear(); paint(); };
      box.querySelectorAll('[data-v]').forEach((c) => (c.onchange = () => { if (c.checked) sel.add(c.dataset.v); else sel.delete(c.dataset.v); paint(); }));
      box.querySelector('[data-missing]').onclick = () => missingCarModal(part);
      box.querySelector('[data-msave]').onclick = async () => { const p = Object.assign({}, AW.part(part.id) || part, { fits: [...sel] }); await AW.savePart(p); AW.closeModal(); AW.toast(`Matched to ${sel.size} variant${sel.size === 1 ? '' : 's'}`); if (onDone) onDone(p); };
    };
    paint();
  };
  const missingCarModal = (part) => {
    AW.modal(AW.mhead('Car not in the list', 'The owner gets a notification so the car can be added.') + `<div class="col" data-mc><div class="grid" style="grid-template-columns:1fr 1fr;gap:10px">${AW.field('Make', 'make', '')}${AW.field('Model', 'model', '')}</div><div class="grid" style="grid-template-columns:1fr 1fr 1fr;gap:10px">${AW.field('Chassis code', 'chassis', '', 'placeholder="e.g. NCP131"')}${AW.field('Engine', 'engine', '', 'placeholder="e.g. 1NZ-FE"')}${AW.field('Years', 'years', '', 'placeholder="2010-2014"')}</div></div><div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn line" data-close>Cancel</button><button class="btn dark" data-send>Send to owner</button></div>`, { bind: (m) => {
      m.querySelector('[data-send]').onclick = async () => { const o = AW.formData(m.querySelector('[data-mc]')); if (!o.make || !o.model) return AW.toast('Enter at least make and model'); await AW.note('Missing car', `Add car: ${o.make} ${o.model} ${o.chassis} ${o.engine} ${o.years}`.trim() + (part ? ` (needed for ${part.type} ${part.number})` : '') + ` · from ${AW.me.name}`, '#/matching?add=1'); AW.closeModal(); AW.toast('Sent. The owner will add the car.'); };
    } });
  };

  /* =================== PART EDITOR =================== */
  AW.partModal = (p, opts) => {
    opts = opts || {}; const isNew = !p; p = p ? AW.clone(p) : { number: '', type: opts.type || '', group: '', brand: '', cost: 0, price: 0, qty: 0, inInventory: true, fits: [], alertOn: false, alert: 2, photo: '', other: '' };
    const st = { tq: '' }; const costOk = AW.can('stock_cost');
    const draw = () => {
      const types = st.tq ? AW.allTypes().filter((x) => (x.t + ' ' + x.s + ' ' + x.g).toLowerCase().includes(st.tq.toLowerCase())).slice(0, 10) : [];
      const margin = p.price && p.cost ? Math.round((p.price - p.cost) / p.price * 100) : null;
      return AW.mhead(isNew ? 'Add a part' : `${p.type || 'Part'}`, isNew ? 'Cost and selling price are required. Every part needs a photo.' : p.number) +
        `<div class="grid" style="grid-template-columns:150px minmax(0,1fr);gap:18px" data-pgrid><div><button class="photo-big" data-ph>${p.photo ? `<img src="${p.photo}" alt="">` : `${icon('camera', 26)}<span>Take or choose a photo</span>`}</button>${p.photo ? `<button class="btn ghost sm" style="width:100%;margin-top:6px" data-ph2>Replace photo</button>` : `<div class="tiny" style="color:var(--bronze);margin-top:6px;text-align:center">Needs a photo</div>`}</div>
        <div class="col" data-pf>
          <div class="grid" style="grid-template-columns:1fr 1fr;gap:10px">${AW.field('Part number', 'number', p.number, 'placeholder="e.g. 90915-YZZE1" style="text-transform:uppercase"')}${AW.field('Brand', 'brand', p.brand, 'placeholder="Masuma, Toyota, ..."')}</div>
          <div class="field"><span>Part type</span></div>${p.type ? `<div class="row"><span class="chip on">${esc(p.type)}</span><span class="tiny muted">${esc(p.group || AW.partGroupOf(p.type) || '')}</span><button class="btn ghost sm" data-chtype>Change</button></div>` : `<label class="search" style="flex:none">${icon('search', 16)}<input class="in" id="tq" placeholder="Search part type, e.g. brake pads" value="${esc(st.tq)}"></label>${types.length ? `<div class="list" style="max-height:180px;overflow:auto">${types.map((x) => `<button class="li pickrow" data-type="${esc(x.t)}" data-g="${esc(x.g)}"><span class="grow">${esc(x.t)}</span><span class="tiny muted">${esc(x.g)} › ${esc(x.s)}</span></button>`).join('')}</div>` : ''}`}
          ${AW.field('Other numbers (optional)', 'other', p.other, 'placeholder="OEM or cross-reference numbers"')}
          <label class="field"><span>Description (optional)</span><textarea class="in" name="desc" rows="2" placeholder="e.g. Front, left side. Ceramic pads with wear sensor.">${esc(p.desc || '')}</textarea></label>
          <label class="field"><span>Bin location (optional)</span><input class="in" name="bin" value="${esc(p.bin || '')}" placeholder="e.g. Shelf B, row 3, bin 12" style="text-transform:uppercase"></label>
          <div class="grid" style="grid-template-columns:repeat(3,1fr);gap:10px">${costOk ? AW.field('Cost price (TZS)', 'cost', p.cost || '', 'type="number" min="0" inputmode="numeric"') : ''}${AW.field('Selling price (TZS)', 'price', p.price || '', 'type="number" min="0" inputmode="numeric"')}${AW.field('Quantity in stock', 'qty', p.qty || 0, 'type="number" inputmode="numeric"')}</div>
          ${costOk && margin != null ? `<div class="tiny">Profit per piece <b class="num">${tzs(p.price - p.cost)}</b> · ${margin}% margin</div>` : ''}
          <div class="row" style="gap:10px"><button class="toggle ${p.alertOn ? 'on' : ''}" data-alert aria-label="Low stock alert"></button><span class="grow">Low stock alert</span>${p.alertOn ? `<label class="row tiny" style="gap:6px">when at or below <input class="in" style="width:70px;min-height:34px" type="number" min="0" name="alert" value="${p.alert || 0}"></label>` : ''}</div>
          <div class="card cream" style="padding:12px;margin-top:4px"><div class="row"><div class="grow"><b>Fits these cars</b><div class="tiny muted">${esc(fitsSummary(p))}</div></div>${AW.can('catalogue_edit') ? `<button class="btn line sm" data-match>${icon('link', 14)} Match with</button>` : ''}</div></div>
        </div></div>
        <div class="row" style="justify-content:flex-end;margin-top:18px">${!isNew && AW.can('stock_edit') ? `<button class="btn ghost" style="margin-right:auto" data-rmstock>${icon('trash', 15)} Remove from inventory</button>` : ''}<button class="btn line" data-close>Cancel</button>${AW.can('stock_edit') ? `<button class="btn dark" data-psave>${isNew ? 'Add part' : 'Save'}</button>` : ''}</div>`;
    };
    const m = AW.modal('<div data-pm></div>', { wide: true, nofocus: !isNew }); const box = m.querySelector('[data-pm]');
    const keep = () => { const f = box.querySelector('[data-pf]'); if (!f) return; const o = AW.formData(f); p.number = (o.number || '').toUpperCase().trim(); p.brand = o.brand; p.other = o.other; if (o.desc !== undefined) p.desc = String(o.desc).trim(); if (o.bin !== undefined) p.bin = String(o.bin).trim().toUpperCase(); if (o.cost !== undefined) p.cost = Number(o.cost) || 0; p.price = Number(o.price) || 0; p.qty = Number(o.qty) || 0; if (o.alert !== undefined) p.alert = Number(o.alert) || 0; };
    const paint = (focus) => {
      box.innerHTML = draw();
      const ph = () => { keep(); AW.photoInput((url) => { p.photo = url; paint(); }); };
      box.querySelector('[data-ph]').onclick = () => (p.photo ? AW.viewPhoto(p.photo) : ph()); const ph2 = box.querySelector('[data-ph2]'); if (ph2) ph2.onclick = ph;
      const tq = box.querySelector('#tq'); if (tq) tq.oninput = () => { keep(); st.tq = tq.value; paint('#tq'); };
      box.querySelectorAll('[data-type]').forEach((b) => (b.onclick = () => { keep(); p.type = b.dataset.type; p.group = b.dataset.g; paint(); }));
      const ct = box.querySelector('[data-chtype]'); if (ct) ct.onclick = () => { keep(); p.type = ''; paint('#tq'); };
      box.querySelector('[data-alert]').onclick = () => { keep(); p.alertOn = !p.alertOn; paint(); };
      const mt = box.querySelector('[data-match]'); if (mt) mt.onclick = () => { keep(); if (!p.number || !p.type) return AW.toast('Enter the part number and type first'); if (!p.id) { const ex = AW.partByNumber(p.number); p.id = ex && AW.slug(ex.number) === AW.slug(p.number) ? ex.id : 'p' + AW.slug(p.number); } const tmp = Object.assign({}, AW.part(p.id) || {}, p); AW.matchModal(tmp, (np) => { p.fits = np.fits; AW.partModal(p, Object.assign({}, opts)); }); };
      const rs = box.querySelector('[data-rmstock]'); if (rs) rs.onclick = async () => { if (await AW.confirm('Remove from inventory?', 'The part number stays in the catalogue with its car matches. Stock goes to 0.', 'Remove')) { await AW.savePart(Object.assign({}, p, { inInventory: false, qty: 0 })); AW.toast('Removed from inventory'); } };
      const sv = box.querySelector('[data-psave]'); if (sv) sv.onclick = async () => {
        keep(); if (!p.number) return AW.toast('Enter the part number'); if (!p.type) return AW.toast('Choose the part type');
        if (opts.stock !== false && (!p.price || (costOk && !p.cost))) return AW.toast('Cost price and selling price are required');
        if (isNew) { const ex = AW.partByNumber(p.number); if (ex && AW.slug(ex.number) === AW.slug(p.number)) { p = Object.assign({}, ex, p, { id: ex.id, fits: [...new Set((ex.fits || []).concat(p.fits || []))] }); } else p.id = 'p' + AW.slug(p.number); }
        p.group = p.group || AW.partGroupOf(p.type) || ''; if (opts.stock !== false) p.inInventory = true;
        await AW.savePart(p); AW.closeModal(); AW.toast(p.photo ? 'Part saved' : 'Part saved. Add a photo when you can.');
      };
      if (focus) refocus(focus);
    };
    paint(isNew ? '[name=number]' : null);
  };

  /* =================== INVENTORY =================== */
  AW.page('inventory', {
    title: 'Inventory', icon: 'box', perm: 'stock_view',
    render: (r) => {
      const s = ui('inv2', { g: 'All', q: '', f: 'All' }); if (r.q.nophoto) s.f = 'Needs photo';
      const costOk = AW.can('stock_cost'); let list = AW.parts();
      const groups = [...new Set(list.map((p) => p.group).filter(Boolean))].sort();
      if (s.g !== 'All') list = list.filter((p) => p.group === s.g);
      if (s.f === 'Low stock') list = list.filter((p) => p.alertOn && p.qty <= p.alert); if (s.f === 'Out of stock') list = list.filter((p) => (p.qty || 0) <= 0); if (s.f === 'Needs photo') list = list.filter((p) => !p.photo); if (s.f === 'In stock') list = list.filter((p) => (p.qty || 0) > 0); if (s.f === 'No price yet') list = list.filter((p) => !p.price);
      if (s.q) { const q = s.q.toLowerCase(); list = list.filter((p) => (p.number + ' ' + p.type + ' ' + (p.brand || '') + ' ' + (p.other || '') + ' ' + (p.desc || '') + ' ' + (p.bin || '')).toLowerCase().includes(q)); }
      list.sort(by('type'));
      const all = AW.parts(); const inSt = all.filter((p) => (p.qty || 0) > 0); const value = sum(all, (p) => Math.max(0, p.qty) * (p.cost || 0)), sell = sum(all, (p) => Math.max(0, p.qty) * (p.price || 0));
      return AW.top('Inventory', `${all.length} part numbers in the catalogue · ${inSt.length} in stock · ${num(sum(all, (p) => Math.max(0, p.qty || 0)))} pieces`, `${AW.can('stock_edit') ? `<button class="btn line" data-import>${icon('down', 16)} Import Excel or CSV</button><button class="btn gold" data-add>${icon('plus', 16)} Add a part</button>` : ''}`) +
        (costOk ? `<div class="grid g4" style="margin-bottom:16px"><div class="card ink kpi"><div class="k">Stock value at cost</div><div class="v">${tzs(value)}</div></div><div class="card gold kpi"><div class="k">Stock value at selling price</div><div class="v">${tzs(sell)}</div></div><div class="card champ kpi"><div class="k">Possible profit</div><div class="v">${tzs(sell - value)}</div></div><div class="card cream kpi"><div class="k">Low stock</div><div class="v">${AW.lowStock().length}</div><div class="s">${all.filter((p) => !p.price).length} have no price yet</div></div></div>` : '') +
        `<div class="row wrap" style="margin-bottom:12px">${AW.searchBox('vq', 'Search number, part name, brand', s.q)}<div class="seg">${['All', 'In stock', 'Low stock', 'Out of stock', 'No price yet', 'Needs photo'].map((f) => `<button class="${s.f === f ? 'on' : ''}" data-f="${f}">${f}</button>`).join('')}</div></div>
        <div class="row wrap" style="gap:6px;margin-bottom:14px">${['All'].concat(groups).map((g) => `<button class="chip ${s.g === g ? 'on' : ''}" data-g="${esc(g)}">${esc(g)}</button>`).join('')}</div>
        <div class="card">${list.length ? `<div class="tw"><table class="t"><thead><tr><th></th><th>Part</th><th>Fits</th><th class="r">Stock</th>${costOk ? '<th class="r">Cost</th>' : ''}<th class="r">Price</th>${costOk ? '<th class="r">Profit</th>' : ''}<th>Alert</th></tr></thead><tbody>${list.map((p) => `<tr class="click" data-p="${p.id}"><td style="width:52px">${thumb(p)}</td><td><b style="font-weight:600">${esc(p.type)}</b><div class="tiny muted">${esc(p.number)}${p.brand ? ' · ' + esc(p.brand) : ''}</div>${p.desc ? `<div class="tiny" style="max-width:260px">${esc(p.desc)}</div>` : ''}${p.bin ? `<div class="tiny" style="margin-top:2px"><span class="badge line" title="Bin location">${icon('box', 11)} ${esc(p.bin)}</span></div>` : ''}</td><td class="tiny muted" style="max-width:220px">${esc(fitsSummary(p))}</td><td class="r"><b class="num" style="${(p.qty || 0) <= 0 ? 'color:var(--bronze)' : ''}">${p.qty || 0}</b></td>${costOk ? `<td class="r num">${num(p.cost)}</td>` : ''}<td class="r num">${p.price ? `<b>${num(p.price)}</b>` : '<span class="tiny muted" style="white-space:nowrap">No price yet</span>'}</td>${costOk ? `<td class="r num">${p.price && p.cost ? num(p.price - p.cost) : '—'}</td>` : ''}<td>${p.alertOn ? `<span class="badge ${p.qty <= p.alert ? 'warn' : ''}">at ${p.alert}</span>` : '<span class="tiny muted">Off</span>'}</td></tr>`).join('')}</tbody></table></div>` : AW.empty('No parts here', AW.can('stock_edit') ? 'Add parts one by one, import a supplier list, or add stock from the Parts catalogue.' : '')}</div>`;
    },
    after: (root) => {
      const s = ui('inv2');
      root.querySelectorAll('[data-f]').forEach((b) => (b.onclick = () => { s.f = b.dataset.f; if (location.hash.includes('nophoto')) location.hash = '#/inventory'; else AW.render(); }));
      root.querySelectorAll('[data-g]').forEach((b) => (b.onclick = () => { s.g = b.dataset.g; AW.render(); }));
      liveSearch(root, '#vq', s);
      root.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => AW.partModal(AW.part(b.dataset.p))));
      const a = root.querySelector('[data-add]'); if (a) a.onclick = () => AW.partModal(null);
      const im = root.querySelector('[data-import]'); if (im) im.onclick = importModal;
      bindZoom(root);
    }
  });

  /* ---------- import supplier Excel / CSV ---------- */
  const parseCSV = (text) => { const rows = []; let row = [], cell = '', q = false; for (let i = 0; i < text.length; i++) { const ch = text[i]; if (q) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; } else if (ch === '"') q = true; else if (ch === ',' || ch === ';' || ch === '\t') { row.push(cell); cell = ''; } else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else if (ch !== '\r') cell += ch; } if (cell || row.length) { row.push(cell); rows.push(row); } return rows.filter((r) => r.some((c) => String(c).trim())); };
  const loadXLSX = () => window.XLSX ? Promise.resolve(window.XLSX) : new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'vendor/xlsx.full.min.js'; sc.onload = () => res(window.XLSX); sc.onerror = () => rej(new Error('Could not load the Excel reader')); document.head.appendChild(sc); });
  const importModal = () => {
    const st = { rows: null, head: 0, map: {}, rate: 1, cur: 'TZS', supplier: '', name: '' };
    const draw = () => {
      if (!st.rows) return AW.mhead('Import a supplier list', 'Excel (.xlsx) or CSV. Parts come in with quantity 0; you only enter what you have.') + `<button class="dropzone" data-file>${icon('down', 26)}<b>Choose a file</b><span class="tiny muted">The app reads the columns and suggests where each one goes.</span></button>`;
      const head = st.rows[st.head] || []; const body = st.rows.slice(st.head + 1);
      const opt = (k) => `<select class="in" data-map="${k}"><option value="">Not in file</option>${head.map((h, i) => `<option value="${i}" ${String(st.map[k]) === String(i) ? 'selected' : ''}>${esc(h || 'Column ' + (i + 1))}</option>`).join('')}</select>`;
      const prev = body.slice(0, 6).map((r) => { const num_ = r[st.map.number] || ''; const desc = r[st.map.desc] || ''; const app_ = r[st.map.app] || ''; const ty = AW.guessType(desc); const fits = AW.matchFits(app_ + ' ' + desc); return { num_, desc, ty, fits, price: r[st.map.price] }; });
      const placed = body.filter((r) => AW.guessType(r[st.map.desc] || '')).length;
      return AW.mhead('Import: match the columns', `${body.length} rows found in ${esc(st.name)}`) +
        `<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px"><label class="field"><span>Part number column</span>${opt('number')}</label><label class="field"><span>Description / part name</span>${opt('desc')}</label><label class="field"><span>Application (cars, chassis)</span>${opt('app')}</label><label class="field"><span>Price column</span>${opt('price')}</label><label class="field"><span>Brand column</span>${opt('brand')}</label><label class="field"><span>Bin location column</span>${opt('bin')}</label></div>
        <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-top:10px"><label class="field"><span>Price currency</span><select class="in" data-cur>${['TZS', 'CNY', 'USD', 'AED', 'JPY'].map((c) => `<option ${st.cur === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>${st.cur !== 'TZS' ? `<label class="field"><span>1 ${st.cur} = how many TZS</span><input class="in" type="number" data-rate value="${st.rate}"></label>` : ''}<label class="field"><span>Header row</span><input class="in" type="number" min="1" data-head value="${st.head + 1}"></label></div>
        <div class="card cream" style="margin-top:14px;padding:12px"><div class="row tiny" style="margin-bottom:6px"><b class="grow">Preview</b><span>${placed} of ${body.length} rows placed into part groups automatically</span></div><div class="tw"><table class="t"><thead><tr><th>Number</th><th>Description</th><th>Goes to</th><th>Cars matched</th><th class="r">Cost TZS</th></tr></thead><tbody>${prev.map((x) => `<tr><td class="num">${esc(x.num_)}</td><td class="tiny">${esc(String(x.desc).slice(0, 40))}</td><td class="tiny">${x.ty ? esc(x.ty.g + ' › ' + x.ty.t) : '<span style="color:var(--bronze)">Review</span>'}</td><td class="tiny">${x.fits.length}</td><td class="r num">${x.price ? num(Number(String(x.price).replace(/[^\d.]/g, '')) * (st.cur === 'TZS' ? 1 : st.rate)) : '—'}</td></tr>`).join('')}</tbody></table></div><div class="tiny muted" style="margin-top:6px">Rows the app cannot place are imported as "Unsorted" so you can choose the group later. Every imported part is flagged until it has a photo.</div></div>
        <div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn line" data-close>Cancel</button><button class="btn dark" data-go ${st.map.number === undefined || st.map.number === '' ? 'disabled' : ''}>Import ${body.length} parts</button></div>`;
    };
    const m = AW.modal('<div data-im></div>', { wide: true, nofocus: true }); const box = m.querySelector('[data-im]');
    const guess = () => { const head = (st.rows[st.head] || []).map((h) => String(h).toLowerCase()); const f = (re) => head.findIndex((h) => re.test(h)); const set = (k, i) => { if (i >= 0) st.map[k] = i; }; st.map = {}; set('number', f(/part ?no|part ?number|oem|^no\.?$|code|item/)); set('desc', f(/desc|name|product|item name/)); set('app', f(/applic|model|car|vehicle|fit/)); set('price', f(/price|cost|unit/)); set('brand', f(/brand|make/)); set('bin', f(/bin|shelf|location|rack/)); };
    const paint = () => {
      box.innerHTML = draw();
      const fb = box.querySelector('[data-file]'); if (fb) fb.onclick = () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.csv,.xlsx,.xls,.txt'; i.onchange = async () => { const f = i.files[0]; if (!f) return; st.name = f.name; try { if (/\.xlsx?$/i.test(f.name)) { const X = await loadXLSX(); const wb = X.read(await f.arrayBuffer(), { type: 'array' }); const ws = wb.Sheets[wb.SheetNames[0]]; st.rows = X.utils.sheet_to_json(ws, { header: 1, defval: '' }).filter((r) => r.some((c) => String(c).trim())); } else st.rows = parseCSV(await f.text()); st.head = Math.max(0, st.rows.findIndex((r) => r.filter((c) => String(c).trim()).length >= 2)); guess(); paint(); } catch (e) { AW.toast(e.message || 'Could not read the file'); } }; i.click(); };
      box.querySelectorAll('[data-map]').forEach((sl) => (sl.onchange = () => { st.map[sl.dataset.map] = sl.value === '' ? undefined : Number(sl.value); paint(); }));
      const cu = box.querySelector('[data-cur]'); if (cu) cu.onchange = () => { st.cur = cu.value; st.rate = { TZS: 1, CNY: 350, USD: 2500, AED: 680, JPY: 17 }[st.cur]; paint(); };
      const ra = box.querySelector('[data-rate]'); if (ra) ra.onchange = () => { st.rate = Number(ra.value) || 1; paint(); };
      const hd = box.querySelector('[data-head]'); if (hd) hd.onchange = () => { st.head = Math.max(0, (Number(hd.value) || 1) - 1); guess(); paint(); };
      const go = box.querySelector('[data-go]'); if (go) go.onclick = async () => {
        go.disabled = true; go.textContent = 'Importing…';
        const body = st.rows.slice(st.head + 1); const out = []; const seen = new Set();
        body.forEach((r) => { const number = String(r[st.map.number] || '').trim().toUpperCase(); if (!number || seen.has(AW.slug(number))) return; seen.add(AW.slug(number)); const desc = String(r[st.map.desc] || ''); const ty = AW.guessType(desc); const ex = AW.partByNumber(number); const fits = AW.matchFits(String(r[st.map.app] || '') + ' ' + desc); const cost = Math.round(Number(String(r[st.map.price] || '').replace(/[^\d.]/g, '')) * (st.cur === 'TZS' ? 1 : st.rate)) || 0;
          const base = ex && AW.slug(ex.number) === AW.slug(number) ? ex : { id: 'p' + AW.slug(number), number, qty: 0, price: 0, fits: [], photo: '' };
          out.push(Object.assign({}, base, { type: base.type || (ty ? ty.t : desc.slice(0, 60) || 'Unsorted part'), group: base.group || (ty ? ty.g : 'Unsorted'), brand: base.brand || String(r[st.map.brand] || ''), fits: [...new Set((base.fits || []).concat(fits))], fitsText: String(r[st.map.app] || base.fitsText || ''), desc: base.desc || String(desc || '').trim(), bin: String(r[st.map.bin] || '').trim().toUpperCase() || base.bin || '', cost: cost || base.cost || 0, inInventory: true, source: st.name, imported: Date.now() })); });
        await AW.putMany('parts', out.map((p) => { const o = Object.assign({}, p); delete o.builtIn; return o; }));
        AW.closeModal(); AW.toast(`${out.length} parts imported. Enter quantities and selling prices.`); AW.note('Import', `${out.length} parts imported from ${st.name}. ${out.filter((p) => p.group === 'Unsorted').length} need a group, all need photos and selling prices.`, '#/inventory');
      };
    };
    paint();
  };

  /* =================== CAR MATCHING =================== */
  AW.page('matching', {
    title: 'Car matching', icon: 'link', perm: 'catalogue',
    render: (r) => {
      const s = ui('cm', { make: 'Toyota', model: 'Vitz', vid: '', vin: '' });
      const models = AW.models(s.make); if (!s.model || !models.includes(s.model)) s.model = models[0] || '';
      const vs = AW.vlist(s.make, s.model); if (!vs.find((v) => v.id === s.vid)) s.vid = (vs[0] || {}).id || '';
      const v = AW.variant(s.vid); const ps = v ? AW.partsFor(v.id) : [];
      const byG = {}; ps.forEach((p) => (byG[p.group || 'Other'] = byG[p.group || 'Other'] || []).push(p));
      const counts = (vv) => AW.partsFor(vv.id).length;
      return AW.top('Car matching', 'Pick a car to see every part number matched to it, with stock. Matches stay even when stock is 0.', `${AW.me.owner ? `<button class="btn line" data-addcar>${icon('plus', 16)} Add a car variant</button>` : `<button class="btn line" data-miss>${icon('bell', 16)} Car not in the list</button>`}`) +
        `<div class="card cream" style="margin-bottom:16px;padding:16px"><div class="row wrap" style="gap:10px"><b>Chassis number</b><input class="in" style="flex:1;min-width:220px;text-transform:uppercase" placeholder="17-character chassis / VIN, e.g. NCP131-2012345" data-vin value="${esc(s.vin)}"><button class="btn gold" data-vinfind>${icon('car', 15)} Find car</button><a class="btn dark" data-vinopen href="https://partsouq.com/en/search/all?q=${encodeURIComponent(s.vin || '')}" target="_blank" rel="noopener">${icon('search', 15)} Find exact part number online</a></div>${s.vinSay ? `<div class="tiny" style="margin-top:8px;color:var(--bronze);overflow-wrap:anywhere">${esc(s.vinSay)}</div>` : ''}<div class="tiny muted" style="margin-top:8px">Find car picks the version from the model code at the start (NZE121-…). The dark button opens the free online catalogue for the whole number: copy the number you find, then add it here with "Add a number for this car".</div></div>
        <div class="row wrap" style="gap:6px;margin-bottom:10px">${AW.makes().map((m) => `<button class="chip ${m === s.make ? 'on' : ''}" data-mk="${esc(m)}">${esc(m)}</button>`).join('')}</div>
        <div class="row wrap" style="gap:6px;margin-bottom:16px">${models.map((m) => `<button class="chip ${m === s.model ? 'on' : ''}" data-md="${esc(m)}">${esc(m)}</button>`).join('')}</div>
        <div class="grid" style="grid-template-columns:minmax(240px,320px) minmax(0,1fr);align-items:start" data-cmgrid>
          <div class="col" style="gap:8px">${vs.map((x) => `<button class="vcard ${x.id === s.vid ? 'on' : ''}" data-vid="${x.id}"><div class="row"><b class="grow">${esc(x.chassis)}</b><span class="badge ${x.id === s.vid ? 'gold' : 'line'}">${counts(x)} parts</span></div><div class="tiny">${esc(AW.vj(x.engine, x.desc)) || '&nbsp;'}</div><div class="tiny" style="opacity:.7">${esc(AW.vj(x.years, x.drive, x.gen))}</div></button>`).join('')}</div>
          <div class="card">${v ? `<div class="row wrap" style="margin-bottom:12px"><div class="grow"><h2 style="margin:0">${esc(v.make)} ${esc(v.model)} ${esc(v.chassis)}</h2><div class="tiny muted">${esc(AW.vj(v.engine, v.desc, v.years, v.custom ? 'added by you' : 'from the built-in list (check before relying on it)'))}</div></div>${AW.can('catalogue_edit') ? `<button class="btn gold sm" data-addnum>${icon('plus', 14)} Add a number for this car</button>` : ''}</div>
            ${ps.length ? Object.entries(byG).sort().map(([g, xs]) => `<div class="tiny muted" style="font-weight:700;letter-spacing:1.2px;margin:14px 0 4px">${esc(g.toUpperCase())}</div><div class="list">${xs.sort(by('type')).map((p) => `<div class="li click" data-p="${p.id}" style="cursor:pointer">${thumb(p, 'sm')}<div class="grow"><b style="font-weight:600">${esc(p.type)}</b><div class="tiny muted">${esc(p.number)}${p.brand ? ' · ' + esc(p.brand) : ''}</div></div>${stockTxt(p)}${AW.can('stock_cost') || AW.can('sell') ? `<b class="num" style="min-width:70px;text-align:right">${p.price ? num(p.price) : '—'}</b>` : ''}</div>`).join('')}</div>`).join('') : AW.empty('No part numbers matched to this car yet', 'Use "Add a number for this car" or "Match with" in the Parts catalogue.')}` : AW.empty('Choose a car')}</div>
        </div>`;
    },
    after: (root, r) => {
      const s = ui('cm');
      root.querySelectorAll('[data-mk]').forEach((b) => (b.onclick = () => { s.make = b.dataset.mk; s.model = ''; s.vid = ''; AW.render(); }));
      root.querySelectorAll('[data-md]').forEach((b) => (b.onclick = () => { s.model = b.dataset.md; s.vid = ''; AW.render(); }));
      root.querySelectorAll('[data-vid]').forEach((b) => (b.onclick = () => { s.vid = b.dataset.vid; AW.render(); }));
      root.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => numberModal(AW.part(b.dataset.p))));
      const vin = root.querySelector('[data-vin]'); const vo = root.querySelector('[data-vinopen]'); const vf = root.querySelector('[data-vinfind]'); if (vf) vf.onclick = () => { const f = AW.frameFind(s.vin); s.vinSay = AW.frameSay(f) || ''; if (f.matches.length) { const v = f.matches[0]; s.make = v.make; s.model = v.model; s.vid = v.id; if (f.matches.length > 1) s.vinSay += ' Others: ' + f.matches.slice(1).map((x) => x.model + ' ' + AW.yrs(x)).join(', '); } else if (f.make) { s.make = f.make; s.model = ''; s.vid = ''; } AW.render(); };
      if (vin) vin.oninput = () => { s.vin = vin.value; if (vo) vo.href = 'https://partsouq.com/en/search/all?q=' + encodeURIComponent(vin.value.trim()); };
      if (vo) vo.addEventListener('click', (e) => { if ((s.vin || '').trim().length < 6) { e.preventDefault(); AW.toast('Type the chassis number first'); } });
      const an = root.querySelector('[data-addnum]'); if (an) an.onclick = () => addNumberModal({ variantId: s.vid });
      const mi = root.querySelector('[data-miss]'); if (mi) mi.onclick = () => missingCarModal(null);
      const ac = root.querySelector('[data-addcar]'); if (ac) ac.onclick = addVariantModal;
      bindZoom(root);
      if (r.q.add && AW.me.owner) { location.hash = '#/matching'; setTimeout(addVariantModal, 50); }
    }
  });
  const addVariantModal = () => {
    AW.modal(AW.mhead('Add a car variant', 'For cars that are not in the built-in list.') + `<div class="col" data-av><div class="grid" style="grid-template-columns:1fr 1fr;gap:10px">${AW.field('Make', 'make', '')}${AW.field('Model', 'model', '')}</div><div class="grid" style="grid-template-columns:1fr 1fr;gap:10px">${AW.field('Chassis code', 'chassis', '', 'placeholder="e.g. NCP131"')}${AW.field('Engine code', 'engine', '', 'placeholder="e.g. 1NZ-FE"')}</div><div class="grid" style="grid-template-columns:1fr 1fr 1fr;gap:10px">${AW.field('Years', 'years', '', 'placeholder="2010-2014"')}${AW.field('Fuel and size', 'desc', '', 'placeholder="1.5 petrol"')}${AW.field('Drive', 'drive', '', 'placeholder="2WD / 4WD"')}</div></div><div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn line" data-close>Cancel</button><button class="btn dark" data-avs>Add car</button></div>`, { bind: (m) => {
      m.querySelector('[data-avs]').onclick = async () => { const o = AW.formData(m.querySelector('[data-av]')); if (!o.make || !o.model || !o.chassis) return AW.toast('Make, model and chassis code are needed'); const st = Object.assign({}, AW.set()); st.customVariants = (st.customVariants || []).concat(Object.assign({ id: AW.uid('cv'), custom: true, gen: '' }, o, { make: o.make.trim(), model: o.model.trim(), chassis: o.chassis.toUpperCase().trim() })); await AW.put('settings', st); const ui_ = ui('cm', {}); ui_.make = o.make.trim(); ui_.model = o.model.trim(); AW.closeModal(); AW.toast('Car added'); };
    } });
  };

  /* =================== PARTS CATALOGUE =================== */
  const numberModal = (p) => {
    const st = AW.can('stock_view');
    AW.modal(AW.mhead(p.type, `${p.group || ''}${p.source ? ' · source: ' + p.source : ''}`) +
      `<div class="grid" style="grid-template-columns:180px minmax(0,1fr);gap:18px" data-pgrid><div><button class="photo-big" data-ph>${p.photo ? `<img src="${p.photo}" alt="">` : `${icon('camera', 26)}<span>${AW.can('catalogue_edit') ? 'Take a photo' : 'No photo yet'}</span>`}</button>${p.photo && AW.can('catalogue_edit') ? `<button class="btn ghost sm" style="width:100%;margin-top:6px" data-ph2>Replace photo</button>` : ''}</div>
      <div><div class="tiny muted">PART NUMBER</div><div class="num" style="font-size:24px;font-weight:700">${esc(p.number)}</div>${p.other ? `<div class="tiny muted" style="margin-top:4px">Other numbers: ${esc(p.other)}</div>` : ''}${p.brand ? `<div class="tiny">Brand: ${esc(p.brand)}</div>` : ''}
      ${AW.can('catalogue_edit') ? `<label class="field" style="margin-top:10px"><span>Description</span><textarea class="in" rows="2" data-ndesc placeholder="Add a description of this part">${esc(p.desc || '')}</textarea></label>` : p.desc ? `<p class="tiny" style="margin:8px 0 0;white-space:pre-wrap">${esc(p.desc)}</p>` : ''}
      ${AW.can('catalogue_edit') || AW.can('stock_edit') ? `<label class="field" style="margin-top:10px"><span>Bin location</span><input class="in" data-nbin value="${esc(p.bin || '')}" placeholder="e.g. Shelf B, row 3, bin 12" style="text-transform:uppercase"></label>` : p.bin && AW.can('stock_view') ? `<p class="tiny" style="margin:8px 0 0"><b>Bin:</b> ${esc(p.bin)}</p>` : ''}
      ${st ? `<div class="row" style="margin-top:12px;gap:8px">${stockTxt(p)}${p.price ? `<span class="badge">${tzs(p.price)}</span>` : ''}</div>` : ''}
      ${p.fitsText ? `<div class="tiny muted" style="margin-top:10px">Supplier application: ${esc(p.fitsText)}</div>` : ''}</div></div>
      <div class="row" style="margin:18px 0 8px"><b class="grow">Fits ${(p.fits || []).length} variant${(p.fits || []).length === 1 ? '' : 's'}</b>${AW.can('catalogue_edit') ? `<button class="btn gold sm" data-match>${icon('link', 14)} Match with</button>` : ''}</div>
      <div class="row wrap" style="gap:6px;max-height:170px;overflow:auto">${(p.fits || []).map(AW.variant).filter(Boolean).map((v) => `<span class="badge" style="padding:5px 10px">${esc(AW.vj(v.make + ' ' + v.model + ' ' + String(v.chassis).split(' / ')[0], v.engine, v.years))}</span>`).join('') || '<span class="tiny muted">Not matched to any car yet.</span>'}</div>
      <div class="row" style="justify-content:flex-end;margin-top:18px;gap:8px">${AW.can('stock_edit') ? `<button class="btn line" data-stock>${icon('box', 15)} ${p.inInventory || p.qty > 0 ? 'Stock and prices' : 'Add to inventory'}</button>` : ''}<button class="btn dark" data-close>Close</button></div>`, { wide: true, nofocus: true, bind: (m) => {
      const ph = () => AW.photoInput(async (url) => { await AW.savePart(Object.assign({}, AW.part(p.id), { photo: url })); AW.toast('Photo saved'); numberModal(AW.part(p.id)); });
      m.querySelector('[data-ph]').onclick = () => (p.photo ? AW.viewPhoto(p.photo) : AW.can('catalogue_edit') && ph());
      const p2 = m.querySelector('[data-ph2]'); if (p2) p2.onclick = ph;
      const mt = m.querySelector('[data-match]'); if (mt) mt.onclick = () => AW.matchModal(p, (np) => numberModal(AW.part(np.id) || np));
      const sk = m.querySelector('[data-stock]'); if (sk) sk.onclick = () => AW.partModal(AW.part(p.id));
      const nd = m.querySelector('[data-ndesc]'); if (nd) nd.onchange = async () => { await AW.savePart(Object.assign({}, AW.part(p.id) || p, { desc: nd.value.trim() })); AW.toast('Description saved'); };
      const nb = m.querySelector('[data-nbin]'); if (nb) nb.onchange = async () => { await AW.savePart(Object.assign({}, AW.part(p.id) || p, { bin: nb.value.trim().toUpperCase() })); AW.toast('Bin location saved'); };
    } });
  };
  const addNumberModal = (o) => {
    o = o || {}; const st = { tq: '', type: o.type || '', group: o.type ? AW.partGroupOf(o.type) : '' };
    const draw = () => { const types = st.tq ? AW.allTypes().filter((x) => x.t.toLowerCase().includes(st.tq.toLowerCase())).slice(0, 8) : [];
      return AW.mhead('Add a part number', o.variantId ? 'It will be matched to ' + AW.vlabel(AW.variant(o.variantId)) : 'Then match it with cars') + `<div class="col">${AW.field('Part number', 'number', st.number || '', 'style="text-transform:uppercase" placeholder="e.g. 04465-52260" data-num')}${AW.field('Brand (optional)', 'brand', st.brand || '', 'data-brand')}<label class="field"><span>Description (optional)</span><textarea class="in" rows="2" data-desc placeholder="e.g. Front, left side. Ceramic pads with wear sensor.">${esc(st.desc || '')}</textarea></label>${AW.field('Bin location (optional)', 'bin', st.bin || '', 'data-bin style="text-transform:uppercase" placeholder="e.g. Shelf B, row 3, bin 12"')}<div class="field"><span>Part type</span></div>${st.type ? `<div class="row"><span class="chip on">${esc(st.type)}</span><button class="btn ghost sm" data-ct>Change</button></div>` : `<label class="search" style="flex:none">${icon('search', 16)}<input class="in" id="ntq" placeholder="Search part type" value="${esc(st.tq)}"></label>${types.map((x) => `<button class="li pickrow" data-t="${esc(x.t)}" data-g="${esc(x.g)}"><span class="grow">${esc(x.t)}</span><span class="tiny muted">${esc(x.g)}</span></button>`).join('')}`}</div><div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn line" data-close>Cancel</button><button class="btn dark" data-ns>Save number</button></div>`; };
    const m = AW.modal('<div data-an></div>', {}); const box = m.querySelector('[data-an]');
    const keep = () => { const n = box.querySelector('[data-num]'); if (n) st.number = n.value; const b = box.querySelector('[data-brand]'); if (b) st.brand = b.value; const de = box.querySelector('[data-desc]'); if (de) st.desc = de.value; const bi = box.querySelector('[data-bin]'); if (bi) st.bin = bi.value; };
    const paint = (f) => { box.innerHTML = draw(); const q = box.querySelector('#ntq'); if (q) q.oninput = () => { keep(); st.tq = q.value; paint('#ntq'); };
      box.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => { keep(); st.type = b.dataset.t; st.group = b.dataset.g; paint(); }));
      const ct = box.querySelector('[data-ct]'); if (ct) ct.onclick = () => { keep(); st.type = ''; paint('#ntq'); };
      box.querySelector('[data-ns]').onclick = async () => { keep(); const number = String(st.number || '').toUpperCase().trim(); if (!number) return AW.toast('Enter the part number'); if (!st.type) return AW.toast('Choose the part type');
        const ex = AW.partByNumber(number); const base = ex && AW.slug(ex.number) === AW.slug(number) ? ex : { id: 'p' + AW.slug(number), number, fits: [], qty: 0, cost: 0, price: 0, photo: '' };
        const p = Object.assign({}, base, { type: base.type || st.type, group: base.group || st.group, brand: base.brand || st.brand || '', desc: String(st.desc || '').trim() || base.desc || '', bin: String(st.bin || '').trim().toUpperCase() || base.bin || '', fits: [...new Set((base.fits || []).concat(o.variantId ? [o.variantId] : []))], addedBy: AW.me.id });
        await AW.savePart(p); AW.closeModal(); AW.toast(ex ? 'Number already existed. Car match added.' : 'Part number saved'); if (!o.variantId) setTimeout(() => AW.matchModal(AW.part(p.id)), 60); };
      if (f) refocus(f); };
    paint('[data-num]');
  };
  AW.page('catalogue', {
    title: 'Parts catalogue', icon: 'book', perm: 'catalogue',
    render: () => {
      const s = ui('cat', { g: AW.D.groups[0][0], t: '', q: '' });
      const all = AW.parts(); const byType = {}; all.forEach((p) => (byType[p.type] = byType[p.type] || []).push(p));
      const q = s.q.trim().toLowerCase();
      let main;
      if (q) {
        const nums = all.filter((p) => (p.number + ' ' + (p.other || '') + ' ' + p.type + ' ' + (p.brand || '') + ' ' + (p.desc || '')).toLowerCase().includes(q) || (AW.slug(q).length > 3 && AW.slug(p.number + p.other).includes(AW.slug(q)))).slice(0, 60);
        const types = AW.allTypes().filter((x) => x.t.toLowerCase().includes(q)).slice(0, 16);
        main = `${types.length ? `<div class="tiny muted" style="font-weight:700;letter-spacing:1.2px;margin-bottom:8px">PART TYPES</div><div class="row wrap" style="gap:6px;margin-bottom:18px">${types.map((x) => `<button class="chip" data-type="${esc(x.t)}" data-g="${esc(x.g)}">${esc(x.t)} <span class="n">${(byType[x.t] || []).length}</span></button>`).join('')}</div>` : ''}<div class="tiny muted" style="font-weight:700;letter-spacing:1.2px;margin-bottom:8px">PART NUMBERS (${nums.length})</div>${nums.length ? numList(nums) : AW.empty('No part number found', AW.can('catalogue_edit') ? 'Add it with "Add a part number".' : '')}`;
      } else if (s.t) {
        const nums = (byType[s.t] || []).sort(by((p) => -(p.fits || []).length));
        main = `<div class="row wrap" style="margin-bottom:14px"><button class="btn ghost sm" data-backt>${icon('back', 14)} ${esc(s.g)}</button><h2 class="grow serif" style="margin:0;font-size:22px">${esc(s.t)}</h2>${AW.can('catalogue_edit') ? `<button class="btn gold sm" data-addnum>${icon('plus', 14)} Add a number</button>` : ''}</div>${nums.length ? numList(nums) : AW.empty('No part numbers for this part type yet', AW.can('catalogue_edit') ? 'Add a number, take a photo and match it with cars.' : '')}`;
      } else {
        const grp = AW.D.groups.find((g) => g[0] === s.g) || AW.D.groups[0];
        main = `<h2 class="serif" style="font-size:22px;margin-bottom:14px">${esc(grp[0])}</h2>${grp[1].map(([sub, list]) => `<div class="tiny muted" style="font-weight:700;letter-spacing:1.2px;margin:16px 0 8px">${esc(sub.toUpperCase())}</div><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px">${list.map((t) => { const n = (byType[t] || []); const ph = n.find((x) => x.photo); return `<button class="typecard" data-type="${esc(t)}" data-g="${esc(grp[0])}">${ph ? `<img src="${ph.photo}" alt="">` : `<span class="ph">${icon('box', 16)}</span>`}<span class="grow"><b>${esc(t)}</b><span class="tiny muted">${n.length ? n.length + ' number' + (n.length > 1 ? 's' : '') : 'No numbers yet'}</span></span></button>`; }).join('')}</div>`).join('')}`;
      }
      const totalTypes = AW.allTypes().length;
      return AW.top('Parts catalogue', `${totalTypes} part types in ${AW.D.groups.length} groups · ${all.length} part numbers · ${all.filter((p) => (p.fits || []).length).length} matched to cars`, AW.can('catalogue_edit') ? `<button class="btn gold" data-addnum2>${icon('plus', 16)} Add a part number</button>` : '') +
        `<div class="row wrap" style="margin-bottom:16px">${AW.searchBox('cq', 'Search part type, part number or brand', s.q)}</div>
        <div class="grid" style="grid-template-columns:230px minmax(0,1fr);align-items:start" data-catgrid>
          <div class="card" style="padding:10px"><div class="col" style="gap:2px">${AW.D.groups.map(([g, subs]) => { const n = subs.reduce((a, [, l]) => a + l.reduce((b, t) => b + (byType[t] || []).length, 0), 0); return `<button class="gnav ${!q && s.g === g ? 'on' : ''}" data-grp="${esc(g)}"><span class="grow ell">${esc(g)}</span><span class="tiny">${n || ''}</span></button>`; }).join('')}</div></div>
          <div class="card">${main}</div>
        </div>
        <div class="tiny muted" style="margin-top:14px">Part numbers come from your suppliers' lists and Masuma. Car matches from supplier lists are a starting point; check them before relying on them. Covering every car needs a paid catalogue or adding numbers over time.</div>`;
    },
    after: (root) => {
      const s = ui('cat');
      liveSearch(root, '#cq', s);
      root.querySelectorAll('[data-grp]').forEach((b) => (b.onclick = () => { s.g = b.dataset.grp; s.t = ''; s.q = ''; AW.render(); }));
      root.querySelectorAll('[data-type]').forEach((b) => (b.onclick = () => { s.t = b.dataset.type; s.g = b.dataset.g; s.q = ''; AW.render(); }));
      const bt = root.querySelector('[data-backt]'); if (bt) bt.onclick = () => { s.t = ''; AW.render(); };
      const an = root.querySelector('[data-addnum]'); if (an) an.onclick = () => addNumberModal({ type: s.t });
      const an2 = root.querySelector('[data-addnum2]'); if (an2) an2.onclick = () => addNumberModal({});
      root.querySelectorAll('[data-num]').forEach((b) => (b.onclick = () => numberModal(AW.part(b.dataset.num))));
      root.querySelectorAll('[data-quickmatch]').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); AW.matchModal(AW.part(b.dataset.quickmatch)); }));
      root.querySelectorAll('[data-quickph]').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); const id = b.dataset.quickph; AW.photoInput(async (url) => { await AW.savePart(Object.assign({}, AW.part(id), { photo: url })); AW.toast('Photo saved'); }); }));
      bindZoom(root);
    }
  });
  const numList = (nums) => `<div class="list">${nums.map((p) => `<div class="li nl" data-num="${p.id}" style="cursor:pointer">${thumb(p)}<div class="grow" style="min-width:0"><div class="row wrap" style="gap:4px 8px"><b class="num" style="font-size:14.5px">${esc(p.number)}</b>${p.brand ? `<span class="badge line">${esc(p.brand)}</span>` : ''}</div><div class="tiny muted ell">${esc(p.type)} · ${esc(fitsSummary(p))}</div>${p.desc ? `<div class="tiny ell">${esc(p.desc)}</div>` : ''}${p.bin && AW.can('stock_view') ? `<div class="tiny ell"><b>Bin:</b> ${esc(p.bin)}</div>` : ''}</div><div class="li-act">${AW.can('stock_view') ? stockTxt(p) : ''}${AW.can('catalogue_edit') ? `${p.photo ? '' : `<button class="btn line sm icon" data-quickph="${p.id}" title="Take photo" aria-label="Take photo">${icon('camera', 15)}</button>`}<button class="btn line sm" data-quickmatch="${p.id}">${icon('link', 13)} Match with</button>` : ''}</div></div>`).join('')}</div>`;

  /* =================== SUPPLIERS =================== */
  AW.supplierModal = (s, onSave) => {
    const isNew = !s; s = s || { name: '', contact: '', phone: '', email: '', pay1: 'Bank transfer', pay1d: '', pay2: 'M-Pesa', pay2d: '' };
    const methods = ['Bank transfer', 'M-Pesa', 'Airtel Money', 'Cash', 'Alipay', 'WeChat Pay', 'Western Union', 'Card'];
    AW.modal(AW.mhead(isNew ? 'Add a supplier' : s.name) + `<div class="col" data-sf>${AW.field('Supplier name', 'name', s.name)}<div class="grid" style="grid-template-columns:1fr 1fr;gap:10px">${AW.field('Contact person', 'contact', s.contact)}${AW.field('Phone', 'phone', s.phone)}</div>${AW.field('Email', 'email', s.email)}
      <div class="grid" style="grid-template-columns:1fr 2fr;gap:10px">${AW.select('Payment method 1', 'pay1', methods, s.pay1)}${AW.field('Details (account, number)', 'pay1d', s.pay1d)}</div>
      <div class="grid" style="grid-template-columns:1fr 2fr;gap:10px">${AW.select('Payment method 2', 'pay2', methods, s.pay2)}${AW.field('Details (account, number)', 'pay2d', s.pay2d)}</div></div>
      <div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn line" data-close>Cancel</button><button class="btn dark" data-ss>${isNew ? 'Add supplier' : 'Save'}</button></div>`, { bind: (m) => {
      m.querySelector('[data-ss]').onclick = async () => { const o = AW.formData(m.querySelector('[data-sf]')); if (!o.name.trim()) return AW.toast('Enter the supplier name'); const sv = await AW.put('suppliers', Object.assign({}, s, o)); AW.closeModal(); AW.toast('Supplier saved'); if (onSave) onSave(sv); };
    } });
  };
  AW.page('suppliers', {
    title: 'Suppliers', icon: 'truck', perm: 'suppliers',
    render: () => {
      const list = AW.all('suppliers').sort(by('name')); const pur = AW.all('purchases');
      return AW.top('Suppliers', 'Contacts, two payment methods each, and what you bought from them.', `<button class="btn gold" data-add>${icon('plus', 16)} Add a supplier</button>`) +
        (list.length ? `<div class="grid g3">${list.map((s, i) => { const ps = pur.filter((p) => p.supplierId === s.id); return `<div class="card ${['cream', 'champ', ''][i % 3]} lift" style="cursor:pointer" data-s="${s.id}"><div class="row"><span class="av">${esc(AW.initials(s.name))}</span><div class="grow"><b class="ell" style="display:block">${esc(s.name)}</b><div class="tiny muted">${esc(s.contact || '')}${s.phone ? ' · ' + esc(s.phone) : ''}</div></div></div><div class="col tiny" style="gap:4px;margin-top:12px"><div><b>${esc(s.pay1 || '')}</b> ${esc(s.pay1d || '')}</div><div><b>${esc(s.pay2 || '')}</b> ${esc(s.pay2d || '')}</div></div><div class="row" style="margin-top:12px;border-top:1px solid var(--line);padding-top:10px"><span class="grow tiny muted">${ps.length} purchase${ps.length === 1 ? '' : 's'}</span><b class="num">${tzs(sum(ps, (p) => p.total))}</b></div>${ps.length ? `<div class="list" style="margin-top:6px">${ps.sort(by('at', 'desc')).slice(0, 3).map((p) => `<div class="row tiny" style="padding:3px 0"><span class="grow">${esc(p.no)} · ${AW.fmtShort(p.at)}</span>${AW.statusBadge(p.status)}</div>`).join('')}</div>` : ''}</div>`; }).join('')}</div>` : AW.empty('No suppliers yet', 'Add your suppliers to record purchases.'));
    },
    after: (root) => { root.querySelector('[data-add]').onclick = () => AW.supplierModal(null); root.querySelectorAll('[data-s]').forEach((b) => (b.onclick = () => AW.supplierModal(AW.get('suppliers', b.dataset.s)))); }
  });

  /* =================== PURCHASES =================== */
  const purchaseNew = (prev) => {
    const st = prev || { supplierId: (AW.all('suppliers')[0] || {}).id || '', date: AW.today(), lines: [], q: '' };
    const draw = () => {
      const sups = AW.all('suppliers').sort(by('name'));
      const res = st.q ? AW.parts().filter((p) => (p.number + ' ' + p.type).toLowerCase().includes(st.q.toLowerCase())).slice(0, 6) : [];
      const total = sum(st.lines, (l) => l.qty * l.unit);
      return AW.mhead('Record a purchase', 'Saved as Pending. Stock goes up only when you approve that the parts arrived. The selling price you set here becomes the part\'s price straight away.') +
        `<div class="grid" style="grid-template-columns:1.4fr 1fr;gap:10px"><label class="field"><span>Supplier</span><div class="row" style="gap:6px"><select class="in" data-sup>${sups.map((s) => `<option value="${s.id}" ${s.id === st.supplierId ? 'selected' : ''}>${esc(s.name)}</option>`).join('') || '<option value="">No suppliers yet</option>'}</select><button class="btn line sm" data-newsup style="flex:none">${icon('plus', 14)} New</button></div></label><label class="field"><span>Date</span><input class="in" type="date" data-date value="${st.date}"></label></div>
        <div class="field" style="margin-top:12px"><span>Add parts</span></div><label class="search" style="flex:none;margin-top:6px">${icon('search', 16)}<input class="in" id="puq" placeholder="Search part number or name" value="${esc(st.q)}"></label>
        ${res.length ? `<div class="list">${res.map((p) => `<button class="li pickrow" data-addl="${p.id}"><b class="grow">${esc(p.type)}</b><span class="tiny muted">${esc(p.number)}</span>${icon('plus', 15)}</button>`).join('')}</div>` : ''}${st.q ? `<button class="btn ghost sm" data-newpart>${icon('plus', 14)} New part "${esc(st.q)}"</button>` : ''}
        ${st.lines.length ? `<div class="tw" style="margin-top:10px"><table class="t"><thead><tr><th>Part</th><th class="r">Qty</th><th class="r">Unit cost (TZS)</th><th class="r">Selling price (TZS)</th><th class="r">Total</th><th></th></tr></thead><tbody>${st.lines.map((l, i) => `<tr><td><b style="font-weight:600">${esc(l.name)}</b></td><td class="r"><input class="in qty" type="number" min="1" value="${l.qty}" data-lq="${i}"></td><td class="r"><input class="in" style="width:110px;text-align:right" type="number" min="0" value="${l.unit}" data-lu="${i}"></td><td class="r"><input class="in" style="width:110px;text-align:right" type="number" min="0" value="${l.sell || ''}" placeholder="${num(AW.part(l.partId) ? AW.part(l.partId).price || 0 : 0)}" data-ls="${i}">${l.sell && l.unit ? `<div class="tiny ${l.sell <= l.unit ? '' : 'muted'}" style="${l.sell <= l.unit ? 'color:var(--bronze)' : ''}">profit ${num(l.sell - l.unit)}</div>` : ''}</td><td class="r num"><b>${num(l.qty * l.unit)}</b></td><td><button class="btn ghost sm icon" data-lr="${i}" aria-label="Remove">${icon('trash', 14)}</button></td></tr>`).join('')}</tbody></table></div><div class="row" style="justify-content:flex-end;margin-top:10px;gap:14px"><span class="muted">Total</span><b class="num" style="font-size:20px">${tzs(total)}</b></div><div class="tiny muted" style="text-align:right">This amount is taken from your balance when you save.</div>` : `<p class="tiny muted">No parts added yet.</p>`}
        <div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn line" data-close>Cancel</button><button class="btn dark" data-psave ${st.lines.length && st.supplierId ? '' : 'disabled'}>Save as Pending</button></div>`;
    };
    const m = AW.modal('<div data-pu></div>', { wide: true, nofocus: true }); const box = m.querySelector('[data-pu]');
    const paint = (f) => { box.innerHTML = draw();
      const sp = box.querySelector('[data-sup]'); sp.onchange = () => { st.supplierId = sp.value; };
      box.querySelector('[data-newsup]').onclick = () => AW.supplierModal(null, (sv) => { st.supplierId = sv.id; setTimeout(() => purchaseNew(st), 30); });
      const d = box.querySelector('[data-date]'); d.onchange = () => { st.date = d.value; };
      const q = box.querySelector('#puq'); q.oninput = () => { st.q = q.value; paint('#puq'); };
      box.querySelectorAll('[data-addl]').forEach((b) => (b.onclick = () => { const p = AW.part(b.dataset.addl); if (!st.lines.find((l) => l.partId === p.id)) st.lines.push({ partId: p.id, name: p.type + ' ' + p.number, qty: 1, got: 0, unit: p.cost || 0, sell: p.price || 0 }); st.q = ''; paint(); }));
      const np = box.querySelector('[data-newpart]'); if (np) np.onclick = () => { const number = st.q.toUpperCase().trim(); const ty = AW.guessType(number); const id = 'p' + AW.slug(number); AW.savePart({ id, number, type: ty ? ty.t : 'Unsorted part', group: ty ? ty.g : 'Unsorted', fits: [], qty: 0, cost: 0, price: 0, inInventory: true, photo: '' }); st.lines.push({ partId: id, name: (ty ? ty.t : 'New part') + ' ' + number, qty: 1, got: 0, unit: 0 }); st.q = ''; AW.toast('New part created. Set its type, price and photo in Inventory.'); setTimeout(() => paint(), 60); };
      box.querySelectorAll('[data-lq]').forEach((el) => (el.onchange = () => { st.lines[Number(el.dataset.lq)].qty = Math.max(1, Number(el.value) || 1); paint(); }));
      box.querySelectorAll('[data-lu]').forEach((el) => (el.onchange = () => { st.lines[Number(el.dataset.lu)].unit = Math.max(0, Number(el.value) || 0); paint(); }));
      box.querySelectorAll('[data-ls]').forEach((el) => (el.onchange = () => { st.lines[Number(el.dataset.ls)].sell = Math.max(0, Number(el.value) || 0); paint(); }));
      box.querySelectorAll('[data-lr]').forEach((b) => (b.onclick = () => { st.lines.splice(Number(b.dataset.lr), 1); paint(); }));
      const sv = box.querySelector('[data-psave]'); sv.onclick = async () => { const s = AW.get('suppliers', st.supplierId); await AW.put('purchases', { no: AW.nextNo('purchases', 'PO-'), at: new Date(st.date + 'T12:00:00').getTime(), supplierId: st.supplierId, supplierName: s ? s.name : '', lines: st.lines, total: sum(st.lines, (l) => l.qty * l.unit), status: 'Pending', by: AW.me.id }); let np = 0; for (const l of st.lines) { const p = AW.part(l.partId); if (p && l.sell > 0 && l.sell !== p.price) { await AW.savePart(Object.assign({}, p, { price: l.sell, inInventory: true })); np++; } } AW.closeModal(); AW.toast('Purchase saved as Pending' + (np ? ` · selling price updated on ${np} part${np > 1 ? 's' : ''}` : '')); };
      if (f) refocus(f); };
    paint();
  };
  const purchaseModal = (pu) => {
    const can = AW.can('purchases_approve'); const left = (l) => l.qty - (l.got || 0);
    AW.modal(AW.mhead(`${pu.no} · ${pu.supplierName}`, `${AW.fmtDate(pu.at)} · ${pu.status}`) +
      `<div class="tw"><table class="t"><thead><tr><th>Part</th><th class="r">Ordered</th><th class="r">Arrived</th><th class="r">Unit</th>${can && pu.status !== 'Received' ? '<th class="r">Arrived now</th>' : ''}</tr></thead><tbody>${pu.lines.map((l, i) => `<tr><td><b style="font-weight:600">${esc(l.name)}</b></td><td class="r num">${l.qty}</td><td class="r num">${l.got || 0}</td><td class="r num">${num(l.unit)}</td>${can && pu.status !== 'Received' ? `<td class="r">${left(l) > 0 ? `<input class="in qty" type="number" min="0" max="${left(l)}" value="${left(l)}" data-rq="${i}">` : '<span class="badge ink">Done</span>'}</td>` : ''}</tr>`).join('')}</tbody></table></div>
      <div class="row" style="justify-content:flex-end;margin-top:10px;gap:14px"><span class="muted">Total</span><b class="num" style="font-size:18px">${tzs(pu.total)}</b></div>
      <div class="row" style="justify-content:flex-end;margin-top:16px;gap:8px">${can && pu.status === 'Pending' ? `<button class="btn ghost" style="margin-right:auto" data-pdel>${icon('trash', 15)} Delete</button>` : ''}<button class="btn line" data-close>Close</button>${can && pu.status !== 'Received' ? `<button class="btn gold" data-recv>${icon('check', 15)} Approve: parts arrived</button>` : ''}</div>`, { wide: true, nofocus: true, bind: (m) => {
      const rv = m.querySelector('[data-recv]'); if (rv) rv.onclick = async () => {
        let any = 0; for (const el of m.querySelectorAll('[data-rq]')) { const i = Number(el.dataset.rq), l = pu.lines[i]; const n = Math.min(left(l), Math.max(0, Number(el.value) || 0)); if (n > 0) { await AW.receiveStock(l.partId, n, l.unit); l.got = (l.got || 0) + n; any += n; } }
        if (!any) return AW.toast('Enter how many arrived');
        pu.status = pu.lines.every((l) => left(l) <= 0) ? 'Received' : 'Partly received'; pu.receivedAt = Date.now(); await AW.put('purchases', pu); AW.closeModal(); AW.toast(`${any} pieces added to stock. ${pu.status}.`);
      };
      const dl = m.querySelector('[data-pdel]'); if (dl) dl.onclick = async () => { if (await AW.confirm('Delete this purchase?', 'It has not been received. The amount returns to your balance.', 'Delete')) AW.del('purchases', pu.id); };
    } });
  };
  AW.page('purchases', {
    title: 'Purchases', icon: 'truck', perm: 'purchases',
    render: () => {
      const s = ui('pur', { f: 'All', sup: '', q: '' }); let list = AW.all('purchases');
      if (s.f !== 'All') list = list.filter((p) => p.status === s.f); if (s.sup) list = list.filter((p) => p.supplierId === s.sup);
      if (s.q) { const q = s.q.toLowerCase(); list = list.filter((p) => (p.no + ' ' + p.supplierName + ' ' + p.lines.map((l) => l.name).join(' ')).toLowerCase().includes(q)); }
      list.sort(by('at', 'desc'));
      return AW.top('Purchases', 'Save a purchase as Pending, then approve when the parts arrive. You can approve part of an order.', AW.can('purchases_approve') ? `<button class="btn gold" data-add>${icon('plus', 16)} Record a purchase</button>` : '') +
        `<div class="row wrap" style="margin-bottom:14px">${AW.searchBox('puq2', 'Search purchase, supplier or part', s.q)}<select class="in" style="width:auto" data-sup><option value="">All suppliers</option>${AW.all('suppliers').map((x) => `<option value="${x.id}" ${s.sup === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select><div class="seg">${['All', 'Pending', 'Partly received', 'Received'].map((f) => `<button class="${s.f === f ? 'on' : ''}" data-f="${f}">${f}</button>`).join('')}</div></div>
        <div class="card">${list.length ? `<div class="tw"><table class="t"><thead><tr><th>Purchase</th><th>Date</th><th>Supplier</th><th>Parts</th><th class="r">Total</th><th>Status</th></tr></thead><tbody>${list.map((p) => `<tr class="click" data-p="${p.id}"><td><b>${esc(p.no)}</b></td><td class="tiny">${AW.fmtDate(p.at)}</td><td>${esc(p.supplierName)}</td><td class="tiny">${p.lines.length} line${p.lines.length > 1 ? 's' : ''} · ${sum(p.lines, (l) => l.qty)} pcs</td><td class="r num"><b>${num(p.total)}</b></td><td>${AW.statusBadge(p.status)}</td></tr>`).join('')}</tbody></table></div>` : AW.empty('No purchases', 'Record what you buy from suppliers.')}</div>`;
    },
    after: (root) => {
      const s = ui('pur');
      root.querySelectorAll('[data-f]').forEach((b) => (b.onclick = () => { s.f = b.dataset.f; AW.render(); }));
      const sp = root.querySelector('[data-sup]'); if (sp) sp.onchange = () => { s.sup = sp.value; AW.render(); };
      liveSearch(root, '#puq2', s);
      const a = root.querySelector('[data-add]'); if (a) a.onclick = () => { if (!AW.all('suppliers').length) return AW.supplierModal(null, () => purchaseNew()); purchaseNew(); };
      root.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => purchaseModal(AW.get('purchases', b.dataset.p))));
    }
  });

  /* =================== MOST SOLD =================== */
  const FAST = [['Oil filter', 'Every 5,000 km'], ['Air filter', 'Every 15,000 km'], ['Cabin air filter', 'Every 15,000 km'], ['Fuel filter', 'Every 40,000 km'], ['Brake pads, front', 'Every 30,000 to 50,000 km'], ['Brake pads, rear', 'Every 40,000 to 60,000 km'], ['Spark plugs', 'Every 30,000 km (iridium 100,000 km)'], ['Ignition coil', 'When faulty'], ['Drive belt (alternator / AC / water pump)', 'Every 60,000 km'], ['Wiper blade, driver side', 'Every 6 to 12 months'], ['Stabilizer link, front', 'When noisy'], ['Shock absorber, front left', 'Every 80,000 km'], ['Wheel hub bearing, front', 'When noisy'], ['Tie rod end', 'When worn'], ['Ball joint, lower', 'When worn'], ['Engine mount, left', 'When cracked']];
  AW.page('mostsold', {
    title: 'Most sold parts', icon: 'star', perm: 'mostsold',
    render: () => {
      const s = ui('ms', { days: 30 }); const from = s.days ? Date.now() - s.days * 86400000 : 0; const costOk = AW.can('stock_cost');
      const agg = {}; AW.all('invoices').filter((i) => i.at >= from).forEach((i) => (i.lines || []).filter((l) => l.kind === 'part').forEach((l) => { const a = (agg[l.ref] = agg[l.ref] || { ref: l.ref, name: l.name, qty: 0, rev: 0, cost: 0 }); a.qty += l.qty; a.rev += l.price * l.qty; a.cost += (l.cost || 0) * l.qty; }));
      const rows = Object.values(agg).sort(by('qty', 'desc')).slice(0, 25);
      const types = {}; rows.forEach((r) => { const p = AW.part(r.ref); const t = p ? p.type : r.name; types[t] = (types[t] || 0) + r.qty; });
      return AW.top('Most sold parts', 'What sells fastest, so you never run out.', `<div class="seg">${[[7, '7 days'], [30, '30 days'], [90, '90 days'], [0, 'All time']].map(([d, t]) => `<button class="${s.days === d ? 'on' : ''}" data-d="${d}">${t}</button>`).join('')}</div>`) +
        `<div class="grid" style="grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);align-items:start" data-msgrid>
          <div class="card">${rows.length ? `<div class="tw"><table class="t"><thead><tr><th>#</th><th>Part</th><th class="r">Sold</th><th class="r">Revenue</th>${costOk ? '<th class="r">Profit</th>' : ''}<th class="r">In stock</th></tr></thead><tbody>${rows.map((r, i) => { const p = AW.part(r.ref); return `<tr><td><span class="rank r${Math.min(i, 3)}">${i + 1}</span></td><td><div class="row" style="gap:8px">${thumb(p, 'sm')}<div><b style="font-weight:600">${esc(p ? p.type : r.name)}</b><div class="tiny muted">${esc(p ? p.number : '')}</div></div></div></td><td class="r num"><b>${r.qty}</b></td><td class="r num">${num(r.rev)}</td>${costOk ? `<td class="r num">${num(r.rev - r.cost)}</td>` : ''}<td class="r">${p ? stockTxt(p) : ''}</td></tr>`; }).join('')}</tbody></table></div>` : AW.empty('No parts sold in this period')}</div>
          <div class="col" style="gap:16px"><div class="card champ"><h2>Top part types</h2>${Object.keys(types).length ? AW.hbars(Object.entries(types).map(([label, v]) => ({ label, v })).sort(by('v', 'desc')).slice(0, 8), (v) => v + ' sold') : AW.empty('Nothing yet')}</div>
          <div class="card cream"><h2>Fast-moving parts to keep in stock</h2><div class="list">${FAST.map(([t, iv]) => { const inStock = AW.stock().filter((p) => p.type === t); const q = sum(inStock, (p) => Math.max(0, p.qty)); return `<div class="li"><div class="grow"><b style="font-weight:600">${esc(t)}</b><div class="tiny muted">${esc(iv)}</div></div><span class="badge ${q ? '' : 'warn'}">${q ? q + ' pcs' : 'None in stock'}</span></div>`; }).join('')}</div></div></div>
        </div>`;
    },
    after: (root) => { const s = ui('ms'); root.querySelectorAll('[data-d]').forEach((b) => (b.onclick = () => { s.days = Number(b.dataset.d); AW.render(); })); bindZoom(root); }
  });
})();
