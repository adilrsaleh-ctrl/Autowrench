/* AutoWrench business logic: parts + services lists, money, bays, timers, notifications, sample data */
(function () {
  'use strict';
  const AW = window.AW, D = AW.D, S = AW.S;
  const { uid, sum, esc } = AW;
  AW.pages = {}; AW.page = (k, d) => { AW.pages[k] = Object.assign({ key: k }, d); };
  AW.ui = {};

  /* memo by store version */
  const memo = (fn) => { let v = -1, val; return () => { if (v !== AW.ver) { val = fn(); v = AW.ver; } return val; }; };
  AW.slug = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

  /* ---------- parts: built-in catalogue numbers + saved changes ---------- */
  AW.partsMap = memo(() => {
    const m = {};
    D.numbers.forEach((n) => {
      const id = 'p' + AW.slug(n.number);
      m[id] = { id, builtIn: true, number: n.number, other: n.other || '', type: n.type, group: n.group, brand: n.brand || '', fits: n.fits || [], fitsText: n.fitsText || '', source: n.source || '', sku: n.sku || '', universal: !!n.universal, cost: n.cost || 0, price: n.price || 0, qty: 0, inInventory: !!n.inInventory, photo: '', alertOn: false, alert: 2 };
    });
    Object.values(S.parts).forEach((p) => { m[p.id] = Object.assign({}, m[p.id] || { builtIn: false, fits: [], cost: 0, price: 0, qty: 0, alert: 2 }, p); });
    Object.keys(m).forEach((k) => { if (m[k].hidden) delete m[k]; });
    return m;
  });
  AW.parts = () => Object.values(AW.partsMap());
  AW.part = (id) => AW.partsMap()[id];
  AW.savePart = (p) => { const o = Object.assign({}, p); delete o.builtIn; return AW.put('parts', o); };
  AW.partByNumber = (num) => { const s = AW.slug(num); return AW.parts().find((p) => AW.slug(p.number) === s || (p.other && AW.slug(p.other).includes(s) && s.length > 5)); };
  AW.stock = () => AW.parts().filter((p) => p.inInventory || p.qty > 0);
  AW.partsFor = (variantId, type) => AW.parts().filter((p) => AW.fitsCar(p, variantId) && (!type || p.type === type));
  AW.lowStock = () => AW.stock().filter((p) => p.alertOn && p.qty <= (p.alert || 0));
  AW.allTypes = memo(() => { const out = []; D.groups.forEach(([g, subs]) => subs.forEach(([s, list]) => list.forEach((t) => out.push({ g, s, t })))); return out; });


  /* ---------- car variants: built-in list + ones added by the owner ---------- */
  /* cars.js has one line per real version. Old ids that were merged stay as hidden lines with
     alias: [new ids], so customers' cars, job cards and part matches saved with them keep working. */
  AW.allVariants = memo(() => D.variants.concat(((AW.settings() || {}).customVariants) || []));
  AW.variants = memo(() => AW.allVariants().filter((v) => !v.hidden));
  const vmap = memo(() => new Map(AW.allVariants().map((v) => [v.id, v])));
  AW.variant = (id) => (id ? vmap().get(id) : undefined);
  /* the visible ids an id stands for: itself, or the new lines an old merged id became */
  AW.vx = (id) => { if (!id) return []; const v = vmap().get(id); return v && v.alias ? v.alias : [id]; };
  /* an old id that became exactly one new line is shown as that line in pickers */
  AW.vPick = (id) => { const x = AW.vx(id); return x.length === 1 ? x[0] : id || ''; };
  const fitCache = new WeakMap();
  AW.fitSet = (p) => { const f = (p && p.fits) || []; let s = fitCache.get(f); if (!s) { s = new Set(f.flatMap(AW.vx)); fitCache.set(f, s); } return s; };
  AW.fitsCar = (p, vid) => { if (!vid) return false; const s = AW.fitSet(p); return AW.vx(vid).some((x) => s.has(x)); };
  /* ---------- frame (chassis) number -> car version ----------
     A Japanese frame number is model code + serial: NZE121-3123456. The code (NZE121) is the same for every car of that
     version, so the app finds the version from it; the serial is only that one car. The model designation on the
     registration card (DBA-NZE121 / CBA-ACA31W) works too. A 17-character VIN gives only the maker and the year. */
  const codeBase = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/(\d)[A-Z]{1,2}$/, '$1');
  const frameIdx = memo(() => { const m = new Map(); AW.variants().forEach((v) => String(v.chassis || '').split(/\s*\/\s*/).forEach((c) => { const b = codeBase(c); if (b.length >= 3 && /\d/.test(b) && /[A-Z]/.test(b)) { if (!m.has(b)) m.set(b, []); m.get(b).push(v); } })); return m; });
  const WMI = { JT: 'Toyota', JN: 'Nissan', JM: 'Mazda', JF: 'Subaru', JH: 'Honda', JS: 'Suzuki', JA: 'Mitsubishi', JMB: 'Mitsubishi', JMY: 'Mitsubishi', JD: 'Daihatsu', JAL: 'Isuzu', JAA: 'Isuzu', WBA: 'BMW', WBS: 'BMW', WDB: 'Mercedes-Benz', WDD: 'Mercedes-Benz', WDC: 'Mercedes-Benz', WVW: 'Volkswagen', WV1: 'Volkswagen', WV2: 'Volkswagen', WAU: 'Audi', SAL: 'Land Rover', SAJ: 'Jaguar', KMH: 'Hyundai', KNA: 'Kia', KND: 'Kia', MR0: 'Toyota', MHF: 'Toyota', AHT: 'Toyota', MNT: 'Nissan', MMB: 'Mitsubishi', MA3: 'Suzuki', MAL: 'Hyundai', VF1: 'Renault', VF3: 'Peugeot', VF7: 'Citroen', YV1: 'Volvo', ZFA: 'Fiat', '1FA': 'Ford', WF0: 'Ford', MAJ: 'Ford' };
  const VINY = 'ABCDEFGHJKLMNPRSTVWXY123456789';
  AW.frameFind = (raw) => {
    const t = String(raw || '').toUpperCase().replace(/[^A-Z0-9-]/g, '');
    const flat = t.replace(/-/g, '');
    if (flat.length < 4) return { kind: 'short', matches: [] };
    const idx = frameIdx();
    const tokens = t.split('-').filter(Boolean);
    for (const tk of tokens) { const b = codeBase(tk); if (idx.has(b)) return { kind: 'code', code: b, matches: idx.get(b) }; }
    /* no dash: the longest known code at the start, followed by the serial digits */
    for (let n = Math.min(8, flat.length); n >= 3; n--) { const b = flat.slice(0, n); if (idx.has(b) && (/^\d*$/.test(flat.slice(n)))) return { kind: 'code', code: b, matches: idx.get(b) }; }
    if (flat.length === 17 && !/[IOQ]/.test(flat)) {
      const make = WMI[flat.slice(0, 3)] || WMI[flat.slice(0, 2)] || '';
      const yi = VINY.indexOf(flat[9]); let year = 0;
      if (yi >= 0) { year = 1980 + yi; while (year + 30 <= new Date().getFullYear() + 1) year += 30; }
      return { kind: 'vin', make: AW.makes().includes(make) ? make : '', makeName: make, year, matches: [] };
    }
    return { kind: 'unknown', matches: [] };
  };
  /* the frame-number result as one short line for the screen */
  AW.frameSay = (f, T) => { T = T || ((x, o) => String(x).replace(/:(\w+)/g, (m, k) => (o && o[k] != null ? o[k] : m))); if (!f || f.kind === 'short') return '';
    if (f.kind === 'code') { const ms = [...new Set(f.matches.map((v) => v.make + ' ' + v.model))]; return f.matches.length === 1 ? T('Found: :car', { car: ms[0] + ' · ' + AW.vopt(f.matches[0]) }) : T('Found :n versions of :car. Choose yours below.', { n: f.matches.length, car: ms.join(', ') }); }
    if (f.kind === 'vin') return f.makeName ? (f.year ? T('This is a :make made around :y. Choose the model and engine below.', { make: f.makeName, y: f.year }) : T('This is a :make. Choose the model and engine below.', { make: f.makeName })) : T('We could not read this number. Choose the car below.');
    return T('We could not read this number. Choose the car below.'); };
  AW.grades = (make, model) => ((D.grades || {})[make + '|' + model]) || [];
  /* "1999–2005" or "2019 – now" */
  AW.yrs = (v) => { const m = String((v && v.years) || '').match(/(\d{4})\s*[-–]\s*(\d{4})?/); return m ? (m[2] ? m[1] + '–' + m[2] : m[1] + ' – ' + (AW.nowWord || 'now')) : String((v && v.years) || ''); };
  const y0 = (v) => { const m = String(v.years || '').match(/\d{4}/); return m ? +m[0] : 9999; };
  /* one option of the "Year and engine" box: years · engine · chassis */
  AW.vopt = (v) => v ? AW.vj(AW.yrs(v), v.engine, String(v.chassis || '').split(' / ')[0], v.drive === '4WD' && !/4WD/.test(v.engine) ? '4WD' : '', v.hidden ? (AW.oldWord || 'old list, please choose again') : '') : '';
  /* the versions of one model for a picker, oldest first; a hidden old id the car still has is kept as the last option */
  AW.vlist = (make, model, cur) => { const list = AW.variants().filter((v) => v.make === make && v.model === model).sort((a, b) => y0(a) - y0(b) || String(a.engine).localeCompare(String(b.engine), 'en', { numeric: true })); const c = cur && AW.variant(cur); if (c && c.hidden && AW.vx(cur).length > 1 && c.make === make && c.model === model) list.push(c); return list; };
  AW.makes = () => [...new Set(AW.variants().map((v) => v.make))].sort();
  AW.models = (make) => [...new Set(AW.variants().filter((v) => v.make === make).map((v) => v.model))].sort((x, y) => String(x).localeCompare(String(y), 'en', { numeric: true, sensitivity: 'base' }));
  AW.vj = (...xs) => xs.filter((x) => x != null && String(x).trim() !== '').join(' · ');
  AW.vlabel = (v) => v ? AW.vj(`${v.make} ${v.model} ${String(v.chassis || '').split(' / ')[0]}`, v.engine) : '';
  /* match chassis codes in supplier text (e.g. NCP1#, ACA3#) to variants */
  AW.matchFits = (text) => {
    const toks = (String(text || '').toUpperCase().match(/\b[A-Z]{2,5}\d{1,3}[#\dA-Z]*/g) || []).filter((t) => /\d/.test(t));
    if (!toks.length) return [];
    const res = toks.map((t) => new RegExp('^' + t.replace(/#/g, '[0-9A-Z]').replace(/[^0-9A-Z\[\]-]/g, '')));
    return AW.variants().filter((v) => String(v.chassis || '').toUpperCase().split(/\s*\/\s*/).some((c) => res.some((re) => re.test(c)))).map((v) => v.id);
  };
  AW.guessType = (text) => { const t = String(text || '').toLowerCase(); let best = null, bl = 0; AW.allTypes().forEach((x) => { const k = x.t.toLowerCase().split(',')[0]; if (k.length > bl && t.includes(k)) { best = x; bl = k.length; } }); return best; };

  /* ---------- services ---------- */
  const machineOf = (n) => /alignment/i.test(n) ? 'Alignment machine' : /tire fitting|balancing|puncture|tire rotation/i.test(n) ? 'Tyre changer' : /^AC /i.test(n) ? 'AC machine' : '';
  const PARTS_FOR = [
    [/^Oil & oil filter/, ['Oil filter', 'Engine oil', 'Oil drain plug washer']], [/^Air filter/, ['Air filter']], [/^Cabin filter/, ['Cabin air filter']], [/^Fuel filter/, ['Fuel filter']],
    [/^Spark plugs/, ['Spark plugs']], [/^Coolant/, ['Coolant']], [/^Brake fluid/, ['Brake fluid']], [/^Transmission fluid/, ['ATF / CVT fluid']], [/^Power steering fluid/, ['Power steering fluid']],
    [/^Timing belt/, ['Timing belt', 'Timing belt tensioner']], [/^Drive belt/, ['Drive belt (alternator / AC / water pump)']], [/^Minor service/, ['Oil filter', 'Engine oil', 'Air filter']],
    [/^Major service/, ['Oil filter', 'Engine oil', 'Air filter', 'Cabin air filter', 'Spark plugs', 'Fuel filter']], [/^Front brake pads/, ['Brake pads, front']], [/^Rear brake pads/, ['Brake pads, rear']],
    [/^Brake discs/, ['Brake disc, front']], [/^Engine tune-up/, ['Spark plugs', 'Air filter']], [/^Radiator/, ['Radiator']], [/^Water pump/, ['Water pump']], [/^Engine mounts/, ['Engine mount, left', 'Engine mount, rear']],
    [/^Battery replacement/, ['Battery']], [/^Shock absorbers/, ['Shock absorber, front left', 'Shock absorber, front right']], [/^Ball joints/, ['Ball joint, lower']], [/^Tie rod ends/, ['Tie rod end']],
    [/^CV joint/, ['CV joint, outer', 'CV boot']], [/^Bushings/, ['Lower arm bush, front']], [/^Clutch kit/, ['Clutch kit']], [/^Thermostat/, ['Thermostat']], [/^Oil leak/, ['Valve cover gasket']]
  ];
  const partTypesOf = (n) => { const r = PARTS_FOR.find(([re]) => re.test(n)); return r ? r[1] : []; };
  AW.servicesMap = memo(() => {
    const m = {}; let i = 0;
    D.services.forEach(([cat, list]) => list.forEach(([name, price, minutes]) => { const id = 'sv' + (i++); m[id] = { id, builtIn: true, name, cat, price, minutes, bays: 'all', online: true, machine: machineOf(name), parts: partTypesOf(name) }; }));
    Object.values(S.services).forEach((s) => { m[s.id] = Object.assign({}, m[s.id] || { builtIn: false, bays: 'all', online: true, parts: [] }, s); });
    Object.keys(m).forEach((k) => { if (m[k].hidden) delete m[k]; });
    return m;
  });
  AW.services = () => Object.values(AW.servicesMap());
  AW.service = (id) => AW.servicesMap()[id];
  AW.saveService = (s) => { const o = Object.assign({}, s); delete o.builtIn; return AW.put('services', o); };
  AW.serviceCats = () => [...new Set(AW.services().map((s) => s.cat))];

  /* ---------- settings + bays ---------- */
  AW.DEFAULT_SETTINGS = () => ({
    id: 'main', bizName: 'AutoWrench', phone: '', email: '', address: 'Dar es Salaam, Tanzania', portalDomain: 'autowrench.co.tz',
    vatOn: false, vatRate: 18, tin: '', openFrom: 7, openTo: 22,
    bays: [{ id: 'b1', name: 'Bay 1' }, { id: 'b2', name: 'Bay 2' }, { id: 'b3', name: 'Bay 3' }, { id: 'b4', name: 'Bay 4' }],
    payMethods: ['Cash', 'M-Pesa', 'Airtel Money', 'Card', 'Bank transfer'],
    ownerName: 'Adil', ownerPin: '1234', createdAt: Date.now()
  });
  AW.set = () => AW.settings() || AW.DEFAULT_SETTINGS();
  AW.bays = () => AW.set().bays || [];
  AW.bayName = (id) => id ? ((AW.bays().find((b) => b.id === id) || {}).name || '—') : 'No bay yet';
  /* one car per bay: a job holds its bay until it is Ready, Released or Cancelled */
  AW.BAY_FREE = ['Ready', 'Released', 'Cancelled'];
  AW.bayJob = (bayId, ignoreJobId) => bayId ? AW.allRaw('jobs').find((j) => j.id !== ignoreJobId && j.bay === bayId && !AW.BAY_FREE.includes(j.status)) || null : null;
  AW.bayInUse = (bayId, ignoreJobId) => { const j = AW.bayJob(bayId, ignoreJobId); return j ? `${AW.bayName(bayId)} is in use by ${j.plate || j.no}` : ''; };
  AW.freeBayFor = (svcIds, ignoreJobId) => AW.baysForServices(svcIds).find((b) => !AW.bayJob(b, ignoreJobId)) || '';
  /* today: bays with a car still in them are busy until that job's time is up (at least one more hour) */
  AW.bayBusyUntil = (bayId) => { const j = AW.bayJob(bayId); if (!j) return 0; const n = new Date(); return n.getHours() + n.getMinutes() / 60 + Math.max(60, AW.jobProgress(j).left / 60000) / 60; };
  AW.baysForServices = (svcIds) => {
    let ok = AW.bays().map((b) => b.id);
    (svcIds || []).forEach((id) => { const s = AW.service(id); if (s && Array.isArray(s.bays) && s.bays.length) ok = ok.filter((b) => s.bays.includes(b)); });
    return ok;
  };
  AW.techs = () => AW.all('staff').filter((s) => s.active !== false && s.role === 'Technician');
  AW.staffName = (id) => id === 'owner' ? AW.set().ownerName : (AW.get('staff', id) || {}).name || '—';

  /* pick a free bay for a time slot */
  AW.pickBay = (svcIds, date, start, minutes, ignoreId) => {
    const allowed = AW.baysForServices(svcIds);
    const end = start + (minutes || 60) / 60;
    const busy = AW.all('bookings').filter((b) => b.id !== ignoreId && b.date === date && b.status !== 'Cancelled' && b.status !== 'Arrived' && b.start < end && b.start + (b.minutes || 60) / 60 > start).map((b) => b.bay);
    if (date === AW.today()) AW.bays().forEach((b) => { if (start < AW.bayBusyUntil(b.id)) busy.push(b.id); });
    return allowed.find((b) => !busy.includes(b)) || allowed[0] || null;
  };
  AW.pickTech = (date, start, minutes, ignoreId) => {
    const end = start + (minutes || 60) / 60;
    const busy = AW.all('bookings').filter((b) => b.id !== ignoreId && b.date === date && b.status !== 'Cancelled' && b.start < end && b.start + (b.minutes || 60) / 60 > start).map((b) => b.tech);
    const t = AW.techs().find((x) => !busy.includes(x.id)); return t ? t.id : null;
  };
  /* free start times on a day (hourly), respecting bays + technicians */
  AW.freeSlots = (date, svcIds) => {
    const st = AW.set(), mins = sum(svcIds || [], (id) => (AW.service(id) || {}).minutes) || 60;
    const allowed = AW.baysForServices(svcIds); const techN = Math.max(1, AW.techs().length || 3);
    const now = new Date(); const out = [];
    for (let h = st.openFrom; h + mins / 60 <= st.openTo + 0.001; h += 1) {
      if (date === AW.today() && h <= now.getHours() + 0.5) continue;
      const over = AW.all('bookings').filter((b) => b.date === date && b.status !== 'Cancelled' && b.status !== 'Arrived' && b.start < h + mins / 60 && b.start + (b.minutes || 60) / 60 > h);
      const freeBays = allowed.filter((b) => !over.some((o) => o.bay === b) && !(date === AW.today() && h < AW.bayBusyUntil(b))).length;
      if (freeBays > 0 && over.length < techN) out.push(h);
    }
    return out;
  };

  /* ---------- customers ---------- */
  AW.custByPlate = (plate) => { const p = AW.slug(plate); if (!p) return null; return AW.all('customers').find((c) => (c.cars || []).some((car) => AW.slug(car.plate) === p)); };
  AW.spendMap = memo(() => { const m = {}; AW.all('invoices').forEach((i) => { if (i.custId) m[i.custId] = (m[i.custId] || 0) + (i.total || 0); }); return m; });
  AW.carLabel = (car) => car ? [car.plate, [car.make, car.model].filter(Boolean).join(' ')].filter(Boolean).join(' · ') : '';
  AW.siteBase = () => window.AW_SERVER ? location.origin : `https://${AW.set().portalDomain || 'autowrench.co.tz'}`;
  AW.portalLink = (c) => `${AW.siteBase()}/portal/${c.code || c.id}`;
  AW.inAppPortal = (c) => `#/portal/${c.id}`;

  /* ---------- money ---------- */
  AW.vatOf = (sub) => { const st = AW.set(); return st.vatOn ? Math.round(sub * (Number(st.vatRate) || 0) / 100) : 0; };
  AW.invPaid = (i) => sum(i.payments || [], (p) => p.amount);
  AW.invDue = (i) => Math.max(0, (i.total || 0) - AW.invPaid(i));
  AW.invProfit = (i) => (i.total || 0) - (i.vat || 0) - (i.cost || 0);
  AW.nextNo = (col, prefix) => { const n = AW.allRaw(col).reduce((a, x) => Math.max(a, Number(String(x.no || '').replace(/\D/g, '')) || 0), 0) + 1; return prefix + String(n).padStart(4, '0'); };
  AW.inRange = (t, from, to) => t >= from && t < to;
  AW.sampleAt = (now, d, r) => { const s = new Date(now - d * 86400000); s.setHours(8, 0, 0, 0); let at = s.getTime() + Math.floor(r() * 13 * 60) * 60000; if (at > now - 600000) at = Math.max(s.getTime() - 3600000 + 3600000, now - 600000 - Math.floor(r() * 60) * 60000); return at; };
  AW.periodStart = (kind, base) => { const d = new Date(base || Date.now()); d.setHours(0, 0, 0, 0); if (kind === 'week') { const k = (d.getDay() + 6) % 7; d.setDate(d.getDate() - k); } if (kind === 'month') d.setDate(1); if (kind === 'year') { d.setMonth(0, 1); } return d.getTime(); };
  AW.stats = (from, to, kind) => {
    const inv = AW.all('invoices').filter((i) => AW.inRange(i.at, from, to) && (!kind || i.kind === kind));
    let sales = sum(inv, (i) => i.total - (i.vat || 0)), cost = sum(inv, (i) => i.cost || 0);
    if (AW.splitStats) { const sp = AW.splitStats(from, to); const x = kind === 'workshop' ? sp.workshop : kind === 'parts' ? sp.shop : { sales: sp.shop.sales + sp.workshop.sales, cost: sp.shop.cost + sp.workshop.cost }; sales = x.sales; cost = x.cost; }
    return { count: inv.length, sales, cost, profit: sales - cost, vat: sum(inv, (i) => i.vat || 0), paid: sum(inv, AW.invPaid), inv };
  };
  AW.balance = () => {
    const ins = sum(AW.all('money').filter((m) => m.kind === 'in'), (m) => m.amount);
    const outs = sum(AW.all('money').filter((m) => m.kind === 'out' && (!m.status || m.status === 'Approved')), (m) => m.amount);
    const paid = sum(AW.all('invoices'), (i) => sum((i.payments || []).filter((p) => p.method !== 'Deposit'), (p) => p.amount)) + sum(AW.all('specials'), (x) => sum(x.deposits || [], (p) => p.amount)) - sum(AW.all('returns').filter((r) => r.refundMethod !== 'Store credit'), (r) => r.amount || 0) - sum(AW.all('payouts').filter((b) => b.items), (b) => sum(b.items.filter((it) => it.status === 'Paid' && it.method !== 'Offset'), (it) => it.amount));
    const bought = sum(AW.all('purchases'), (p) => p.total || 0);
    return { ins, outs, paid, bought, balance: ins + paid - bought - outs };
  };

  /* average cost when stock comes in */
  AW.receiveStock = async (partId, qty, unitCost) => {
    const p = AW.part(partId); if (!p) return;
    const q0 = Math.max(0, p.qty || 0), q = Number(qty) || 0;
    const avg = q0 + q > 0 ? Math.round(((q0 * (p.cost || 0)) + q * (Number(unitCost) || 0)) / (q0 + q)) : p.cost;
    await AW.savePart(Object.assign({}, p, { qty: q0 + q, cost: avg, inInventory: true }));
  };
  AW.takeStock = async (partId, qty) => { const p = AW.part(partId); if (!p) return; await AW.savePart(Object.assign({}, p, { qty: (p.qty || 0) - (Number(qty) || 0), inInventory: true })); };

  /* ---------- job timer ---------- */
  AW.JOB_STEPS = ['Checked in', 'Inspection', 'Estimate', 'Waiting approval', 'Working', 'Waiting parts', 'Quality check', 'Ready', 'Released'];
  AW.jobMinutes = (j) => sum((j.lines || []).filter((l) => l.kind === 'service' && l.approved !== false), (l) => (l.minutes || 0) * (l.qty || 1)) || 60;
  AW.jobElapsed = (j) => { const t = j.timer || {}; return (t.acc || 0) + (t.run && t.startedAt ? Date.now() - t.startedAt : 0); };
  AW.jobProgress = (j) => { const total = AW.jobMinutes(j) * 60000; const e = AW.jobElapsed(j); if (['Quality check', 'Ready', 'Released'].includes(j.status)) return { pct: 100, left: 0, total }; return { pct: Math.min(99, Math.round(e / total * 100)), left: Math.max(0, total - e), total }; };
  AW.timerStart = (j) => { j.timer = Object.assign({ acc: 0 }, j.timer, { run: true, startedAt: Date.now() }); if (['Checked in', 'Inspection', 'Estimate', 'Waiting approval', 'Waiting parts'].includes(j.status)) j.status = 'Working'; return AW.put('jobs', j); };
  AW.timerPause = (j, status) => { const t = j.timer || {}; j.timer = { acc: AW.jobElapsed(j), run: false, startedAt: null }; if (status) j.status = status; return AW.put('jobs', j); };
  AW.jobTotal = (j) => sum((j.lines || []).filter((l) => l.approved !== false), (l) => (l.price || 0) * (l.qty || 1));

  /* ---------- notifications ---------- */
  AW.note = (kind, text, link) => {
    const n = { kind, text, link: link || '', at: Date.now(), done: false };
    const all = AW.all('notes').sort(AW.by('at', 'desc'));
    if (all.length > 200) all.slice(200).forEach((x) => AW.del('notes', x.id));
    return AW.put('notes', n);
  };
  AW.waiting = () => {
    const out = [];
    AW.lowStock().forEach((p) => out.push({ kind: 'Low stock', text: `${p.type} ${p.number}: ${p.qty} left (alert at ${p.alert})`, link: '#/inventory', perm: 'stock_view' }));
    AW.all('purchases').filter((p) => p.status !== 'Received').forEach((p) => out.push({ kind: 'Purchase', text: `${p.no} from ${p.supplierName || 'supplier'} is ${p.status.toLowerCase()}. Approve when parts arrive.`, link: '#/purchases', perm: 'purchases' }));
    AW.all('jobs').filter((j) => j.status === 'Waiting approval').forEach((j) => out.push({ kind: 'Estimate', text: `${j.plate}: estimate waiting for customer approval`, link: '#/job/' + j.id, perm: 'jobs_all' }));
    AW.all('jobs').filter((j) => j.status === 'Waiting parts').forEach((j) => out.push({ kind: 'Parts', text: `${j.plate}: job waiting for parts`, link: '#/job/' + j.id, perm: 'jobs_all' }));
    AW.all('jobs').filter((j) => j.status === 'Ready').forEach((j) => out.push({ kind: 'Ready', text: `${j.plate} is ready. Invoice and release the car.`, link: '#/job/' + j.id, perm: 'invoices_make' }));
    AW.all('bookings').filter((b) => b.status === 'Requested').forEach((b) => out.push({ kind: 'Booking', text: `Online booking: ${b.name || ''} ${b.plate || ''}, ${AW.fmtShort(b.date)} at ${AW.hhmm(b.start)}`, link: '#/bookings', perm: 'bookings_view' }));
    AW.all('invoices').filter((i) => AW.invDue(i) > 0).forEach((i) => out.push({ kind: 'Unpaid', text: `${i.no} ${i.name || ''}: ${AW.tzs(AW.invDue(i))} not paid yet`, link: '#/invoice/' + i.id, perm: 'payments' }));
    AW.stock().filter((p) => !p.photo).slice(0, 1).forEach(() => { const n = AW.stock().filter((p) => !p.photo).length; out.push({ kind: 'Photo', text: `${n} part${n > 1 ? 's' : ''} in stock still need a photo`, link: '#/inventory?nophoto=1', perm: 'stock_edit' }); });
    (AW.fundis ? AW.fundis() : []).filter((f) => f.status === 'Pending').forEach((f) => out.push({ kind: 'Fundi', text: `${f.name} (${f.code}) is waiting for approval${f.dupOf && f.dupOf.length ? ' · possible duplicate' : ''}`, link: '#/fundi/' + f.id, perm: 'fundi_approve' }));
    AW.all('payouts').filter((b) => b.status === 'Draft').forEach((b) => out.push({ kind: 'Payout', text: `${b.no} is waiting for the manager's approval`, link: '#/payouts', perm: 'payouts_approve' }));
    AW.all('payouts').filter((b) => b.status === 'Approved').forEach((b) => out.push({ kind: 'Payout', text: `${b.no} approved: pay the fundis and type the codes`, link: '#/payouts', perm: 'payouts' }));
    AW.all('specials').filter((x) => x.status === 'Arrived').forEach((x) => out.push({ kind: 'Special order', text: `${x.part} for ${x.name} has arrived. Tell the customer.`, link: '#/quotes?tab=special', perm: 'quotes' }));
    AW.all('specials').filter((x) => x.status === 'Ordered' && x.eta && x.eta < AW.today()).forEach((x) => out.push({ kind: 'Special order', text: `${x.no} ${x.part} for ${x.name} was expected ${AW.fmtShort(x.eta)}`, link: '#/quotes?tab=special', perm: 'quotes' }));
    if (AW.fraudFlags && AW.can('fraud')) { const n = AW.fraudFlags().length; if (n) out.push({ kind: 'Review', text: `${n} fundi item${n > 1 ? 's' : ''} to review`, link: '#/fraud', perm: 'fraud' }); }
    return out.filter((x) => AW.can(x.perm));
  };
  AW.unreadNotes = () => AW.all('notes').filter((n) => !n.done && (AW.me && AW.me.owner || n.kind !== 'Login'));

  /* ---------- sample data (all marked sample:true, removable) ---------- */
  const pick = (a, r) => a[Math.floor(r() * a.length)];
  const rng = (seed) => () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  AW.loadSample = async (progress) => {
    const r = rng(42), day = 86400000, now = Date.now(), set = AW.set();
    const staff = [['Musa Hassan', 'Technician', '1111'], ['Juma Said', 'Technician', '2222'], ['Neema Mushi', 'Technician', '3333'], ['Asha Mrisho', 'Cashier', '4444'], ['Peter Kimaro', 'Manager', '5555']]
      .map(([name, role, pin]) => ({ id: uid('st'), name, role, pin, perms: AW.ROLES[role].slice(), active: true, sample: true }));
    const techs = staff.filter((s) => s.role === 'Technician');
    const sup = [['Boshuo Auto Parts (Xingtai)', 'Alisa Chen'], ['Ningbo Long Wind', 'Swallow'], ['Cowtotal', '']].map(([name, contact]) => ({ id: uid('su'), name, contact, phone: '', email: '', pay1: 'Bank transfer', pay1d: '', pay2: 'Alipay', pay2d: '', sample: true }));
    const names = ['Rehema Mwakyusa', 'Baraka Mollel', 'Fatma Juma', 'John Massawe', 'Zawadi Ally', 'Hamisi Kombo', 'Grace Lyimo', 'Salim Abdallah', 'Mwanaidi Omary', 'Daudi Shirima'];
    const V = D.variants.filter((v) => ['Vitz', 'IST', 'RAV4', 'Probox', 'Harrier', 'Premio', 'Noah', 'Prado', 'X-Trail', 'Demio', 'Forester'].includes(v.model));
    const plates = () => 'T ' + (100 + Math.floor(r() * 899)) + ' ' + String.fromCharCode(65 + Math.floor(r() * 26), 65 + Math.floor(r() * 26), 65 + Math.floor(r() * 26));
    const custs = names.map((name, i) => { const cars = [V[i % V.length]].concat(i % 4 === 0 ? [V[(i + 5) % V.length]] : []).map((v) => ({ plate: plates(), make: v.make, model: v.model, variantId: v.id, year: v.years.split('-')[0] })); return { id: uid('cu'), code: Math.random().toString(36).slice(2, 8).toUpperCase(), name, phone: '+255 7' + Math.floor(10000000 + r() * 89999999), email: '', cars, notes: '', createdAt: now - (60 - i) * day, sample: true }; });
    // stock: give quantities + prices to parts that fit the sample cars
    const fitIds = new Set(V.map((v) => v.id));
    const stockParts = AW.parts().filter((p) => (p.fits || []).some((f) => fitIds.has(f))).slice(0, 60).map((p, i) => { const cost = 8000 + Math.round(r() * 30) * 2500; return Object.assign({}, p, { qty: Math.floor(r() * 12) + (i % 7 === 0 ? 0 : 2), cost, price: Math.round(cost * (1.35 + r() * 0.3) / 500) * 500, inInventory: true, alertOn: i % 3 === 0, alert: 2, sample: true }); });
    if (progress) progress('Staff, suppliers and customers');
    await AW.putMany('staff', staff); await AW.putMany('suppliers', sup); await AW.putMany('customers', custs);
    if (progress) progress('Stock');
    await AW.putMany('parts', stockParts.map((p) => { const o = Object.assign({}, p); delete o.builtIn; return o; }));
    // history: invoices over the last 60 days
    const svcs = AW.services().filter((s) => s.price > 0);
    const invs = [], jobs = [];
    let ino = 0, jno = 0;
    for (let d = 59; d >= 0; d--) {
      const n = 1 + Math.floor(r() * 4);
      for (let k = 0; k < n; k++) {
        const at = AW.sampleAt(now, d, r); const c = pick(custs, r); const car = c.cars[0];
        if (r() < 0.55) {
          const ss = [pick(svcs, r)].concat(r() < 0.4 ? [pick(svcs, r)] : []);
          const lines = ss.map((s) => ({ kind: 'service', ref: s.id, name: s.name, qty: 1, price: s.price, cost: 0, minutes: s.minutes }));
          const pp = stockParts.filter((p) => AW.fitsCar(p, car.variantId)); if (pp.length && r() < 0.6) { const p = pick(pp, r); lines.push({ kind: 'part', ref: p.id, name: p.type + ' ' + p.number, qty: 1, price: AW.workshopPartPrice(p), shopPrice: p.price, cost: p.cost }); }
          const sub = sum(lines, (l) => l.price * l.qty), vat = set.vatOn ? Math.round(sub * set.vatRate / 100) : 0;
          const jid = uid('jo'); ino++; jno++;
          const inv = { id: uid('in'), no: 'INV-' + String(ino).padStart(4, '0'), kind: 'workshop', custId: c.id, name: c.name, plate: car.plate, lines, subtotal: sub, vat, total: sub + vat, cost: sum(lines, (l) => (l.cost || 0) * l.qty), payments: [{ method: pick(set.payMethods, r), amount: sub + vat, at }], at, jobId: jid, sample: true };
          if (d < 2 && r() < 0.4) inv.payments = [];
          invs.push(inv);
          if (d > 1) jobs.push({ id: jid, no: 'JOB-' + String(jno).padStart(4, '0'), custId: c.id, name: c.name, plate: car.plate, variantId: car.variantId, vehicle: car.make + ' ' + car.model, lines: lines.map((l) => Object.assign({ approved: true }, l)), tech: pick(techs, r).id, bay: pick(set.bays, r).id, status: 'Released', km: AW.sampleKm ? AW.sampleKm(car.plate, at) : null, nextAfter: [4000, 5000, 5000, 10000][Math.floor(r() * 4)], releasedAt: at, timer: { acc: sum(lines, (l) => l.minutes || 0) * 60000 * (0.8 + r() * 0.4), run: false }, createdAt: at - 7200000, invoiceId: inv.id, sample: true });
        } else {
          const p = pick(stockParts, r); const q = 1 + Math.floor(r() * 2);
          const lines = [{ kind: 'part', ref: p.id, name: p.type + ' ' + p.number, qty: q, price: p.price, cost: p.cost }];
          const sub = p.price * q, vat = set.vatOn ? Math.round(sub * set.vatRate / 100) : 0; ino++;
          invs.push({ id: uid('in'), no: 'INV-' + String(ino).padStart(4, '0'), kind: 'parts', custId: r() < 0.5 ? c.id : '', name: r() < 0.5 ? c.name : 'Walk-in', plate: '', lines, subtotal: sub, vat, total: sub + vat, cost: p.cost * q, payments: [{ method: pick(set.payMethods, r), amount: sub + vat, at }], at, sample: true });
        }
      }
    }
    // live jobs on the board today
    const live = [['Working', 0.45], ['Working', 0.2], ['Waiting parts', 0.6], ['Waiting approval', 0]];
    live.forEach(([status, done], i) => {
      const c = custs[i + 1], car = c.cars[0], s = svcs[(i * 7 + 3) % svcs.length]; jno++;
      const lines = [{ kind: 'service', ref: s.id, name: s.name, qty: 1, price: s.price, cost: 0, minutes: s.minutes, approved: status === 'Waiting approval' ? null : true }];
      const pp = stockParts.filter((p) => AW.fitsCar(p, car.variantId)); if (pp.length) { const p = pp[0]; lines.push({ kind: 'part', ref: p.id, name: p.type + ' ' + p.number, qty: 1, price: AW.workshopPartPrice(p), shopPrice: p.price, cost: p.cost, approved: status === 'Waiting approval' ? null : true }); }
      const acc = s.minutes * 60000 * done;
      jobs.push({ id: uid('jo'), no: 'JOB-' + String(jno).padStart(4, '0'), custId: c.id, name: c.name, plate: car.plate, variantId: car.variantId, vehicle: car.make + ' ' + car.model, lines, tech: techs[i % 3].id, bay: set.bays[i % set.bays.length].id, status, timer: status === 'Working' ? { acc, run: true, startedAt: now - 60000 } : { acc, run: false }, inspection: { items: {}, notes: '' }, createdAt: now - 3 * 3600000, sample: true });
    });
    // bookings for today + next days
    const bks = [];
    for (let d = 0; d < 5; d++) for (let k = 0; k < 3; k++) {
      const c = pick(custs, r), car = c.cars[0], s = pick(svcs, r), date = AW.dayKey(now + d * day), start = 8 + ((k * 3 + d * 2) % 12);
      if (d === 0 && start <= new Date().getHours()) continue;
      bks.push({ id: uid('bk'), custId: c.id, name: c.name, phone: c.phone, plate: car.plate, vehicle: car.make + ' ' + car.model, variantId: car.variantId, svcIds: [s.id], minutes: s.minutes, date, start, bay: set.bays[k % set.bays.length].id, tech: techs[k % 3].id, status: k === 2 && d === 1 ? 'Requested' : 'Confirmed', source: k === 2 ? 'Online' : 'Staff', sample: true });
    }
    // purchases
    const pur = [0, 1, 2].map((i) => { const lines = stockParts.slice(i * 4, i * 4 + 3).map((p) => ({ partId: p.id, name: p.type + ' ' + p.number, qty: 10, got: i === 0 ? 10 : i === 1 ? 4 : 0, unit: p.cost })); return { id: uid('pu'), no: 'PO-' + String(i + 1).padStart(4, '0'), at: now - (12 - i * 5) * day, supplierId: sup[i].id, supplierName: sup[i].name, lines, total: sum(lines, (l) => l.qty * l.unit), status: i === 0 ? 'Received' : i === 1 ? 'Partly received' : 'Pending', sample: true }; });
    const money = [{ id: uid('mo'), kind: 'in', amount: 15000000, note: 'Money put in (starting capital)', at: now - 61 * day, sample: true }, { id: uid('mo'), kind: 'out', amount: 800000, note: 'Rent', at: now - 30 * day, sample: true }];
    // fundis (mechanics) and their purchases
    const fnames = [['Hassani Mzee', 'Mzee Garage Kariakoo', '1357'], ['Selemani Ally', 'Ally Auto Works Ubungo', '2468'], ['Rajabu Kitwana', 'Kitwana Motors Tegeta', '9753'], ['Omari Juma', 'Omari Garage Mbezi', '8642']];
    const fundis = fnames.map(([name, garage, pin], i) => ({ id: uid('fd'), code: 'FD' + (1001 + i), name, garage, pin, phone: '+255 71' + (2000000 + Math.floor(r() * 7999999)), payProvider: 'M-Pesa', status: i === 3 ? 'Pending' : 'Active', source: 'Counter', lang: 'sw', consentMsg: true, consentData: true, createdAt: now - (50 - i * 10) * day, history: [{ at: now - (50 - i * 10) * day, text: 'Registered (sample)' }], sample: true }));
    fundis.forEach((f) => (f.payNumber = f.phone));
    for (let d = 40; d >= 0; d--) {
      if (r() < 0.45) continue;
      const f = fundis[Math.floor(r() * (d < 6 ? 4 : 3))]; const at = AW.sampleAt(now, d, r);
      const ps = [pick(stockParts, r)].concat(r() < 0.5 ? [pick(stockParts, r)] : []);
      const lines = ps.map((p) => ({ kind: 'part', ref: p.id, name: p.type + ' ' + p.number, qty: 1 + Math.floor(r() * 3), price: p.price, listPrice: p.price, disc: 0, cost: p.cost }));
      const sub = sum(lines, (l) => l.price * l.qty), vat = set.vatOn ? Math.round(sub * set.vatRate / 100) : 0; ino++;
      invs.push({ id: uid('in'), no: 'INV-' + String(ino).padStart(4, '0'), kind: 'parts', ctype: 'fundi', custId: '', name: f.name, phone: f.phone, plate: '', lines, subtotal: sub, vat, total: sub + vat, cost: sum(lines, (l) => l.cost * l.qty), payments: [{ method: pick(set.payMethods, r), amount: sub + vat, at }], at, fundiId: f.id, fundiCode: f.code, attrib: 'own', sample: true });
    }
    invs.sort((a, b) => a.at - b.at).forEach((inv, i) => (inv.no = 'INV-' + String(i + 1).padStart(4, '0')));
    invs.filter((i) => i.kind === 'workshop' && i.at > now - 12 * day && AW.invDue(i) === 0).slice(0, 2).forEach((i) => { i.fundiId = fundis[1].id; i.fundiCode = fundis[1].code; i.attrib = 'workshop'; const j = jobs.find((x) => x.invoiceId === i.id); if (j) { j.fundiId = fundis[1].id; j.fundiCode = fundis[1].code; } });
    await AW.putMany('fundis', fundis);
    if (progress) progress('Sales history');
    await AW.putMany('invoices', invs); await AW.putMany('jobs', jobs); await AW.putMany('bookings', bks); await AW.putMany('purchases', pur); await AW.putMany('money', money);
    await AW.note('Info', 'Sample data loaded for testing. Remove it from Settings when you are ready.');
    await AW.sweep();
  };
  AW.removeSample = async () => {
    for (const c of ['staff', 'suppliers', 'customers', 'invoices', 'jobs', 'bookings', 'purchases', 'money', 'parts', 'fundis', 'commissions', 'ledger', 'payouts', 'shifts', 'returns', 'quotes', 'specials', 'lost', 'holds']) {
      const rows = AW.allRaw(c).filter((x) => x.sample);
      for (let i = 0; i < rows.length; i += 20) await Promise.all(rows.slice(i, i + 20).map((x) => AW.del(c, x.id)));
    }
  };
})();
