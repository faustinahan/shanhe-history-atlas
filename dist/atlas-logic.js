/* Shared temporal rules: a reference snapshot never becomes an interpolated border. */
(() => {
  function selectSnapshot(snapshots, year, selection='auto') {
    if(year===0)return null;
    if(selection!=='auto')return snapshots.find(s=>s.id===selection)||null;
    return snapshots.filter(s=>year>=(s.validFrom??s.year)&&year<=(s.validTo??s.year))
      .sort((a,b)=>Math.abs(a.year-year)-Math.abs(b.year-year)||a.year-b.year)[0]||null;
  }
  function polityName(feature){const p=feature.properties||{};return p.nameZh||p.name||p.NAME||'未命名势力';}
  const colors=['#637e64','#a97761','#b09558','#60899a','#8c7696','#7d8c9a','#a78a70','#7a936f'];
  function polityColor(name){
    if(/^(匈奴|柔然|突厥|辽)/.test(name))return '#ad855f';
    if(/^(高丽|高句丽|朝鲜)/.test(name))return '#60899a';
    if(/^大越/.test(name))return '#98728c';
    if(/^(周列国|西汉|东汉|西晋|北凉|北魏|隋|唐|北宋|明|清)/.test(name))return '#637e64';
    let h=0;for(const c of name)h=(h*31+c.charCodeAt(0))>>>0;return colors[h%colors.length];
  }
  window.ATLAS_MAP_LOGIC={selectSnapshot,polityName,polityColor};
})();
