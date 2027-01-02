/* Writes database/data/builtin-parts.json: the built-in catalogue numbers (data.js + supplier_winners.js)
   so the server can fill the part_fits table without a browser. Run after changing either file:
   node tools/parts/builtin.cjs */
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..', '..');
const ctx = { window: {} }; vm.createContext(ctx);
for (const f of ['data.js', 'supplier_winners.js']) vm.runInContext(fs.readFileSync(path.join(root, 'public/app', f), 'utf8'), ctx, { filename: f });
const slug = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const out = {};
for (const n of ctx.window.AW_DATA.numbers) {
  const id = 'p' + slug(n.number);
  out[id] = { id, builtIn: true, number: n.number, other: n.other || '', type: n.type, group: n.group, brand: n.brand || '', fits: n.fits || [], fitsText: n.fitsText || '', universal: !!n.universal, price: n.price || 0, qty: 0, inInventory: !!n.inInventory };
}
fs.writeFileSync(path.join(root, 'database/data/builtin-parts.json'), JSON.stringify(out));
console.log(Object.keys(out).length + ' built-in numbers written');
