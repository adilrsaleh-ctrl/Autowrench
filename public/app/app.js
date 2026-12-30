/* AutoWrench app: boot, login, shell, router */
(function () {
  'use strict';
  const AW = window.AW, { esc, icon } = AW;
  const app = document.getElementById('app');
  const NAV = [
    ['Overview', ['dash', 'notes']],
    ['Workshop', ['bookings', 'jobs', 'board', 'inspections', 'estimates', 'invoices', 'services']],
    ['Parts shop', ['orders', 'returns', 'quotes', 'tills', 'inventory', 'matching', 'purchases', 'suppliers', 'mostsold', 'shopreports', 'catalogue']],
    ['Fundi program', ['fundis', 'commission', 'payouts', 'fraud']],
    ['Business', ['customers', 'messages', 'money', 'expenses', 'analysis', 'staff', 'settings'].concat(window.AW_SERVER ? [] : ['customerside'])]
  ];

  /* ---------- route ---------- */
  AW.route = () => {
    const h = (location.hash || '#/dash').slice(2); const [path, qs] = h.split('?');
    const parts = path.split('/'); const q = {}; (qs || '').split('&').forEach((kv) => { if (kv) { const [k, v] = kv.split('='); q[decodeURIComponent(k)] = decodeURIComponent(v || ''); } });
    return { key: parts[0] || 'dash', arg: parts.slice(1).map(decodeURIComponent).join('/'), q };
  };
  AW.go = (h) => { if (location.hash === h) AW.render(); else location.hash = h; };
  const allowed = (pg) => !pg.perm || (Array.isArray(pg.perm) ? AW.canAny(...pg.perm) : AW.can(pg.perm));

  /* ---------- session ---------- */
  const SKEY = 'aw-me';
  const restore = () => { if (AW.srv) { const m = AW.srv.me; if (!m) return; if (m.id === 'owner') return setOwner(); const s = AW.get('staff', m.id); if (s && s.active !== false) AW.me = meOf(s); return; } try { const id = sessionStorage.getItem(SKEY); if (!id) return; if (id === 'owner') return setOwner(); const s = AW.get('staff', id); if (s && s.active !== false) AW.me = meOf(s); } catch (e) {} };
  const meOf = (s) => ({ id: s.id, name: s.name, role: s.role, owner: s.role === 'Owner', perms: AW.permsOf(s) });
  const setOwner = () => { AW.me = { id: 'owner', name: AW.set().ownerName || 'Owner', role: 'Owner', owner: true, perms: AW.ALLPERMS }; };
  const refreshMe = () => { if (!AW.me || AW.me.owner) { if (AW.me) setOwner(); return; } const s = AW.get('staff', AW.me.id); if (!s || s.active === false) { AW.logout(); return; } AW.me = meOf(s); };
  AW.logout = () => { try { sessionStorage.removeItem(SKEY); } catch (e) {} AW.me = null; location.hash = '#/dash'; AW.render(); if (AW.srv) AW.srv.logout().then(AW.render); };

  /* ---------- login ---------- */
  let loginPick = null, pin = '', loginMsg = '', ownerSetup = false;
  /* live version: the owner sets (or resets) the PIN with the owner phone number and password */
  const ownerSetupView = (sel, st) => `<button class="btn ghost sm" data-back style="color:#CFC4A8;margin:-4px 0 6px -8px">${icon('back', 14)} Back</button>
    <div class="row" style="flex-direction:column;gap:6px;margin-bottom:14px"><span class="av" style="width:58px;height:58px;font-size:19px">${esc(AW.initials(sel.name))}</span><b style="font-size:17px">${st.ownerPinSet ? 'Choose a new owner PIN' : 'Set your owner PIN'}</b><span style="font-size:12px;color:#B9AE96;text-align:center">First prove it is you with the owner phone number and password.</span></div>
    <div data-osf style="display:flex;flex-direction:column;gap:10px">${AW.phoneField ? AW.phoneField('Owner phone', 'phone', '') : AW.field('Owner phone', 'phone', '', 'inputmode="tel"')}${AW.field('Password', 'password', '', 'type="password" autocomplete="current-password"')}
      <div class="grid" style="grid-template-columns:1fr 1fr;gap:10px">${AW.field('New 4-digit PIN', 'pin', '', 'type="password" inputmode="numeric" maxlength="4" autocomplete="off"')}${AW.field('PIN again', 'pin2', '', 'type="password" inputmode="numeric" maxlength="4" autocomplete="off"')}</div>
      ${loginMsg ? `<p style="color:#F6C945;font-size:12.5px;margin:0">${esc(loginMsg)}</p>` : ''}
      <button class="btn gold" data-osave style="justify-content:center">${icon('lock', 15)} Save PIN and sign in</button></div>`;
  function loginView() {
    const st = AW.set(); const staff = AW.all('staff').filter((s) => s.active !== false).sort(AW.by('name'));
    const people = [{ id: 'owner', name: st.ownerName || 'Owner', role: 'Owner' }].concat(staff.filter((s) => s.role === 'Owner'), staff.filter((s) => s.role !== 'Owner'));
    const sel = people.find((p) => p.id === loginPick);
    return `<div class="login"><div class="lbox fade">
      <div class="lhero">
        <div class="row" style="gap:14px;margin-bottom:34px"><img src="logo.png" alt="" style="width:64px;height:64px;border-radius:50%;box-shadow:0 0 0 2px rgba(246,201,69,.5),0 10px 40px rgba(246,201,69,.25)"><div><div style="font:italic 700 22px 'Chakra Petch',sans-serif;color:var(--gold);letter-spacing:.5px">AUTOWRENCH</div><div style="font-size:12px;color:var(--mute2);letter-spacing:1.5px">SERVICE AND SPARE PARTS</div></div></div>
        <h1 class="serif" style="font-size:clamp(34px,5vw,52px);line-height:1.05;font-weight:500;letter-spacing:-1px;margin:0 0 16px">The workshop and the parts counter, <em style="color:var(--gold)">in one place.</em></h1>
        <p style="color:#B9AE96;max-width:420px;margin:0 0 26px;font-size:15px">Jobs, timers, bookings, stock, sales and money. Pick your name and enter your PIN to start.</p>
        <div class="row wrap" style="gap:8px">${['Bookings', 'Job timer', 'Parts catalogue', 'Analysis'].map((t) => `<span class="badge" style="background:rgba(255,248,230,.08);color:#E9DFC6;padding:6px 12px">${t}</span>`).join('')}</div>
      </div>
      <div class="glass" style="padding:24px">
        ${!sel ? `<div style="font:600 11px Inter;letter-spacing:1.6px;color:#B9AE96;margin-bottom:12px">WHO IS WORKING?</div>
          <div class="who-grid">${people.map((p) => `<button class="who-card" data-who="${esc(p.id)}"><span class="av" style="${p.role === 'Owner' ? '' : 'background:rgba(255,248,230,.12);color:var(--gold)'}">${esc(AW.initials(p.name))}</span><b style="font-size:14px" class="ell">${esc(p.name)}</b><span style="font-size:11.5px;color:#B9AE96">${esc(p.role)}</span></button>`).join('')}</div>
          ${staff.length ? '' : `<p style="color:#9C927C;font-size:12.5px;margin:14px 2px 0">Only the owner login exists. Add staff logins in Staff after you sign in.</p>`}`
        : AW.srv && sel.id === 'owner' && (ownerSetup || !st.ownerPinSet) ? ownerSetupView(sel, st) : `<button class="btn ghost sm" data-back style="color:#CFC4A8;margin:-4px 0 6px -8px">${icon('back', 14)} Back</button>
          <div class="row" style="flex-direction:column;gap:6px;margin-bottom:10px"><span class="av" style="width:58px;height:58px;font-size:19px">${esc(AW.initials(sel.name))}</span><b style="font-size:17px">${esc(sel.name)}</b><span style="font-size:12px;color:#B9AE96">${esc(sel.role)} · enter your 4-digit PIN</span></div>
          <div class="dots">${[0, 1, 2, 3].map((i) => `<i class="${i < pin.length ? 'f' : ''}"></i>`).join('')}</div>
          <div class="pin">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-k="${n}">${n}</button>`).join('')}<button data-k="c" style="font-size:13px">Clear</button><button data-k="0">0</button><button data-k="b" aria-label="Delete">${icon('back', 18)}</button></div>
          ${AW.srv ? (loginMsg ? `<p style="text-align:center;color:#F6C945;font-size:12.5px;margin:14px 0 0">${esc(loginMsg)}</p>` : '') + (sel.id === 'owner' ? `<p style="text-align:center;margin:12px 0 0"><button class="btn ghost sm" data-forgot style="color:#CFC4A8">Forgot your PIN?</button></p>` : '') : sel.id === 'owner' && (st.ownerPin || '1234') === '1234' ? `<p style="text-align:center;color:#9C927C;font-size:12px;margin:14px 0 0">Test PIN for the owner is 1234. Change it in Settings.</p>` : ''}`}
      </div></div></div>`;
  }
  function bindLogin() {
    app.querySelectorAll('[data-who]').forEach((b) => (b.onclick = () => { loginPick = b.dataset.who; pin = ''; loginMsg = ''; ownerSetup = false; AW.render(); }));
    const back = app.querySelector('[data-back]'); if (back) back.onclick = () => { if (ownerSetup && (AW.set() || {}).ownerPinSet) { ownerSetup = false; loginMsg = ''; return AW.render(); } loginPick = null; pin = ''; loginMsg = ''; ownerSetup = false; AW.render(); };
    app.querySelectorAll('[data-k]').forEach((b) => (b.onclick = () => press(b.dataset.k)));
    const fg = app.querySelector('[data-forgot]'); if (fg) fg.onclick = () => { ownerSetup = true; loginMsg = ''; AW.render(); };
    const os = app.querySelector('[data-osave]'); if (os) os.onclick = async () => {
      const o = AW.formData(app.querySelector('[data-osf]')); const phone = AW.fullPhone ? AW.fullPhone(o.phone) : o.phone;
      if (!/^\d{4}$/.test(o.pin)) { loginMsg = 'The PIN must be 4 digits'; return AW.render(); }
      if (o.pin !== o.pin2) { loginMsg = 'The two PINs are not the same'; return AW.render(); }
      os.disabled = true; const j = await AW.srv.ownerPin(phone, o.password, o.pin);
      if (j._status === 200) { loginPick = null; ownerSetup = false; loginMsg = ''; setOwner(); location.hash = firstPage(); AW.render(); AW.toast('Owner PIN saved. Welcome, ' + AW.me.name.split(' ')[0]); return; }
      loginMsg = j.error === 'weak' ? 'That PIN is too easy to guess. Choose another.' : j.error === 'taken' ? 'A staff member already uses that PIN. Choose another.' : j.error === 'locked' ? 'Too many tries. Wait 15 minutes.' : 'The phone number or password is not right.'; AW.render();
    };
  }
  function press(k) {
    if (!loginPick) return;
    if (k === 'c') pin = ''; else if (k === 'b') pin = pin.slice(0, -1); else if (pin.length < 4) pin += k;
    if (pin.length === 4 && AW.srv) {
      const who = loginPick, p = pin; pin = ''; loginMsg = '';
      AW.srv.login(who, p).then((j) => {
        if (j._status === 200) {
          if (who === 'owner') setOwner(); else { const s = AW.get('staff', who); AW.me = meOf(s); AW.note('Login', `${s.name} (${s.role}) logged in`, '#/staff'); }
          loginPick = null; const pg = AW.pages[AW.route().key]; if (!pg || !allowed(pg)) location.hash = firstPage();
          AW.render(); AW.toast('Welcome, ' + AW.me.name.split(' ')[0]); return;
        }
        loginMsg = j.error === 'locked' ? 'Too many wrong PINs. Wait 15 minutes and try again.' : j.left != null && j.left <= 2 ? `Wrong PIN. ${j.left} ${j.left === 1 ? 'try' : 'tries'} left.` : 'Wrong PIN';
        AW.render(); const dots = app.querySelector('.dots'); if (dots) dots.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(0)' }], { duration: 260 });
      });
      const dots = app.querySelectorAll('.dots i'); dots.forEach((d) => d.classList.add('f')); return;
    }
    if (pin.length === 4) {
      const st = AW.set(); let ok = false;
      if (loginPick === 'owner') ok = pin === String(st.ownerPin || '1234');
      else { const s = AW.get('staff', loginPick); ok = s && String(s.pin) === pin; }
      if (ok) {
        try { sessionStorage.setItem(SKEY, loginPick); } catch (e) {}
        if (loginPick === 'owner') setOwner();
        else { const s = AW.get('staff', loginPick); AW.me = meOf(s); AW.put('staff', Object.assign({}, s, { lastLogin: Date.now() })); AW.note('Login', `${s.name} (${s.role}) logged in`, '#/staff'); }
        loginPick = null; pin = ''; const pg = AW.pages[AW.route().key]; if (!pg || !allowed(pg)) location.hash = firstPage();
        AW.render(); AW.toast('Welcome, ' + AW.me.name.split(' ')[0]); return;
      }
      AW.render(); const dots = app.querySelector('.dots'); if (dots) dots.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(0)' }], { duration: 260 });
      pin = ''; setTimeout(AW.render, 280); return;
    }
    const dots = app.querySelectorAll('.dots i'); dots.forEach((d, i) => d.classList.toggle('f', i < pin.length));
  }
  document.addEventListener('keydown', (e) => { if (!AW.me && loginPick && !document.querySelector('.scrim') && !document.querySelector('[data-osf]') && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '')) { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('b'); } });
  const firstPage = () => { for (const [, keys] of NAV) for (const k of keys) { const p = AW.pages[k]; if (p && allowed(p)) return '#/' + k; } return '#/dash'; };

  /* ---------- shell ---------- */
  function sidebar(cur) {
    const waitN = AW.waiting().length + (AW.me.owner ? AW.unreadNotes().length : 0);
    return `<aside class="side" id="side">
      <div class="brand"><img src="logo.png" alt=""><div><b>AUTOWRENCH</b><span>Service and spare parts</span></div></div>
      ${NAV.map(([g, keys]) => { const items = keys.map((k) => AW.pages[k]).filter((p) => p && allowed(p)); if (!items.length) return ''; return `<div class="navgrp">${g.toUpperCase()}</div>` + items.map((p) => `<a class="nav ${cur === p.key || (p.also || []).includes(cur) ? 'on' : ''}" href="#/${p.key}">${icon(p.icon, 18)}<span class="ell">${esc(p.navTitle || p.title)}</span>${p.key === 'notes' && waitN ? `<span class="badge gold">${waitN}</span>` : ''}</a>`).join(''); }).join('')}
      <div class="who"><span class="av">${esc(AW.initials(AW.me.name))}</span><div class="grow"><div style="font-weight:600;color:#FFF8E6" class="ell">${esc(AW.me.name)}</div><div class="tiny" style="color:#9C927C">${esc(AW.me.role)}${AW.storeMode() === 'local' ? ' · this browser only' : ''}</div></div><button class="btn icon sm" style="background:rgba(255,248,230,.08);color:#CFC4A8;width:34px" data-logout title="Log out" aria-label="Log out">${icon('logout', 16)}</button></div>
    </aside>`;
  }
  AW.top = (title, sub, actions) => `<div class="top"><button class="btn line icon burger" data-burger aria-label="Menu">${icon('menu', 18)}</button><div class="grow"><h1>${esc(title)}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div>${actions ? `<div class="row wrap">${actions}</div>` : ''}</div>`;

  let lastKey = null, dirty = false, sideScroll = 0;
  const linkAsked = {};
  AW.render = function () {
    const r = AW.route();
    if (r.key === 'join' || r.key === 'mfundi') { document.body.style.background = '#0E0C09'; app.innerHTML = AW.fundiPublicView(r); AW.fundiPublicBind(app, r); return; }
    if (r.key === 'r' && AW.srv && !AW.me && !linkAsked[r.arg]) { linkAsked[r.arg] = 1; document.body.style.background = '#0E0C09'; app.innerHTML = '<div style="min-height:100vh;background:#0E0C09"></div>'; AW.srv.link(r.arg).then(() => AW.render()); return; }
    if (r.key === 'r') { document.body.style.background = '#0E0C09'; app.innerHTML = AW.reportLinkView(r); AW.reportLinkBind(app, r); return; }
    if (r.key === 'portal' || r.key === 'book') { document.body.style.background = '#0E0C09'; app.innerHTML = AW.portalView(r); AW.portalBind(app, r); return; }
    document.body.style.background = '';
    if (!AW.me) { app.innerHTML = loginView(); bindLogin(); return; }
    refreshMe(); if (!AW.me) return;
    let pg = AW.pages[r.key];
    if (!pg || !allowed(pg)) { const f = firstPage(); if ('#/' + r.key !== f) { if (AW.srv) { history.replaceState(null, '', location.pathname + location.search + f); AW.render(); } else location.replace(f); return; } pg = AW.pages[f.slice(2)]; }
    const scroll = lastKey === r.key + r.arg ? window.scrollY : 0;
    let body;
    try { body = pg.render(r); if (AW.pageReportBar) body += AW.pageReportBar(pg.key, r); } catch (e) { console.error(e); body = AW.top(pg.title) + AW.empty('Something went wrong on this page', String(e && e.message || e)); }
    const oldSide = app.querySelector('#side'); if (oldSide) sideScroll = oldSide.scrollTop;
    app.innerHTML = `<div class="shell">${sidebar(pg.key)}<main class="main ${lastKey !== r.key + r.arg ? 'fade' : ''}" id="main">${body}</main></div><div class="side-scrim hide" data-scrim></div>`;
    try { pg.after && pg.after(app.querySelector('#main'), r); } catch (e) { console.error(e); }
    try { AW.pageReportBind && AW.pageReportBind(app.querySelector('#main'), pg.key, r); } catch (e) { console.error(e); }
    bindShell(); { const ns = app.querySelector('#side'); if (ns) ns.scrollTop = sideScroll; }
    if (scroll) window.scrollTo(0, scroll); else if (lastKey !== r.key + r.arg) window.scrollTo(0, 0);
    lastKey = r.key + r.arg; dirty = false; AW.tickTimers();
  };
  function bindShell() {
    const side = app.querySelector('#side'), scrim = app.querySelector('[data-scrim]');
    app.querySelectorAll('[data-burger]').forEach((b) => (b.onclick = () => { side.classList.add('open'); scrim.classList.remove('hide'); }));
    if (scrim) scrim.onclick = () => { side.classList.remove('open'); scrim.classList.add('hide'); };
    const lo = app.querySelector('[data-logout]'); if (lo) lo.onclick = AW.logout;
  }
  /* re-render on data change, but never while someone is typing */
  const busy = () => { const a = document.activeElement; return document.querySelector('.scrim') || (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && app.contains(a)); };
  AW.onChange(() => { if (busy()) { dirty = true; return; } AW.render(); });
  document.addEventListener('focusout', () => setTimeout(() => { if (dirty && !busy()) AW.render(); }, 120));
  const oldClose = AW.closeModal; AW.closeModal = () => { oldClose(); if (dirty) setTimeout(() => { if (!busy()) AW.render(); }, 50); };
  window.addEventListener('hashchange', () => { AW.closeModal(); AW.render(); });

  /* live timers */
  AW.tickTimers = () => {
    document.querySelectorAll('[data-left]').forEach((el) => { const j = AW.get('jobs', el.dataset.left); if (!j) return; const p = AW.jobProgress(j); el.textContent = AW.clock(p.left / 1000); });
    document.querySelectorAll('[data-pct]').forEach((el) => { const j = AW.get('jobs', el.dataset.pct); if (!j) return; const p = AW.jobProgress(j); if (el.tagName === 'I') el.style.width = p.pct + '%'; else if (el.dataset.ring) el.style.setProperty('--p', p.pct); else el.textContent = p.pct + '%'; });
    document.querySelectorAll('[data-elapsed]').forEach((el) => { const j = AW.get('jobs', el.dataset.elapsed); if (j) el.textContent = AW.clock(AW.jobElapsed(j) / 1000); });
  };
  setInterval(AW.tickTimers, 1000);

  /* count-up numbers (Dashboard + Analysis only) */
  AW.countUp = (root) => {
    root.querySelectorAll('[data-count]').forEach((el) => {
      const to = Number(el.dataset.count) || 0, pre = el.dataset.pre || '', t0 = performance.now(), dur = 900;
      const step = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = pre + AW.num(to * e); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
  };

  /* customer side launcher page */
  if (!window.AW_SERVER) AW.page('customerside', {
    title: 'Customer side', icon: 'phone', perm: ['customers_view', 'bookings_view'],
    render: () => {
      const cs = AW.all('customers').sort(AW.by('name'));
      return AW.top('Customer side', 'See exactly what your customers see: the online booking page and each customer\'s portal.') +
        `<div class="grid g2">
          <div class="card ink"><div class="kpi"><div class="k">Online booking</div><div class="serif" style="font-size:24px;margin:8px 0 6px">"What does your car need?"</div><div class="s">New customers pick services and parts for their car, see prices and free times, and book.</div></div><div class="row" style="margin-top:16px"><a class="btn gold" href="#/book">${icon('next', 16)} Open booking page</a></div><p class="tiny" style="color:#9C927C;margin:14px 0 0">Real address after hosting: https://${esc(AW.set().portalDomain)}/book</p></div>
          <div class="card"><h2>Customer portals</h2>${cs.length ? `<div class="list">${cs.slice(0, 12).map((c) => `<div class="li"><span class="av" style="width:32px;height:32px;font-size:11px">${esc(AW.initials(c.name))}</span><div class="grow"><b>${esc(c.name)}</b><div class="tiny muted">${esc((c.cars || []).map((x) => x.plate).join(', '))}</div></div><a class="btn line sm" href="#/portal/${esc(c.id)}">Open portal</a></div>`).join('')}</div>` : AW.empty('No customers yet', 'Register a customer to get a portal link.')}</div>
        </div>`;
    }
  });

  /* ---------- boot ---------- */
  async function boot() {
    const mode = await AW.initStore();
    if (!AW.settings()) { await AW.put('settings', AW.DEFAULT_SETTINGS()); }
    restore();
    AW.render();
    if (mode === 'local') console.info('AutoWrench: saving in this browser only');
  }
  boot();
})();
