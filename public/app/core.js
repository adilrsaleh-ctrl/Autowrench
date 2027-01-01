/* AutoWrench core: helpers, data store, permissions, icons, UI primitives */
(function () {
  'use strict';
  const AW = (window.AW = {});

  /* ---------- helpers ---------- */
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (n) => (Math.round(Number(n) || 0)).toLocaleString('en-US');
  const tzs = (n) => 'TZS ' + num(n);
  const uid = (p) => (p || 'x') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const dayKey = (d) => { const x = new Date(d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const today = () => dayKey(Date.now());
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const toD = (d) => (typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) ? new Date(d + 'T00:00:00') : new Date(d));
  const fmtDate = (d) => { if (!d) return ''; const x = toD(d); return x.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); };
  const fmtShort = (d) => { const x = toD(d); return x.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); };
  const fmtTime = (d) => new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const fmtMin = (m) => { m = Math.round(m || 0); const h = Math.floor(m / 60), r = m % 60; return (h ? h + ' h' : '') + (h && r ? ' ' : '') + (r || !h ? r + ' min' : ''); };
  const hhmm = (h) => { const H = Math.floor(h), M = Math.round((h - H) * 60); return H + ':' + String(M).padStart(2, '0'); };
  const clock = (s) => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
  const initials = (n) => String(n || '?').trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const by = (k, dir) => (a, b) => { const x = typeof k === 'function' ? k(a) : a[k], y = typeof k === 'function' ? k(b) : b[k]; return (x > y ? 1 : x < y ? -1 : 0) * (dir === 'desc' ? -1 : 1); };
  const sum = (arr, f) => arr.reduce((a, x) => a + (Number(f ? f(x) : x) || 0), 0);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  Object.assign(AW, { esc, num, tzs, uid, today, dayKey, addDays, fmtDate, fmtShort, fmtTime, fmtMin, hhmm, clock, initials, by, sum, clone });

  /* ---------- icons (one stroke set, 24 grid) ---------- */
  const P = {
    dash: 'M3 13h8V3H3zM13 21h8V11h-8zM3 21h8v-6H3zM13 3v6h8V3z',
    cal: 'M4 5h16v16H4zM4 9h16M8 3v4M16 3v4',
    jobs: 'M9 4h6v3H9zM7 5H5v16h14V5h-2M9 12h6M9 16h4',
    board: 'M3 4h18v16H3zM9 4v16M15 4v16',
    ins: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-5-5M8 11l2 2 4-4',
    est: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5',
    inv: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
    wrench: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z',
    cart: 'M3 4h2l2.5 11h10L20 8H7M10 20h.01M17 20h.01',
    box: 'M21 8l-9-5-9 5v8l9 5 9-5zM3 8l9 5 9-5M12 13v8',
    link: 'M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1',
    truck: 'M3 6h11v10H3zM14 9h4l3 3v4h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
    users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M17 11a3 3 0 1 0 0-6M22 21a6 6 0 0 0-4-5.6',
    star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
    book: 'M4 4h11a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3zM18 17H7a3 3 0 0 0-3 3M8 8h6',
    user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
    money: 'M3 6h18v12H3zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 9v.01M18 15v.01',
    chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
    bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4',
    badge: 'M12 2l3 3h4v4l3 3-3 3v4h-4l-3 3-3-3H5v-4l-3-3 3-3V5h4z',
    gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1',
    plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6L6 18', check: 'M5 12l5 5 9-10', search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-5-5',
    edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', menu: 'M4 6h16M4 12h16M4 18h16', back: 'M15 18l-6-6 6-6', next: 'M9 6l6 6-6 6',
    play: 'M7 4l13 8-13 8z', pause: 'M7 4h3v16H7zM14 4h3v16h-3z', stop: 'M6 6h12v12H6z', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
    camera: 'M4 8h3l2-3h6l2 3h3v12H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', logout: 'M10 4H5v16h5M16 8l4 4-4 4M20 12H9', send: 'M22 2L11 13M22 2l-7 20-4-9-9-4z',
    phone: 'M5 3h4l2 5-3 2a12 12 0 0 0 6 6l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z', car: 'M5 16h14M3 13l2-6h14l2 6v5H3zM7 18v2M17 18v2M7 13h.01M17 13h.01',
    filter: 'M4 4h16l-6 8v6l-4 2v-8z', disc: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', bolt: 'M13 2 4 14h7l-1 8 9-12h-7z', lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4',
    print: 'M6 9V3h12v6M6 18H4v-7h16v7h-2M7 14h10v7H7z', down: 'M6 9l6 6 6-6', up: 'M6 15l6-6 6 6', bay: 'M3 20V8l9-5 9 5v12M7 20v-7h10v7'
  };
  AW.icon = (k, s, w) => `<svg width="${s || 18}" height="${s || 18}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w || 1.8}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[k] || P.box}"></path></svg>`;

  /* ---------- data store: shared db when available, browser storage otherwise ---------- */
  const COLS = ['settings', 'staff', 'customers', 'services', 'parts', 'bookings', 'jobs', 'invoices', 'purchases', 'suppliers', 'notes', 'money', 'fundis', 'commissions', 'ledger', 'payouts', 'shifts', 'returns', 'quotes', 'specials', 'lost', 'holds', 'reserves', 'audit', 'messages', 'links'];
  const S = (AW.S = {}); COLS.forEach((c) => (S[c] = {}));
  let db = null, live = false, listeners = [];
  AW.onChange = (fn) => listeners.push(fn);
  let tick = null;
  AW.ver = 0;
  const changed = () => { AW.ver++; clearTimeout(tick); tick = setTimeout(() => listeners.forEach((f) => { try { f(); } catch (e) { console.error(e); } }), 30); };
  const LS = 'aw-local-v1';
  const saveLocal = () => { if (live) return; try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) {} };
  const loadLocal = () => { try { const o = JSON.parse(localStorage.getItem(LS) || 'null'); if (o) COLS.forEach((c) => (S[c] = o[c] || {})); } catch (e) {} };

  AW.storeMode = () => (srv ? 'server' : live ? 'shared' : 'local');

  /* ---------- live web version: the server keeps the data and checks every PIN and change ---------- */
  const srv = !!window.AW_SERVER; let srvSince = 0, srvTimer = null;
  const xsrf = () => { const m = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]+)/); return m ? decodeURIComponent(m[1]) : ''; };
  const call = async (method, url, body) => {
    const r = await fetch('/api/' + url, { method, credentials: 'same-origin', headers: Object.assign({ Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' }, body ? { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf() } : {}), body: body ? JSON.stringify(body) : undefined });
    let j = null; try { j = await r.json(); } catch (e) {}
    if (r.status === 419) { location.reload(); }
    return Object.assign({ _status: r.status }, j || {});
  };
  const fill = (data, replace) => { if (replace) Object.keys(S).forEach((c) => (S[c] = {})); Object.keys(data || {}).forEach((c) => { if (!S[c]) S[c] = {}; Object.values(data[c] || {}).forEach((d) => { S[c][d.id] = d; }); }); };
  let appV = 0; const newVersion = (v) => { if (!v) return; if (!appV) appV = v; else if (v !== appV) { const a = document.activeElement; if (!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.value)) location.reload(); } };
  const srvBoot = (j) => { newVersion(j.v); srvSince = j.now || Date.now(); fill(j.data, true); AW.srv.me = j.me; AW.srv.cust = j.cust; AW.srv.fundi = j.fundi; AW.srv.sms = j.sms || null; changed(); };
  const poll = async () => {
    clearTimeout(srvTimer);
    try {
      const j = await call('GET', 'sync?since=' + srvSince);
      if (j._status === 200) {
        newVersion(j.v); const wasIn = !!AW.srv.me; AW.srv.me = j.me;
        if (j.full) { const before = JSON.stringify(S); Object.keys(j.full).forEach((c) => { if (!S[c]) S[c] = {}; Object.values(j.full[c] || {}).forEach((d) => { S[c][d.id] = Object.assign({}, S[c][d.id] || {}, d); }); }); if (wasIn) { fill(j.full, true); } if (wasIn || JSON.stringify(S) !== before) changed(); } else { srvSince = j.now; let n = 0; (j.docs || []).forEach(([c, d]) => { if (!S[c]) S[c] = {}; S[c][d.id] = d; n++; }); (j.gone || []).forEach(([c, id]) => { if (S[c] && S[c][id]) { delete S[c][id]; n++; } }); if (n) changed(); }
        if (wasIn && !j.me && AW.me) { AW.me = null; AW.toast('You were signed out'); AW.render(); }
      }
    } catch (e) {}
    srvTimer = setTimeout(poll, AW.srv.me ? 8000 : 30000);
  };
  // staff-only links ("Back to ... (staff view)") show inside the staff app only, never on customer pages of the live site
  // The live page has <base href="/app/">, so a plain "#/..." link would leave the page for /app/#/... ; keep such links inside the page.
  if (srv) document.addEventListener('click', (e) => {
    const a = e.target && e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if (!a || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || a.target === '_blank') return;
    e.preventDefault();
    const h = a.getAttribute('href');
    if (location.hash !== h) location.hash = h; else if (AW.render) AW.render();
  });
  AW.staffBar = () => !!AW.me && !(srv && !/^\/admin/.test(location.pathname));
  AW.srv = srv ? {
    me: null,
    boot: async () => { const j = await call('GET', 'boot'); srvBoot(j); return j; },
    login: async (who, pin) => { const j = await call('POST', 'login', { who, pin }); if (j._status === 200) { srvBoot(j); poll(); } return j; },
    ownerPin: async (phone, password, pin) => { const j = await call('POST', 'owner-pin', { phone, password, pin }); if (j._status === 200) { srvBoot(j); poll(); } return j; },
    logout: async () => { await call('POST', 'logout', {}); const j = await call('GET', 'boot'); srvBoot(j); },
    checkPin: (pin, perm, kind, id) => call('POST', 'check-pin', { pin, perm: perm || '', kind: kind || 'staff', id: id || '' }),
    hello: (ref) => call('GET', 'portal/' + encodeURIComponent(ref)),
    portalOpen: async (ref, last4) => { const j = await call('POST', 'portal-open', { ref, last4 }); if (j._status === 200) { fill(j.data); AW.srv.cust = Object.keys(j.data.customers || {})[0]; changed(); } return j; },
    book: async (o) => { const j = await call('POST', 'book', o); if (j._status === 200 && j.booking) { S.bookings[j.booking.id] = j.booking; changed(); } return j; },
    smsSend: (o) => call('POST', 'sms/send', o),
    smsLog: (q) => call('GET', 'sms/log' + (q ? '?' + new URLSearchParams(q).toString() : '')),
    smsCancel: (id) => call('POST', 'sms/cancel', { id }),
    link: async (token) => { const j = await call('GET', 'link/' + encodeURIComponent(token)); if (j.ok) { fill(j.data); changed(); } return j; },
    fundiJoin: (o) => call('POST', 'fundi-join', o),
    fundiLogin: async (phone, pin) => { const j = await call('POST', 'fundi-login', { phone, pin }); if (j._status === 200) { fill(j.data); AW.srv.fundi = j.id; changed(); } return j; },
    fundiLogout: () => call('POST', 'fundi-logout', {}),
  } : null;
  const srvErr = (j) => j.error === 'pin_taken' ? 'That PIN is used by someone else. Choose another.' : j.error === 'pin_format' ? 'The PIN must be 4 digits' : j._status === 401 ? 'Please sign in again' : j._status === 403 ? (j.error || 'You are not allowed to change this') : j._status === 413 ? 'This record is too big (photos?)' : 'Could not save. Check your connection.';

  AW.initStore = async function () {
    if (srv) { try { await AW.srv.boot(); } catch (e) { AW.toast('Could not reach the server. Check your connection.'); } poll(); return 'server'; }
    try { db = window.claude && window.claude.use ? await Promise.race([window.claude.use('db'), new Promise((r) => setTimeout(() => r(null), 12000))]) : null; } catch (e) { db = null; }
    if (!db) { loadLocal(); return 'local'; }
    live = true;
    await Promise.all(COLS.map((c) => new Promise((resolve) => {
      let first = true;
      try {
        db.collection(c).limit(1000).onSnapshot((snap) => {
          const o = {}; snap.docs.forEach((d) => { o[d.id] = Object.assign({ id: d.id }, clone(d.data() || {})); });
          S[c] = o; if (first) { first = false; resolve(); } changed();
        }, (err) => { console.warn('db', c, err && err.code); if (first) { first = false; resolve(); } });
      } catch (e) { resolve(); }
      setTimeout(() => { if (first) { first = false; resolve(); } }, 8000);
    })));
    return 'shared';
  };
  AW.allRaw = (c) => Object.values(S[c] || {});
  /* cancelled job cards and voided invoices stay saved but are left out of every list, total and report; use AW.allRaw to see them */
  AW.all = (c) => { const v = Object.values(S[c] || {}); return c === 'jobs' ? v.filter((x) => x.status !== 'Cancelled') : c === 'invoices' ? v.filter((x) => !x.void) : v; };
  AW.get = (c, id) => (S[c] || {})[id];
  AW.put = async function (c, obj) {
    delete obj._failed;
    if (!obj.id) obj.id = uid(c.slice(0, 2));
    const body = clone(obj); const before = S[c] ? S[c][obj.id] : undefined; if (!S[c]) S[c] = {}; S[c][obj.id] = body; changed(); saveLocal();
    if (srv) {
      const d = clone(body); if (c === 'staff' && AW.permsOf) d._perms = AW.permsOf(d);
      try { const j = await call('POST', 'put', { c, doc: d }); if (j._status === 200 && j.doc) { S[c][obj.id] = j.doc; changed(); } else { if (before) S[c][obj.id] = before; else delete S[c][obj.id]; changed(); if (AW.srv.me) AW.toast(srvErr(j)); else console.warn('not saved', c, j); obj._failed = j.error || j._status; } } catch (e) { AW.toast('Could not save. Check your connection.'); }
      return obj;
    }
    if (live) { try { const d = clone(body); delete d.id; await db.collection(c).doc(obj.id).set(d); } catch (e) { AW.toast(e && e.code === 'quota_exceeded' ? 'Storage is full. Remove old records first.' : 'Could not save. Check your connection.'); console.warn(e); } }
    return obj;
  };
  AW.del = async function (c, id) {
    delete S[c][id]; changed(); saveLocal();
    if (srv) { try { const j = await call('POST', 'del', { c, id }); if (j._status !== 200) AW.toast(srvErr(j)); } catch (e) {} return; }
    if (live) { try { await db.collection(c).doc(id).delete(); } catch (e) { console.warn(e); } }
  };
  AW.putMany = async function (c, arr) { for (let i = 0; i < arr.length; i += 20) await Promise.all(arr.slice(i, i + 20).map((o) => AW.put(c, o))); };
  AW.settings = () => S.settings.main || null;

  /* ---------- permissions ---------- */
  AW.PERMS = [
    ['Overview', [['dash', 'See the dashboard'], ['dash_money', 'See money figures on the dashboard'], ['notes', 'See notifications']]],
    ['Workshop', [['bookings_view', 'See bookings'], ['bookings_edit', 'Create and change bookings'], ['jobs_all', 'See all job cards'], ['jobs_own', 'See own job cards only'], ['jobs_edit', 'Move jobs along and edit them'], ['timer', 'Use the job timer'], ['board', 'See the workshop board'], ['inspect', 'Do inspections'], ['estimates', 'Make estimates'], ['invoices_view', 'See invoices'], ['invoices_make', 'Make invoices'], ['payments', 'Take payments']]],
    ['Services', [['services_view', 'See services and prices'], ['services_edit', 'Add and change services and bay settings']]],
    ['Parts shop', [['sell', 'Sell parts (orders)'], ['stock_view', 'See stock'], ['stock_cost', 'See cost prices and profit'], ['stock_edit', 'Add and change parts and stock'], ['catalogue', 'See the parts catalogue'], ['catalogue_edit', 'Add part numbers and match them to cars'], ['purchases', 'See purchases'], ['purchases_approve', 'Record and approve purchases'], ['suppliers', 'See and edit suppliers'], ['mostsold', 'See most sold parts']]],
    ['Counter and till', [['discount_approve', 'Approve big discounts and prices below the minimum margin'], ['returns', 'Do returns and exchanges'], ['returns_approve', 'Approve returns and refunds'], ['shift', 'Open and close a cash drawer'], ['shift_approve', 'Approve cash drawer differences and see Z-reports'], ['quotes', 'Make quotations and special orders'], ['price_lists', 'Change discount and workshop price rules'], ['shop_reports', 'See parts shop reports']]],
    ['Fundi program', [['fundi_view', 'See fundis'], ['fundi_edit', 'Register and edit fundis'], ['fundi_approve', 'Approve, suspend or block fundis'], ['fundi_id', 'See full ID numbers'], ['commission_view', 'See commissions and wallets'], ['commission_rules', 'Change commission rules'], ['commission_adjust', 'Make manual commission adjustments'], ['payouts', 'Prepare payouts (review)'], ['payouts_approve', 'Approve and send payouts'], ['fraud', 'See the fraud review list']]],
    ['Customers', [['customers_view', 'See customers'], ['customers_edit', 'Add and edit customers'], ['customers_spend', 'See how much each customer spent'], ['portal_send', 'Send the customer portal link']]],
    ['Expenses', [['expense_submit', 'Record expenses (bigger ones wait for approval)'], ['expense_approve', 'Approve expenses up to the manager limit'], ['expenses', 'See all expenses, saved bills and salaries']]],
    ['Reports', [['reports', 'See all reports'], ['reports_cash', 'See the daily cash close report'], ['reports_parts', 'See parts and stock reports']]],
    ['Business', [['money', 'See money management'], ['analysis', 'See analysis'], ['staff', 'Manage staff and logins'], ['settings', 'Change settings']]]
  ];
  AW.ALLPERMS = AW.PERMS.flatMap((g) => g[1].map((p) => p[0]));
  AW.ROLES = {
    Technician: ['dash', 'expense_submit', 'notes', 'jobs_own', 'jobs_edit', 'timer', 'board', 'inspect', 'services_view', 'stock_view', 'catalogue', 'bookings_view'],
    Cashier: ['reports_cash', 'dash', 'expense_submit', 'notes', 'sell', 'invoices_view', 'invoices_make', 'payments', 'customers_view', 'customers_edit', 'stock_view', 'catalogue', 'bookings_view', 'bookings_edit', 'portal_send', 'services_view'],
    Manager: ['reports', 'dash', 'dash_money', 'notes', 'bookings_view', 'bookings_edit', 'jobs_all', 'jobs_edit', 'timer', 'board', 'inspect', 'estimates', 'invoices_view', 'invoices_make', 'payments', 'services_view', 'services_edit', 'sell', 'stock_view', 'stock_edit', 'catalogue', 'catalogue_edit', 'purchases', 'suppliers', 'mostsold', 'customers_view', 'customers_edit', 'portal_send', 'analysis', 'discount_approve', 'returns', 'returns_approve', 'shift', 'shift_approve', 'quotes', 'shop_reports', 'fundi_view', 'fundi_edit', 'fundi_approve', 'commission_view', 'payouts', 'payouts_approve', 'fraud', 'expense_submit', 'expense_approve', 'expenses'],
    'Parts seller': ['dash', 'expense_submit', 'notes', 'sell', 'stock_view', 'catalogue', 'customers_view', 'customers_edit', 'payments', 'invoices_view', 'mostsold'],
    'Parts Shop Manager': ['reports_parts', 'dash', 'expense_submit', 'expense_approve', 'expenses', 'dash_money', 'notes', 'sell', 'stock_view', 'stock_cost', 'stock_edit', 'catalogue', 'catalogue_edit', 'purchases', 'suppliers', 'mostsold', 'payments', 'invoices_view', 'customers_view', 'customers_edit', 'discount_approve', 'returns', 'returns_approve', 'shift', 'shift_approve', 'quotes', 'price_lists', 'shop_reports', 'fundi_view', 'fundi_edit', 'fundi_approve', 'commission_view', 'payouts', 'payouts_approve', 'fraud'],
    'Parts Counter Salesperson': ['dash', 'expense_submit', 'notes', 'sell', 'stock_view', 'catalogue', 'customers_view', 'customers_edit', 'payments', 'invoices_view', 'returns', 'shift', 'quotes', 'fundi_view'],
    'Fundi Relations Officer': ['dash', 'expense_submit', 'notes', 'fundi_view', 'fundi_edit', 'fundi_approve', 'commission_view', 'customers_view'],
    Storekeeper: ['reports_parts', 'dash', 'expense_submit', 'notes', 'stock_view', 'stock_edit', 'catalogue', 'catalogue_edit', 'purchases', 'purchases_approve', 'suppliers', 'mostsold'],
    Accountant: ['reports', 'dash', 'expense_submit', 'expense_approve', 'expenses', 'dash_money', 'notes', 'invoices_view', 'payments', 'money', 'analysis', 'stock_cost', 'stock_view', 'customers_view', 'customers_spend', 'shift_approve', 'shop_reports', 'commission_view', 'payouts_approve', 'fundi_view', 'fraud'],
    Other: ['dash', 'notes']
  };
  /* audit log: every approval, override and manual change */
  AW.audit = (action, detail, extra) => AW.put('audit', Object.assign({ action, detail, at: Date.now(), by: AW.me ? AW.me.id : '', byName: AW.me ? AW.me.name : '' }, extra || {}));
  AW.me = null; // {id,name,role,owner,perms}
  AW.can = (p) => !!AW.me && (AW.me.owner || (AW.me.perms || []).includes(p));
  AW.NEWPERMS = AW.PERMS.filter((g) => g[0] === 'Counter and till' || g[0] === 'Fundi program').flatMap((g) => g[1].map((x) => x[0]));
  AW.EXPPERMS = ['expense_submit', 'expense_approve', 'expenses'];
  AW.RPTPERMS = ['reports', 'reports_cash', 'reports_parts'];
  AW.permsOf = (s) => { if (!s) return []; if (s.role === 'Owner') return AW.ALLPERMS; const own0 = s.perms || []; const own1 = s.permsV4 ? own0 : own0.concat((AW.ROLES[s.role] || []).filter((k) => AW.EXPPERMS.includes(k) && !own0.includes(k))); const own = s.permsV5 ? own1 : own1.concat((AW.ROLES[s.role] || []).filter((k) => AW.RPTPERMS.includes(k) && !own1.includes(k))); if (s.permsV3) return own; const add = (AW.ROLES[s.role] || []).filter((k) => AW.NEWPERMS.includes(k) && !own.includes(k)); return own.concat(add); };
  AW.canAny = (...ps) => ps.some(AW.can);

  /* ---------- UI primitives ---------- */
  AW.toast = function (msg) {
    const box = document.getElementById('toasts'); if (!box) return;
    const t = document.createElement('div'); t.className = 'toast pop'; t.innerHTML = '<i></i><span></span>'; t.lastChild.textContent = msg; box.appendChild(t);
    setTimeout(() => { t.style.transition = 'opacity .3s'; t.style.opacity = '0'; setTimeout(() => t.remove(), 300); }, 3200);
  };
  let modalEl = null;
  AW.modal = function (html, opts) {
    AW.closeModal();
    modalEl = document.createElement('div'); modalEl.className = 'scrim';
    modalEl.innerHTML = `<div class="modal pop ${opts && opts.wide ? 'wide' : ''}" role="dialog" aria-modal="true">${html}</div>`;
    modalEl.addEventListener('mousedown', (e) => { if (e.target === modalEl) AW.closeModal(); });
    document.body.appendChild(modalEl);
    const f = modalEl.querySelector('input,select,textarea'); if (f && !(opts && opts.nofocus)) setTimeout(() => f.focus(), 50);
    if (opts && opts.bind) opts.bind(modalEl);
    return modalEl;
  };
  /* copy text; falls back to the old way when the browser blocks the clipboard */
  AW.copy = (text) => { const old = () => { try { const t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;top:-100px;opacity:0'; document.body.appendChild(t); t.select(); const ok = document.execCommand('copy'); t.remove(); AW.toast(ok ? 'Copied' : 'Copy is blocked here. Select the text instead.'); } catch (e) { AW.toast('Copy is blocked here. Select the text instead.'); } }; try { if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(() => AW.toast('Copied'), old); else old(); } catch (e) { old(); } };
  AW.closeModal = () => { if (modalEl) { modalEl.remove(); modalEl = null; } };
  AW.mhead = (title, sub) => `<div class="mhead"><div class="grow"><h2>${esc(title)}</h2>${sub ? `<div class="muted tiny" style="margin-top:3px">${esc(sub)}</div>` : ''}</div><button class="btn line icon" data-close aria-label="Close">${AW.icon('x', 16)}</button></div>`;
  AW.confirm = (title, text, yes) => new Promise((res) => {
    const m = AW.modal(AW.mhead(title) + `<p class="muted" style="margin:0 0 18px">${esc(text)}</p><div class="row" style="justify-content:flex-end"><button class="btn line" data-close>Cancel</button><button class="btn dark" data-yes>${esc(yes || 'Yes')}</button></div>`, { nofocus: true });
    m.querySelector('[data-yes]').onclick = () => { AW.closeModal(); res(true); };
    m.querySelectorAll('[data-close]').forEach((b) => (b.onclick = () => { AW.closeModal(); res(false); }));
  });
  document.addEventListener('click', (e) => { if (e.target.closest('[data-close]') && modalEl && !e.target.closest('[data-yes]')) AW.closeModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') AW.closeModal(); });
  AW.formData = (root) => { const o = {}; root.querySelectorAll('[name]').forEach((el) => { o[el.name] = el.type === 'checkbox' ? el.checked : el.value; }); return o; };
  AW.field = (label, name, val, attrs) => `<label class="field"><span>${esc(label)}</span><input class="in" name="${name}" value="${esc(val == null ? '' : val)}" ${attrs || ''}></label>`;
  /* Tanzanian phone: fixed +255 part and a 9-digit box */
  AW.local9 = (p) => { let d = String(p || '').replace(/\D/g, ''); if (d.length > 9 && d.startsWith('255')) d = d.slice(3); if (d.length > 9 && d.startsWith('0')) d = d.slice(1); return d; };
  AW.fullPhone = (p) => { const d = AW.local9(p); return d ? '+255 ' + d.replace(/^(\d{3})(\d{3})(\d{0,3}).*/, '$1 $2 $3').trim() : ''; };
  AW.phoneField = (label, name, val, cls) => `<label class="${cls || 'field'}"><span>${esc(label)}</span><div class="ph255"><b>+255</b><input class="${cls ? '' : 'in'}" name="${name}" value="${esc(AW.local9(val))}" inputmode="numeric" placeholder="7XX XXX XXX" autocomplete="tel-national" data-ph9></div></label>`;
  document.addEventListener('input', (e) => { const el = e.target; if (!el || !el.matches || !el.matches('[data-ph9]')) return; let d = el.value.replace(/\D/g, ''); if (d.startsWith('0')) d = d.slice(1); if (d.length > 9 && d.startsWith('255')) d = d.slice(3); d = d.slice(0, 9); if (el.value !== d) el.value = d; });
  AW.select = (label, name, opts, val) => `<label class="field"><span>${esc(label)}</span><select class="in" name="${name}">${opts.map((o) => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${String(v) === String(val) ? 'selected' : ''}>${esc(t)}</option>`; }).join('')}</select></label>`;
  AW.empty = (t, s) => `<div class="empty"><div class="serif" style="font-size:18px;color:var(--ink);margin-bottom:4px">${esc(t)}</div>${s ? `<div class="tiny">${esc(s)}</div>` : ''}</div>`;
  AW.searchBox = (id, ph, val) => `<label class="search">${AW.icon('search', 16)}<input class="in" id="${id}" placeholder="${esc(ph)}" value="${esc(val || '')}" autocomplete="off"></label>`;

  /* image to small data url (for part photos) */
  AW.photoInput = (cb) => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.capture = 'environment';
    i.onchange = () => { const f = i.files[0]; if (!f) return; const img = new Image(); const r = new FileReader();
      r.onload = () => { img.onload = () => { const c = document.createElement('canvas'); const s = Math.min(1, 480 / Math.max(img.width, img.height)); c.width = img.width * s; c.height = img.height * s; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); cb(c.toDataURL('image/jpeg', 0.72)); }; img.src = r.result; }; r.readAsDataURL(f); };
    i.click();
  };

  /* ---------- reference data ---------- */
  const D = window.AW_DATA || { groups: [], variants: [], numbers: [], services: [] };
  AW.D = D;
  AW.variant = (id) => D.variants.find((v) => v.id === id);
  AW.vlabel = (v) => v ? `${v.make} ${v.model} ${v.chassis.split(' / ')[0]} · ${v.engine}` : '';
  AW.makes = () => [...new Set(D.variants.map((v) => v.make))];
  AW.models = (make) => [...new Set(D.variants.filter((v) => v.make === make).map((v) => v.model))];
  AW.partGroupOf = (type) => { const t = String(type || '').toLowerCase(); for (const [g, subs] of D.groups) for (const [s, list] of subs) if (list.some((x) => x.toLowerCase() === t)) return g; return null; };
})();
