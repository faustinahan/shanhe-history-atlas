// Data integrity for the chronology and spatial links consumed by the UI.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'..'),context={window:{}};
for(const file of ['history.js','assets/geography.js','assets/history-maps.js'])vm.runInNewContext(fs.readFileSync(path.join(root,'dist',file),'utf8'),context);
const {ATLAS_EVENTS:E,ATLAS_PLACES:P,ATLAS_SOURCES:S,ATLAS_PERIODS:T,ATLAS_PHOTOS:A,ATLAS_GEO:G,ATLAS_HISTORY_MAPS:H}=context.window;
assert.equal(E.length,87);assert.equal(new Set(E.map(e=>e.id)).size,E.length);assert.equal(T.length,9);
const ids=new Set(E.map(e=>e.id)),rivers=new Set(G.rivers.features.map(f=>f.properties.name));
let routeCount=0,forceCount=0,highlightCount=0;
E.forEach((e,i)=>{
 assert(e.year!==0&&e.year<1840);if(i)assert(e.year>=E[i-1].year);
 assert(T.some(t=>t.id===e.period));assert(e.sources.length);
 e.sources.forEach(k=>assert(/^https?:/.test(S[k].url)));
 assert(e.places.length);e.places.forEach(k=>assert(P[k]));assert.equal(e.steps.length,5);
 for(const field of ['action','result','geography','politics','question'])assert(e[field].length>10,e.id+':'+field);
 e.links.forEach(([target])=>assert(ids.has(target)));
 e.steps.forEach(step=>{step.scene.places.forEach(k=>assert(P[k]));step.scene.rivers.forEach(n=>assert(rivers.has(n)));highlightCount+=step.scene.rivers.length;step.scene.routes.forEach(r=>{assert(r.keys.length>=2);r.keys.forEach(k=>assert(P[k]));routeCount++;});});
 e.forces.forEach(f=>{assert(P[f.place]);forceCount++;});
 if(e.photo)assert(fs.existsSync(path.join(root,'dist/assets',A[e.photo].file)));
});
for(const p of Object.values(P))assert(p.coord.length===2&&p.coord.every(Number.isFinite)&&Math.abs(p.coord[0])<=180&&Math.abs(p.coord[1])<=90);
for(const p of T){const list=E.filter(e=>e.period===p.id);assert(list.length);for(let i=1;i<list.length;i++)assert(list[i].year>=list[i-1].year);}
const lastBCE=E.findLastIndex(e=>e.year<0);assert(lastBCE>=0);assert(E[lastBCE+1].year>0);
assert(G.countries.features.length&&G.lakes.features.length);assert.deepEqual(Array.from(H.safeSnapshots.map(m=>m.year)),[600,800,1492]);
for(const a of Object.values(A))assert(fs.existsSync(path.join(root,'dist/assets',a.file)));
console.log(`PASS ${E.length} events; ${T.length} periods; ${Object.keys(P).length} places; ${Object.keys(S).length} sources; ${forceCount} force records; ${routeCount} route scenes; ${highlightCount} river highlights. BCE→CE: ${E[lastBCE].year} → ${E[lastBCE+1].year}; no year zero.`);
