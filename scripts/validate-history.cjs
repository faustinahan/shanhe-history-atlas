// Data integrity for the chronology and spatial links consumed by the UI.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'..'),context={window:{}};
const html=fs.readFileSync(path.join(root,'dist/index.html'),'utf8');
for(const match of html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)){
 const file=match[1].split('?')[0],css=fs.readFileSync(path.join(root,'dist',file),'utf8');
 assert(css.includes('{')&&!css.includes('window.ATLAS_EVENTS')&&!css.includes("(() => {"),'Invalid stylesheet '+file);
}
assert(fs.readFileSync(path.join(root,'dist/atlas.css'),'utf8').startsWith(':root{'),'Base theme was overwritten');
for(const file of ['assets/d3.min.js','history.js','assets/geography.js','assets/history-maps.js','atlas-logic.js'])vm.runInNewContext(fs.readFileSync(path.join(root,'dist',file),'utf8'),context);
const {ATLAS_EVENTS:E,ATLAS_PLACES:P,ATLAS_SOURCES:S,ATLAS_PERIODS:T,ATLAS_PHOTOS:A,ATLAS_GEO:G,ATLAS_HISTORY_MAPS:H}=context.window;
const coverage=JSON.parse(fs.readFileSync(path.join(root,'content/coverage.json'),'utf8'));
const expected=['ancient.json','medieval.json','expansion-early.json','expansion-late.json'].filter(f=>fs.existsSync(path.join(root,'content',f))).reduce((n,f)=>n+JSON.parse(fs.readFileSync(path.join(root,'content',f),'utf8')).events.length,0);
assert.equal(E.length,expected);assert.equal(E.length,coverage.events);assert.equal(new Set(E.map(e=>e.id)).size,E.length);assert.equal(T.length,9);
const ids=new Set(E.map(e=>e.id)),rivers=new Set(G.rivers.features.map(f=>f.properties.name));
let routeCount=0,forceCount=0,highlightCount=0;
E.forEach((e,i)=>{
 assert(e.year!==0&&e.year<1840);if(i)assert(e.year>=E[i-1].year);
 assert(T.some(t=>t.id===e.period));assert(e.sources.length);
 e.sources.forEach(k=>assert(/^https?:/.test(S[k].url)));
 assert(e.places.length);e.places.forEach(k=>assert(P[k]));assert.equal(e.steps.length,5);
 for(const field of ['action','result','geography','politics','question'])assert(e[field].length>10,e.id+':'+field);
 e.links.forEach(([target])=>assert(ids.has(target)));
 e.steps.forEach(step=>{step.scene.places.forEach(k=>assert(P[k]));step.scene.rivers.forEach(n=>assert(rivers.has(n)));highlightCount+=step.scene.rivers.length;step.scene.routes.forEach(r=>{assert(r.keys.length>=2);assert(['military','supply','policy','rail'].includes(r.type));r.keys.forEach(k=>assert(P[k]));routeCount++;});});
 e.forces.forEach(f=>{assert(P[f.place]);forceCount++;});
 for(const id of e.portraits||[]){assert(A[id]?.kind==='portrait');assert(A[id].keywords.some(k=>['title','short','action','summary'].some(field=>(e[field]||'').includes(k))),e.id+' portrait mismatch');}
 if(e.photo)assert(fs.existsSync(path.join(root,'dist/assets',A[e.photo].file)));
});
for(const p of Object.values(P))assert(p.coord.length===2&&p.coord.every(Number.isFinite)&&Math.abs(p.coord[0])<=180&&Math.abs(p.coord[1])<=90);
for(const p of T){const list=E.filter(e=>e.period===p.id);assert(list.length);for(let i=1;i<list.length;i++)assert(list[i].year>=list[i-1].year);}
const lastBCE=E.findLastIndex(e=>e.year<0);assert(lastBCE>=0);assert(E[lastBCE+1].year>0);
assert(G.countries.features.length&&G.lakes.features.length);
assert(H.safeSnapshots.length>=3);const snapshotIds=new Set();
for(const m of H.safeSnapshots){assert(!snapshotIds.has(m.id));snapshotIds.add(m.id);assert(m.year!==0&&m.year<1840);assert(m.validFrom<=m.year&&m.year<=m.validTo);assert(m.features.length);m.sourceIds.forEach(id=>assert(H.sources[id]?.url));for(const f of m.features){assert(f.properties.nameZh);assert(context.d3.geoArea(f)<Math.PI*2,'Inverted polygon '+f.properties.nameZh);}for(const check of m.checks||[]){if(check.sourceContains)assert(m.features.some(f=>f.properties.nameZh===check.expected&&context.d3.geoContains(f,check.coord)),m.year+': '+check.place+' core check');}}
for(const r of H.referenceMaps||[]){assert(r.url&&r.credit&&r.license);if(r.file){assert(r.licenseUrl);assert(fs.existsSync(path.join(root,'dist/assets',r.file)));}if(r.year!==null)assert(r.validFrom<=r.year&&r.year<=r.validTo);}
const select=context.window.ATLAS_MAP_LOGIC.selectSnapshot;
assert.equal(select(H.safeSnapshots,-700000),null,'No prehistoric state borders');
assert.equal(select(H.safeSnapshots,0),null,'No year zero snapshot');
const sui=select(H.safeSnapshots,600);assert(sui&&sui.year===600);
const atTangFounding=select(H.safeSnapshots,618);assert(!atTangFounding||!atTangFounding.features.some(f=>/隋/.test(f.properties.nameZh)),'No Sui border borrowed for Tang founding');
for(const m of H.safeSnapshots)assert.equal(select(H.safeSnapshots,m.year,m.id).id,m.id);
for(const a of Object.values(A)){assert(fs.existsSync(path.join(root,'dist/assets',a.file)));assert(a.caption&&a.credit&&a.license&&/^https:/.test(a.source)&&/^https:/.test(a.licenseUrl));}
assert.equal(Object.values(A).filter(a=>a.kind==='portrait').length,coverage.portraitImages);
assert(E.find(e=>e.id==='late_x_humen1839').portraits.includes('portrait-late-lin-zexu'));
console.log(`PASS ${E.length} events; ${T.length} periods; ${Object.keys(P).length} places; ${Object.keys(S).length} sources; ${forceCount} force records; ${routeCount} route scenes; ${highlightCount} river highlights. BCE→CE: ${E[lastBCE].year} → ${E[lastBCE+1].year}; no year zero.`);

