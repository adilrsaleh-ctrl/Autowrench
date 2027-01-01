// Builds public/app/cars.js from the current list + the hand-written make files (*.txt here).
// A make file: "!Make", "@Model", "#Generation", "years|chassis codes|engine", "grades: a, b".
// Old variant ids never disappear: an old id that is not reused becomes a hidden alias {id, alias:[new ids]}.
// Run: node tools/cars/build.cjs   (reads the ORIGINAL list from tools/cars/original-*.js)
const fs = require('fs'); const path = require('path');
const here = __dirname; const app = path.join(here, '../../public/app');
global.window = {}; eval(fs.readFileSync(path.join(here, 'original-data-variants.js'), 'utf8')); eval(fs.readFileSync(path.join(here, 'original-cars.js'), 'utf8'));
const OLD = window.AW_DATA.variants;
const yrs = (s) => { const m = String(s).match(/(\d{4})\s*[-–]\s*(\d{4})?/); return m ? [+m[1], m[2] ? +m[2] : 2030] : [1900, 2030]; };
const over = (a, b) => { const [x, y] = yrs(a), [u, v] = yrs(b); return x <= v && u <= y; };
const toks = (c) => String(c || '').toUpperCase().replace(/\(.*?\)/g, ' ').split(/[\s/,]+/).map((t) => t.replace(/[^A-Z0-9-]/g, '')).filter((t) => t.length >= 3 && /\d/.test(t) && /[A-Z]/.test(t));
const base = (t) => t.replace(/[A-Z]$/, (m) => (/^[A-Z]+\d+[A-Z]$/.test(t) ? '' : m));
const engCodes = (e) => (String(e).toUpperCase().match(/\b\d{0,2}[A-Z]{1,3}\d{0,3}-?[A-Z]{0,5}\b/g) || []).filter((x) => /\d/.test(x) && /[A-Z]/.test(x) && x.length >= 3 && !/^\d\.\d/.test(x) && !/^\d+WD$/.test(x) && !/^V\d+$/.test(x));
const hash = (s) => { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); };
const NEW = {}; const GRADES = {}; const order = [];
for (const f of fs.readdirSync(here).filter((x) => x.endsWith('.txt')).sort()) {
  let make = '', model = '', gen = ''; let n = 0;
  for (const raw of fs.readFileSync(path.join(here, f), 'utf8').split('\n')) {
    n++; const line = raw.trim(); if (!line) continue;
    if (line[0] === '!') { make = line.slice(1).trim(); continue; }
    if (line[0] === '@') { model = line.slice(1).trim(); gen = ''; const k = make + '|' + model; if (!NEW[k]) { NEW[k] = []; order.push(k); } continue; }
    if (line[0] === '#') { gen = line.slice(1).trim(); continue; }
    if (/^grades:/i.test(line)) { GRADES[make + '|' + model] = line.replace(/^grades:\s*/i, '').split(/\s*,\s*/).filter(Boolean); continue; }
    const p = line.split('|').map((s) => s.trim());
    if (p.length !== 3 || !make || !model || !/^\d{4}-(\d{4})?$/.test(p[0])) throw new Error(`${f}:${n} bad line: ${raw}`);
    const engine = p[2]; const drive = /\b4WD\b|\bAWD\b|4x4/i.test(engine) ? (/(AWD)/i.test(engine) ? 'AWD' : '4WD') : '';
    NEW[make + '|' + model].push({ make, model, gen, chassis: p[1], engine: engine.replace(/\s*\b4WD\b/, '').trim(), drive, years: p[0].replace('-', '–') });
  }
}
// give ids: reuse an old id when its chassis code and engine match a new line of the same model
const oldBy = {}; for (const v of OLD) (oldBy[v.make + '|' + v.model] = oldBy[v.make + '|' + v.model] || []).push(v);
const used = new Set(); const out = []; const aliasMap = {};
for (const k of order) {
  const olds = oldBy[k] || []; const lines = NEW[k];
  for (const l of lines) {
    const lt = toks(l.chassis).map(base); const le = engCodes(l.engine);
    const m = olds.find((o) => !used.has(o.id) && toks(o.chassis).map(base).some((t) => lt.includes(t)) && (engCodes(o.engine).some((e) => le.includes(e)) || !engCodes(o.engine).length) && over(o.years, l.years));
    if (m) { used.add(m.id); l.id = m.id; } else { let id = 'k' + hash(k + '|' + l.chassis + '|' + l.engine + '|' + l.years); while (out.some((x) => x.id === id)) id += 'x'; l.id = id; }
    out.push(Object.assign({ id: l.id }, l, { desc: '' }));
  }
  for (const o of olds) {
    if (used.has(o.id)) continue;
    const ot = toks(o.chassis).map(base); const oe = engCodes(o.engine);
    let to = lines.filter((l) => toks(l.chassis).map(base).some((t) => ot.includes(t)) && (!oe.length || engCodes(l.engine).some((e) => oe.includes(e))));
    if (!to.length) to = lines.filter((l) => toks(l.chassis).map(base).some((t) => ot.includes(t)));
    if (!to.length && ot.length) to = lines.filter((l) => String(l.gen).toUpperCase().split(/[\s/()]+/).some((g) => ot.includes(g)));
    if (!to.length) to = lines.filter((l) => over(o.years, l.years) && (!oe.length || engCodes(l.engine).some((e) => oe.includes(e))));
    if (!to.length) to = lines.filter((l) => over(o.years, l.years));
    if (!to.length) to = lines.slice();
    aliasMap[o.id] = to.map((l) => l.id);
  }
}
// makes/models not rewritten yet keep their old lines as they are
const done = new Set(order);
for (const v of OLD) if (!done.has(v.make + '|' + v.model)) out.push(v);
const aliases = Object.entries(aliasMap).map(([id, to]) => { const o = OLD.find((v) => v.id === id); return { id, make: o.make, model: o.model, chassis: o.chassis, engine: o.engine, years: o.years, hidden: true, alias: to }; });
const hdr = `/* Car makes, models and versions. Built by tools/cars/build.cjs on ${new Date().toISOString().slice(0, 10)}.\n   One line = one real version: years, one engine, chassis code. Old ids that were merged are kept as hidden aliases. */\n`;
const js = hdr + 'window.AW_DATA.variants=' + JSON.stringify(out.concat(aliases)) + ';\nwindow.AW_DATA.grades=' + JSON.stringify(GRADES) + ';\n';
fs.writeFileSync(path.join(app, 'cars.js'), js);
const models = new Set(out.map((v) => v.make + '|' + v.model));
console.log(`versions ${out.length} (rewritten models ${order.length}), aliases ${aliases.length}, models ${models.size}, kept old-id matches ${used.size}`);
const missing = [...new Set(OLD.map((v) => v.make + '|' + v.model))].filter((k) => !models.has(k)); if (missing.length) console.log('MISSING models', missing);
