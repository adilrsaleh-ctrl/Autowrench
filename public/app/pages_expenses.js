/* AutoWrench: expenses, saved (repeating) expenses, salaries, machines, cash in by method */
(function () {
  'use strict';
  const AW = window.AW, { esc, icon, tzs, num, sum, by } = AW;
  const ui = (k, d) => (AW.ui[k] = AW.ui[k] || d);

  /* ---------- settings helpers ---------- */
  AW.DEFAULT_MACHINES = ['Alignment machine', 'Tyre changer', 'AC machine'];
  AW.machines = () => (Array.isArray(AW.set().machines) ? AW.set().machines : AW.DEFAULT_MACHINES);
  AW.WORKER_TYPES = ['Technician', 'Manager', 'Cashier', 'Parts seller', 'Storekeeper', 'Cleaner', 'Security guard', 'Driver', 'Apprentice', 'Other'];
  AW.workers = () => AW.set().workers || [];
  AW.salaryTotal = () => sum(AW.workers(), (w) => Number(w.salary) || 0);
  AW.expLimit = () => (AW.set().expenseLimit == null ? 200000 : Number(AW.set().expenseLimit) || 0);
  AW.EXP_CATS = ['Utilities (water, electricity, internet)', 'Rent and premises', 'Staff lunch and welfare', 'Salaries', 'Tax and licences', 'Transport and fuel', 'Workshop supplies', 'Equipment repair', 'Tools', 'Bank and mobile money charges', 'Marketing', 'Other'];
  AW.FREQS = [['week', 'Every week'], ['month', 'Every month'], ['year', 'Every year']];
  AW.freqName = (f) => (AW.FREQS.find((x) => x[0] === f) || AW.FREQS[1])[1];
  AW.perMonth = (amount, f) => Math.round((Number(amount) || 0) * (f === 'week' ? 52 / 12 : f === 'year' ? 1 / 12 : 1));
  const addFreq = (day, f) => { const d = new Date(day + 'T12:00:00'); if (f === 'week') d.setDate(d.getDate() + 7); else if (f === 'year') d.setFullYear(d.getFullYear() + 1); else d.setMonth(d.getMonth() + 1); return d.toISOString().slice(0, 10); };
  const monthKey = (t) => new Date(t || Date.now()).toISOString().slice(0, 7);
  const monthName = (k) => new Date(k + '-15T12:00:00').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

  /* an expense counts in the balance unless it waits for approval or was rejected */
  AW.expCounts = (m) => m.kind === 'out' && (!m.status || m.status === 'Approved');
  /* who may approve an amount: owner always; manager (expense_approve) up to the limit */
  AW.canApproveExp = (amount) => !!AW.me && (AW.me.owner || (AW.can('expense_approve') && Number(amount) <= AW.expLimit()));

  /* ---------- cash in by payment method ---------- */
  AW.cashIn = (from, to) => {
    const by = {}; const add = (m, a) => { m = m || 'Cash'; by[m] = (by[m] || 0) + (Number(a) || 0); };
    AW.all('invoices').forEach((i) => (i.payments || []).forEach((p) => { if (p.method !== 'Deposit' && AW.inRange(p.at || i.at, from, to)) add(p.method, p.amount); }));
    AW.all('specials').forEach((x) => (x.deposits || []).forEach((p) => { if (AW.inRange(p.at || x.at, from, to)) add(p.method, p.amount); }));
    const methods = [...new Set(AW.set().payMethods.concat(Object.keys(by)))];
    return { total: sum(Object.values(by), (v) => v), rows: methods.map((m) => ({ m, v: by[m] || 0 })) };
  };
  AW.PERIODS = [['day', 'Today'], ['week', 'This week'], ['month', 'This month'], ['year', 'This year']];
  AW.cashInCard = (p) => {
    const c = AW.cashIn(AW.periodStart(p), Date.now() + 1); const lbl = (AW.PERIODS.find((x) => x[0] === p) || [])[1] || '';
    return `<div class="card" style="margin-bottom:16px"><div class="row wrap" style="margin-bottom:12px"><h2 style="margin:0" class="grow">Cash in · ${esc(lbl.toLowerCase())}</h2><b class="num" style="font-size:22px">${tzs(c.total)}</b></div>
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px">${c.rows.map((r) => `<div class="card cream" style="padding:12px 14px"><div class="tiny muted" style="font-weight:600;letter-spacing:.6px">${esc(r.m.toUpperCase())}</div><div class="num" style="font:700 18px Inter;margin-top:4px">${num(r.v)}</div></div>`).join('')}</div>
      <p class="tiny muted" style="margin:10px 0 0">Money received from workshop and parts shop customers, by how they paid. Refunds and capital are not included.</p></div>`;
  };

  /* ---------- settings cards (used by the Settings page) ---------- */
  AW.settingsExtraCards = (st) => {
    const ws = st.workers || []; const ms = Array.isArray(st.machines) ? st.machines : AW.DEFAULT_MACHINES;
    return `<div class="card" style="grid-column:1/-1"><div class="row wrap" style="margin-bottom:12px"><h2 style="margin:0" class="grow">Staff and salaries</h2><span class="tiny muted">Total per month</span><b class="num">${tzs(sum(ws, (w) => Number(w.salary) || 0))}</b><button class="btn gold sm" data-addw>${icon('plus', 14)} Add person</button></div>
        ${ws.length ? `<div class="col" style="gap:8px">${ws.map((w) => `<div class="grid wrow" style="grid-template-columns:1.4fr 1fr 1fr auto;gap:8px;align-items:end"><label class="field"><span>Name</span><input class="in" name="w_name_${w.id}" value="${esc(w.name)}"></label><label class="field"><span>Type</span><select class="in" name="w_type_${w.id}">${AW.WORKER_TYPES.concat(AW.WORKER_TYPES.includes(w.type) ? [] : [w.type]).map((t) => `<option ${t === w.type ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label><label class="field"><span>Salary per month (TZS)</span><input class="in" type="number" min="0" name="w_sal_${w.id}" value="${Number(w.salary) || 0}"></label><button class="btn ghost sm icon" data-rmw="${w.id}" aria-label="Remove">${icon('trash', 14)}</button></div>`).join('')}</div>` : '<p class="tiny muted">No one added yet. Add each person, their type and their monthly salary.</p>'}
        <p class="tiny muted" style="margin-bottom:0">Salaries show in Expenses as a monthly cost, with a button to record that the month's salaries were paid. This list is separate from logins, so you can add people who never log in, like a cleaner or a guard.</p></div>
      <div class="card cream"><div class="row" style="margin-bottom:12px"><h2 style="margin:0" class="grow">Machines</h2></div><div class="col" style="gap:8px">${ms.map((m, i) => `<div class="row"><input class="in" name="mach_${i}" value="${esc(m)}"><span class="tiny muted" style="white-space:nowrap">${AW.services().filter((s) => s.machine === m).length} services</span><button class="btn ghost sm icon" data-rmm="${i}" aria-label="Remove machine">${icon('trash', 14)}</button></div>`).join('')}</div>
        <div class="row" style="margin-top:10px"><input class="in" placeholder="Add a machine, e.g. Wheel balancer" data-newm><button class="btn line" data-addm>Add</button></div><p class="tiny muted" style="margin-bottom:0">In Services, choose which machine a service needs.</p></div>`;
  };
  AW.collectExtra = (o, st) => {
    st.expenseLimit = Math.max(0, Number(o.expenseLimit) || 0);
    st.workers = (st.workers || []).map((w) => ({ id: w.id, name: String(o['w_name_' + w.id] ?? w.name).trim(), type: o['w_type_' + w.id] || w.type, salary: Math.max(0, Number(o['w_sal_' + w.id] ?? w.salary) || 0) }));
    const old = Array.isArray(st.machines) ? st.machines : AW.DEFAULT_MACHINES;
    if (st._keepMach) { delete st._keepMach; st.machines = old.slice(); st._machRename = []; return; }
    st.machines = old.map((m, i) => String(o['mach_' + i] ?? m).trim() || m);
    st._machRename = old.map((m, i) => [m, st.machines[i]]).filter(([a, b]) => a !== b);
  };
  AW.bindExtra = (root, st, collect, save) => {
    const aw = root.querySelector('[data-addw]'); if (aw) aw.onclick = () => { collect(); st.workers = (st.workers || []).concat({ id: AW.uid('w'), name: '', type: 'Technician', salary: 0 }); save('Person added. Fill in the name and salary, then save.'); };
    root.querySelectorAll('[data-rmw]').forEach((b) => (b.onclick = async () => { if (!(await AW.confirm('Remove this person?', 'Their salary stops counting in monthly costs. Past payments stay.', 'Remove'))) return; collect(); st.workers = st.workers.filter((w) => w.id !== b.dataset.rmw); save('Removed'); }));
    root.querySelectorAll('[data-rmm]').forEach((b) => (b.onclick = async () => { const i = Number(b.dataset.rmm); collect(); const m = st.machines[i]; const n = AW.services().filter((s) => s.machine === m).length; if (n && !(await AW.confirm('Remove this machine?', `${n} services use it. They will need no machine until you choose another.`, 'Remove'))) return; st.machines.splice(i, 1); st._keepMach = true; await save('Machine removed'); if (n) for (const s of AW.services().filter((x) => x.machine === m)) await AW.saveService(Object.assign({}, s, { machine: '' })); }));
    const am = root.querySelector('[data-addm]'); if (am) am.onclick = () => { const v = root.querySelector('[data-newm]').value.trim(); if (!v) return AW.toast('Type the machine name'); collect(); if (st.machines.some((m) => m.toLowerCase() === v.toLowerCase())) return AW.toast('That machine is already there'); st.machines.push(v); st._keepMach = true; save('Machine added'); };
  };
  /* after saving settings: services that used a renamed machine follow the new name */
  AW.afterSaveExtra = async (st) => { const ren = st._machRename || []; delete st._machRename; for (const [a, b] of ren) for (const s of AW.services().filter((x) => x.machine === a)) await AW.saveService(Object.assign({}, s, { machine: b })); };

  /* ---------- record / submit an expense ---------- */
  AW.expenseModal = (pre) => {
    pre = pre || {};
    const methods = AW.set().payMethods;
    AW.modal(AW.mhead(pre.title || 'Record an expense', AW.me.owner ? 'Saved straight away.' : `You can approve up to ${tzs(AW.expLimit())}${AW.can('expense_approve') ? '' : ' (managers only)'}. Bigger amounts wait for the owner.`) +
      `<div class="col" data-ef><div class="grid" style="grid-template-columns:1fr 1fr;gap:10px">${AW.field('Amount (TZS)', 'amount', pre.amount || '', 'type="number" min="1" inputmode="numeric"')}<label class="field"><span>Date</span><input class="in" type="date" name="date" value="${AW.today()}"></label></div>
        ${AW.field('What was it for?', 'note', pre.note || '', 'placeholder="e.g. Water bill, December"')}
        <div class="grid" style="grid-template-columns:1fr 1fr;gap:10px">${AW.select('Type', 'cat', AW.EXP_CATS, pre.cat || 'Other')}${AW.select('Paid with', 'method', methods, pre.method || methods[0])}</div>
        <label class="field"><span>Business</span><select class="in" name="side"><option value="both">Both (shared)</option><option value="workshop">Workshop</option><option value="shop">Parts shop</option></select></label></div>
      <div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn line" data-close>Cancel</button><button class="btn dark" data-es>Save</button></div>`, { bind: (m) => {
      m.querySelector('[data-es]').onclick = async () => {
        const o = AW.formData(m.querySelector('[data-ef]')); const a = Number(o.amount) || 0; if (a <= 0) return AW.toast('Enter the amount'); if (!String(o.note || '').trim()) return AW.toast('Say what it was for');
        const ok = AW.canApproveExp(a);
        const doc = Object.assign({ kind: 'out', amount: a, note: o.note.trim(), cat: o.cat, method: o.method, side: o.side, at: new Date(o.date + 'T12:00:00').getTime(), by: AW.me.id, byName: AW.me.name, status: ok ? 'Approved' : 'Pending' }, ok ? { approvedBy: AW.me.id, approvedByName: AW.me.name, approvedAt: Date.now() } : {}, pre.extra || {});
        await AW.put('money', doc);
        if (pre.after) await pre.after(doc);
        if (!ok) await AW.note('Expense', `${AW.me.name} asked to approve an expense: ${doc.note}, ${tzs(a)}`, '#/expenses');
        AW.closeModal(); AW.toast(ok ? 'Expense saved' : 'Sent for approval');
      };
    } });
  };

  /* ---------- saved (repeating) expenses ---------- */
  const QUICK = [['Water bill', 'Utilities (water, electricity, internet)', 'month'], ['Electricity (LUKU)', 'Utilities (water, electricity, internet)', 'month'], ['Internet', 'Utilities (water, electricity, internet)', 'month'], ['Rent', 'Rent and premises', 'month'], ['Staff lunch', 'Staff lunch and welfare', 'week'], ['Security', 'Rent and premises', 'month'], ['Tax', 'Tax and licences', 'year'], ['Business licence', 'Tax and licences', 'year']];
  const savedModal = (b, quick) => {
    const isNew = !b; b = b ? AW.clone(b) : { name: quick ? quick[0] : '', cat: quick ? quick[1] : 'Other', freq: quick ? quick[2] : 'month', amount: '', next: AW.today(), side: 'both' };
    AW.modal(AW.mhead(isNew ? 'Save an expense' : b.name, 'A cost that repeats. You set the amount and how often. The app reminds you when it is due.') +
      `<div class="col" data-bf>${AW.field('Name', 'name', b.name, 'placeholder="e.g. Water bill"')}<div class="grid" style="grid-template-columns:1fr 1fr;gap:10px">${AW.field('Amount (TZS)', 'amount', b.amount, 'type="number" min="1" inputmode="numeric"')}${AW.select('How often', 'freq', AW.FREQS, b.freq)}</div>
        <div class="grid" style="grid-template-columns:1fr 1fr;gap:10px"><label class="field"><span>Next due</span><input class="in" type="date" name="next" value="${esc(b.next)}"></label>${AW.select('Type', 'cat', AW.EXP_CATS, b.cat)}</div>
        <label class="field"><span>Business</span><select class="in" name="side">${[['both', 'Both (shared)'], ['workshop', 'Workshop'], ['shop', 'Parts shop']].map(([v, t]) => `<option value="${v}" ${b.side === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>
      <div class="row" style="justify-content:flex-end;margin-top:16px">${!isNew ? `<button class="btn ghost" style="margin-right:auto" data-bdel>${icon('trash', 15)} Delete</button>` : ''}<button class="btn line" data-close>Cancel</button><button class="btn dark" data-bs>Save</button></div>`, { bind: (m) => {
      m.querySelector('[data-bs]').onclick = async () => {
        const o = AW.formData(m.querySelector('[data-bf]')); if (!o.name.trim()) return AW.toast('Enter a name'); const a = Number(o.amount) || 0; if (a <= 0) return AW.toast('Enter the amount');
        const st = AW.clone(AW.set()); const list = st.savedExpenses || []; const rec = { id: b.id || AW.uid('se'), name: o.name.trim(), amount: a, freq: o.freq, next: o.next || AW.today(), cat: o.cat, side: o.side };
        st.savedExpenses = isNew ? list.concat(rec) : list.map((x) => (x.id === rec.id ? rec : x)); await AW.put('settings', st); AW.closeModal(); AW.toast('Saved');
      };
      const d = m.querySelector('[data-bdel]'); if (d) d.onclick = async () => { if (!(await AW.confirm('Delete this saved expense?', 'Past payments stay in the expenses list.', 'Delete'))) return; const st = AW.clone(AW.set()); st.savedExpenses = (st.savedExpenses || []).filter((x) => x.id !== b.id); await AW.put('settings', st); AW.closeModal(); AW.toast('Deleted'); };
    } });
  };
  const payBill = (b) => AW.expenseModal({ title: 'Pay: ' + b.name, amount: b.amount, note: `${b.name}, ${AW.fmtShort(new Date(b.next + 'T12:00:00').getTime())}`, cat: b.cat, extra: { savedId: b.id, side: b.side },
    after: async () => { const st = AW.clone(AW.set()); st.savedExpenses = (st.savedExpenses || []).map((x) => (x.id === b.id ? Object.assign({}, x, { next: addFreq(x.next, x.freq), lastPaid: Date.now() }) : x)); await AW.put('settings', st); } });
  const dueBadge = (next) => { const t = AW.today(); if (next < t) return '<span class="badge" style="background:var(--ink);color:var(--gold)">Overdue</span>'; const d = Math.round((new Date(next) - new Date(t)) / 86400000); return d <= 3 ? `<span class="badge gold">${d === 0 ? 'Due today' : 'Due in ' + d + ' day' + (d > 1 ? 's' : '')}</span>` : `<span class="badge">${AW.fmtShort(new Date(next + 'T12:00:00').getTime())}</span>`; };

  AW.page('expenses', {
    title: 'Expenses', icon: 'up', perm: ['expenses', 'expense_submit', 'expense_approve'],
    render: () => {
      const s = ui('ex', { p: 'month', f: 'All' }); const all = AW.can('expenses') || AW.can('expense_approve');
      const from = AW.periodStart(s.p), to = Date.now() + 1;
      const outs = AW.all('money').filter((m) => m.kind === 'out' && (all || m.by === AW.me.id)).sort(by('at', 'desc'));
      const inP = outs.filter((m) => AW.inRange(m.at, from, to) && AW.expCounts(m));
      const pend = outs.filter((m) => m.status === 'Pending');
      const bills = (AW.set().savedExpenses || []).slice().sort(by('next'));
      const fixed = sum(bills, (b) => AW.perMonth(b.amount, b.freq)) + AW.salaryTotal();
      const mk = monthKey(); const salPaid = AW.all('money').some((m) => m.salaryMonth === mk && m.status !== 'Rejected');
      const byCat = {}; inP.forEach((m) => { const c = m.cat || 'Other'; byCat[c] = (byCat[c] || 0) + m.amount; });
      let list = outs; if (s.f !== 'All') list = list.filter((m) => (m.status || 'Approved') === s.f);
      const lbl = AW.PERIODS.find((x) => x[0] === s.p)[1].toLowerCase();
      return AW.top('Expenses', 'Saved bills that repeat, salaries, and every cost paid. A manager approves up to the limit you set in Settings; bigger amounts come to you.', `${all && AW.can('expenses') ? `<button class="btn line" data-addb>${icon('plus', 16)} Save an expense</button>` : ''}<button class="btn gold" data-rec>${icon('plus', 16)} Record expense</button>`) +
        `<div class="row" style="margin-bottom:12px"><div class="seg">${AW.PERIODS.map(([k, t]) => `<button class="${s.p === k ? 'on' : ''}" data-p="${k}">${t}</button>`).join('')}</div></div>
        <div class="grid g3" style="margin-bottom:16px"><div class="card ink kpi"><div class="k">Spent ${esc(lbl)}</div><div class="v">${tzs(sum(inP, (m) => m.amount))}</div><div class="s">${inP.length} approved expense${inP.length === 1 ? '' : 's'}</div></div>
          <div class="card gold kpi"><div class="k">Fixed costs per month</div><div class="v">${tzs(fixed)}</div><div class="s">Saved expenses ${num(fixed - AW.salaryTotal())} · salaries ${num(AW.salaryTotal())}</div></div>
          <div class="card champ kpi"><div class="k">Waiting for approval</div><div class="v">${pend.length}</div><div class="s">${pend.length ? tzs(sum(pend, (m) => m.amount)) : 'Nothing waiting'}</div></div></div>
        ${all ? `<div class="grid" style="grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);align-items:start;margin-bottom:16px" data-exgrid>
          <div class="card"><h2>Saved expenses</h2>${bills.length ? `<div class="list">${bills.map((b) => `<div class="li"><div class="grow"><b>${esc(b.name)}</b><div class="tiny muted">${esc(AW.freqName(b.freq))} · ${esc(b.cat)}${b.freq !== 'month' ? ' · about ' + num(AW.perMonth(b.amount, b.freq)) + ' a month' : ''}</div></div><b class="num">${num(b.amount)}</b>${dueBadge(b.next)}<button class="btn line sm" data-pay="${b.id}">Pay</button><button class="btn ghost sm icon" data-eb="${b.id}" aria-label="Edit">${icon('edit', 14)}</button></div>`).join('')}</div>` : AW.empty('No saved expenses yet', 'Save bills that repeat, like water, rent or staff lunch.')}
            ${AW.can('expenses') ? `<div class="row wrap" style="gap:6px;margin-top:12px">${QUICK.filter((q) => !bills.some((b) => b.name === q[0])).map((q, i) => `<button class="chip" data-q="${QUICK.indexOf(q)}">${icon('plus', 12)} ${esc(q[0])}</button>`).join('')}</div>` : ''}</div>
          <div class="col" style="gap:16px"><div class="card cream"><div class="row"><h2 style="margin:0" class="grow">Salaries</h2><b class="num">${tzs(AW.salaryTotal())}</b></div><div class="tiny muted" style="margin:6px 0 10px">${AW.workers().length} people · per month · set in Settings</div>
            ${AW.workers().length ? `<div class="list">${AW.workers().map((w) => `<div class="row tiny" style="padding:4px 0"><span class="grow">${esc(w.name || 'No name')} · ${esc(w.type)}</span><span class="num">${num(w.salary)}</span></div>`).join('')}</div><div class="row" style="margin-top:12px">${salPaid ? `<span class="badge gold">${esc(monthName(mk))} paid</span>` : `<button class="btn dark sm" data-sal>${icon('money', 14)} Pay ${esc(monthName(mk))} salaries</button>`}</div>` : `<a class="btn line sm" href="#/settings">Add staff and salaries</a>`}</div>
            <div class="card"><h2>By type · ${esc(lbl)}</h2>${Object.keys(byCat).length ? AW.hbars(Object.entries(byCat).map(([label, v]) => ({ label, v })).sort(by('v', 'desc')), (v) => tzs(v)) : AW.empty('No expenses in this period')}</div></div></div>` : ''}
        <div class="card"><div class="row wrap" style="margin-bottom:10px"><h2 style="margin:0" class="grow">${all ? 'All expenses' : 'My expenses'}</h2><div class="seg">${['All', 'Pending', 'Approved', 'Rejected'].map((f) => `<button class="${s.f === f ? 'on' : ''}" data-f="${f}">${f}</button>`).join('')}</div></div>
          ${list.length ? `<div class="tw"><table class="t"><thead><tr><th>Date</th><th>For</th><th>Type</th><th>Paid with</th><th>By</th><th class="r">Amount</th><th>Status</th><th></th></tr></thead><tbody>${list.slice(0, 120).map((m) => { const stt = m.status || 'Approved'; const canA = stt === 'Pending' && AW.canApproveExp(m.amount); return `<tr><td class="tiny">${AW.fmtShort(m.at)}</td><td>${esc(m.note || 'Expense')}${m.reason ? `<div class="tiny" style="color:var(--bronze)">${esc(m.reason)}</div>` : ''}</td><td class="tiny">${esc(m.cat || 'Other')}</td><td class="tiny">${esc(m.method || '')}</td><td class="tiny">${esc(m.byName || AW.staffName(m.by) || '')}${m.approvedByName && m.approvedByName !== m.byName ? `<div class="muted">approved: ${esc(m.approvedByName)}</div>` : ''}</td><td class="r num"><b>${num(m.amount)}</b></td><td>${AW.statusBadge(stt)}</td><td style="white-space:nowrap">${canA ? `<button class="btn gold sm" data-ok="${m.id}">Approve</button> <button class="btn ghost sm" data-no="${m.id}">Reject</button>` : stt === 'Pending' && AW.can('expense_approve') ? '<span class="tiny muted">Needs owner</span>' : ''}${AW.me.owner && stt !== 'Pending' ? `<button class="btn ghost sm icon" data-rm="${m.id}" aria-label="Delete">${icon('trash', 14)}</button>` : ''}</td></tr>`; }).join('')}</tbody></table></div>` : AW.empty('No expenses here')}</div>`;
    },
    after: (root) => {
      const s = ui('ex');
      root.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => { s.p = b.dataset.p; AW.render(); }));
      root.querySelectorAll('[data-f]').forEach((b) => (b.onclick = () => { s.f = b.dataset.f; AW.render(); }));
      root.querySelector('[data-rec]').onclick = () => AW.expenseModal();
      const ab = root.querySelector('[data-addb]'); if (ab) ab.onclick = () => savedModal(null);
      root.querySelectorAll('[data-q]').forEach((b) => (b.onclick = () => savedModal(null, QUICK[Number(b.dataset.q)])));
      root.querySelectorAll('[data-eb]').forEach((b) => (b.onclick = () => savedModal((AW.set().savedExpenses || []).find((x) => x.id === b.dataset.eb))));
      root.querySelectorAll('[data-pay]').forEach((b) => (b.onclick = () => payBill((AW.set().savedExpenses || []).find((x) => x.id === b.dataset.pay))));
      const sl = root.querySelector('[data-sal]'); if (sl) sl.onclick = () => { const mk = monthKey(); AW.expenseModal({ title: 'Pay salaries', amount: AW.salaryTotal(), note: 'Salaries, ' + monthName(mk), cat: 'Salaries', extra: { salaryMonth: mk, salaries: AW.workers().map((w) => ({ name: w.name, type: w.type, salary: w.salary })) } }); };
      root.querySelectorAll('[data-ok]').forEach((b) => (b.onclick = async () => { const m = AW.clone(AW.get('money', b.dataset.ok)); if (!AW.canApproveExp(m.amount)) return AW.toast('Only the owner can approve this amount'); Object.assign(m, { status: 'Approved', approvedBy: AW.me.id, approvedByName: AW.me.name, approvedAt: Date.now() }); await AW.put('money', m); AW.audit('Approved expense', `${m.note} ${num(m.amount)}`); AW.toast('Approved'); }));
      root.querySelectorAll('[data-no]').forEach((b) => (b.onclick = () => { const m = AW.clone(AW.get('money', b.dataset.no)); AW.modal(AW.mhead('Reject this expense?', `${m.note} · ${tzs(m.amount)}`) + `<div class="col" data-rj>${AW.field('Reason (the person sees it)', 'why', '', 'placeholder="e.g. No receipt"')}</div><div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn line" data-close>Cancel</button><button class="btn dark" data-rjs>Reject</button></div>`, { bind: (md) => { md.querySelector('[data-rjs]').onclick = async () => { const why = AW.formData(md.querySelector('[data-rj]')).why.trim(); if (!why) return AW.toast('Give a reason'); Object.assign(m, { status: 'Rejected', reason: why, approvedBy: AW.me.id, approvedByName: AW.me.name, approvedAt: Date.now() }); await AW.put('money', m); AW.audit('Rejected expense', `${m.note} ${num(m.amount)}: ${why}`); AW.closeModal(); AW.toast('Rejected'); }; } }); }));
      root.querySelectorAll('[data-rm]').forEach((b) => (b.onclick = async () => { if (await AW.confirm('Delete this expense?', 'The balance changes.', 'Delete')) AW.del('money', b.dataset.rm); }));
      const g = root.querySelector('[data-exgrid]'); if (g && window.innerWidth < 900) g.style.gridTemplateColumns = '1fr';
    }
  });
})();