// Regression checks for the October source-and-map audit.
const reviewed=id=>E.find(e=>e.id===id);
const redCliffs=reviewed('anc_chibi');
assert(!redCliffs.places.includes('anc_jiankang'),'Do not substitute later Jianye for the 208 base');
assert.deepEqual(Array.from(redCliffs.routes[1].keys),['anc_chaisang','anc_xiakou','anc_chibi']);
assert(redCliffs.evidenceNotes&&redCliffs.sources.some(k=>S[k].url.endsWith('/三國志/卷35')));
assert(!reviewed('late_whip_tax').dateLabel.includes('全国推行节点'));
assert(reviewed('late_whip_tax').action.includes('学术研究有不同解释'));
assert(reviewed('late_jiaozi').sources.some(k=>S[k].url.endsWith('/宋史/卷009')));
assert(reviewed('late_jiaozi').sources.some(k=>S[k].url.includes('/宋史/卷181')));
assert(reviewed('late_x_toluid_war').sources.some(k=>S[k].url.endsWith('/元史/卷005')&&S[k].locator.includes('七月庚子')));
assert(!reviewed('late_x_toluid_war').forces.some(f=>f.name.includes('阿里不哥')));
assert(reviewed('late_x_yongxi').sources.some(k=>S[k].url.endsWith('/遼史/卷11')));
const canonical=s=>{const u=new URL(s.canonicalUrl||s.url);u.hash='';u.pathname=decodeURIComponent(u.pathname).normalize('NFC').replace(/\/+$/,'');return u.href;};
assert.equal(new Set(Object.values(S).map(canonical)).size,Object.keys(S).length,'Duplicate source records');
for(const e of E)assert.equal(new Set(e.sources.map(k=>canonical(S[k]))).size,e.sources.length,e.id+' duplicate evidence');
console.log('PASS audit regressions: Red Cliffs nodes; contested tax chronology; exact Jiaozi/Yuan/Liao citations; source URL deduplication.');
// Every shipping event must have a traceable review, not merely a book-directory link.
assert.equal(coverage.reviewedEvents,E.length,'Incomplete event review ledger');
const ledger=JSON.parse(fs.readFileSync(path.join(root,'dist/event-reviews.json'),'utf8'));
assert.equal(ledger.covered,E.length);assert.equal(ledger.events.length,E.length);
assert.equal(new Set(ledger.events.map(e=>e.id)).size,E.length);
for(const e of E){
 assert(e.audit&&['reviewed','limited'].includes(e.audit.status),e.id+' missing audit');
 assert(e.audit.findings.length&&e.audit.routeAssessment&&e.audit.uncertainty,e.id+' incomplete audit');
 assert(e.audit.evidence.length||e.audit.status==='limited',e.id+' missing precise evidence');
 for(const a of e.audit.evidence){assert(a.locator&&a.supports&&a.name&&/^https:\/\//.test(a.url));assert(S[a.sourceId],e.id+' missing evidence source');assert.equal(canonical(S[a.sourceId]),canonical({url:a.url}));}
 assert(e.forces.every(f=>e.places.includes(f.place)),e.id+' army outside reviewed event places');
 assert(!e.routes.some(r=>r.type==='military'&&/不同现场|不表示同一军队|空间联系/.test(r.label)),e.id+' spatial relation mislabeled military');
}
assert(reviewed('late_x_yingchang').forces.every(f=>f.place!=='late_x_datong'),'1370 does not borrow 1369 Datong');
assert(reviewed('late_x_ningyuan1626').forces.find(f=>f.name.includes('明守军')).place==='late_x_ningyuan');
assert(reviewed('late_x_wuqiao').forces.filter(f=>f.name.includes('明')).every(f=>f.place!=='late_x_shenyang'));
assert.equal(reviewed('late_x_salt1831').year,1832,'Daoguang 12 is 1832');
console.log(`PASS all ${ledger.covered} event reviews; ${ledger.limited} explicitly limited; reviewed source locators, scene consistency and corrected chronology.`);
