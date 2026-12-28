/* Winners / SGS Sales order SO-234055 (12 Dec 2026). Adds new part numbers and merges into existing ones.
   Fits marked from supplier list + Toyota/Subaru catalogue patterns: check against the car before selling. */
(function () {
  const D = window.AW_DATA, s = (x) => String(x || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const SRC = 'Winners / SGS Sales (SO-234055, 12 Dec 2026)';
  const add = [
    { sku: 'BP-SUB-26296FE080-F', number: '26296-FE080', type: 'Brake pads, front', group: 'Brakes', price: 40000, fits: ['c1364', 'v137', 'c1352', 'c1388', 'c1389', 'c1341', 'c1348', 'c1349', 'c1350'], fitsText: 'IMPREZA/00-07:GD# GG# FORESTER/02-07:SG# LEGACY/98-03:BE# BH# BAJA/03-06:BT EXIGA/08-:YA# (supplier: Baja, Exiga, Forester, Impreza, Impreza WRX, Legacy; list was cut off, may fit more Subaru)' },
    { sku: 'BP-TOY-044650K240-F', number: '04465-0K240', type: 'Brake pads, front', group: 'Brakes', price: 46000, fits: ['v72', 'v73', 'v74', 'v75', 'v76', 'c320', 'c321', 'c317'], fitsText: 'HILUX VIGO 4WD/04-15:KUN25 KUN26 TGN26 HILUX REVO 4WD/15-:GUN125 GUN126 (original grade per supplier)' },
    { sku: 'BP-TOY-0446542160-F', number: '04465-42160', type: 'Brake pads, front', group: 'Brakes', price: 38000, fits: ['c171', 'c172', 'c647'], fitsText: 'Supplier: Corolla, Corolla Altis, Corolla Axio, Corolla Fielder, Corolla Rumion, IST, Noah / Voxy / Esquire (original grade)' },
    { sku: 'BP-TOY-0446542060-F', number: '04465-42060', type: 'Brake pads, front', group: 'Brakes', price: 30000, fits: ['c521', 'c99', 'c639', 'c352'], fitsText: 'RAV4/94-00:SXA1# CARINA/92-96:ST19# CAMRY VISTA:SV4# IPSUM/96-01:SXM1# CORONA PREMIO:ST21# (supplier: RAV4 old shape, Camry, Carina, Corolla, Premio, Ipsum; grade not stated)' },
    { sku: 'BP-TOY-0446512592-F', number: '04465-12592', type: 'Brake pads, front', group: 'Brakes', price: 34000, fits: ['v1', 'v2', 'v3', 'v50', 'c261', 'c262', 'c263', 'c179', 'c180', 'c666'], fitsText: 'VITZ/99-05:NCP1# FUNCARGO/99-05:NCP2# SPACIO/01-07:NZE121 ZZE122 (supplier: Corolla, Corolla Altis, Funcargo, IST, Opa, Probox, Spacio, Vista, Vitz, Yaris; original grade)' },
    { sku: 'BP-TOY-0446630230-R', number: '04466-30230', type: 'Brake pads, rear', group: 'Brakes', price: 32000, fits: ['c197', 'c213'], fitsText: 'Supplier: Crown, Crown Athlete, Crown Majesta, Crown Royal Saloon, Mark X (original grade)' },
    { sku: 'BP-TOY-0446530330-F', number: '04465-30330', type: 'Brake pads, front', group: 'Brakes', price: 38000, fits: ['c197', 'v92', 'v93'], fitsText: 'CROWN/03-08:GRS18# MARK X/04-09:GRX12# (supplier: Crown, Mark X; original grade)' },
    { sku: 'BP-TOY-0446620090-R', number: '04466-20090', type: 'Brake pads, rear', group: 'Brakes', price: 28000, fits: ['c488'], fitsText: 'PRIUS/03-09:NHW20 (supplier: Corolla, Corolla Altis, IST, Matrix, Prius, Vitz, Voltz; original grade)' },
    { sku: 'BP-TOY-0446642060-R', number: '04466-42060', type: 'Brake pads, rear', group: 'Brakes', price: 30000, fits: ['v20', 'c523', 'v84', 'v85', 'c617', 'c618', 'c619'], fitsText: 'RAV4/05-12:ACA3# VANGUARD/07-13:ACA33 ACA38 GSA33 (supplier: Camry, Corolla Cross, Harrier, Mark X Zio, RAV4, Vanguard; original grade)' },
    { sku: 'CL-UNI-GRN-1L', number: 'CL-UNI-GRN-1L', type: 'Coolant', group: 'Filters and service', brand: 'Aftermarket', price: 7000, fits: [], universal: true, fitsText: 'Universal: green coolant / antifreeze (ethylene glycol), 1 litre bottle. For cars that use green coolant; Toyota/Lexus usually want pink or red long-life coolant. Price is per bottle.' },
    { sku: 'BF-UNI-DOT4-200ML', number: 'BF-UNI-DOT4-200ML', type: 'Brake fluid', group: 'Filters and service', brand: 'Winner', price: 3000, fits: [], universal: true, fitsText: 'Universal: DOT 4 brake fluid, 200 ml bottle (20 per carton). Fits cars that use DOT 3 or DOT 4. Not for DOT 5 silicone or LHM systems. Price is per bottle.' }
  ];
  add.forEach((a) => {
    const e = D.numbers.find((n) => s(n.number) === s(a.number));
    if (e) {
      e.fits = [...new Set((e.fits || []).concat(a.fits))];
      e.fitsText = [e.fitsText, a.fitsText].filter(Boolean).join(' | ');
      e.source = [e.source, SRC].filter(Boolean).join(' / ');
      Object.assign(e, { sku: a.sku, cost: a.cost, price: a.price, inInventory: true });
    } else D.numbers.push(Object.assign({ other: '', brand: '', source: SRC, inInventory: true }, a));
  });
})();
