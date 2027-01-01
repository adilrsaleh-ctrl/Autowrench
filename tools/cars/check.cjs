const fs=require('fs'); global.window={}; eval(fs.readFileSync(__dirname+'/../../public/app/data.js','utf8')); eval(fs.readFileSync(__dirname+'/../../public/app/cars.js','utf8'));
const V=window.AW_DATA.variants; const by=Object.fromEntries(V.map(v=>[v.id,v]));
const refs=JSON.parse(fs.readFileSync(process.argv[2]||'/tmp/q3/live_refs.json','utf8'));
const miss=refs.filter(r=>!by[r]); const al=refs.filter(r=>by[r]&&by[r].hidden);
console.log('refs',refs.length,'missing',miss.length,miss.slice(0,20),'now aliases',al.length, 'alias with 0 targets', V.filter(v=>v.hidden&&!v.alias.length).length);
// built-in part numbers fits
const nums=window.AW_DATA.numbers||[]; let f=0,fm=0; for(const n of nums) for(const x of (n.fits||[])){f++; if(!by[x]) fm++;} console.log('built-in fits',f,'missing',fm);
const dup={}; for(const v of V) dup[v.id]=(dup[v.id]||0)+1; console.log('dup ids',Object.values(dup).filter(x=>x>1).length);
