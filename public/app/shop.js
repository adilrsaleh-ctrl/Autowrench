/* AutoWrench parts shop + fundi program logic: price lists, approvals, commission engine, wallet ledger, tiers, fraud checks */
(function () {
  'use strict';
  const AW = window.AW;
  const { sum, uid } = AW;
  const DAY = 86400000;

  /* ---------- settings (all editable by the owner; nothing fixed in code) ---------- */
  AW.SHOP_DEFAULTS = () => ({
    discountProfitPct: 10, // a cashier alone may give a discount below this % of the line's profit; more needs a manager PIN
    workshopAddPct: 10, // parts on a workshop job: shop price + this % of the part's profit (that extra is workshop profit)
    returnReasons: ['Wrong part', 'Faulty part', 'Customer changed mind', 'Ordered by mistake', 'Warranty claim'],
    drawers: [{ id: 'shop', name: 'Parts shop drawer' }, { id: 'workshop', name: 'Workshop drawer' }]
  });
  AW.FUNDI_DEFAULTS = () => ({
    basis: 'gross_margin', // commission is a % of the profit
    rollingDays: 90,
    tiers: [
      { name: 'Bronze', min: 0, rate: 7, referral: 0 },
      { name: 'Silver', min: 1500000, rate: 10, referral: 0 },
      { name: 'Gold', min: 4000000, rate: 15, referral: 0 }
    ],
    workshop: { on: true, basis: 'labour_pct', rate: 5, fixed: 10000 },
    excludedGroups: [], minMarginPct: 0, maxDiscountPct: 100, maxPerSale: 0, maxPerMonth: 0, // 0 = no limit
    returnDays: 1,
    payout: { schedule: 'Weekly', min: 10000 },
    bonus: { on: false, target: 3000000, amount: 50000 },
    campaigns: [],
    fraud: { smallSale: 20000, smallCount: 5, returnPct: 25, adjustCount: 3 }
  });
  const merge = (def, o) => { const r = def; Object.keys(o || {}).forEach((k) => { if (o[k] && typeof o[k] === 'object' && !Array.isArray(o[k]) && r[k] && typeof r[k] === 'object' && !Array.isArray(r[k])) r[k] = Object.assign({}, r[k], o[k]); else if (o[k] !== undefined) r[k] = o[k]; }); return r; };
  AW.shopSet = () => merge(AW.SHOP_DEFAULTS(), AW.set().shop);
  AW.fundiSet = () => merge(AW.FUNDI_DEFAULTS(), AW.set().fundi);
  AW.saveShopSettings = (key, val) => AW.put('settings', Object.assign({}, AW.set(), { [key]: val }));

  /* ---------- prices: one price for everyone; workshop jobs add a share of the profit ---------- */
  AW.marginPct = (price, cost) => price > 0 ? Math.round((price - cost) / price * 1000) / 10 : 0;
  const r50 = (v) => Math.round(v / 50) * 50;
  AW.workshopPartPrice = (p) => { const pr = p.price || 0, c = p.cost || 0; return pr + Math.max(0, r50((pr - c) * (Number(AW.shopSet().workshopAddPct) || 0) / 100)); };
  /* largest discount (TZS, per piece) a cashier may give alone */
  AW.freeDiscount = (price, cost) => { const lim = Math.max(0, (price || 0) - (cost || 0)) * (Number(AW.shopSet().discountProfitPct) || 0) / 100; return Math.max(0, Math.ceil(lim) - 1); };
  AW.drawerOf = (inv) => inv.kind === 'workshop' ? 'workshop' : 'shop';
  AW.drawerName = (id) => (AW.shopSet().drawers.find((d) => d.id === id) || { name: id }).name;
  /* sales and profit per business: a part used on a workshop job counts its normal shop profit in the parts shop, the extra in the workshop */
  AW.splitStats = (from, to) => {
    const z = () => ({ sales: 0, cost: 0, profit: 0, count: 0, inv: [] }); const out = { shop: z(), workshop: z() };
    AW.all('invoices').filter((i) => i.at >= from && i.at < to && !i.cancelled).forEach((i) => {
      const k = i.kind === 'workshop' ? 'workshop' : 'shop'; out[k].count++; out[k].inv.push(i);
      (i.lines || []).forEach((l) => {
        const q = l.qty || 1, sale = (l.price || 0) * q, cost = (l.cost || 0) * q;
        if (i.kind === 'workshop' && l.kind === 'part' && l.shopPrice != null) { const sp = l.shopPrice * q; out.shop.sales += sp; out.shop.cost += cost; out.workshop.sales += sale - sp; }
        else { out[k].sales += sale; out[k].cost += cost; }
      });
    });
    AW.all('returns').filter((r) => r.at >= from && r.at < to).forEach((r) => { out.shop.sales -= r.net || 0; out.shop.cost -= r.restockCost || 0; });
    ['shop', 'workshop'].forEach((k) => (out[k].profit = out[k].sales - out[k].cost));
    return out;
  };

  /* ---------- approvals: someone with the permission confirms with their PIN ---------- */
  AW.approve = (perm, title, why) => new Promise((res) => {
    if (AW.can(perm)) { AW.audit('Approved', `${title}: ${why}`, { perm }); return res(AW.me.id); }
    const m = AW.modal(AW.mhead('Approval needed', title) + `<p class="tiny muted" style="margin-top:0">${AW.esc(why)}</p><p class="tiny" style="margin:0 0 10px">A manager or owner enters their PIN here.</p>${AW.field('Manager or owner PIN', 'pin', '', 'type="password" inputmode="numeric" maxlength="4" autocomplete="off"')}<div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn line" data-close>Cancel</button><button class="btn dark" data-ok>Approve</button></div>`);
    const done = (v) => { AW.closeModal(); res(v); };
    m.querySelector('[data-ok]').onclick = async () => {
      const pin = m.querySelector('[name=pin]').value; const st = AW.set();
      if (AW.srv) { const j = await AW.srv.checkPin(pin, perm); if (!j.ok) { m.querySelector('[name=pin]').value = ''; return AW.toast(j.error === 'locked' ? 'Too many wrong PINs. Wait 15 minutes.' : 'That PIN cannot approve this'); } AW.audit('Approved', `${title}: ${why}`, { perm, approver: j.id, approverName: j.name }); return done(j.id); }
      let who = null;
      if (pin === String(st.ownerPin)) who = { id: 'owner', name: st.ownerName };
      else { const s = AW.all('staff').find((x) => x.active !== false && String(x.pin) === pin && AW.permsOf(x).includes(perm)); if (s) who = s; }
      if (!who) return AW.toast('That PIN cannot approve this');
      AW.audit('Approved', `${title}: ${why}`, { perm, approver: who.id, approverName: who.name }); done(who.id);
    };
    m.querySelectorAll('[data-close]').forEach((b) => (b.onclick = () => done(null)));
  });

  /* ---------- fundis ---------- */
  AW.fundis = () => AW.all('fundis');
  AW.fundi = (id) => AW.get('fundis', id);
  AW.fundiByCode = (q) => { const s = AW.slug(q), d = String(q || '').replace(/\D/g, ''); if (!s) return null; return AW.fundis().find((f) => AW.slug(f.code) === s || (d.length >= 9 && String(f.phone || '').replace(/\D/g, '').endsWith(d.slice(-9)))); };
  AW.phoneKey = (p) => String(p || '').replace(/\D/g, '').slice(-9);
  AW.phoneOk = (p) => AW.local9(p).length === 9;
  AW.nextFundiCode = () => { const n = AW.fundis().reduce((a, f) => Math.max(a, Number(String(f.code || '').replace(/\D/g, '')) || 0), 1000) + 1; return 'FD' + n; };
  AW.fundiDuplicates = (f) => {
    const out = []; const ph = AW.phoneKey(f.phone), id = AW.slug(f.idNumber), pay = AW.phoneKey(f.payNumber);
    AW.fundis().forEach((o) => {
      if (o.id === f.id) return;
      if (ph && AW.phoneKey(o.phone) === ph) out.push({ f: o, why: 'same phone' });
      else if (id && AW.slug(o.idNumber) === id) out.push({ f: o, why: 'same ID number' });
      else if (pay && AW.phoneKey(o.payNumber) === pay) out.push({ f: o, why: 'same mobile money number' });
    });
    return out;
  };
  AW.maskId = (s) => { s = String(s || ''); if (!s || AW.can('fundi_id')) return s; return s.length <= 4 ? '••••' : '•'.repeat(Math.max(4, s.length - 4)) + s.slice(-4); };
  /* own purchases (net of returns) in the rolling window */
  AW.fundiVolume = (fid, days) => {
    const from = Date.now() - (days || AW.fundiSet().rollingDays) * DAY;
    const inv = AW.all('invoices').filter((i) => i.fundiId === fid && i.attrib === 'own' && i.at >= from);
    const ret = AW.all('returns').filter((r) => r.fundiId === fid && r.attrib === 'own' && r.at >= from);
    return sum(inv, (i) => (i.total || 0) - (i.vat || 0)) - sum(ret, (r) => r.net || 0);
  };
  AW.tierOf = (f) => { const t = AW.fundiSet().tiers.slice().sort((a, b) => a.min - b.min); const v = f ? AW.fundiVolume(f.id) : 0; let cur = t[0]; t.forEach((x) => { if (v >= x.min) cur = x; }); return cur || { name: '—', rate: 0, referral: 0, min: 0 }; };
  AW.nextTier = (f) => { const t = AW.fundiSet().tiers.slice().sort((a, b) => a.min - b.min); const v = AW.fundiVolume(f.id); return t.find((x) => x.min > v) || null; };

  /* ---------- wallet ledger (append only; balances are always the sum of entries) ---------- */
  AW.wallet = (fid) => {
    const e = AW.all('ledger').filter((x) => x.fundiId === fid);
    const pending = sum(e.filter((x) => x.bucket === 'pending'), (x) => x.amount);
    const available = sum(e.filter((x) => x.bucket === 'available'), (x) => x.amount);
    const paid = -sum(e.filter((x) => x.type === 'payout'), (x) => x.amount);
    const earned = sum(e.filter((x) => ['accrual', 'bonus'].includes(x.type) || (x.type === 'adjustment' && x.amount > 0)), (x) => x.amount);
    return { pending, available, paid, earned, entries: e.sort(AW.by('at', 'desc')) };
  };
  const ledger = (id, o) => AW.get('ledger', id) ? null : AW.put('ledger', Object.assign({ id, at: Date.now() }, o));
  AW.ledgerAdd = ledger;

  /* ---------- commission engine ---------- */
  const campaignFor = (g, at) => AW.fundiSet().campaigns.find((c) => (!c.group || c.group === g) && (!c.from || at >= new Date(c.from + 'T00:00:00').getTime()) && (!c.to || at < new Date(c.to + 'T00:00:00').getTime() + DAY));
  const monthEarned = (fid, at) => { const d = new Date(at); const from = new Date(d.getFullYear(), d.getMonth(), 1).getTime(); return sum(AW.all('commissions').filter((c) => c.fundiId === fid && c.at >= from && c.at < at + 1 && c.status !== 'reversed'), (c) => c.amount); };
  /* explain what a sale line earns. Returns {amount, steps[], skip} */
  AW.calcLine = (l, ctx) => {
    const fs = AW.fundiSet(); const steps = []; const p = AW.part(l.ref) || {}; const g = p.group || AW.partGroupOf(p.type) || '';
    const net = (l.price || 0) * (l.qty || 1); const cost = (l.cost || 0) * (l.qty || 1); const mPct = AW.marginPct(l.price, l.cost);
    if (fs.excludedGroups.includes(g)) return { amount: 0, skip: `${g || 'This category'} is excluded`, steps };
    if (fs.minMarginPct > 0 && mPct < fs.minMarginPct) return { amount: 0, skip: `Margin ${mPct}% is below the ${fs.minMarginPct}% minimum`, steps };
    const lp = l.listPrice || ((l.price || 0) + (l.disc || 0)); const dPct = lp > 0 ? Math.round((l.disc || 0) / lp * 1000) / 10 : 0;
    if (fs.maxDiscountPct < 100 && dPct > fs.maxDiscountPct) return { amount: 0, skip: `Discount ${dPct}% is above the ${fs.maxDiscountPct}% limit`, steps };
    const base = fs.basis === 'gross_margin' ? net - cost : net;
    steps.push(`${fs.basis === 'gross_margin' ? 'Profit' : 'Sale'} ${AW.num(base)}`);
    const tier = ctx.tier; let rate = ctx.attrib === 'own' ? tier.rate : tier.referral; let rname = `${tier.name} ${ctx.attrib === 'own' ? 'own purchase' : 'referral'} rate`;
    const camp = campaignFor(g, ctx.at || Date.now()); if (camp && Number(camp.rate) > rate) { rate = Number(camp.rate); rname = `campaign "${camp.name}"`; }
    steps.push(`× ${rate}% (${rname})`);
    return { amount: Math.round(base * rate / 100), steps, group: g };
  };
  /* write pending accruals for a paid/completed sale. Idempotent: ids come from the invoice */
  AW.accrueInvoice = async (inv) => {
    if (!inv.fundiId || inv.cancelled) return;
    const f = AW.fundi(inv.fundiId); if (!f) return;
    const fs = AW.fundiSet(); const tier = AW.tierOf(f);
    if (inv.kind === 'workshop') {
      if (!fs.workshop.on || AW.invDue(inv) > 0) return;
      const id = 'ca_' + inv.id + '_w'; if (AW.get('commissions', id)) return;
      const labour = sum((inv.lines || []).filter((l) => l.kind === 'service'), (l) => l.price * l.qty);
      const amt = fs.workshop.basis === 'fixed' ? Number(fs.workshop.fixed) || 0 : Math.round(labour * (Number(fs.workshop.rate) || 0) / 100);
      if (amt <= 0) return;
      const c = { id, fundiId: f.id, invId: inv.id, invNo: inv.no, trigger: 'workshop_referral', amount: amt, status: 'pending', at: inv.at, vestsAt: Date.now() + fs.returnDays * DAY, breakdown: [fs.workshop.basis === 'fixed' ? `Fixed workshop referral fee ${AW.num(amt)}` : `Labour ${AW.num(labour)} × ${fs.workshop.rate}%`] };
      await AW.put('commissions', c); await ledger('le_a_' + id, { fundiId: f.id, type: 'accrual', bucket: 'pending', amount: amt, ref: inv.no, note: 'Workshop referral ' + inv.no });
      return;
    }
    let total = 0; let monthLeft = fs.maxPerMonth > 0 ? Math.max(0, fs.maxPerMonth - monthEarned(f.id, inv.at)) : Infinity;
    for (let i = 0; i < (inv.lines || []).length; i++) {
      const l = inv.lines[i]; if (l.kind !== 'part') continue;
      const id = 'ca_' + inv.id + '_' + i; if (AW.get('commissions', id)) { total += AW.get('commissions', id).amount; continue; }
      const r = AW.calcLine(l, { tier, attrib: inv.attrib, at: inv.at });
      let amt = r.amount; const steps = r.steps.slice();
      if (r.skip) { await AW.put('commissions', { id, fundiId: f.id, invId: inv.id, invNo: inv.no, line: i, trigger: inv.attrib === 'own' ? 'own_purchase' : 'customer_referral', amount: 0, status: 'skipped', at: inv.at, breakdown: [r.skip], item: l.name }); continue; }
      if (fs.maxPerSale > 0 && total + amt > fs.maxPerSale) { amt = Math.max(0, fs.maxPerSale - total); steps.push(`cut to ${AW.num(amt)} (most per sale ${AW.num(fs.maxPerSale)})`); }
      if (amt > monthLeft && monthLeft !== Infinity) { amt = monthLeft; steps.push(`cut to ${AW.num(amt)} (most per month ${AW.num(fs.maxPerMonth)})`); }
      monthLeft -= amt; total += amt;
      steps.push(`= ${AW.num(amt)}`);
      await AW.put('commissions', { id, fundiId: f.id, invId: inv.id, invNo: inv.no, line: i, item: l.name, qty: l.qty, trigger: inv.attrib === 'own' ? 'own_purchase' : 'customer_referral', amount: amt, status: amt > 0 ? 'pending' : 'skipped', at: inv.at, vestsAt: inv.at + fs.returnDays * DAY, breakdown: steps });
      if (amt > 0) await ledger('le_a_' + id, { fundiId: f.id, type: 'accrual', bucket: 'pending', amount: amt, ref: inv.no, note: `${l.name} × ${l.qty}` });
    }
  };
  /* reverse commission for returned goods (proportional) */
  AW.reverseFor = async (inv, lineIdx, qty, retNo) => {
    const c = AW.get('commissions', 'ca_' + inv.id + '_' + lineIdx); if (!c || !(c.amount > 0) || c.status === 'reversed') return;
    const l = inv.lines[lineIdx]; const share = Math.min(1, qty / (l.qty || 1)); const amt = Math.round(c.amount * share);
    const bucket = c.status === 'pending' ? 'pending' : 'available';
    const n = (c.reversed || 0) + amt;
    await ledger('le_r_' + c.id + '_' + retNo, { fundiId: c.fundiId, type: 'reversal', bucket, amount: -amt, ref: retNo, note: `Return of ${qty} × ${l.name}` });
    await AW.put('commissions', Object.assign({}, c, { reversed: n, status: n >= c.amount ? 'reversed' : c.status }));
  };

  /* ---------- sweep: create missing accruals, vest pending ones, monthly bonus, tier changes ---------- */
  let sweeping = false;
  AW.sweep = async () => {
    if (sweeping || !AW.me) return; sweeping = true;
    try {
      const fs = AW.fundiSet(); const now = Date.now();
      for (const inv of AW.all('invoices').filter((i) => i.fundiId && !i.cancelled)) {
        const has = inv.kind === 'workshop' ? AW.get('commissions', 'ca_' + inv.id + '_w') : (inv.lines || []).every((l, i) => l.kind !== 'part' || AW.get('commissions', 'ca_' + inv.id + '_' + i));
        if (!has) await AW.accrueInvoice(inv);
      }
      for (const c of AW.all('commissions').filter((x) => x.status === 'pending' && x.vestsAt <= now)) {
        const inv = AW.get('invoices', c.invId); const f = AW.fundi(c.fundiId);
        if (!inv || !f || f.hold || f.status !== 'Active') continue;
        if (AW.invDue(inv) > 0) continue;
        const left = c.amount - (c.reversed || 0); if (left <= 0) continue;
        await ledger('le_p1_' + c.id, { fundiId: c.fundiId, type: 'approval', bucket: 'pending', amount: -left, ref: c.invNo, note: 'Return window passed' });
        await ledger('le_p2_' + c.id, { fundiId: c.fundiId, type: 'approval', bucket: 'available', amount: left, ref: c.invNo, note: 'Approved: ' + (c.item || c.trigger) });
        await AW.put('commissions', Object.assign({}, c, { status: 'approved', approvedAt: now }));
      }
      if (fs.bonus.on) {
        const d = new Date(); const from = new Date(d.getFullYear(), d.getMonth() - 1, 1).getTime(), to = new Date(d.getFullYear(), d.getMonth(), 1).getTime(); const key = new Date(from).toISOString().slice(0, 7);
        for (const f of AW.fundis().filter((x) => x.status === 'Active')) {
          const v = sum(AW.all('invoices').filter((i) => i.fundiId === f.id && i.attrib === 'own' && i.at >= from && i.at < to), (i) => i.total - (i.vat || 0));
          if (v >= fs.bonus.target) await ledger('le_b_' + f.id + '_' + key, { fundiId: f.id, type: 'bonus', bucket: 'available', amount: Number(fs.bonus.amount) || 0, ref: key, note: `Monthly volume bonus ${key}` });
        }
      }
      for (const f of AW.fundis().filter((x) => x.status === 'Active')) {
        const t = AW.tierOf(f).name;
        if (f.tier && f.tier !== t) { await AW.put('fundis', Object.assign({}, f, { tier: t, history: (f.history || []).concat({ at: now, text: `Tier changed from ${f.tier} to ${t}` }) })); await AW.note('Fundi', `${f.name} (${f.code}) moved to ${t} tier`, '#/fundi/' + f.id); }
        else if (!f.tier) await AW.put('fundis', Object.assign({}, f, { tier: t }));
      }
    } catch (e) { console.warn('sweep', e); }
    sweeping = false;
  };
  setInterval(() => AW.sweep(), 60000);

  /* ---------- fraud checks (computed from the records; review list) ---------- */
  AW.fraudFlags = () => {
    const fs = AW.fundiSet(), out = [], from30 = Date.now() - 30 * DAY;
    const st = AW.set();
    AW.all('audit').filter((a) => a.action === 'Blocked self-referral' && a.at >= from30).forEach((a) => out.push({ fid: a.fundiId, kind: 'Self-referral attempt', text: a.detail, at: a.at }));
    const byCust = {}; AW.all('invoices').filter((i) => i.fundiId && i.attrib === 'referral' && i.at >= from30).forEach((i) => { const k = i.custId || AW.phoneKey(i.phone); if (!k) return; (byCust[k] = byCust[k] || { name: i.name, f: new Set() }).f.add(i.fundiId); });
    Object.values(byCust).filter((x) => x.f.size > 1).forEach((x) => [...x.f].forEach((fid) => out.push({ fid, kind: 'Same customer, many fundis', text: `${x.name} was credited to ${x.f.size} different fundis in 30 days`, at: Date.now() })));
    const pays = {}; AW.fundis().forEach((f) => { const k = AW.phoneKey(f.payNumber); if (k) (pays[k] = pays[k] || []).push(f); });
    Object.values(pays).filter((a) => a.length > 1).forEach((a) => a.forEach((f) => out.push({ fid: f.id, kind: 'Shared payout number', text: `Mobile money number also used by ${a.filter((x) => x.id !== f.id).map((x) => x.name).join(', ')}`, at: Date.now() })));
    AW.fundis().forEach((f) => {
      const inv = AW.all('invoices').filter((i) => i.fundiId === f.id && i.at >= from30);
      const rets = AW.all('returns').filter((r) => r.fundiId === f.id && r.at >= from30);
      const sales = sum(inv, (i) => i.total), retv = sum(rets, (r) => r.amount || 0);
      if (sales > 0 && retv / sales * 100 >= fs.fraud.returnPct) out.push({ fid: f.id, kind: 'High returns', text: `Returns are ${Math.round(retv / sales * 100)}% of sales in 30 days`, at: Date.now() });
      const days = {}; inv.filter((i) => i.total < fs.fraud.smallSale).forEach((i) => { const k = AW.dayKey(i.at); days[k] = (days[k] || 0) + 1; });
      Object.entries(days).filter(([, n]) => n >= fs.fraud.smallCount).forEach(([k, n]) => out.push({ fid: f.id, kind: 'Many small sales', text: `${n} small sales on ${AW.fmtShort(k)}`, at: new Date(k + 'T12:00:00').getTime() }));
      const odd = inv.filter((i) => { const h = new Date(i.at).getHours(); return h < st.openFrom || h >= st.openTo; });
      if (odd.length) out.push({ fid: f.id, kind: 'Sales outside opening hours', text: `${odd.length} sale${odd.length > 1 ? 's' : ''} outside ${st.openFrom}:00 to ${st.openTo}:00`, at: odd[0].at });
      const adj = AW.all('ledger').filter((e) => e.fundiId === f.id && e.type === 'adjustment' && e.at >= from30);
      if (adj.length >= fs.fraud.adjustCount) out.push({ fid: f.id, kind: 'Many manual adjustments', text: `${adj.length} manual adjustments in 30 days`, at: Date.now() });
    });
    const rev = (AW.set().fraudReviewed || {});
    return out.map((x) => Object.assign(x, { key: x.fid + '|' + x.kind + '|' + x.text })).filter((x) => !rev[x.key]);
  };

  /* ---------- messages to fundis (one-tap WhatsApp / SMS, English + Swahili) ---------- */
  AW.fundiMsg = (f, kind, d) => {
    d = d || {}; const sw = f.lang === 'sw'; const biz = AW.set().bizName; const n = f.name.split(' ')[0];
    const T = {
      sale: sw ? `Habari ${n}, asante kwa kununua ${biz}. Ankara ${d.no}: ${AW.tzs(d.total)}. Kamisheni inayosubiri: ${AW.tzs(d.comm)}.` : `Hello ${n}, thank you for buying at ${biz}. Invoice ${d.no}: ${AW.tzs(d.total)}. Commission pending: ${AW.tzs(d.comm)}.`,
      approved: sw ? `Habari ${n}, umesajiliwa kama fundi wa ${biz}. Namba yako ni ${f.code}. Tumia namba hii ukinunua.` : `Hello ${n}, you are now a registered fundi at ${biz}. Your code is ${f.code}. Use it when you buy.`,
      payout: sw ? `Habari ${n}, tumekutumia kamisheni ${AW.tzs(d.amount)} kwa ${d.method}. Kumbukumbu: ${d.ref || '-'}.` : `Hello ${n}, we sent your commission of ${AW.tzs(d.amount)} by ${d.method}. Reference: ${d.ref || '-'}.`,
      statement: sw ? `Habari ${n}, salio lako ${biz}: tayari kulipwa ${AW.tzs(d.available)}, inasubiri ${AW.tzs(d.pending)}. Daraja: ${d.tier}.` : `Hello ${n}, your ${biz} balance: ready to pay ${AW.tzs(d.available)}, pending ${AW.tzs(d.pending)}. Tier: ${d.tier}.`,
      tier: sw ? `Hongera ${n}! Sasa uko daraja la ${d.tier} ${biz}.` : `Congratulations ${n}! You are now ${d.tier} tier at ${biz}.`,
      idle: sw ? `Habari ${n}, hatujakuona siku nyingi ${biz}. Karibu, tuna vipuri vipya.` : `Hello ${n}, we have not seen you for a while at ${biz}. Come by, we have new parts in stock.`
    };
    return T[kind] || '';
  };
  AW.waLink = (phone, msg) => `https://wa.me/${String(phone || '').replace(/\D/g, '').replace(/^0/, '255')}?text=${encodeURIComponent(msg)}`;
  AW.logComm = (f, kind, text) => AW.put('fundis', Object.assign({}, AW.fundi(f.id) || f, { comms: ((AW.fundi(f.id) || f).comms || []).concat({ at: Date.now(), kind, text, by: AW.me ? AW.me.name : '' }).slice(-60) }));

  /* ---------- till shifts ---------- */
  AW.openShift = (drawer) => AW.all('shifts').find((s) => s.drawer === drawer && !s.closeAt);
  AW.shiftTotals = (sh) => {
    const end = sh.closeAt || Date.now(); const byM = {}; let cash = 0;
    AW.all('invoices').filter((i) => AW.drawerOf(i) === sh.drawer).forEach((i) => (i.payments || []).forEach((p) => { if (p.at >= sh.openAt && p.at <= end && p.method !== 'Deposit') { byM[p.method] = (byM[p.method] || 0) + p.amount; if (p.method === 'Cash') cash += p.amount; } }));
    if (sh.drawer === 'shop') AW.all('specials').forEach((s) => (s.deposits || []).forEach((p) => { if (p.at >= sh.openAt && p.at <= end) { byM[p.method + ' (deposits)'] = (byM[p.method + ' (deposits)'] || 0) + p.amount; if (p.method === 'Cash') cash += p.amount; } }));
    const refunds = sh.drawer === 'shop' ? AW.all('returns').filter((r) => r.at >= sh.openAt && r.at <= end && r.refundMethod === 'Cash') : [];
    const ins = sum((sh.moves || []).filter((m) => m.kind === 'in'), (m) => m.amount), outs = sum((sh.moves || []).filter((m) => m.kind === 'out'), (m) => m.amount);
    const refundCash = sum(refunds, (r) => r.amount);
    const sales = AW.all('invoices').filter((i) => AW.drawerOf(i) === sh.drawer && i.at >= sh.openAt && i.at <= end);
    const byStaff = {}; sales.forEach((i) => { const n = AW.staffName(i.by); byStaff[n] = (byStaff[n] || 0) + i.total; });
    return { byM, cash, ins, outs, refundCash, expected: (sh.float || 0) + cash + ins - outs - refundCash, sales, count: sales.length, total: sum(sales, (i) => i.total), byStaff };
  };

  /* ---------- downloads (A4 / 80 mm receipt / cards) ---------- */
  AW.saveFile = async (name, html) => {
    try { const d = window.claude && window.claude.use ? await window.claude.use('downloads') : null; if (d) { await d.save({ filename: name, data: html }); return true; } } catch (e) { if (e && e.code === 'declined') return false; }
    try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' })); a.download = name; a.click(); return true; } catch (e) { AW.toast('Download is blocked here'); return false; }
  };
  AW.receipt80 = (inv) => {
    const st = AW.set(); const e = AW.esc;
    return `<!doctype html><html><head><meta charset="utf-8"><title>${e(inv.no)}</title><style>@page{size:80mm auto;margin:3mm}body{width:74mm;margin:0 auto;font:12px/1.35 'Courier New',monospace;color:#000}h1{font-size:15px;text-align:center;margin:0}.c{text-align:center}.r{text-align:right}table{width:100%;border-collapse:collapse}td{vertical-align:top;padding:1px 0}hr{border:0;border-top:1px dashed #000;margin:6px 0}.b{font-weight:700}</style></head><body onload="print()">
      <h1>${e(st.bizName)}</h1><div class="c">${e(st.address || '')}<br>${e(st.phone || '')}${st.tin ? '<br>TIN ' + e(st.tin) : ''}</div><hr>
      <div>${e(inv.no)} · ${AW.fmtDate(inv.at)} ${AW.fmtTime(inv.at)}</div><div>Customer: ${e(inv.name || 'Walk-in')}</div>${inv.fundiCode ? `<div>Fundi: ${e(inv.fundiCode)}</div>` : ''}<div>Served by: ${e(AW.staffName(inv.by))}</div><hr>
      <table>${(inv.lines || []).map((l) => `<tr><td colspan="2">${e(l.name)}</td></tr><tr><td>${l.qty} × ${AW.num(l.price)}${l.disc ? ` (−${l.disc}%)` : ''}</td><td class="r">${AW.num(l.price * l.qty)}</td></tr>`).join('')}</table><hr>
      <table><tr><td>Subtotal</td><td class="r">${AW.num(inv.subtotal)}</td></tr>${inv.vat ? `<tr><td>VAT</td><td class="r">${AW.num(inv.vat)}</td></tr>` : ''}<tr class="b"><td>TOTAL TZS</td><td class="r">${AW.num(inv.total)}</td></tr>${(inv.payments || []).map((p) => `<tr><td>${e(p.method)}</td><td class="r">${AW.num(p.amount)}</td></tr>`).join('')}${AW.invDue(inv) ? `<tr class="b"><td>Balance due</td><td class="r">${AW.num(AW.invDue(inv))}</td></tr>` : ''}</table><hr>
      <div class="c">Fiscal receipt: issued from the TRA EFD/VFD${inv.efd ? ' · ' + e(inv.efd) : ''}</div><div class="c" style="margin-top:6px">Asante kwa kununua · Thank you</div></body></html>`;
  };

  /* QR code as a data URL (qrcodejs from cdnjs, loaded on first use) */
  let qrLoad = null;
  AW.qr = async (text, size) => {
    if (!window.QRCode) { qrLoad = qrLoad || new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); try { await qrLoad; } catch (e) { return ''; } }
    const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:-9999px'; document.body.appendChild(box);
    try { new window.QRCode(box, { text, width: size || 220, height: size || 220, correctLevel: window.QRCode.CorrectLevel.M }); const c = box.querySelector('canvas'); return c ? c.toDataURL('image/png') : ''; } catch (e) { return ''; } finally { box.remove(); }
  };
  AW.fundiJoinLink = () => `https://${AW.set().portalDomain || 'autowrench.co.tz'}/fundi/join`;
  AW.fundiPortalLink = () => `https://${AW.set().portalDomain || 'autowrench.co.tz'}/fundi`;

  AW.DAY = DAY; AW.uidF = uid;
})();
