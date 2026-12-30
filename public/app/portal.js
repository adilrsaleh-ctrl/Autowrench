/* AutoWrench customer side: customer portal (#/portal/<id>) and online booking (#/book). Dark glass, phone first. */
(function () {
  'use strict';
  const AW = window.AW, { esc, icon, num, sum, by } = AW;
  const SW = {
    'What does your car need?': 'Gari lako linahitaji nini?', 'Services': 'Huduma', 'Parts': 'Vipuri', 'Basket': 'Kikapu', 'Bookings': 'Miadi', 'Home': 'Nyumbani', 'My car': 'Gari langu', 'Bills': 'Bili',
    'In stock': 'Inapatikana', 'Not available': 'Haipatikani', 'Search services and parts': 'Tafuta huduma na vipuri', 'Search services': 'Tafuta huduma', 'Search part name or number': 'Tafuta jina au namba ya kipuri',
    'Add to basket': 'Weka kikapuni', 'In basket': 'Kikapuni', 'Book now': 'Weka miadi', 'Choose a day': 'Chagua siku', 'Free times': 'Muda ulio wazi', 'Total': 'Jumla', 'Your details': 'Taarifa zako', 'Full name': 'Jina kamili', 'Phone': 'Simu', 'Plate number': 'Namba ya gari',
    'Confirm booking': 'Thibitisha miadi', 'Booking sent': 'Ombi la miadi limetumwa', 'Approve': 'Kubali', 'Decline': 'Kataa', 'Time left': 'Muda uliobaki', 'Paid': 'Imelipwa', 'Due': 'Inadaiwa', 'Parts needed for your car': 'Vipuri vinavyohitajika kwa gari lako',
    'Choose your car': 'Chagua gari lako', 'Make': 'Aina', 'Model': 'Modeli', 'Engine and years': 'Injini na miaka', 'Not sure': 'Sina uhakika', 'Keep one for me': 'Niwekee kimoja', 'Tell me when it arrives': 'Nijulishe kikifika', 'Free': 'Bure',
    'Your car is being worked on': 'Gari lako linatengenezwa', 'Estimate': 'Makadirio', 'Inspection': 'Ukaguzi', 'History': 'Historia', 'Your basket is empty': 'Kikapu chako kiko tupu', 'Service price': 'Bei ya huduma', 'Parts price': 'Bei ya vipuri',
    'All': 'Zote', 'No car in the workshop right now': 'Hakuna gari lako karakana sasa hivi', 'Book a service': 'Weka miadi ya huduma', 'Waiting for your approval': 'Inasubiri idhini yako', 'Approved total': 'Jumla iliyokubaliwa', 'Back': 'Rudi',
    'Next': 'Endelea', 'Time': 'Muda', 'Not matched to your car yet': 'Bado haijalinganishwa na gari lako', 'Choose your car to see parts': 'Chagua gari lako kuona vipuri', 'We will call to confirm.': 'Tutakupigia kuthibitisha.', 'Your bookings': 'Miadi yako',
    'Requested': 'Imeombwa', 'Confirmed': 'Imethibitishwa', 'Remove': 'Ondoa', 'Popular': 'Maarufu', 'Hello': 'Habari', 'Notes from the workshop': 'Maelezo kutoka karakana', 'Photos': 'Picha', 'Pay with M-Pesa': 'Lipa kwa M-Pesa', 'Nothing yet': 'Bado hakuna',
    'Ask us': 'Tuulize', 'parts': 'vipuri', 'for your car': 'kwa gari lako', 'Part numbers': 'Namba za vipuri', 'Nothing found': 'Hakuna kilichopatikana', 'We will find it and call you.': 'Tutakitafuta na kukupigia.', 'Choose your car to see the part number': 'Chagua gari lako kuona namba ya kipuri',
    'Choose your car above to see the exact part numbers and prices.': 'Chagua gari lako juu kuona namba kamili za vipuri na bei.', 'We are still adding part numbers for this car. Pick any part and press Ask us, and we will find it for you.': 'Bado tunaongeza namba za vipuri vya gari hili. Chagua kipuri chochote ubonyeze Tuulize, tutakutafutia.',
    'Enter the last 4 digits of your phone number': 'Andika tarakimu 4 za mwisho za namba yako ya simu', 'Last 4 digits': 'Tarakimu 4 za mwisho', 'Open my portal': 'Fungua portal yangu', 'Website': 'Tovuti', 'Sign out': 'Toka', 'Those digits do not match. Try again.': 'Tarakimu hizo hazilingani. Jaribu tena.',
    'Too many tries. Wait 10 minutes and try again.': 'Umejaribu mara nyingi. Subiri dakika 10 ujaribu tena.', 'This keeps your car and bills private.': 'Hii inalinda taarifa za gari na bili zako.'
  };
  const ui = () => (AW.ui.portal = AW.ui.portal || { lang: 'en', tab: null, cat: 'All', q: '', pq: '', pg: '', svcId: '', svc: [], parts: [], step: 'basket', date: AW.today(), start: null, car: {}, carIdx: 0, mine: [] });
  const T = (s) => (ui().lang === 'sw' && SW[s]) || s;
  const P = (n) => (n ? 'TZS ' + num(n) : T('Free'));
  const avail = (p) => p && p.qty > 0 ? `<span class="pt-ok">✓ ${T('In stock')}</span>` : `<span class="pt-no">✕ ${T('Not available')}</span>`;

  /* injected styles (portal only) */
  const css = `
  .pt{min-height:100vh;color:#F4ECDA;font-family:Inter,sans-serif;background:radial-gradient(70% 40% at 90% -5%,rgba(233,185,58,.28),transparent 60%),radial-gradient(60% 40% at -10% 45%,rgba(200,150,58,.16),transparent 60%),radial-gradient(50% 30% at 100% 100%,rgba(246,201,69,.12),transparent 60%),#0E0C09;padding-bottom:120px}
  .pt-in{max-width:480px;margin:0 auto;padding:18px 16px 0}
  .pt-pin{width:190px;box-sizing:border-box;min-height:58px;border-radius:18px;border:1px solid rgba(255,240,200,.2);background:rgba(255,248,230,.06);color:#FFF8E6;text-align:center;font:700 26px Saira,Inter;letter-spacing:12px;outline:none}
  .pt-pin:focus{border-color:#E9B93A;box-shadow:0 0 0 3px rgba(233,185,58,.18)}
  .pt h1,.pt h2,.pt h3{font-family:Fraunces,Georgia,serif;font-weight:500;letter-spacing:-.4px;color:#FFF8E6}
  .pt-top{display:flex;align-items:center;gap:10px;margin-bottom:18px}
  .pt-top img{width:38px;height:38px;border-radius:50%;box-shadow:0 0 0 1.5px rgba(246,201,69,.5)}
  .pt-brand{font:italic 700 14px 'Chakra Petch';letter-spacing:.6px;color:#F6C945;line-height:1.1}
  .pt-brand span{display:block;font:500 10.5px Inter;color:#A99F88;font-style:normal;letter-spacing:.3px;max-width:190px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .pt-lang{margin-left:auto;display:flex;padding:3px;border-radius:999px;background:rgba(255,248,230,.07);border:1px solid rgba(255,240,200,.12)}
  .pt-lang button{all:unset;cursor:pointer;padding:5px 11px;border-radius:999px;font:700 11px Inter;color:#B9AE96}
  .pt-lang button.on{background:#F6C945;color:#15130F}
  .pt-g{background:linear-gradient(150deg,rgba(255,248,230,.10),rgba(255,248,230,.03));border:1px solid rgba(255,240,200,.13);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);border-radius:24px;padding:16px;box-shadow:inset 0 1px 0 rgba(255,255,255,.06),0 18px 40px rgba(0,0,0,.35)}
  .pt-g+.pt-g{margin-top:12px}
  .pt-gold{background:linear-gradient(135deg,#FFF1BE,#EFCB6B 45%,#C8963A);color:#15130F;border:0}
  .pt-gold h1,.pt-gold h2,.pt-gold h3{color:#15130F}
  .pt-cta{all:unset;box-sizing:border-box;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;min-height:50px;padding:0 22px;border-radius:999px;background:linear-gradient(135deg,#FFF1BE,#EFCB6B 45%,#C8963A);color:#15130F;font:700 14px Inter;box-shadow:0 10px 30px rgba(233,185,58,.35),inset 0 1px 0 rgba(255,255,255,.6);transition:transform .15s}
  .pt-cta:active{transform:scale(.97)} .pt-cta[disabled]{opacity:.4;pointer-events:none}
  .pt-cta.dk{background:rgba(255,248,230,.08);color:#F4ECDA;box-shadow:inset 0 0 0 1px rgba(255,240,200,.18)}
  .pt-sm{min-height:36px;padding:0 14px;font-size:12.5px}
  .pt-chip{all:unset;cursor:pointer;box-sizing:border-box;display:inline-flex;align-items:center;gap:6px;min-height:34px;padding:0 14px;border-radius:999px;font:600 12px Inter;color:#E9DFC6;background:rgba(255,248,230,.06);border:1px solid rgba(255,240,200,.12);white-space:nowrap}
  .pt-chip.on{background:#F6C945;color:#15130F;border-color:transparent}
  .pt-scroll{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;margin:0 -16px;padding:0 16px 2px}
  .pt-scroll::-webkit-scrollbar{display:none}
.pt-scroll{-webkit-mask-image:linear-gradient(90deg,#000 88%,transparent);mask-image:linear-gradient(90deg,#000 88%,transparent);padding-right:40px}
@media(min-width:600px){.pt-scroll{margin:0;padding:0 40px 2px 0}}
  .pt-search{position:relative;margin:14px 0}
  .pt-search input{width:100%;box-sizing:border-box;min-height:50px;border-radius:999px;border:1px solid rgba(255,240,200,.16);background:rgba(255,248,230,.06);color:#FFF8E6;padding:0 18px 0 46px;font:500 14px Inter;outline:none}
  .pt-search input::placeholder{color:#8C826D} .pt-search input:focus{border-color:#E9B93A;box-shadow:0 0 0 3px rgba(233,185,58,.18)}
  .pt-search svg{position:absolute;left:17px;top:50%;transform:translateY(-50%);color:#A99F88}
  .pt-row{display:flex;align-items:center;gap:12px;padding:12px 0;border-bottom:1px solid rgba(255,240,200,.08)}
  .pt-row:last-child{border-bottom:0}
  .pt-row b{font-weight:600;color:#FFF8E6}
  .pt-mut{color:#A99F88;font-size:12px}
  .pt-price{font:700 14px Saira;color:#F6C945;white-space:nowrap}
  .pt-ok{display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:999px;font:700 10.5px Inter;background:rgba(246,201,69,.16);color:#F6C945;white-space:nowrap}
  .pt-no{display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:999px;font:700 10.5px Inter;background:rgba(255,248,230,.06);color:#A99F88;white-space:nowrap}
  .pt-add{all:unset;cursor:pointer;width:36px;height:36px;border-radius:50%;display:grid;place-items:center;background:rgba(255,248,230,.08);color:#F6C945;border:1px solid rgba(255,240,200,.16);flex:none}
  .pt-add.on{background:#F6C945;color:#15130F}
  .pt-nav{position:fixed;left:50%;transform:translateX(-50%);bottom:16px;z-index:30;display:flex;gap:4px;padding:6px;border-radius:999px;background:rgba(21,19,15,.78);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);border:1px solid rgba(255,240,200,.14);box-shadow:0 20px 50px rgba(0,0,0,.5)}
  .pt-nav button{all:unset;cursor:pointer;height:46px;min-width:46px;border-radius:999px;display:flex;align-items:center;justify-content:center;gap:7px;color:#B9AE96;font:700 12px Inter;position:relative;transition:background .25s,padding .25s}
  .pt-nav button.on{background:linear-gradient(135deg,#FFF1BE,#EFCB6B 45%,#C8963A);color:#15130F;padding:0 16px}
  .pt-nav i{position:absolute;top:6px;right:6px;min-width:15px;height:15px;border-radius:999px;background:#F6C945;color:#15130F;font:800 9px/15px Inter;text-align:center;font-style:normal}
  .pt-nav button.on i{background:#15130F;color:#F6C945}
  .pt-ring{--p:0;width:132px;height:132px;border-radius:50%;background:conic-gradient(#F6C945 calc(var(--p)*1%),rgba(255,248,230,.1) 0);display:grid;place-items:center;flex:none}
  .pt-ring>div{width:108px;height:108px;border-radius:50%;background:#15130F;display:grid;place-items:center;text-align:center}
  .pt-ring b{font:700 28px Saira;color:#FFF8E6;display:block}
  .pt-steps{display:flex;gap:4px;margin-top:14px}
  .pt-steps span{flex:1;height:5px;border-radius:999px;background:rgba(255,248,230,.12)}
  .pt-steps span.on{background:#F6C945}
  .pt-svc{all:unset;box-sizing:border-box;cursor:pointer;display:flex;align-items:center;gap:12px;width:100%;padding:12px 0;border-bottom:1px solid rgba(255,240,200,.08)}
  .pt-ico{width:42px;height:42px;border-radius:14px;display:grid;place-items:center;background:rgba(246,201,69,.12);color:#F6C945;flex:none}
  .pt-ph{width:42px;height:42px;border-radius:12px;object-fit:cover;flex:none;background:rgba(255,248,230,.06)}
  .pt-field{display:flex;flex-direction:column;gap:6px;margin-bottom:12px}
  .pt-field .ph255 b{background:rgba(255,248,230,.1);color:#F6C945;border:1px solid rgba(255,240,200,.16);border-right:0;border-radius:14px 0 0 14px}
  .pt-field span{font:600 10.5px Inter;letter-spacing:1px;color:#A99F88;text-transform:uppercase}
  .pt-field input,.pt-field select{min-height:48px;border-radius:14px;border:1px solid rgba(255,240,200,.16);background:rgba(255,248,230,.06);color:#FFF8E6;padding:0 14px;font:500 14px Inter;outline:none}
  .pt-field select option{background:#15130F}
  .pt-time{all:unset;cursor:pointer;box-sizing:border-box;min-height:42px;border-radius:14px;display:grid;place-items:center;font:700 13px Saira;background:rgba(255,248,230,.06);border:1px solid rgba(255,240,200,.12);color:#F4ECDA}
  .pt-time.on{background:#F6C945;color:#15130F;border-color:transparent}
  .pt-day{all:unset;cursor:pointer;box-sizing:border-box;min-width:58px;padding:8px 0;border-radius:16px;text-align:center;background:rgba(255,248,230,.06);border:1px solid rgba(255,240,200,.12)}
  .pt-day b{display:block;font:700 18px Saira;color:#FFF8E6} .pt-day span{font:600 10.5px Inter;color:#A99F88}
  .pt-day.on{background:#F6C945;border-color:transparent} .pt-day.on b,.pt-day.on span{color:#15130F}
  .pt-back{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:4px;color:#CFC4A8;font:600 13px Inter;margin-bottom:10px}
  .pt-staff{position:fixed;top:12px;left:12px;z-index:40}
  .pt-photo{width:84px;height:84px;border-radius:14px;object-fit:cover;cursor:zoom-in}
  .pt-grp{appearance:none;-webkit-appearance:none;font:inherit;color:inherit;text-align:left;width:100%;box-sizing:border-box;cursor:pointer;display:flex;flex-direction:column;gap:6px;padding:14px;min-height:118px;border-radius:20px}
  .pt-g.pt-grp{margin:0}.pt-row .pt-chip{white-space:normal;max-width:132px;text-align:center;line-height:1.25;padding:6px 10px;justify-content:center}.pt-row b{overflow-wrap:break-word}.pt-field select{max-width:100%;min-width:0;text-overflow:ellipsis}
  .pt-grp b{color:#FFF8E6;font-weight:600;font-size:14px;line-height:1.2}.pt-grp:active{transform:scale(.98)}
  .pt-lbl{font:700 10.5px Inter;letter-spacing:1.4px;color:#A99F88;margin:20px 2px 8px;text-transform:uppercase}
  .pt .fade{animation:fade .35s ease both}
  @media (min-width:900px){.pt-in{padding-top:34px}}
  `;
  let injected = false; const inject = () => { if (injected) return; const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); injected = true; };
  AW.portalInject = () => { inject(); if (!document.getElementById('pt-extra')) { const x = document.createElement('style'); x.id = 'pt-extra'; x.textContent = '.pt-field{display:block;width:100%;box-sizing:border-box;margin-top:5px;min-height:48px;border-radius:14px;border:1px solid rgba(255,240,200,.16);background:rgba(255,248,230,.06);color:#FFF8E6;padding:0 14px;font:500 15px Inter;outline:none}.pt-field:focus{border-color:#E9B93A;box-shadow:0 0 0 3px rgba(233,185,58,.18)}.pt-lbl{font:700 11px Inter;letter-spacing:1.4px;color:#A99F88;margin:20px 4px 8px;text-transform:uppercase}'; document.head.appendChild(x); } };

  const custOf = (r) => { if (r.key !== 'portal') return null; const c = AW.get('customers', r.arg) || AW.all('customers').find((x) => x.code === r.arg); if (c || !AW.srv) return c; return helloOf(r.arg); };
  /* live version: before the check the server only says the first name */
  const hello = {};
  const helloOf = (ref) => { if (!(ref in hello)) { hello[ref] = undefined; AW.srv.hello(ref).then((j) => { hello[ref] = j && j.found ? { id: j.id, code: j.code, name: j.name, lang: j.lang, phone: '', cars: [], _stub: true } : null; AW.render(); }); } return hello[ref]; };
  const curCar = (r) => { const s = ui(); const c = custOf(r); if (c) return (c.cars || [])[s.carIdx] || {}; return s.car; };
  const SICON = { Maintenance: 'wrench', Brakes: 'disc', 'Tires & wheels': 'disc', Engine: 'bolt', Electrical: 'bolt', 'Suspension & steering': 'car', AC: 'clock', 'Transmission & clutch': 'gear', Exhaust: 'car', 'Body & paint': 'car', 'Wash & detailing': 'star', Inspection: 'ins' };
  const partFor = (vId, type) => { if (!vId) return null; const ps = AW.partsFor(vId, type).sort(by((p) => -(p.qty || 0))); return ps[0] || null; };

  /* ---------- views ---------- */
  function carPicker(r) {
    const s = ui(), c = custOf(r);
    if (c) return (c.cars || []).length > 1 ? `<div class="pt-scroll" style="margin-bottom:12px">${c.cars.map((x, i) => `<button class="pt-chip ${i === s.carIdx ? 'on' : ''}" data-ci="${i}">${icon('car', 13)} ${esc(x.plate)} · ${esc(x.model || '')}</button>`).join('')}</div>` : '';
    const car = s.car, models = car.make ? AW.models(car.make) : [], vs = car.make && car.model ? AW.variants().filter((v) => v.make === car.make && v.model === car.model) : [];
    return `<div class="pt-g" style="padding:14px"><div class="pt-mut" style="font-weight:700;letter-spacing:1.2px;margin-bottom:10px">${T('Choose your car').toUpperCase()}</div><div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px"><div class="pt-field" style="margin:0;min-width:0"><select data-pmake><option value="">${T('Make')}</option>${AW.makes().map((m) => `<option ${m === car.make ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></div><div class="pt-field" style="margin:0;min-width:0"><select data-pmodel ${car.make ? '' : 'disabled'}><option value="">${T('Model')}</option>${models.map((m) => `<option ${m === car.model ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></div></div>${vs.length ? `<div class="pt-field" style="margin:8px 0 0"><select data-pvar><option value="">${T('Engine and years')}: ${T('Not sure')}</option>${vs.map((v) => `<option value="${v.id}" ${v.id === car.variantId ? 'selected' : ''}>${esc(AW.vj(String(v.chassis).split(' / ')[0], v.engine, v.years))}</option>`).join('')}</select></div>` : ''}</div>`;
  }
  function serviceList(r, limit) {
    const s = ui(); let list = AW.services().filter((x) => x.online !== false); const cats = [...new Set(list.map((x) => x.cat))];
    const q = s.q.trim().toLowerCase(); if (q) list = list.filter((x) => (x.name + ' ' + x.cat).toLowerCase().includes(q)); if (s.cat !== 'All') list = list.filter((x) => x.cat === s.cat);
    const groups = (s.cat === 'All' ? cats : [s.cat]).map((c) => [c, list.filter((x) => x.cat === c)]).filter((g) => g[1].length);
    return `<div class="pt-scroll" style="margin-bottom:6px">${['All'].concat(cats).map((c) => `<button class="pt-chip ${s.cat === c ? 'on' : ''}" data-cat="${esc(c)}">${esc(c === 'All' ? T('All') : c)}</button>`).join('')}</div>` +
      (groups.length ? groups.slice(0, limit || 99).map(([c, xs]) => `<div class="pt-lbl">${esc(c)}</div><div class="pt-g" style="padding:4px 14px">${xs.map((x) => `<button class="pt-svc" data-svc="${x.id}"><span class="pt-ico">${icon(SICON[x.cat] || 'wrench', 18)}</span><span style="flex:1;min-width:0"><b style="display:block;color:#FFF8E6;font-weight:600">${esc(x.name)}</b><span class="pt-mut">${AW.fmtMin(x.minutes).replace('min', ui().lang === 'sw' ? 'dk' : 'min')}${(x.parts || []).length ? ' · ' + x.parts.length + ' ' + (x.parts.length === 1 && ui().lang !== 'sw' ? 'part' : T('Parts').toLowerCase()) : ''}</span></span><span class="pt-price">${P(x.price)}</span></button>`).join('')}</div>`).join('') : `<div class="pt-g pt-mut" style="margin-top:12px">${T('Nothing yet')}</div>`);
  }
  function serviceDetail(r) {
    const s = ui(), x = AW.service(s.svcId); if (!x) { s.svcId = ''; return ''; }
    const car = curCar(r); const vId = car.variantId; const inB = s.svc.includes(x.id);
    const rows = (x.parts || []).map((t) => ({ t, p: partFor(vId, t) }));
    const partsTotal = sum(rows, (o) => (o.p && o.p.qty > 0 ? AW.workshopPartPrice(o.p) || 0 : 0));
    return `<button class="pt-back" data-sback>${icon('back', 16)} ${T('Back')}</button><div class="pt-g pt-gold"><div class="pt-mut" style="color:#5C4A24;font-weight:700;letter-spacing:1px">${esc(x.cat.toUpperCase())}</div><h2 style="font-size:26px;margin:6px 0 10px">${esc(x.name)}</h2><div style="display:flex;gap:18px"><div><div style="font-size:11px;opacity:.7">${T('Service price')}</div><b style="font:700 20px Saira">${P(x.price)}</b></div><div><div style="font-size:11px;opacity:.7">${T('Time')}</div><b style="font:700 20px Saira">${AW.fmtMin(x.minutes)}</b></div></div></div>
      ${rows.length ? `<div class="pt-lbl">${T('Parts needed for your car')}</div><div class="pt-g" style="padding:4px 14px">${!vId ? `<div class="pt-row pt-mut">${T('Choose your car to see parts')}</div>` : ''}${rows.map((o) => `<div class="pt-row">${o.p && o.p.photo ? `<img class="pt-ph" src="${o.p.photo}" alt="">` : `<span class="pt-ico">${icon('box', 17)}</span>`}<div style="flex:1;min-width:0"><b>${esc(o.t)}</b><div class="pt-mut">${o.p ? esc(o.p.number) : vId ? T('Not matched to your car yet') : ''}</div></div><div style="text-align:right">${o.p ? `<div class="pt-price" style="margin-bottom:4px">${AW.workshopPartPrice(o.p) ? 'TZS ' + num(AW.workshopPartPrice(o.p)) : ''}</div>${avail(o.p)}` : vId ? `<span class="pt-no">✕ ${T('Not available')}</span>` : ''}</div></div>`).join('')}</div>` : ''}
      <div class="pt-g" style="margin-top:12px;display:flex;align-items:center;gap:12px"><div style="flex:1"><div class="pt-mut">${T('Total')}</div><b style="font:700 22px Saira;color:#FFF8E6">TZS ${num((x.price || 0) + partsTotal)}</b>${partsTotal ? `<div class="pt-mut">${T('Service price')} ${num(x.price)} + ${T('Parts price')} ${num(partsTotal)}</div>` : ''}</div><button class="pt-cta" data-addsvc="${x.id}">${inB ? icon('check', 16) + ' ' + T('In basket') : icon('plus', 16) + ' ' + T('Add to basket')}</button></div>`;
  }
  function partsView(r) {
    const s = ui(), car = curCar(r), vId = car.variantId; const q = s.pq.trim().toLowerCase(); const qs = AW.slug(q);
    const types = AW.allTypes(); const groups = [...new Set(types.map((x) => x.g))];
    if (s.pg && !groups.includes(s.pg)) s.pg = '';
    const matched = vId ? AW.partsFor(vId) : []; const byType = {}; matched.forEach((p) => (byType[p.type] = byType[p.type] || []).push(p));
    const partRow = (p, showType) => { const inB = s.parts.includes(p.id); const pr = AW.workshopPartPrice(p); return `<div class="pt-row">${p.photo ? `<img class="pt-ph" src="${p.photo}" alt="">` : `<span class="pt-ico">${icon('box', 17)}</span>`}<div style="flex:1;min-width:0"><b style="display:block">${esc(showType ? p.type : p.type)}</b><div class="pt-mut">${esc(p.number)}${p.brand ? ' · ' + esc(p.brand) : ''}</div>${p.desc ? `<div class="pt-mut" style="color:#CFC4A8">${esc(p.desc)}</div>` : ''}<div style="margin-top:5px">${avail(p)}</div></div><div style="text-align:right;display:flex;flex-direction:column;align-items:flex-end;gap:6px"><span class="pt-price">${pr ? 'TZS ' + num(pr) : ''}</span>${p.qty > 0 && pr ? `<button class="pt-add ${inB ? 'on' : ''}" data-addp="${p.id}" aria-label="${T('Keep one for me')}" title="${T('Keep one for me')}">${icon(inB ? 'check' : 'plus', 16)}</button>` : `<button class="pt-chip" style="min-height:30px;font-size:11px" data-notify="${p.id}">${icon('bell', 12)} ${T('Tell me when it arrives')}</button>`}</div></div>`; };
    const typeRows = (x) => { const ps = byType[x.t] || []; if (ps.length) return ps.sort(by((p) => -(p.qty || 0))).map((p) => partRow(p)).join('');
      return `<div class="pt-row"><span class="pt-ico" style="opacity:.75">${icon('box', 17)}</span><div style="flex:1;min-width:0"><b style="display:block">${esc(x.t)}</b><div class="pt-mut">${vId ? T('Not matched to your car yet') : T('Choose your car to see the part number')}</div></div><button class="pt-chip" style="min-height:32px;font-size:11.5px" data-askt="${esc(x.t)}">${icon('send', 12)} ${T('Ask us')}</button></div>`; };
    const head = `${AW.searchBoxPt('ppq', T('Search part name or number'), s.pq)}<div class="pt-scroll" style="margin-bottom:10px"><button class="pt-chip ${!s.pg ? 'on' : ''}" data-pg="">${T('All')}</button>${groups.map((g) => `<button class="pt-chip ${s.pg === g ? 'on' : ''}" data-pg="${esc(g)}">${esc(g)}</button>`).join('')}</div>`;
    const tip = !vId ? `<div class="pt-g pt-mut" style="padding:12px 14px;margin-bottom:12px;display:flex;gap:10px;align-items:center">${icon('car', 18)}<span>${T('Choose your car above to see the exact part numbers and prices.')}</span></div>`
      : !matched.length ? `<div class="pt-g pt-mut" style="padding:12px 14px;margin-bottom:12px">${T('We are still adding part numbers for this car. Pick any part and press Ask us, and we will find it for you.')}</div>` : '';
    if (!q && !s.pg) {
      return head + tip + `<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">${groups.map((g) => { const n = types.filter((x) => x.g === g).length; const m = matched.filter((p) => (p.group || '') === g).length; return `<button class="pt-g pt-grp" data-pg="${esc(g)}"><span class="pt-ico" style="width:38px;height:38px;border-radius:12px">${icon('box', 17)}</span><b>${esc(g)}</b><span class="pt-mut">${n} ${T('parts')}${vId && m ? ` · <span style="color:#F6C945">${m} ${T('for your car')}</span>` : ''}</span></button>`; }).join('')}</div>`;
    }
    const numHits = qs.length >= 3 ? AW.parts().filter((p) => AW.slug(p.number).includes(qs) || (p.other && AW.slug(p.other).includes(qs))).slice(0, 20) : [];
    const tl = types.filter((x) => (!s.pg || x.g === s.pg) && (!q || (x.t + ' ' + x.s + ' ' + x.g).toLowerCase().includes(q)));
    const subs = []; tl.forEach((x) => { const k = (s.pg ? '' : x.g + ' · ') + x.s; let o = subs.find((y) => y[0] === k); if (!o) subs.push((o = [k, []])); o[1].push(x); });
    const body = (numHits.length ? `<div class="pt-lbl">${T('Part numbers')}</div><div class="pt-g" style="padding:4px 14px">${numHits.map((p) => partRow(p, true)).join('')}</div>` : '') +
      subs.map(([k, xs]) => `<div class="pt-lbl">${esc(k)}</div><div class="pt-g" style="padding:4px 14px">${xs.map(typeRows).join('')}</div>`).join('');
    return head + tip + (body || `<div class="pt-g pt-mut">${T('Nothing found')}: “${esc(s.pq)}”</div>`);
  }
  AW.searchBoxPt = (id, ph, v) => `<label class="pt-search">${icon('search', 18)}<input id="${id}" placeholder="${esc(ph)}" value="${esc(v || '')}" autocomplete="off"></label>`;
  function basketView(r) {
    const s = ui(), c = custOf(r), car = curCar(r);
    const svcs = s.svc.map(AW.service).filter(Boolean), parts = s.parts.map(AW.part).filter(Boolean);
    const total = sum(svcs, (x) => x.price) + sum(parts, (p) => AW.workshopPartPrice(p));
    if (!svcs.length && !parts.length) return `<div class="pt-g" style="text-align:center;padding:30px"><div class="pt-ico" style="margin:0 auto 10px;width:56px;height:56px">${icon('cart', 24)}</div><h3 style="font-size:20px">${T('Your basket is empty')}</h3><button class="pt-cta" style="margin:16px auto 0;display:inline-flex" data-tab="svc">${T('Services')}</button></div>`;
    if (s.step === 'basket') return `<h2 style="font-size:24px;margin:0 0 12px">${T('Basket')}</h2><div class="pt-g" style="padding:4px 14px">${svcs.map((x) => `<div class="pt-row"><span class="pt-ico">${icon('wrench', 17)}</span><div style="flex:1"><b>${esc(x.name)}</b><div class="pt-mut">${AW.fmtMin(x.minutes)}</div></div><span class="pt-price">${P(x.price)}</span><button class="pt-add" data-rms="${x.id}" aria-label="${T('Remove')}">${icon('x', 14)}</button></div>`).join('')}${parts.map((p) => `<div class="pt-row"><span class="pt-ico">${icon('box', 17)}</span><div style="flex:1"><b>${esc(p.type)}</b><div class="pt-mut">${esc(p.number)}</div></div><span class="pt-price">TZS ${num(AW.workshopPartPrice(p))}</span><button class="pt-add" data-rmp="${p.id}" aria-label="${T('Remove')}">${icon('x', 14)}</button></div>`).join('')}</div>
      <div class="pt-g" style="margin-top:12px"><div style="display:flex"><span class="pt-mut" style="flex:1">${T('Service price')}</span><span>TZS ${num(sum(svcs, (x) => x.price))}</span></div><div style="display:flex;margin-top:4px"><span class="pt-mut" style="flex:1">${T('Parts price')}</span><span>TZS ${num(sum(parts, (p) => AW.workshopPartPrice(p)))}</span></div><div style="display:flex;margin-top:10px;align-items:baseline"><b style="flex:1;color:#FFF8E6">${T('Total')}</b><b style="font:700 24px Saira;color:#F6C945">TZS ${num(total)}</b></div></div>
      <button class="pt-cta" style="width:100%;margin-top:14px" data-step="time">${T('Choose a day')} ${icon('next', 16)}</button>`;
    if (s.step === 'time') {
      const days = []; for (let i = 0; i < 10; i++) days.push(AW.dayKey(AW.addDays(new Date(), i)));
      const slots = AW.freeSlots(s.date, s.svc); if (s.start == null || !slots.includes(s.start)) s.start = slots[0] != null ? slots[0] : null;
      return `<button class="pt-back" data-step="basket">${icon('back', 16)} ${T('Back')}</button><h2 style="font-size:24px;margin:0 0 12px">${T('Choose a day')}</h2><div class="pt-scroll">${days.map((d) => { const x = new Date(d + 'T00:00:00'); return `<button class="pt-day ${d === s.date ? 'on' : ''}" data-day="${d}"><span>${x.toLocaleDateString(ui().lang === 'sw' ? 'sw-TZ' : 'en-GB', { weekday: 'short' })}</span><b>${x.getDate()}</b></button>`; }).join('')}</div>
        <div class="pt-lbl">${T('Free times')}</div>${slots.length ? `<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px">${slots.map((h) => `<button class="pt-time ${h === s.start ? 'on' : ''}" data-start="${h}">${AW.hhmm(h)}</button>`).join('')}</div>` : `<div class="pt-g pt-mut">${T('Nothing yet')}</div>`}
        <button class="pt-cta" style="width:100%;margin-top:18px" data-step="${c ? 'confirm' : 'details'}" ${s.start == null ? 'disabled' : ''}>${T('Next')} ${icon('next', 16)}</button>`;
    }
    if (s.step === 'details') {
      const d = s.details || {};
      return `<button class="pt-back" data-step="time">${icon('back', 16)} ${T('Back')}</button><h2 style="font-size:24px;margin:0 0 12px">${T('Your details')}</h2><div class="pt-g" data-det><label class="pt-field"><span>${T('Full name')}</span><input name="name" value="${esc(d.name || '')}"></label>${AW.phoneField(T('Phone'), 'phone', d.phone || '', 'pt-field')}<label class="pt-field"><span>${T('Plate number')}</span><input name="plate" style="text-transform:uppercase" placeholder="T 123 ABC" value="${esc(d.plate || '')}"></label><div class="pt-mut">${car.make ? esc([car.make, car.model].join(' ')) + (car.variantId ? ' · ' + esc(AW.vlabel(AW.variant(car.variantId))) : '') : T('Choose your car')}</div></div><button class="pt-cta" style="width:100%;margin-top:14px" data-step="confirm">${T('Next')} ${icon('next', 16)}</button>`;
    }
    if (s.step === 'confirm') {
      return `<button class="pt-back" data-step="${c ? 'time' : 'details'}">${icon('back', 16)} ${T('Back')}</button><h2 style="font-size:24px;margin:0 0 12px">${T('Confirm booking')}</h2><div class="pt-g pt-gold"><div style="font:700 22px Saira">${new Date(s.date + 'T00:00:00').toLocaleDateString(ui().lang === 'sw' ? 'sw-TZ' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' })} · ${AW.hhmm(s.start)}</div><div style="margin-top:6px;font-size:13px">${esc(svcs.map((x) => x.name).concat(parts.map((p) => p.type)).join(', '))}</div><div style="margin-top:10px;font:700 18px Saira">TZS ${num(total)}</div></div><p class="pt-mut" style="margin:12px 4px">${T('We will call to confirm.')}</p><button class="pt-cta" style="width:100%" data-confirm>${icon('check', 16)} ${T('Confirm booking')}</button>`;
    }
    return '';
  }
  function myCar(r) {
    const c = custOf(r), s = ui(); const car = curCar(r);
    const j = AW.all('jobs').filter((x) => x.custId === c.id && x.status !== 'Released' && (!car.plate || AW.slug(x.plate) === AW.slug(car.plate))).sort(by('createdAt', 'desc'))[0];
    let h = carPicker(r);
    if (!j) {
      const next = AW.all('bookings').filter((b) => b.custId === c.id && b.date >= AW.today() && b.status !== 'Cancelled').sort(by('date'))[0];
      return h + `<div class="pt-g" style="text-align:center;padding:26px"><div class="pt-ico" style="margin:0 auto 10px;width:56px;height:56px">${icon('car', 24)}</div><h3 style="font-size:20px;margin-bottom:4px">${esc(car.plate || '')} ${esc(car.model || '')}</h3><div class="pt-mut">${T('No car in the workshop right now')}</div>${next ? `<div class="pt-g" style="margin-top:14px;text-align:left"><div class="pt-mut">${T('Your bookings')}</div><b style="color:#FFF8E6">${AW.fmtDate(next.date)} · ${AW.hhmm(next.start)}</b><div class="pt-mut">${esc((next.svcIds || []).map((id) => (AW.service(id) || {}).name).join(', '))} · ${T(next.status)}</div></div>` : ''}<button class="pt-cta" style="margin:16px auto 0;display:inline-flex" data-tab="svc">${T('Book a service')}</button></div>`;
    }
    const p = AW.jobProgress(j); const idx = AW.JOB_STEPS.indexOf(j.status); const ins = j.inspection || {}; const waiting = (j.lines || []).filter((l) => l.approved == null);
    h += `<div class="pt-g"><div style="display:flex;align-items:center;gap:16px"><div class="pt-ring" data-pct="${j.id}" data-ring="1" style="--p:${p.pct}"><div><div><b data-pct="${j.id}">${p.pct}%</b><span class="pt-mut">${esc(j.status)}</span></div></div></div><div style="flex:1;min-width:0"><div class="pt-mut">${T('Time left')}</div><div style="font:700 30px Saira;color:#F6C945" ${j.timer && j.timer.run ? `data-left="${j.id}"` : ''}>${AW.clock(p.left / 1000)}</div><div class="pt-mut">${esc(j.plate)} · ${esc(j.vehicle)}</div><div class="pt-mut">${j.timer && j.timer.run ? T('Your car is being worked on') : esc(j.status)}</div></div></div><div class="pt-steps">${AW.JOB_STEPS.slice(0, 8).map((x, i) => `<span class="${i <= idx ? 'on' : ''}"></span>`).join('')}</div></div>`;
    if ((j.lines || []).length) {
      const tot = AW.jobTotal(j);
      h += `<div class="pt-lbl">${T('Estimate')}${waiting.length ? ' · ' + T('Waiting for your approval') : ''}</div><div class="pt-g" style="padding:4px 14px">${j.lines.map((l, i) => `<div class="pt-row" style="${l.approved === false ? 'opacity:.45' : ''}"><div style="flex:1;min-width:0"><b>${esc(l.name)}</b><div class="pt-mut">${l.qty > 1 ? l.qty + ' × ' : ''}${P(l.price)}</div></div>${l.approved == null ? `<button class="pt-chip on" data-ap="${i}">${T('Approve')}</button><button class="pt-chip" data-de="${i}">${T('Decline')}</button>` : l.approved ? `<span class="pt-ok">✓ ${T('Approve')}</span>` : `<button class="pt-chip" data-ap="${i}">${T('Approve')}</button>`}</div>`).join('')}<div class="pt-row"><b style="flex:1">${T('Approved total')}</b><span class="pt-price" style="font-size:18px">TZS ${num(tot)}</span></div></div>`;
    }
    const items = AW.INSPECT.map((k) => [k, AW.insVal(ins.items, k)]).filter((x) => x[1]);
    if (items.length || (ins.photos || []).length || ins.notes) {
      h += `<div class="pt-lbl">${T('Inspection')}</div><div class="pt-g">${items.map(([k, v]) => `<div style="display:flex;padding:5px 0;font-size:13px"><span style="flex:1">${esc(k)}</span><span class="${v === 'OK' ? 'pt-ok' : 'pt-no'}" style="${v === 'Urgent' ? 'color:#F6C945;background:rgba(200,150,58,.25)' : ''}">${esc(v)}</span></div>`).join('')}${ins.notes ? `<div class="pt-mut" style="margin-top:10px"><b style="color:#E9DFC6">${T('Notes from the workshop')}:</b> ${esc(ins.notes)}</div>` : ''}${(ins.photos || []).length ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">${ins.photos.map((ph, i) => `<img class="pt-photo" src="${ph}" alt="${T('Photos')} ${i + 1}" data-pview="${i}">`).join('')}</div>` : ''}</div>`;
    }
    s._job = j.id; return h;
  }
  function billsView(r) {
    const c = custOf(r); const inv = AW.all('invoices').filter((i) => i.custId === c.id).sort(by('at', 'desc'));
    const bks = AW.all('bookings').filter((b) => b.custId === c.id).sort(by('date', 'desc')).slice(0, 6);
    return `<h2 style="font-size:24px;margin:0 0 12px">${T('Bills')}</h2>${inv.length ? inv.map((i) => { const due = AW.invDue(i); return `<div class="pt-g" style="padding:14px"><div style="display:flex;align-items:center;gap:10px"><div style="flex:1"><b style="color:#FFF8E6">${esc(i.no)}</b><div class="pt-mut">${AW.fmtDate(i.at)} · ${esc(i.plate || (i.kind === 'parts' ? T('Parts') : ''))}</div></div><div style="text-align:right"><div class="pt-price">TZS ${num(i.total)}</div>${due > 0 ? `<span class="pt-no" style="color:#F6C945">${T('Due')} ${num(due)}</span>` : `<span class="pt-ok">✓ ${T('Paid')}</span>`}</div></div><div class="pt-mut" style="margin-top:8px">${esc(i.lines.map((l) => l.name).join(', '))}</div>${due > 0 ? `<div class="pt-mut" style="margin-top:10px">${T('Pay with M-Pesa')}: ${esc(AW.set().bizName)} · ${T('Total')} TZS ${num(due)} · ref ${esc(i.no)}</div>` : ''}</div>`; }).join('') : `<div class="pt-g pt-mut">${T('Nothing yet')}</div>`}
      <div class="pt-lbl">${T('History')}</div><div class="pt-g" style="padding:4px 14px">${bks.map((b) => `<div class="pt-row"><div style="flex:1"><b>${AW.fmtDate(b.date)} · ${AW.hhmm(b.start)}</b><div class="pt-mut">${esc((b.svcIds || []).map((id) => (AW.service(id) || {}).name).join(', '))}</div></div><span class="pt-no">${T(b.status) || esc(b.status)}</span></div>`).join('') || `<div class="pt-row pt-mut">${T('Nothing yet')}</div>`}</div>`;
  }
  function myBookings() {
    const s = ui(); const list = s.mine.map((id) => AW.get('bookings', id)).filter(Boolean);
    return `<h2 style="font-size:24px;margin:0 0 12px">${T('Your bookings')}</h2>${list.length ? list.map((b) => `<div class="pt-g" style="padding:14px"><div style="display:flex"><b style="flex:1;color:#FFF8E6">${AW.fmtDate(b.date)} · ${AW.hhmm(b.start)}</b><span class="${b.status === 'Confirmed' ? 'pt-ok' : 'pt-no'}">${T(b.status)}</span></div><div class="pt-mut" style="margin-top:6px">${esc(b.plate)} · ${esc((b.svcIds || []).map((id) => (AW.service(id) || {}).name).join(', '))}</div></div>`).join('') : `<div class="pt-g pt-mut">${T('Nothing yet')}</div>`}`;
  }

  /* ---------- page ---------- */
  AW.portalView = (r) => {
    inject(); const s = ui(), c = custOf(r), st = AW.set();
    const mode = r.key + '/' + r.arg; if (s.mode !== mode) { Object.assign(s, { mode, tab: null, svcId: '', svc: [], parts: [], step: 'basket', car: {}, carIdx: 0, q: '', pq: '', pg: '', cat: 'All' }); }
    if (r.key === 'portal' && c === undefined && AW.srv) return `<div class="pt"><div class="pt-in"><div class="pt-g" style="margin-top:40px;text-align:center" class="pt-mut">…</div></div></div>`;
    if (r.key === 'portal' && !c) return `<div class="pt"><div class="pt-in"><div class="pt-g" style="margin-top:40px">This portal link is not valid.</div></div></div>`;
    if (r.key === 'portal' && (AW.srv ? (c._stub || (!AW.me && AW.srv.cust !== c.id)) : !(s.ok || {})[c.id])) return gateView(c);
    const tabs = c ? [['car', 'My car', 'car'], ['hist', 'History', 'clock'], ['svc', 'Services', 'wrench'], ['parts', 'Parts', 'box'], ['basket', 'Basket', 'cart'], ['bills', 'Bills', 'inv']] : [['home', 'Home', 'dash'], ['svc', 'Services', 'wrench'], ['parts', 'Parts', 'box'], ['basket', 'Basket', 'cart'], ['mine', 'Bookings', 'cal']];
    if (!s.tab || !tabs.some((t) => t[0] === s.tab)) s.tab = tabs[0][0];
    const n = s.svc.length + s.parts.length;
    let body = '';
    if (s.tab === 'home') body = `<h1 style="font-size:38px;line-height:1.05;margin:4px 0 6px">${T('What does your car need?')}</h1><div class="pt-mut" style="margin-bottom:16px">${esc(st.bizName)} · ${st.openFrom}:00 – ${st.openTo}:00</div>${carPicker(r)}${AW.searchBoxPt('pq', T('Search services and parts'), s.q)}${s.svcId ? serviceDetail(r) : serviceList(r)}`;
    if (s.tab === 'car') body = `<h1 style="font-size:30px;margin:0 0 14px">${T('Hello')}, ${esc(c.name.split(' ')[0])}</h1>${myCar(r)}`;
    if (s.tab === 'svc') body = `<h2 style="font-size:26px;margin:0 0 10px">${T('Services')}</h2>${c ? carPicker(r) : ''}${s.svcId ? serviceDetail(r) : AW.searchBoxPt('pq', T('Search services'), s.q) + serviceList(r)}`;
    if (s.tab === 'parts') body = `<h2 style="font-size:26px;margin:0 0 10px">${T('Parts')}</h2>${carPicker(r)}${partsView(r)}`;
    if (s.tab === 'basket') body = basketView(r);
    if (s.tab === 'bills') body = billsView(r);
    if (s.tab === 'hist' && AW.svcHistoryView) body = AW.svcHistoryView(c, s, T);
    if (s.tab === 'mine') body = myBookings();
    return `<div class="pt"><div class="pt-in fade">${AW.staffBar() ? `<a class="pt-cta dk pt-sm" style="display:inline-flex;margin-bottom:14px" href="${AW.srv ? '#/customers' : '#/customerside'}">${icon('back', 14)} Back to AutoWrench (staff view)</a>` : ''}${AW.srv && !AW.staffBar() ? `<div style="display:flex;justify-content:space-between;gap:10px;margin-bottom:12px"><a class="pt-cta dk pt-sm" style="display:inline-flex" href="/">${icon('back', 14)} ${T('Website')}</a>${c && AW.srv.cust === c.id ? `<button class="pt-cta dk pt-sm" data-ptout>${T('Sign out')}</button>` : ''}</div>` : ''}<div class="pt-top"><img src="logo.png" alt=""><div class="pt-brand">AUTOWRENCH<span>${c ? esc(c.name) : 'Service and spare parts'}</span></div><div class="pt-lang"><button class="${s.lang === 'en' ? 'on' : ''}" data-lang="en">EN</button><button class="${s.lang === 'sw' ? 'on' : ''}" data-lang="sw">SW</button></div></div>${body}</div>
      <nav class="pt-nav">${tabs.map(([k, t, ic]) => `<button class="${s.tab === k ? 'on' : ''}" data-tab="${k}" aria-label="${T(t)}">${icon(ic, 19)}${s.tab === k ? `<span>${T(t)}</span>` : ''}${k === 'basket' && n ? `<i>${n}</i>` : ''}</button>`).join('')}</nav></div>`;
  };
  /* portal check: last 4 digits of the customer's phone before the portal opens */
  const gateView = (c) => {
    const s = ui(); const locked = s.lockUntil && Date.now() < s.lockUntil;
    return `<div class="pt"><div class="pt-in fade">${AW.staffBar() ? `<a class="pt-cta dk pt-sm" style="display:inline-flex;margin-bottom:14px" href="${AW.srv ? '#/customers' : '#/customerside'}">${icon('back', 14)} Back to AutoWrench (staff view)</a>` : ''}<div class="pt-top"><img src="logo.png" alt=""><div class="pt-brand">AUTOWRENCH<span>Service and spare parts</span></div><div class="pt-lang"><button class="${s.lang === 'en' ? 'on' : ''}" data-lang="en">EN</button><button class="${s.lang === 'sw' ? 'on' : ''}" data-lang="sw">SW</button></div></div>
      <div class="pt-g" style="margin-top:30px;text-align:center;padding:26px 20px"><div style="width:54px;height:54px;border-radius:50%;margin:0 auto 12px;display:grid;place-items:center;background:rgba(246,201,69,.16);color:#F6C945">${icon('lock', 24)}</div>
        <h2 style="font-size:24px;margin:0 0 6px">${T('Hello')}, ${esc(c.name.split(' ')[0])}</h2><div class="pt-mut" style="margin-bottom:18px">${T('Enter the last 4 digits of your phone number')}</div>
        <input class="pt-pin" data-gpin inputmode="numeric" maxlength="4" autocomplete="off" aria-label="${T('Last 4 digits')}" placeholder="• • • •" ${locked ? 'disabled' : ''}>
        ${s.gateErr ? `<div style="color:#F6C945;font-size:12.5px;margin-top:10px">${locked ? T('Too many tries. Wait 10 minutes and try again.') : T('Those digits do not match. Try again.')}</div>` : ''}
        <button class="pt-cta" style="width:100%;margin-top:16px" data-gok ${locked ? 'disabled' : ''}>${T('Open my portal')}</button>
        ${AW.me && !AW.srv ? `<button class="pt-cta dk pt-sm" style="width:100%;margin-top:10px" data-gskip>Staff preview: skip this check</button>` : ''}</div>
      <div class="pt-mut" style="text-align:center;margin-top:14px;font-size:11.5px">${T('This keeps your car and bills private.')}</div></div></div>`;
  };
  const gateBind = (root, c) => {
    const s = ui(); const rr = () => AW.render();
    root.querySelectorAll('[data-lang]').forEach((b) => (b.onclick = () => { s.lang = b.dataset.lang; rr(); }));
    const inp = root.querySelector('[data-gpin]'); if (inp) { inp.oninput = () => { inp.value = inp.value.replace(/\D/g, '').slice(0, 4); }; inp.onkeydown = (e) => { if (e.key === 'Enter') go(); }; setTimeout(() => inp.focus(), 30); }
    const go = async () => { if (s.lockUntil && Date.now() < s.lockUntil) return; const v = (inp && inp.value) || '';
      if (AW.srv) { if (v.length !== 4) return; const j = await AW.srv.portalOpen(AW.route().arg, v); if (j._status === 200) { s.gateErr = 0; s.tries = 0; s.lockUntil = 0; } else { s.gateErr = 1; if (j.error === 'locked') s.lockUntil = Date.now() + 10 * 60e3; } rr(); return; }
      const want = String(c.phone || '').replace(/\D/g, '').slice(-4);
      if (v.length === 4 && v === want) { s.ok = Object.assign({}, s.ok, { [c.id]: true }); s.gateErr = 0; s.tries = 0; rr(); return; }
      s.tries = (s.tries || 0) + 1; s.gateErr = 1; if (s.tries >= 5) { s.lockUntil = Date.now() + 10 * 60e3; s.tries = 0; } rr(); };
    const ok = root.querySelector('[data-gok]'); if (ok) ok.onclick = go;
    const sk = root.querySelector('[data-gskip]'); if (sk) sk.onclick = () => { s.ok = Object.assign({}, s.ok, { [c.id]: true }); rr(); };
  };
  AW.portalBind = (root, r) => {
    const s = ui(), c = custOf(r); const rr = () => { AW.render(); };
    if (r.key === 'portal' && c && (AW.srv ? (c._stub || (!AW.me && AW.srv.cust !== c.id)) : !(s.ok || {})[c.id])) return gateBind(root, c);
    const out = root.querySelector('[data-ptout]'); if (out) out.onclick = async () => { await AW.srv.logout(); location.href = '/'; };
    const on = (sel, fn) => root.querySelectorAll(sel).forEach((el) => (el.onclick = () => fn(el)));
    on('[data-lang]', (b) => { s.lang = b.dataset.lang; rr(); });
    if (c && s.tab === 'hist' && AW.svcHistoryBind) AW.svcHistoryBind(root, c, s, rr);
    on('[data-tab]', (b) => { s.tab = b.dataset.tab; s.svcId = ''; if (s.tab === 'basket' && !['basket'].includes(s.step)) s.step = 'basket'; rr(); window.scrollTo(0, 0); });
    on('[data-cat]', (b) => { s.cat = b.dataset.cat; rr(); });
    on('[data-svc]', (b) => { s.svcId = b.dataset.svc; rr(); window.scrollTo(0, 0); });
    on('[data-sback]', () => { s.svcId = ''; rr(); });
    on('[data-ci]', (b) => { s.carIdx = Number(b.dataset.ci); rr(); });
    on('[data-addsvc]', (b) => { const id = b.dataset.addsvc; s.svc = s.svc.includes(id) ? s.svc.filter((x) => x !== id) : s.svc.concat(id); rr(); });
    on('[data-addp]', (b) => { const id = b.dataset.addp; s.parts = s.parts.includes(id) ? s.parts.filter((x) => x !== id) : s.parts.concat(id); rr(); });
    on('[data-rms]', (b) => { s.svc = s.svc.filter((x) => x !== b.dataset.rms); rr(); });
    on('[data-rmp]', (b) => { s.parts = s.parts.filter((x) => x !== b.dataset.rmp); rr(); });
    on('[data-pg]', (b) => { s.pg = b.dataset.pg; rr(); window.scrollTo(0, 0); });
    on('[data-askt]', (b) => { const car = curCar(r); const d = s.details || {}; AW.note('Customer wants part', `${c ? c.name + ' (' + c.phone + ')' : 'A customer on the booking page'} asked for ${b.dataset.askt} for ${[car.make, car.model, car.variantId ? String((AW.variant(car.variantId) || {}).chassis || '').split(' / ')[0] : '', car.plate].filter(Boolean).join(' ') || 'a car not chosen yet'}. Find the part number and tell them.`, '#/catalogue'); b.outerHTML = `<span class="pt-ok">✓ ${T('We will find it and call you.')}</span>`; });
    on('[data-notify]', (b) => { const p = AW.part(b.dataset.notify); const car = curCar(r); AW.note('Customer wants part', `${c ? c.name : 'A customer'} wants ${p.type} ${p.number} for ${[car.make, car.model, car.plate].filter(Boolean).join(' ')}. Tell them when it arrives.`, '#/inventory'); b.outerHTML = `<span class="pt-ok">✓ OK</span>`; });
    on('[data-day]', (b) => { s.date = b.dataset.day; s.start = null; rr(); });
    on('[data-start]', (b) => { s.start = Number(b.dataset.start); rr(); });
    on('[data-step]', (b) => { const det = root.querySelector('[data-det]'); if (det) { const o = {}; det.querySelectorAll('input').forEach((i) => (o[i.name] = i.value)); s.details = o; if (b.dataset.step === 'confirm' && (!o.name || !AW.phoneOk(o.phone) || !o.plate)) { o._err = 1; return AW.toast(s.lang === 'sw' ? 'Jaza jina, simu na namba ya gari' : 'Fill in name, phone and plate number'); } } s.step = b.dataset.step; rr(); window.scrollTo(0, 0); });
    on('[data-ap]', (b) => { const j = AW.get('jobs', s._job); j.lines[Number(b.dataset.ap)].approved = true; if (j.status === 'Waiting approval' && j.lines.every((l) => l.approved != null)) { j.status = 'Working'; AW.note('Estimate', `${j.name} answered the estimate for ${j.plate}`, '#/job/' + j.id); } AW.put('jobs', j); });
    on('[data-de]', (b) => { const j = AW.get('jobs', s._job); j.lines[Number(b.dataset.de)].approved = false; if (j.status === 'Waiting approval' && j.lines.every((l) => l.approved != null)) { j.status = 'Working'; AW.note('Estimate', `${j.name} answered the estimate for ${j.plate}`, '#/job/' + j.id); } AW.put('jobs', j); });
    on('[data-pview]', (b) => { const j = AW.get('jobs', s._job); AW.viewPhoto(j.inspection.photos[Number(b.dataset.pview)]); });
    const pm = root.querySelector('[data-pmake]'); if (pm) pm.onchange = () => { s.car = { make: pm.value }; rr(); };
    const pmo = root.querySelector('[data-pmodel]'); if (pmo) pmo.onchange = () => { s.car = { make: s.car.make, model: pmo.value }; rr(); };
    const pv = root.querySelector('[data-pvar]'); if (pv) pv.onchange = () => { s.car = Object.assign({}, s.car, { variantId: pv.value }); rr(); };
    [['#pq', 'q'], ['#ppq', 'pq']].forEach(([sel, k]) => { const q = root.querySelector(sel); if (q) q.oninput = () => { s[k] = q.value; s.svcId = ''; clearTimeout(s.t); s.t = setTimeout(() => { rr(); const n = document.querySelector(sel); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 220); }; });
    const cf = root.querySelector('[data-confirm]'); if (cf) cf.onclick = async () => {
      cf.disabled = true; let cust = c; let car = curCar(r);
      if (AW.srv && !AW.me) {
        const d = s.details || {}; const svcs0 = s.svc.map(AW.service).filter(Boolean); const mins0 = sum(svcs0, (x) => x.minutes) || 60;
        const car0 = c ? car : Object.assign({}, s.car, { plate: String(d.plate || '').toUpperCase().trim() });
        const parts0 = s.parts.map(AW.part).filter(Boolean).map((p) => ({ id: p.id, name: p.type + ' ' + p.number, price: AW.workshopPartPrice(p) }));
        const carTxt0 = [car0.make, car0.model, car0.variantId ? String((AW.variant(car0.variantId) || {}).chassis || '').split(' / ')[0] : '', car0.plate].filter(Boolean).join(' ');
        const notes = []; for (const x of svcs0) for (const t of x.parts || []) { const p = partFor(car0.variantId, t); if (!p) notes.push({ title: 'Missing part', text: `${t} is not matched for ${carTxt0} (booked: ${x.name})`, link: '#/catalogue' }); else if (!(p.qty > 0)) notes.push({ title: 'Missing part', text: `${t} ${p.number} is not in stock for ${carTxt0} (booked: ${x.name}, ${AW.fmtShort(s.date)})`, link: '#/purchases' }); }
        notes.push({ title: 'Booking', text: `Online booking from ${c ? c.name : String(d.name || '').trim()} ${car0.plate || ''} for ${AW.fmtShort(s.date)} at ${AW.hhmm(s.start)}`, link: '#/bookings' });
        const j = await AW.srv.book({ name: d.name || '', phone: d.phone || '', plate: car0.plate || '', car: car0, lang: s.lang, notes, booking: { plate: car0.plate || '', vehicle: [car0.make, car0.model].filter(Boolean).join(' '), variantId: car0.variantId || '', svcIds: s.svc, parts: parts0, minutes: mins0, date: s.date, start: s.start, bay: AW.pickBay(s.svc, s.date, s.start, mins0), tech: AW.pickTech(s.date, s.start, mins0) || '' } });
        if (j._status !== 200) { cf.disabled = false; return AW.toast(j.error || T('Could not send. Try again.')); }
        s.mine = s.mine.concat(j.booking.id); s.svc = []; s.parts = []; s.step = 'basket'; s.tab = c ? 'bills' : 'mine';
        AW.toast(T('Booking sent')); rr(); window.scrollTo(0, 0); return;
      }
      if (!cust) { const d = s.details || {}; cust = AW.custByPlate(d.plate) || AW.all('customers').find((x) => x.phone && AW.phoneKey(x.phone) === AW.phoneKey(d.phone)); car = Object.assign({}, s.car, { plate: String(d.plate).toUpperCase().trim() });
        if (!cust) cust = await AW.put('customers', { name: d.name.trim(), phone: AW.fullPhone(d.phone), email: '', cars: [car], code: Math.random().toString(36).slice(2, 8).toUpperCase(), createdAt: Date.now(), source: 'Online', lang: s.lang });
        else if (!(cust.cars || []).some((x) => AW.slug(x.plate) === AW.slug(car.plate))) { cust.cars = (cust.cars || []).concat(car); await AW.put('customers', cust); } }
      const svcs = s.svc.map(AW.service).filter(Boolean); const mins = sum(svcs, (x) => x.minutes) || 60;
      const parts = s.parts.map(AW.part).filter(Boolean).map((p) => ({ id: p.id, name: p.type + ' ' + p.number, price: AW.workshopPartPrice(p) }));
      const b = await AW.put('bookings', { custId: cust.id, name: cust.name, phone: cust.phone, plate: car.plate || '', vehicle: [car.make, car.model].filter(Boolean).join(' '), variantId: car.variantId || '', svcIds: s.svc, parts, minutes: mins, date: s.date, start: s.start, bay: AW.pickBay(s.svc, s.date, s.start, mins), tech: AW.pickTech(s.date, s.start, mins) || '', status: 'Requested', source: 'Online', createdAt: Date.now() });
      // tell the owner about parts that are missing for the chosen services
      const carTxt = [car.make, car.model, car.variantId ? String((AW.variant(car.variantId) || {}).chassis || '').split(' / ')[0] : '', car.plate].filter(Boolean).join(' ');
      for (const x of svcs) for (const t of x.parts || []) { const p = partFor(car.variantId, t); if (!p) await AW.note('Missing part', `${t} is not matched for ${carTxt} (booked: ${x.name})`, '#/catalogue'); else if (!(p.qty > 0)) await AW.note('Missing part', `${t} ${p.number} is not in stock for ${carTxt} (booked: ${x.name}, ${AW.fmtShort(s.date)})`, '#/purchases'); }
      await AW.note('Booking', `Online booking from ${cust.name} ${car.plate || ''} for ${AW.fmtShort(s.date)} at ${AW.hhmm(s.start)}`, '#/bookings');
      s.mine = s.mine.concat(b.id); s.svc = []; s.parts = []; s.step = 'basket'; s.tab = c ? 'bills' : 'mine';
      AW.toast(T('Booking sent')); rr(); window.scrollTo(0, 0);
    };
  };
})();
