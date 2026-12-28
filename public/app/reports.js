/* AutoWrench Reports: one catalogue of report definitions, one page that runs any of them,
   one shared exporter (PDF + Excel). Each definition returns { columns, rows, totals, note }. */
(function () {
  'use strict';
  const AW = window.AW, { esc, icon, tzs, num, sum, by } = AW;
  const DAY = 864e5;

  /* ---------- periods ---------- */
  const PERIODS = [['today', 'Today'], ['yesterday', 'Yesterday'], ['week', 'This week'], ['month', 'This month'], ['lastmonth', 'Last month'], ['year', 'This year'], ['custom', 'Custom']];
  const ymd = (t) => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const day0 = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  AW.reportRange = (p, from, to) => {
    const t0 = day0(Date.now()); const d = new Date(t0);
    if (p === 'today') return { from: t0, to: t0 + DAY };
    if (p === 'yesterday') return { from: t0 - DAY, to: t0 };
    if (p === 'week') { const wd = (d.getDay() + 6) % 7; return { from: t0 - wd * DAY, to: t0 + DAY }; }
    if (p === 'month') return { from: new Date(d.getFullYear(), d.getMonth(), 1).getTime(), to: t0 + DAY };
    if (p === 'lastmonth') return { from: new Date(d.getFullYear(), d.getMonth() - 1, 1).getTime(), to: new Date(d.getFullYear(), d.getMonth(), 1).getTime() };
    if (p === 'year') return { from: new Date(d.getFullYear(), 0, 1).getTime(), to: t0 + DAY };
    const f = from ? new Date(from + 'T00:00:00').getTime() : t0; const t = to ? new Date(to + 'T00:00:00').getTime() + DAY : t0 + DAY;
    return { from: Math.min(f, t - DAY), to: Math.max(t, f + DAY) };
  };
  const rangeLabel = (r) => { const a = AW.fmtDate(r.from), b = AW.fmtDate(r.to - DAY); return a === b ? a : `${a} to ${b}`; };
  const inR = (t, r) => t >= r.from && t < r.to;

  /* ---------- shared helpers ---------- */
  const invs = () => AW.all('invoices');
  const payStatus = (i) => (AW.invDue(i) <= 0 ? 'Paid' : AW.invPaid(i) > 0 ? 'Part paid' : 'Unpaid');
  const jobOfInv = (i) => (i.jobId ? AW.get('jobs', i.jobId) : null);
  const techOfInv = (i) => { const j = jobOfInv(i); return j ? j.tech : ''; };
  const bayOfInv = (i) => { const j = jobOfInv(i); return j ? j.bay : ''; };
  const okTech = (f, id) => !f.tech || f.tech === id;
  const okBay = (f, id) => !f.bay || f.bay === id;
  const jobDone = (j) => { const inv = j.invoiceId && AW.get('invoices', j.invoiceId); return j.releasedAt || (inv && inv.at) || (['Ready', 'Released'].includes(j.status) ? j.createdAt : 0); };
  const svcMin = (j) => sum((j.lines || []).filter((l) => l.kind === 'service' && l.approved !== false), (l) => (l.minutes || (AW.service(l.ref) || {}).minutes || 0) * (l.qty || 1));
  const workedMs = (j) => (AW.jobElapsed ? AW.jobElapsed(j) : (j.timer || {}).acc || 0);
  const lastSale = () => { const m = {}; invs().forEach((i) => (i.lines || []).forEach((l) => { if (l.kind === 'part' && l.ref) m[l.ref] = Math.max(m[l.ref] || 0, i.at); })); return m; };
  const lastSupplier = () => { const m = {}; AW.all('purchases').sort(by('at')).forEach((p) => (p.lines || []).forEach((l) => { if (l.partId) m[l.partId] = p.supplierName || ''; })); return m; };
  AW.rptSet = () => { const r = AW.set().reports || {}; return { slowDays: Number(r.slowDays) || 60, deadDays: Number(r.deadDays) || 120 }; };
  const INTERVALS = [['Oil change', /oil (& oil filter )?change/i, 3, 5000], ['Minor service', /minor service/i, 6, 10000], ['Major service', /major service/i, 12, 20000]];
  AW.SERVICE_INTERVALS = INTERVALS;
  const addMonths = (t, n) => { const d = new Date(t); d.setMonth(d.getMonth() + n); return d.getTime(); };

  /* ---------- report catalogue ---------- */
  const C = (key, label, type, extra) => Object.assign({ key, label, type: type || 'text' }, extra || {});
  const R = [];
  const def = (o) => R.push(Object.assign({ filters: ['range'], period: 'month', perm: 'reports' }, o));
  AW.REPORT_CATS = [['fin', 'Financial and sales'], ['ops', 'Workshop and bays'], ['parts', 'Parts and stock'], ['cust', 'Customers and cars']];

  def({ id: 'daily-cash-close', cat: 'fin', title: 'Daily cash and end-of-day close', desc: 'Money received by drawer and payment method.', perm: 'reports_cash', period: 'today', filters: ['range', 'drawer'],
    run: (f, r) => {
      const g = {}; invs().forEach((i) => { const dr = AW.drawerOf ? AW.drawerOf(i) : 'shop'; if (f.drawer && f.drawer !== dr) return; (i.payments || []).forEach((p) => { if (!inR(p.at, r) || p.method === 'Deposit') return; const k = dr + '|' + p.method; g[k] = g[k] || { drawer: dr === 'workshop' ? 'Workshop' : 'Parts shop', method: p.method, n: 0, amount: 0 }; g[k].n++; g[k].amount += p.amount; }); });
      const rows = Object.values(g).sort(by((x) => x.drawer + x.method));
      const cash = sum(rows.filter((x) => x.method === 'Cash'), (x) => x.amount);
      return { columns: [C('drawer', 'Drawer'), C('method', 'Payment method'), C('n', 'Payments', 'number'), C('amount', 'Amount (TZS)', 'money')], rows, totals: { drawer: 'Total', n: sum(rows, (x) => x.n), amount: sum(rows, (x) => x.amount) }, note: `Cash to count in the drawers: ${tzs(cash)}. Money paid out (expenses) is in Expenses.` };
    } });
  def({ id: 'revenue-by-type', cat: 'fin', title: 'Revenue by service type (labour vs parts)', desc: 'Labour per service group, and parts, with profit.', filters: ['range', 'tech'],
    run: (f, r) => {
      const g = {}; const add = (k, kind, qty, rev, cost) => { g[k + kind] = g[k + kind] || { type: k, kind, qty: 0, rev: 0, cost: 0 }; const o = g[k + kind]; o.qty += qty; o.rev += rev; o.cost += cost; };
      invs().filter((i) => inR(i.at, r) && okTech(f, techOfInv(i))).forEach((i) => (i.lines || []).forEach((l) => { const q = l.qty || 1; if (l.kind === 'service') add((AW.service(l.ref) || {}).cat || 'Other services', 'Labour', q, l.price * q, 0); else add(i.kind === 'workshop' ? 'Parts used in the workshop' : 'Parts sold at the counter', 'Parts', q, l.price * q, (l.cost || 0) * q); }));
      const rows = Object.values(g).sort(by((x) => -x.rev)); const tot = sum(rows, (x) => x.rev);
      rows.forEach((x) => { x.profit = x.rev - x.cost; x.share = tot ? x.rev / tot : 0; });
      return { columns: [C('type', 'Type'), C('kind', 'Labour or parts', 'status'), C('qty', 'Qty', 'number'), C('rev', 'Revenue', 'money'), C('cost', 'Cost', 'money'), C('profit', 'Profit', 'money'), C('share', 'Share', 'percent')], rows,
        totals: { type: 'Total', qty: sum(rows, (x) => x.qty), rev: tot, cost: sum(rows, (x) => x.cost), profit: sum(rows, (x) => x.profit), share: tot ? 1 : 0 }, note: `Labour ${tzs(sum(rows.filter((x) => x.kind === 'Labour'), (x) => x.rev))} · Parts ${tzs(sum(rows.filter((x) => x.kind === 'Parts'), (x) => x.rev))}` };
    } });
  def({ id: 'unpaid-aging', cat: 'fin', title: 'Unpaid bills and how old they are', desc: 'Bills not fully paid, grouped 0–7, 8–30 and over 30 days.', filters: ['pay'], noRange: true,
    run: (f) => {
      const now = Date.now(); const rows = invs().filter((i) => AW.invDue(i) > 0 && (!f.pay || payStatus(i) === f.pay)).map((i) => { const age = Math.floor((now - i.at) / DAY); return { no: i.no, at: i.at, name: i.name || 'Walk-in', phone: i.phone || (AW.get('customers', i.custId) || {}).phone || '', total: i.total, paid: AW.invPaid(i), due: AW.invDue(i), age, bucket: age <= 7 ? '0–7 days' : age <= 30 ? '8–30 days' : 'Over 30 days', status: payStatus(i) }; }).sort(by((x) => -x.age));
      const b = (k) => tzs(sum(rows.filter((x) => x.bucket === k), (x) => x.due));
      return { columns: [C('no', 'Bill'), C('at', 'Date', 'date'), C('name', 'Customer'), C('phone', 'Phone'), C('total', 'Total', 'money'), C('paid', 'Paid', 'money'), C('due', 'Still to pay', 'money'), C('age', 'Days', 'number'), C('bucket', 'Age group', 'status'), C('status', 'Status', 'status')], rows,
        totals: { no: 'Total', total: sum(rows, (x) => x.total), paid: sum(rows, (x) => x.paid), due: sum(rows, (x) => x.due) }, note: `0–7 days: ${b('0–7 days')} · 8–30 days: ${b('8–30 days')} · Over 30 days: ${b('Over 30 days')}` };
    } });
  def({ id: 'tax-discount', cat: 'fin', title: 'VAT and discounts summary', desc: 'VAT charged and discounts given, day by day.',
    run: (f, r) => {
      const g = {}; invs().filter((i) => inR(i.at, r)).forEach((i) => { const k = day0(i.at); g[k] = g[k] || { day: k, n: 0, sub: 0, disc: 0, vat: 0, total: 0 }; const o = g[k]; o.n++; o.sub += i.subtotal || 0; o.disc += i.discount || 0; o.vat += i.vat || 0; o.total += i.total || 0; });
      const rows = Object.values(g).sort(by('day'));
      return { columns: [C('day', 'Date', 'date'), C('n', 'Bills', 'number'), C('sub', 'Before VAT', 'money'), C('disc', 'Discounts', 'money'), C('vat', 'VAT', 'money'), C('total', 'Total', 'money')], rows, totals: { day: 'Total', n: sum(rows, (x) => x.n), sub: sum(rows, (x) => x.sub), disc: sum(rows, (x) => x.disc), vat: sum(rows, (x) => x.vat), total: sum(rows, (x) => x.total) }, note: Number(AW.set().vatRate) ? `VAT rate in Settings: ${AW.set().vatRate}%` : 'VAT is switched off in Settings.' };
    } });

  def({ id: 'open-repair-orders', cat: 'ops', title: 'Open job cards (work in progress)', desc: 'Every car still in the workshop and where it is.', filters: ['tech', 'bay'], noRange: true,
    run: (f) => {
      const now = Date.now(); const rows = AW.all('jobs').filter((j) => !['Released', 'Cancelled'].includes(j.status) && okTech(f, j.tech) && okBay(f, j.bay)).map((j) => ({ no: j.no, at: j.createdAt, plate: j.plate || '', car: j.vehicle || '', name: j.name || 'Walk-in', status: j.status, tech: AW.staffName(j.tech), bay: AW.bayName(j.bay), days: Math.floor((now - j.createdAt) / DAY), total: AW.jobTotal ? AW.jobTotal(j) : 0 })).sort(by('at'));
      return { columns: [C('no', 'Job'), C('at', 'Opened', 'date'), C('plate', 'Plate'), C('car', 'Car'), C('name', 'Customer'), C('status', 'Status', 'status'), C('tech', 'Technician'), C('bay', 'Bay'), C('days', 'Days open', 'number'), C('total', 'Approved total', 'money')], rows, totals: { no: `${rows.length} jobs`, total: sum(rows, (x) => x.total) } };
    } });
  def({ id: 'completed-repair-orders', cat: 'ops', title: 'Finished job cards and turnaround time', desc: 'How long each car took from check-in to finished.', filters: ['range', 'tech', 'bay'],
    run: (f, r) => {
      const rows = AW.all('jobs').map((j) => ({ j, done: jobDone(j) })).filter((o) => o.done && inR(o.done, r) && okTech(f, o.j.tech) && okBay(f, o.j.bay)).map(({ j, done }) => ({ no: j.no, plate: j.plate || '', name: j.name || 'Walk-in', at: j.createdAt, done, hours: Math.max(0, (done - j.createdAt) / 36e5), tech: AW.staffName(j.tech), bay: AW.bayName(j.bay), total: AW.jobTotal ? AW.jobTotal(j) : 0 })).sort(by('done'));
      const avg = rows.length ? sum(rows, (x) => x.hours) / rows.length : 0;
      return { columns: [C('no', 'Job'), C('plate', 'Plate'), C('name', 'Customer'), C('at', 'Checked in', 'datetime'), C('done', 'Finished', 'datetime'), C('hours', 'Turnaround (hours)', 'hours'), C('tech', 'Technician'), C('bay', 'Bay'), C('total', 'Total', 'money')], rows, totals: { no: `${rows.length} jobs`, hours: avg, total: sum(rows, (x) => x.total) }, note: `Average turnaround: ${avg.toFixed(1)} hours (the total row shows the average).` };
    } });
  def({ id: 'technician-efficiency', cat: 'ops', title: 'Technician hours and efficiency', desc: 'Set time of the work compared with the real time on the job timer.', filters: ['range', 'tech'],
    run: (f, r) => {
      const g = {}; AW.all('jobs').filter((j) => j.tech && inR(jobDone(j) || j.createdAt, r) && okTech(f, j.tech)).forEach((j) => { g[j.tech] = g[j.tech] || { tech: AW.staffName(j.tech), jobs: 0, set: 0, worked: 0, labour: 0 }; const o = g[j.tech]; o.jobs++; o.set += svcMin(j) / 60; o.worked += workedMs(j) / 36e5; o.labour += sum((j.lines || []).filter((l) => l.kind === 'service' && l.approved !== false), (l) => (l.price || 0) * (l.qty || 1)); });
      const rows = Object.values(g).map((o) => Object.assign(o, { eff: o.worked ? o.set / o.worked : 0 })).sort(by((x) => -x.eff));
      const S = sum(rows, (x) => x.set), Wk = sum(rows, (x) => x.worked);
      return { columns: [C('tech', 'Technician'), C('jobs', 'Jobs', 'number'), C('set', 'Set hours', 'hours'), C('worked', 'Worked hours (timer)', 'hours'), C('eff', 'Efficiency', 'percent'), C('labour', 'Labour billed', 'money')], rows, totals: { tech: 'Total', jobs: sum(rows, (x) => x.jobs), set: S, worked: Wk, eff: Wk ? S / Wk : 0, labour: sum(rows, (x) => x.labour) }, note: 'Efficiency over 100% means the work was finished faster than its set time.' };
    } });
  def({ id: 'bay-utilization', cat: 'ops', title: 'Bay use', desc: 'How many of the open hours each bay was working.', filters: ['range', 'bay'],
    run: (f, r) => {
      const st = AW.set(); const days = Math.max(1, Math.round((Math.min(r.to, day0(Date.now()) + DAY) - r.from) / DAY)); const open = days * Math.max(1, (st.openTo || 22) - (st.openFrom || 7));
      const rows = AW.bays().filter((b) => okBay(f, b.id)).map((b) => { const js = AW.all('jobs').filter((j) => j.bay === b.id && inR(jobDone(j) || j.createdAt, r)); const used = sum(js, (j) => workedMs(j) / 36e5); return { bay: b.name, jobs: js.length, used, open, util: open ? used / open : 0 }; });
      return { columns: [C('bay', 'Bay'), C('jobs', 'Jobs', 'number'), C('used', 'Hours working', 'hours'), C('open', 'Hours open', 'hours'), C('util', 'Use', 'percent')], rows, totals: { bay: 'Total', jobs: sum(rows, (x) => x.jobs), used: sum(rows, (x) => x.used), open: sum(rows, (x) => x.open), util: sum(rows, (x) => x.open) ? sum(rows, (x) => x.used) / sum(rows, (x) => x.open) : 0 }, note: `Open hours = ${days} day${days > 1 ? 's' : ''} × ${(st.openTo || 22) - (st.openFrom || 7)} hours (${st.openFrom || 7}:00 to ${st.openTo || 22}:00).` };
    } });

  def({ id: 'low-stock-reorder', cat: 'parts', title: 'Low stock and what to order', desc: 'Parts at or below their alert level, with how many to order.', perm: 'reports_parts', noRange: true, filters: [],
    run: () => {
      const sup = lastSupplier(); const rows = AW.parts().filter((p) => (p.alertOn && (p.qty || 0) <= (p.alert || 0)) || (p.inInventory && (p.qty || 0) <= 0)).map((p) => { const order = Math.max(1, (p.alert || 2) * 2 - (p.qty || 0)); return { type: p.type, number: p.number, bin: p.bin || '', group: p.group || '', qty: p.qty || 0, alert: p.alertOn ? p.alert : 0, order, supplier: sup[p.id] || '', cost: p.cost || 0, ocost: order * (p.cost || 0) }; }).sort(by((x) => x.qty));
      return { columns: [C('type', 'Part'), C('number', 'Part number'), C('bin', 'Bin'), C('group', 'Group'), C('qty', 'In stock', 'number'), C('alert', 'Alert at', 'number'), C('order', 'Order', 'number'), C('supplier', 'Last supplier'), C('cost', 'Cost each', 'money'), C('ocost', 'Order cost', 'money')], rows, totals: { type: `${rows.length} parts`, order: sum(rows, (x) => x.order), ocost: sum(rows, (x) => x.ocost) }, note: 'Order = enough to reach twice the alert level.' };
    } });
  def({ id: 'inventory-valuation-cogs', cat: 'parts', title: 'Stock value and cost of parts sold', desc: 'Stock value per group, and the cost of the parts sold in the period.', perm: 'reports_parts',
    run: (f, r) => {
      const g = {}; const G = (k) => (g[k] = g[k] || { group: k, nums: 0, pcs: 0, vcost: 0, vprice: 0, sold: 0, cogs: 0 });
      AW.parts().forEach((p) => { const q = Math.max(0, p.qty || 0); if (!q) return; const o = G(p.group || 'Other'); o.nums++; o.pcs += q; o.vcost += q * (p.cost || 0); o.vprice += q * (p.price || 0); });
      invs().filter((i) => inR(i.at, r)).forEach((i) => (i.lines || []).forEach((l) => { if (l.kind !== 'part') return; const o = G((AW.part(l.ref) || {}).group || 'Other'); o.sold += l.qty || 1; o.cogs += (l.cost || 0) * (l.qty || 1); }));
      const rows = Object.values(g).sort(by('group')); const k = ['nums', 'pcs', 'vcost', 'vprice', 'sold', 'cogs']; const totals = { group: 'Total' }; k.forEach((x) => (totals[x] = sum(rows, (o) => o[x])));
      return { columns: [C('group', 'Group'), C('nums', 'Numbers in stock', 'number'), C('pcs', 'Pieces', 'number'), C('vcost', 'Value at cost', 'money'), C('vprice', 'Value at selling price', 'money'), C('sold', 'Pieces sold in period', 'number'), C('cogs', 'Cost of parts sold', 'money')], rows, totals, note: 'Stock value is today\'s stock. Cost of parts sold uses the average cost at the time of each sale.' };
    } });
  def({ id: 'parts-by-repair-order', cat: 'parts', title: 'Parts used on each job', desc: 'Every part fitted in the workshop, by job card.', perm: 'reports_parts', filters: ['range', 'tech'],
    run: (f, r) => {
      const rows = []; invs().filter((i) => i.kind === 'workshop' && inR(i.at, r) && okTech(f, techOfInv(i))).sort(by('at')).forEach((i) => { const j = jobOfInv(i); (i.lines || []).filter((l) => l.kind === 'part').forEach((l) => { const p = AW.part(l.ref) || {}; const q = l.qty || 1; rows.push({ job: j ? j.no : i.no, at: i.at, plate: i.plate || '', part: p.type || l.name, number: p.number || '', qty: q, price: l.price * q, cost: (l.cost || 0) * q, profit: (l.price - (l.cost || 0)) * q }); }); });
      return { columns: [C('job', 'Job'), C('at', 'Date', 'date'), C('plate', 'Plate'), C('part', 'Part'), C('number', 'Part number'), C('qty', 'Qty', 'number'), C('price', 'Charged', 'money'), C('cost', 'Cost', 'money'), C('profit', 'Profit', 'money')], rows, totals: { job: 'Total', qty: sum(rows, (x) => x.qty), price: sum(rows, (x) => x.price), cost: sum(rows, (x) => x.cost), profit: sum(rows, (x) => x.profit) } };
    } });
  def({ id: 'slow-dead-stock', cat: 'parts', title: 'Slow and dead stock', desc: 'Parts in stock that have not sold for a long time.', perm: 'reports_parts', noRange: true, filters: [],
    run: () => {
      const rs = AW.rptSet(); const ls = lastSale(); const now = Date.now(); const bought = {}; AW.all('purchases').forEach((p) => (p.lines || []).forEach((l) => { if (l.partId) bought[l.partId] = Math.max(bought[l.partId] || 0, p.at); }));
      const rows = AW.parts().filter((p) => (p.qty || 0) > 0).map((p) => { const last = ls[p.id] || 0; const since = last || bought[p.id] || 0; const days = since ? Math.floor((now - since) / DAY) : null; const status = days == null ? 'Never sold' : days >= rs.deadDays ? 'Dead' : days >= rs.slowDays ? 'Slow' : ''; return { type: p.type, number: p.number, bin: p.bin || '', qty: p.qty, value: p.qty * (p.cost || 0), last: last || null, days, status }; }).filter((x) => x.status).sort(by((x) => -(x.days == null ? 1e9 : x.days)));
      return { columns: [C('type', 'Part'), C('number', 'Part number'), C('bin', 'Bin'), C('qty', 'In stock', 'number'), C('value', 'Value at cost', 'money'), C('last', 'Last sold', 'date'), C('days', 'Days without a sale', 'number'), C('status', 'Status', 'status')], rows, totals: { type: `${rows.length} parts`, qty: sum(rows, (x) => x.qty), value: sum(rows, (x) => x.value) }, note: `Slow = no sale for ${rs.slowDays} days. Dead = no sale for ${rs.deadDays} days. Change these in Settings.` };
    } });

  def({ id: 'customer-visit-history', cat: 'cust', title: 'Customer visits and spending', desc: 'Visits and money spent by each customer in the period.',
    run: (f, r) => {
      const g = {}; invs().filter((i) => inR(i.at, r) && i.custId).forEach((i) => { const c = AW.get('customers', i.custId); if (!c) return; g[c.id] = g[c.id] || { name: c.name, phone: c.phone || '', cars: (c.cars || []).map((x) => x.plate).filter(Boolean).join(', '), visits: 0, ws: 0, shop: 0, last: 0 }; const o = g[c.id]; o.visits++; if (i.kind === 'workshop') o.ws += i.total; else o.shop += i.total; o.last = Math.max(o.last, i.at); });
      const rows = Object.values(g).map((o) => Object.assign(o, { total: o.ws + o.shop })).sort(by((x) => -x.total));
      return { columns: [C('name', 'Customer'), C('phone', 'Phone'), C('cars', 'Cars'), C('visits', 'Visits', 'number'), C('ws', 'Workshop', 'money'), C('shop', 'Parts shop', 'money'), C('total', 'Total', 'money'), C('last', 'Last visit', 'date')], rows, totals: { name: `${rows.length} customers`, visits: sum(rows, (x) => x.visits), ws: sum(rows, (x) => x.ws), shop: sum(rows, (x) => x.shop), total: sum(rows, (x) => x.total) } };
    } });
  def({ id: 'overdue-service', cat: 'cust', title: 'Cars due or overdue for service', desc: 'Oil change every 3 months or 5,000 km, minor service 6 months or 10,000 km, major service 12 months or 20,000 km.', noRange: true, filters: [],
    run: () => {
      const last = {}; AW.all('jobs').forEach((j) => { const done = jobDone(j); if (!done || !j.plate) return; (j.lines || []).filter((l) => l.kind === 'service' && l.approved !== false).forEach((l) => { const it = INTERVALS.find((x) => x[1].test(l.name)); if (!it) return; const k = j.plate + '|' + it[0]; if (!last[k] || last[k].done < done) last[k] = { j, it, done }; }); });
      const now = Date.now(); const rows = Object.values(last).map(({ j, it, done }) => { const due = addMonths(done, it[2]); const c = AW.get('customers', j.custId) || {}; return { name: j.name || c.name || '', phone: c.phone || j.phone || '', plate: j.plate, car: j.vehicle || '', service: it[0], lastDone: done, km: j.km || null, dueKm: j.km ? j.km + it[3] : null, due, late: Math.floor((now - due) / DAY) }; }).filter((x) => x.late > -14).map((x) => Object.assign(x, { status: x.late > 0 ? 'Overdue' : 'Due soon' })).sort(by((x) => -x.late));
      return { columns: [C('name', 'Customer'), C('phone', 'Phone'), C('plate', 'Plate'), C('car', 'Car'), C('service', 'Service'), C('lastDone', 'Last done', 'date'), C('km', 'Km then', 'number'), C('due', 'Due by date', 'date'), C('dueKm', 'Or by km', 'number'), C('late', 'Days late', 'number'), C('status', 'Status', 'status')], rows, totals: { name: `${rows.length} reminders` }, note: 'Shows cars overdue or due in the next 14 days. Km is shown when it was typed at check-in.' };
    } });
  def({ id: 'repeat-vs-new', cat: 'cust', title: 'New and returning customers', desc: 'How much of the business comes from new and returning customers.',
    run: (f, r) => {
      const first = {}; invs().forEach((i) => { if (i.custId) first[i.custId] = Math.min(first[i.custId] || Infinity, i.at); });
      const g = { New: { type: 'New customers', set: new Set(), visits: 0, rev: 0 }, Ret: { type: 'Returning customers', set: new Set(), visits: 0, rev: 0 }, Walk: { type: 'Walk-in (not registered)', set: new Set(), visits: 0, rev: 0 } };
      invs().filter((i) => inR(i.at, r)).forEach((i) => { const k = !i.custId ? 'Walk' : first[i.custId] >= r.from ? 'New' : 'Ret'; const o = g[k]; if (i.custId) o.set.add(i.custId); o.visits++; o.rev += i.total; });
      const tot = sum(Object.values(g), (o) => o.rev);
      const rows = Object.values(g).map((o) => ({ type: o.type, n: o.set.size || (o.type.startsWith('Walk') ? null : 0), visits: o.visits, rev: o.rev, share: tot ? o.rev / tot : 0 }));
      return { columns: [C('type', 'Type'), C('n', 'Customers', 'number'), C('visits', 'Visits', 'number'), C('rev', 'Revenue', 'money'), C('share', 'Share', 'percent')], rows, totals: { type: 'Total', n: sum(rows, (x) => x.n || 0), visits: sum(rows, (x) => x.visits), rev: tot, share: tot ? 1 : 0 }, note: 'New = first ever visit is inside this period.' };
    } });
  AW.REPORTS = R;
  AW.reportById = (id) => R.find((x) => x.id === id);
  const canSee = (d) => AW.can('reports') || AW.can(d.perm);
  AW.runReport = (d, f) => { const r = d.noRange ? null : AW.reportRange(f.period || d.period, f.from, f.to); const out = d.run(f, r); return Object.assign({ rows: [], totals: null, note: '' }, out, { range: r }); };

  /* ---------- formatting ---------- */
  const fmtCell = (c, v) => {
    if (v == null || v === '') return '';
    if (c.type === 'money') return num(Math.round(v)); if (c.type === 'number') return typeof v === 'number' ? num(v) : String(v);
    if (c.type === 'percent') return (v * 100).toFixed(1) + '%'; if (c.type === 'hours') return Number(v).toFixed(1);
    if (c.type === 'date') return AW.fmtDate(v); if (c.type === 'datetime') return AW.fmtDate(v) + ' ' + AW.fmtTime(v);
    return String(v);
  };
  const isNum = (c) => ['money', 'number', 'percent', 'hours'].includes(c.type);
  const filterText = (d, f) => { const t = []; if (f.tech) t.push('Technician: ' + AW.staffName(f.tech)); if (f.bay) t.push('Bay: ' + AW.bayName(f.bay)); if (f.pay) t.push('Payment: ' + f.pay); if (f.drawer) t.push('Drawer: ' + (f.drawer === 'workshop' ? 'Workshop' : 'Parts shop')); return t.join(', ') || 'None'; };
  const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  AW.reportFileName = (d, res, ext) => { const r = res.range; const part = !r ? ymd(Date.now()) : ymd(r.from) === ymd(r.to - DAY) ? ymd(r.from) : `${ymd(r.from)}_to_${ymd(r.to - DAY)}`; return `auto-wrench_${d.id}_${part}.${ext}`; };
  AW.reportMeta = (d, f, res) => ({ shopName: AW.set().bizName || 'Auto Wrench', title: d.title, subtitle: d.desc, dateRange: res.range ? rangeLabel(res.range) : 'As of ' + AW.fmtDate(Date.now()), filtersApplied: filterText(d, f), generatedAt: AW.fmtDate(Date.now()) + ' ' + AW.fmtTime(Date.now()), generatedBy: AW.me ? AW.me.name : '' });

  /* ---------- shared exporter ---------- */
  const loadScript = (src, test) => test() ? Promise.resolve() : new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = () => (test() ? res() : rej(new Error('Library did not start'))); s.onerror = () => rej(new Error('Could not load ' + src)); document.head.appendChild(s); });
  const libXLSX = () => loadScript('vendor/xlsx.full.min.js', () => !!window.XLSX).then(() => window.XLSX);
  const libPDF = () => loadScript('vendor/jspdf.umd.min.js', () => !!(window.jspdf && window.jspdf.jsPDF)).then(() => loadScript('vendor/jspdf.plugin.autotable.min.js', () => !!(window.jspdf.jsPDF.API && window.jspdf.jsPDF.API.autoTable))).then(() => window.jspdf.jsPDF);
  AW.saveBlob = async (name, blob) => {
    try { const d = window.claude && window.claude.use ? await window.claude.use('downloads') : null; if (d) { await d.save({ filename: name, data: blob }); return true; } } catch (e) { if (e && e.code === 'declined') return false; throw e; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); return true;
  };
  const xlsxCell = (c, v) => {
    if (v == null || v === '') return null;
    if (c.type === 'money') return { t: 'n', v: Math.round(v), z: '#,##0' };
    if (c.type === 'number') return typeof v === 'number' ? { t: 'n', v, z: '#,##0' } : { t: 's', v: String(v) };
    if (c.type === 'hours') return { t: 'n', v: Math.round(v * 10) / 10, z: '0.0' };
    if (c.type === 'percent') return { t: 'n', v, z: '0.0%' };
    if (c.type === 'date' || c.type === 'datetime') return { t: 'd', v: new Date(v), z: c.type === 'date' ? 'dd mmm yyyy' : 'dd mmm yyyy hh:mm' };
    return { t: 's', v: String(v) };
  };
  /* report = { meta, columns, rows, summaryTotals, note } */
  AW.exportReportToExcel = async (rep) => {
    const XLSX = await libXLSX(); const { meta, columns, rows } = rep; const tot = rep.summaryTotals;
    const head = [[meta.shopName], [meta.title], [meta.subtitle || ''], ['Period', meta.dateRange], ['Filters', meta.filtersApplied], ['Generated', meta.generatedAt + (meta.generatedBy ? ' by ' + meta.generatedBy : '')], []];
    const ws = XLSX.utils.aoa_to_sheet(head);
    const hr = head.length; const data = [columns.map((c) => ({ t: 's', v: c.label }))].concat(rows.length ? rows.map((r) => columns.map((c) => xlsxCell(c, r[c.key]))) : [[{ t: 's', v: 'No data for this period' }]]);
    if (tot) data.push(columns.map((c, i) => { const v = tot[c.key]; return v == null ? (i === 0 ? { t: 's', v: 'Total' } : null) : xlsxCell(isNum(c) ? c : { type: 'text' }, v); }));
    if (rep.note) data.push([], [{ t: 's', v: rep.note }]);
    XLSX.utils.sheet_add_aoa(ws, data, { origin: hr, cellDates: true });
    ws['!cols'] = columns.map((c) => ({ wch: Math.min(48, Math.max(c.label.length + 2, ...rows.slice(0, 400).map((r) => fmtCell(c, r[c.key]).length + 2), isNum(c) ? 12 : 8)) }));
    if (rows.length) ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: hr, c: 0 }, e: { r: hr + rows.length, c: columns.length - 1 } }) };
    ws['!merges'] = [0, 1, 2].map((r) => ({ s: { r, c: 0 }, e: { r, c: Math.max(0, columns.length - 1) } }));
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, meta.title.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || 'Report');
    wb.Props = { Title: meta.title, Author: meta.shopName };
    const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array', cellDates: true });
    return new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  };
  const pdfText = (s) => String(s == null ? '' : s).replace(/[–—]/g, '-').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/×/g, 'x').replace(/[^\x09\x0A\x0D\x20-\x7E\u00A0-\u00FF]/g, '');
  AW.exportReportToPDF = async (rep) => {
    const JsPDF = await libPDF(); const { meta, columns, rows } = rep; const tot = rep.summaryTotals;
    const doc = new JsPDF({ orientation: columns.length > 6 ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' });
    const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(); const M = 36;
    let logo = ''; try { logo = await AW.loadLogo(); } catch (e) {}
    if (logo) try { doc.addImage(logo, 'PNG', M, M - 6, 40, 40); } catch (e) {}
    const x0 = logo ? M + 50 : M;
    doc.setFont('helvetica', 'bolditalic'); doc.setFontSize(13); doc.setTextColor(21, 19, 15); doc.text(pdfText(meta.shopName.toUpperCase()), x0, M + 8);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.text(pdfText(meta.title), x0, M + 28);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(110, 101, 81);
    const lines = [`Period: ${meta.dateRange}`, `Filters: ${meta.filtersApplied}`, `Generated: ${meta.generatedAt}${meta.generatedBy ? ' by ' + meta.generatedBy : ''}`].map(pdfText);
    lines.forEach((t, i) => doc.text(t, W - M, M + 2 + i * 12, { align: 'right' }));
    if (meta.subtitle) doc.text(doc.splitTextToSize(pdfText(meta.subtitle), W - 2 * M), M, M + 52);
    doc.setDrawColor(21, 19, 15); doc.setLineWidth(1.2); doc.line(M, M + 62, W - M, M + 62);
    const body = rows.length ? rows.map((r) => columns.map((c) => pdfText(fmtCell(c, r[c.key])))) : [[{ content: 'No data for this period', colSpan: columns.length, styles: { halign: 'center', textColor: [140, 130, 109] } }]];
    const foot = tot ? [columns.map((c, i) => pdfText(tot[c.key] == null ? (i === 0 ? 'Total' : '') : isNum(c) ? fmtCell(c, tot[c.key]) : tot[c.key]))] : undefined;
    const colStyles = {}; columns.forEach((c, i) => { if (isNum(c)) colStyles[i] = { halign: 'right' }; });
    doc.autoTable({ startY: M + 74, margin: { left: M, right: M, bottom: 40 }, head: [columns.map((c) => pdfText(c.label))], body, foot, showHead: 'everyPage', showFoot: 'lastPage', columnStyles: colStyles,
      styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 4, textColor: [21, 19, 15], lineColor: [239, 230, 207], lineWidth: 0.5, overflow: 'linebreak' },
      headStyles: { fillColor: [21, 19, 15], textColor: [246, 201, 69], fontStyle: 'bold' }, footStyles: { fillColor: [255, 241, 190], textColor: [21, 19, 15], fontStyle: 'bold' }, alternateRowStyles: { fillColor: [255, 251, 240] },
      didParseCell: (h) => { if ((h.section === 'head' || h.section === 'foot') && isNum(columns[h.column.index] || {})) h.cell.styles.halign = 'right'; } });
    let y = doc.lastAutoTable.finalY + 16; if (rep.note) { if (y > H - 60) { doc.addPage(); y = M; } doc.setFontSize(9); doc.setTextColor(110, 101, 81); doc.text(doc.splitTextToSize(pdfText(rep.note), W - 2 * M), M, y); }
    const n = doc.getNumberOfPages(); for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFontSize(8); doc.setTextColor(140, 130, 109); doc.text(pdfText(`${meta.shopName} · ${meta.title}`), M, H - 18); doc.text(`Page ${i} of ${n}`, W - M, H - 18, { align: 'right' }); }
    return doc.output('blob');
  };
  AW._rpt = { C, fmtCell, xlsxCell, isNum, pdfText, libXLSX, libPDF, rangeLabel };
  AW.reportPayload = (d, f, res) => ({ meta: AW.reportMeta(d, f, res), columns: res.columns, rows: res.rows, summaryTotals: res.totals, note: res.note });
  AW.exportReport = async (kind, d, f, btn) => {
    const label = btn ? btn.innerHTML : ''; if (btn) { btn.disabled = true; btn.textContent = kind === 'pdf' ? 'Exporting PDF...' : 'Exporting Excel...'; }
    try {
      const res = AW.runReport(d, f); const rep = AW.reportPayload(d, f, res);
      const blob = kind === 'pdf' ? await AW.exportReportToPDF(rep) : await AW.exportReportToExcel(rep);
      const name = AW.reportFileName(d, res, kind === 'pdf' ? 'pdf' : 'xlsx'); AW._lastExport = { name, size: blob.size, kind };
      const ok = await AW.saveBlob(name, blob); if (ok) AW.toast('Saved ' + name);
    } catch (e) { console.warn('export', e); AW.toast((kind === 'pdf' ? 'The PDF' : 'The Excel file') + ' could not be made: ' + ((e && e.message) || 'unknown error')); }
    finally { if (btn) { btn.disabled = false; btn.innerHTML = label; } }
  };

  /* ---------- presets ---------- */
  const PRESETS = [['daily-cash-close', 'today', "Today's cash close", 'money'], ['revenue-by-type', 'week', "This week's labour and sales", 'chart'], ['low-stock-reorder', null, 'Low stock restock list', 'box'], ['overdue-service', null, 'Overdue service reminders', 'bell']];

  /* ---------- page ---------- */
  const ui = () => (AW.ui.rpt = AW.ui.rpt || { cat: 'all', id: '', f: {} });
  AW.page('reports', {
    title: 'Reports', icon: 'chart', perm: ['reports', 'reports_cash', 'reports_parts'],
    render: (r) => {
      const s = ui(); if (r.q.r) { s.id = r.q.r; if (r.q.p) s.f = { period: r.q.p }; }
      const d = s.id && AW.reportById(s.id); if (d && canSee(d)) return reportView(d, s);
      const vis = R.filter(canSee); const cats = AW.REPORT_CATS.filter(([k]) => vis.some((x) => x.cat === k));
      const extra = [AW.can('analysis') ? ['#/analysis', 'Sales and profit charts', 'Charts for the workshop and the parts shop, day by day and month by month.'] : null, AW.can('shop_reports') ? ['#/shopreports', 'Parts shop reports', 'Counter sales, best sellers, cashier totals and Z-reports.'] : null].filter(Boolean);
      const pres = PRESETS.filter(([id]) => vis.some((x) => x.id === id));
      const shown = s.cat === 'all' ? cats : cats.filter(([k]) => k === s.cat);
      return AW.top('Reports', 'Pick a report, choose the dates, look at it here, then download it as PDF or Excel.') +
        (pres.length ? `<div class="rp-pre">${pres.map(([id, p, t, ic]) => `<button class="rp-preset" data-preset="${id}" data-pp="${p || ''}">${icon(ic, 18)}<span>${esc(t)}</span></button>`).join('')}</div>` : '') +
        `<div class="row wrap" style="gap:6px;margin:4px 0 14px"><button class="chip ${s.cat === 'all' ? 'on' : ''}" data-rcat="all">All reports</button>${cats.map(([k, t]) => `<button class="chip ${s.cat === k ? 'on' : ''}" data-rcat="${k}">${esc(t)}</button>`).join('')}${extra.length ? `<button class="chip ${s.cat === 'charts' ? 'on' : ''}" data-rcat="charts">Charts</button>` : ''}</div>` +
        shown.map(([k, t]) => `<div class="rp-cat">${esc(t)}</div><div class="rp-grid">${vis.filter((x) => x.cat === k).map((x) => `<button class="card rp-card" data-rid="${x.id}"><b>${esc(x.title)}</b><span class="tiny muted">${esc(x.desc)}</span><span class="rp-go">${icon('next', 14)} Open</span></button>`).join('')}</div>`).join('') +
        ((s.cat === 'all' || s.cat === 'charts') && extra.length ? `<div class="rp-cat">Charts</div><div class="rp-grid">${extra.map(([h, t, dsc]) => `<a class="card rp-card" href="${h}"><b>${esc(t)}</b><span class="tiny muted">${esc(dsc)}</span><span class="rp-go">${icon('next', 14)} Open</span></a>`).join('')}</div>` : '') +
        (!vis.length && !extra.length ? AW.empty('No reports for your login', 'Ask the owner to give you report access in Staff.') : '');
    },
    after: (root) => {
      const s = ui(); const go = () => { if (location.hash.includes('?')) location.hash = '#/reports'; else AW.render(); };
      root.querySelectorAll('[data-rcat]').forEach((b) => (b.onclick = () => { s.cat = b.dataset.rcat; AW.render(); }));
      root.querySelectorAll('[data-rid]').forEach((b) => (b.onclick = () => { s.id = b.dataset.rid; s.f = {}; go(); window.scrollTo(0, 0); }));
      root.querySelectorAll('[data-preset]').forEach((b) => (b.onclick = () => { s.id = b.dataset.preset; s.f = b.dataset.pp ? { period: b.dataset.pp } : {}; go(); window.scrollTo(0, 0); }));
      const bk = root.querySelector('[data-rback]'); if (bk) bk.onclick = () => { s.id = ''; location.hash = '#/reports'; if (location.hash === '#/reports') AW.render(); };
      const d = s.id && AW.reportById(s.id); if (!d) return;
      const set = (k, v) => { s.f = Object.assign({}, s.f, { [k]: v }); go(); };
      root.querySelectorAll('[data-per]').forEach((b) => (b.onclick = () => set('period', b.dataset.per)));
      ['from', 'to'].forEach((k) => { const el = root.querySelector(`[data-rf="${k}"]`); if (el) el.onchange = () => set(k, el.value); });
      ['tech', 'bay', 'pay', 'drawer'].forEach((k) => { const el = root.querySelector(`[data-rsel="${k}"]`); if (el) el.onchange = () => set(k, el.value); });
      root.querySelectorAll('[data-exp]').forEach((b) => (b.onclick = () => AW.exportReport(b.dataset.exp, d, Object.assign({ period: d.period }, s.f), b)));
    }
  });
  const reportView = (d, s) => {
    const f = Object.assign({ period: d.period }, s.f); let res, err = '';
    try { res = AW.runReport(d, f); } catch (e) { console.error(e); err = String((e && e.message) || e); }
    const sel = (k, label, opts) => `<label class="field rp-f"><span>${label}</span><select class="in" data-rsel="${k}"><option value="">All</option>${opts.map(([v, t]) => `<option value="${esc(v)}" ${f[k] === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
    const fl = d.filters || [];
    const filt = `<div class="card rp-filters">${!d.noRange ? `<div class="row wrap" style="gap:6px">${PERIODS.map(([k, t]) => `<button class="chip ${f.period === k ? 'on' : ''}" data-per="${k}">${t}</button>`).join('')}</div>${f.period === 'custom' ? `<div class="row wrap" style="gap:10px;margin-top:10px"><label class="field rp-f"><span>From</span><input class="in" type="date" data-rf="from" value="${esc(f.from || AW.today())}"></label><label class="field rp-f"><span>To</span><input class="in" type="date" data-rf="to" value="${esc(f.to || AW.today())}"></label></div>` : ''}` : `<div class="tiny muted">This report shows things as they are today.</div>`}
      ${fl.some((x) => x !== 'range') ? `<div class="row wrap" style="gap:10px;margin-top:10px">${fl.includes('tech') ? sel('tech', 'Technician', AW.techs().map((t) => [t.id, t.name])) : ''}${fl.includes('bay') ? sel('bay', 'Bay', AW.bays().map((b) => [b.id, b.name])) : ''}${fl.includes('pay') ? sel('pay', 'Payment status', [['Unpaid', 'Unpaid'], ['Part paid', 'Part paid']]) : ''}${fl.includes('drawer') ? sel('drawer', 'Drawer', [['shop', 'Parts shop'], ['workshop', 'Workshop']]) : ''}</div>` : ''}</div>`;
    const bar = `<div class="rp-bar"><div class="grow tiny"><b>${res ? res.rows.length : 0}</b> row${res && res.rows.length === 1 ? '' : 's'} · ${esc(res && res.range ? rangeLabel(res.range) : 'As of today')}</div><button class="btn line" data-exp="pdf" ${err ? 'disabled' : ''}>${icon('print', 15)} Download PDF</button><button class="btn gold" data-exp="xlsx" ${err ? 'disabled' : ''}>${icon('down', 15)} Download Excel</button></div>`;
    let table = '';
    if (err) table = AW.empty('This report could not be made', err);
    else if (!res.rows.length) table = AW.empty('Nothing to show', d.noRange ? 'There is nothing in this report right now.' : 'Nothing happened in this period. Try a longer period.');
    else { const lim = 500; table = `<div class="tw"><table class="t rp-t"><thead><tr>${res.columns.map((c) => `<th class="${isNum(c) ? 'r' : ''}">${esc(c.label)}</th>`).join('')}</tr></thead><tbody>${res.rows.slice(0, lim).map((r) => `<tr>${res.columns.map((c) => `<td class="${isNum(c) ? 'r num' : ''}">${c.type === 'status' && r[c.key] ? `<span class="badge ${/Overdue|Dead|Unpaid|Over 30/.test(r[c.key]) ? 'warn' : /Paid|Labour/.test(r[c.key]) ? 'ink' : ''}">${esc(r[c.key])}</span>` : esc(fmtCell(c, r[c.key]))}</td>`).join('')}</tr>`).join('')}</tbody>${res.totals ? `<tfoot><tr>${res.columns.map((c, i) => { const v = res.totals[c.key]; return `<td class="${isNum(c) ? 'r num' : ''}"><b>${esc(v == null ? (i === 0 ? 'Total' : '') : isNum(c) ? fmtCell(c, v) : v)}</b></td>`; }).join('')}</tr></tfoot>` : ''}</table></div>${res.rows.length > lim ? `<p class="tiny muted">Showing the first ${lim} of ${res.rows.length} rows. The download has all of them.</p>` : ''}`; }
    return AW.top(d.title, esc(d.desc), `<button class="btn line" data-rback>${icon('back', 15)} All reports</button>`) + filt + bar + (res && res.note ? `<div class="rp-note">${esc(res.note)}</div>` : '') + `<div class="card" style="margin-top:12px">${table}</div>` + `<div style="margin-top:12px">${bar}</div>`;
  };

  /* settings: slow and dead stock days */
  const cards0 = AW.settingsExtraCards, collect0 = AW.collectExtra;
  AW.settingsExtraCards = (st) => { const rs = AW.rptSet(); return cards0(st) + `<div class="card cream"><h2>Reports</h2><div class="grid" style="grid-template-columns:1fr 1fr;gap:10px">${AW.field('Slow stock after (days without a sale)', 'rptSlow', rs.slowDays, 'type="number" min="7"')}${AW.field('Dead stock after (days without a sale)', 'rptDead', rs.deadDays, 'type="number" min="14"')}</div><p class="tiny muted" style="margin-bottom:0">Used by the Slow and dead stock report.</p></div>`; };
  AW.collectExtra = (o, st) => { collect0(o, st); if (o.rptSlow === undefined) return; const slow = Math.max(1, Number(o.rptSlow) || 60); st.reports = { slowDays: slow, deadDays: Math.max(slow + 1, Number(o.rptDead) || 120) }; };
})();
