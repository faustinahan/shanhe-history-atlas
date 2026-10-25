/* 山河纪 全国通史版 v4 — GPL-3.0-or-later. */
(() => {
  'use strict';
  const $=s=>document.querySelector(s),E=window.ATLAS_EVENTS,P=window.ATLAS_PLACES,S=window.ATLAS_SOURCES,PERIODS=window.ATLAS_PERIODS,MAPS=window.ATLAS_HISTORY_MAPS?.safeSnapshots||[],MAP_LOGIC=window.ATLAS_MAP_LOGIC;
  if(!window.d3||!E||!window.ATLAS_GEO){$('.workspace').innerHTML='<p class="fatal">地图资料未能加载，请刷新重试。</p>';return;}
  const stepNames=['地理条件','行动选择','历史结果','政治变化','今天的启发'],lensKeys=['terrain','choice','result','politics','today'];
  const q=new URLSearchParams(location.search),idx=E.findIndex(e=>e.id===q.get('event'));
  const state={index:idx<0?Math.max(0,E.findIndex(e=>e.id==='late_x_yongxi')):idx,step:Math.max(0,lensKeys.indexOf(q.get('lens'))),view:q.get('view')==='event'?'event':'china',period:PERIODS.some(p=>p.id===q.get('period'))?q.get('period'):'all',tab:['chain','evidence','politics'].includes(q.get('tab'))?q.get('tab'):'chain',playing:false,focus:null,customPoint:null,mapYear:MAPS.some(m=>m.id===q.get('map'))?q.get('map'):'auto',polity:null};
  const svg=d3.select('#atlas-map'),el=svg.node(),base=svg.append('g').attr('class','base-layer'),screen=svg.append('g').attr('class','screen-layer'),defs=svg.append('defs');
  let projection,width=0,height=0,transform=d3.zoomIdentity,ready=false,timer=null,pan=null,suppressClickUntil=0;
  const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const mobileLayout=matchMedia('(max-width:600px)'),compactTimeline=matchMedia('(max-width:1000px)');
  let mobileView='story',readingMemory=null,mapPageY=0,mobileFrame=0;
  const periodControl=$('#period-select').closest('label'),speedControl=$('#speed').closest('label'),yearControl=$('#year-jump').closest('label');
  function syncMobileOptions(){
    const popover=$('#timeline-more');if(popover.matches(':popover-open'))popover.hidePopover();
    if(compactTimeline.matches)$('#mobile-time-options').append(yearControl,periodControl,speedControl);
    else{$('#timeline-year-slot').append(yearControl);$('#timeline-period-slot').append(periodControl);$('#timeline-speed-slot').append(speedControl);}
    $('#timeline-more-open').setAttribute('aria-expanded','false');
  }
  function rememberReading(trigger){
    const anchor=trigger?.closest('.causal-step')||trigger||null;
    readingMemory={event:cur().id,y:window.scrollY,anchor,top:anchor?.getBoundingClientRect().top,trigger};
  }
  function setMobileView(view,trigger=null){
    if(!mobileLayout.matches)return;
    if(view===mobileView)return;
    if(view==='map')rememberReading(trigger);else mapPageY=window.scrollY;
    mobileView=view;document.body.dataset.mobileView=view;
    $('#mobile-read').setAttribute('aria-pressed',String(view==='story'));$('#mobile-map').setAttribute('aria-pressed',String(view==='map'));
    $('#mobile-read-hint').textContent=view==='map'?'返回刚才的位置':'正文与史料';
    $('#mobile-map-hint').textContent=stepNames[state.step]+' · '+cur().short;
    if(view==='map'){resize();renderScene();if($('#follow-event').checked)focusScene(false);}
    cancelAnimationFrame(mobileFrame);mobileFrame=requestAnimationFrame(()=>{
      if(view==='story'){
        const memory=readingMemory?.event===cur().id?readingMemory:null;
        const y=memory?.anchor?.isConnected?window.scrollY+memory.anchor.getBoundingClientRect().top-memory.top:memory?.y||0;
        window.scrollTo({top:y,behavior:'instant'});memory?.trigger?.focus({preventScroll:true});
      }else{window.scrollTo({top:mapPageY,behavior:'instant'});el.focus({preventScroll:true});}
    });
  }
  function openPlaceOnMap(key,trigger){if(mobileLayout.matches)setMobileView('map',trigger);focusPlace(key);}
  function resetMobileReading(){
    readingMemory=null;mapPageY=0;
    if(mobileLayout.matches){cancelAnimationFrame(mobileFrame);window.scrollTo({top:0,behavior:'instant'});}
    $('#mobile-map-hint').textContent=stepNames[state.step]+' · '+cur().short;
  }
  $('#mobile-read').addEventListener('click',()=>setMobileView('story'));
  $('#mobile-map').addEventListener('click',()=>setMobileView('map'));
  $('#timeline-more').addEventListener('toggle',e=>$('#timeline-more-open').setAttribute('aria-expanded',String(e.newState==='open')));
  mobileLayout.addEventListener('change',()=>{syncMobileOptions();requestAnimationFrame(()=>{resize();if(!mobileLayout.matches||mobileView==='map'){renderScene();if($('#follow-event').checked)focusScene(false);}});});
  compactTimeline.addEventListener('change',syncMobileOptions);
  syncMobileOptions();
  for(const [type,color]of [['military','#a94f3c'],['supply','#3d8299'],['policy','#a38239'],['rail','#7c7763']])defs.append('marker').attr('id','arrow-'+type).attr('viewBox','0 0 10 10').attr('refX',8).attr('refY',5).attr('markerWidth',6).attr('markerHeight',6).attr('orient','auto').append('path').attr('d','M0,0L10,5L0,10Z').attr('fill',color);
  const zoom=d3.zoom().scaleExtent([.55,24]).filter(e=>e.type==='wheel').on('zoom',e=>{transform=e.transform;base.attr('transform',transform);if(e.sourceEvent)setFollow(false);drawScreen();});
  svg.call(zoom).on('mousedown.zoom',null).on('dblclick.zoom',null).on('touchstart.zoom',null).on('touchmove.zoom',null).on('touchend.zoom',null);
  function cur(){return E[state.index];}function scene(){return cur().steps[state.step].scene;}function checked(key){return $('#layer-'+key).checked;}
  function visibleIndices(){return E.map((e,i)=>({e,i})).filter(({e})=>state.period==='all'||e.period===state.period).map(x=>x.i);}
  function periodName(id){return PERIODS.find(p=>p.id===id)?.name||id;}
  function yearText(year){return year<0?'公元前'+Math.abs(year)+'年':year+'年';}
  function referenceMap(){return (window.ATLAS_HISTORY_MAPS.referenceMaps||[]).filter(m=>cur().year>=m.validFrom&&cur().year<=m.validTo).sort((a,b)=>Math.abs((a.year??cur().year)-cur().year)-Math.abs((b.year??cur().year)-cur().year))[0]||null;}
  function assetURL(file){return file.startsWith('data:')?file:'assets/'+file;}
  function referenceMarkup(map){return map?`<div class="reference-preview"><strong>${escape(map.title)}</strong>${map.file?`<button type="button" class="reference-open" aria-label="放大独立史图：${escape(map.title)}"><img src="${assetURL(map.file)}" alt="${escape(map.title)}" loading="lazy"><span>放大史图对照 ↗</span></button>`:''}<p>${escape(map.notes)}</p><p>${escape(map.credit)} · ${escape(map.license)}</p><a href="${escape(map.url)}" target="_blank" rel="noopener noreferrer">原始史图与许可 ↗</a></div>`:'';}
  function openReference(){const map=referenceMap();if(!map?.file)return;$('#reference-map-title').textContent=map.title;$('#reference-map-body').innerHTML=`<p>${map.year?escape(yearText(map.year)+'史图；当前事件：'+dateLabel(cur())):'原始资料页未标明代表年份。'}。独立阅读，不与主地图上的事件点配准。</p><img src="${assetURL(map.file)}" alt="${escape(map.title)}"><p>${escape(map.notes)}</p><p>${escape(map.credit)} · <a href="${escape(map.licenseUrl||map.url)}" target="_blank" rel="noopener noreferrer">${escape(map.license)}</a> · <a href="${escape(map.url)}" target="_blank" rel="noopener noreferrer">出处</a></p>`;$('#reference-map-dialog').showModal();}
  function politySnapshot(){return MAP_LOGIC.selectSnapshot(MAPS,cur().year,state.mapYear);}
  function updatePolityInfo(){
    const snap=politySnapshot(),reference=referenceMap(),input=$('#layer-polities'),manual=state.mapYear!=='auto';input.disabled=!snap;
    const gap=snap?Math.abs(snap.year-cur().year):0;
    const text=snap?`${yearText(snap.year)}地图参照${gap?'，与事件相差'+gap+'年':'，与事件同年'}。${manual?'当前为手动对照；切换事件后恢复跟随。':''}概略范围不等于直接行政控制或事件当日战线。`:(cur().year< -1600?'本阶段不将考古文化分布画成国家疆域。可选择后续年份地图作对照。':'本事件年段尚无通过核对的范围图。可选择已有地图年份作对照，地点与路线仍可阅读。');
    $('#polity-availability').textContent=text;$('#polity-status').textContent=text;$('#polity-year').value=state.mapYear;
    $('#polity-summary').textContent=snap?`政权参照 · ${snap.year<0?'前'+Math.abs(snap.year):snap.year}年${gap?' · 相差'+gap+'年':''} · ${snap.features.length}个范围`:reference?`本年范围暂缺 · ${reference.year?yearText(reference.year)+'史图对照':'元代资料对照'}`:'政权范围暂缺 · 可选年份对照';
    $('#map-baseline').textContent=checked('polities')&&snap?`${yearText(snap.year)}政权范围参照 · ${gap?'非事件当日疆域':'概略边界'}`:'全国自然地理参考 · 事件位置为概略定位';
    $('#polity-legend').innerHTML=snap?snap.features.map((f,i)=>{const name=MAP_LOGIC.polityName(f);return `<button type="button" data-polity="${i}" aria-pressed="${state.polity===name}"><i style="background:${MAP_LOGIC.polityColor(name)}"></i>${escape(name)}</button>`;}).join(''):'';
    $('#polity-notes').textContent=snap?(Array.isArray(snap.notes)?snap.notes.join(' '):snap.notes||''):'尚未核实的势力不补造边界；空白不代表当时无人活动或无政治组织。';
    const sources=snap?(snap.sourceIds||[]).map(k=>window.ATLAS_HISTORY_MAPS.sources?.[k]).filter(Boolean):[];
    $('#polity-sources').innerHTML=sources.map(s=>`<a href="${escape(s.url)}" target="_blank" rel="noopener noreferrer">${escape(s.name||s.title)} ↗</a>`).join('');
    $('#polity-reference').innerHTML=referenceMarkup(reference);$('#polity-reference .reference-open')?.addEventListener('click',openReference);
    const panel=$('#polity-readout');if(panel.dataset.event!==cur().id){panel.dataset.event=cur().id;if(!snap&&reference?.file)panel.open=true;else panel.open=false;}
    $('#polity-legend').querySelectorAll('[data-polity]').forEach(b=>b.addEventListener('click',()=>showPolity(Number(b.dataset.polity))));
  }
  function human(d){const [y,m,day]=d.split('-').map(Number);return `${y}年${m}月${day}日`;}
  function dateLabel(e){return e.dateLabel||human(e.date);}
  function escape(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  function coord(key){return P[key].coord;}function point(key){return transform.apply(projection(coord(key)));}
  function inFrame(p,pad=15){return p[0]>-pad&&p[0]<width+pad&&p[1]>-pad&&p[1]<height+pad;}
  function persist(){try{history.replaceState(null,'','?'+new URLSearchParams({event:cur().id,view:state.view,tab:state.tab,lens:lensKeys[state.step],period:state.period,map:state.mapYear}));}catch{}}
  function setFollow(v){$('#follow-event').checked=v;$('#map-tip').textContent=v?'按住拖动 · 滚轮缩放 · 点击地点聚焦':'手动浏览中 · 点击“聚焦本事件”返回解读地点';}
  function refs(keys){return [...new Set(keys)].map(k=>{
    const evidence=cur().audit?.evidence?.filter(x=>x.sourceId===k)||[],locators=[...new Set(evidence.map(x=>x.locator))],locator=locators.length?locators.join('；'):S[k].locator;
    return `<a href="${escape(S[k].url)}" target="_blank" rel="noopener noreferrer">${S[k].role==='background'?'目录入口 · ':''}${escape(S[k].name)} ↗${locator?`<small class="citation-location">核对位置：${escape(locator)}</small>`:''}</a>`;
  }).join('');}
  function auditMarkup(){
    const audit=cur().audit;if(!audit)return '';
    return `<details class="event-audit"><summary>逐条核查 · ${audit.status==='reviewed'?'核心史实已对照':'仍有待核项'} · 查看依据与边界</summary><p class="reading-hint">核查日期：${escape(audit.reviewedAt)}。核心史实对照不等于全部细节没有争议。</p>${audit.findings.map(x=>`<p>${escape(x)}</p>`).join('')}<p><strong>军队与路线：</strong>${escape(audit.routeAssessment)}</p><p><strong>解释与不确定性：</strong>${escape(audit.uncertainty)}</p>${audit.evidence.map(x=>`<p><a href="${escape(x.url)}" target="_blank" rel="noopener noreferrer">${escape(x.name)} ↗</a><small class="citation-location">${escape(x.locator)}<br>支撑：${escape(x.supports)}</small></p>`).join('')}<a href="event-reviews.html#${escape(cur().id)}" target="_blank" rel="noopener noreferrer">完整核查清单 ↗</a></details>`;
  }

  function stop(){state.playing=false;clearInterval(timer);timer=null;$('#play').textContent='▶ 播放';$('#play').setAttribute('aria-pressed','false');}
  function jump(i,{pause=true}={}){if(pause)stop();state.index=Math.max(0,Math.min(E.length-1,i));if(state.period!=='all'&&cur().period!==state.period)state.period='all';state.step=state.tab==='politics'?3:0;state.focus=null;state.customPoint=null;state.mapYear='auto';state.polity=null;hideSelection();renderStory();resetMobileReading();renderTime();renderScene();if($('#follow-event').checked)focusScene(false);persist();}
  function setStep(i){state.step=i;$('#mobile-map-hint').textContent=stepNames[i]+' · '+cur().short;state.focus=null;state.customPoint=null;hideSelection();setFollow(true);updateStepCards();renderScene();focusScene(true);persist();}
  function storyImages(){
    const e=cur(),images=(e.portraits||[]).slice(0,1).map(id=>window.ATLAS_PHOTOS[id]);
    if(e.photo)images.push(window.ATLAS_PHOTOS[e.photo]);
    const map=referenceMap();
    if(map?.file)images.push({...map,kind:'map',caption:yearText(map.year)+'史图；当前事件：'+dateLabel(e)+'。'+map.notes,source:map.url});
    return images;
  }
  function galleryMarkup(){
    const images=storyImages();
    return images.length?`<section class="story-gallery" aria-label="相关图像"><div class="gallery-heading"><span class="section-label">图像参照</span><span>点击放大 · 查看年代与出处</span></div><div class="gallery-grid" style="--image-count:${images.length}">${images.map((image,i)=>`<button type="button" class="gallery-card" data-image="${i}" aria-label="放大：${escape(image.title)}"><span class="gallery-image"><img src="${assetURL(image.file)}" alt="${escape(image.caption)}" loading="lazy" decoding="async"></span><small>${image.kind==='portrait'?'人物图像':image.kind==='map'?yearText(image.year)+'史图':'文物 · 时代参照'}</small><strong>${escape(image.title)}</strong></button>`).join('')}</div></section>`:'';
  }
  function openStoryImage(index){
    const image=storyImages()[index];if(!image)return;
    $('#illustration-title').textContent=image.title;
    $('#illustration-body').innerHTML=`<img src="${assetURL(image.file)}" alt="${escape(image.caption)}"><p>${escape(image.caption)}</p><p class="image-credit">${escape(image.credit)} · <a href="${escape(image.licenseUrl||image.source)}" target="_blank" rel="noopener noreferrer">${escape(image.license)}</a> · <a href="${escape(image.source)}" target="_blank" rel="noopener noreferrer">原始出处 ↗</a></p>`;
    $('#illustration-dialog').showModal();
  }
  function renderStory(){
    const e=cur();
    $('#story').innerHTML=`<div class="story-time"><time>${escape(dateLabel(e))}</time><span class="kind">${e.kind}</span><span>${escape(e.actualPlace||P[e.place].name)}</span></div><h1 class="story-title">${escape(e.title)}</h1><p class="story-summary">${escape(e.summary)}</p>${e.spatialRole!=='发生地点'?`<p class="spatial-role">地图位置：${escape(e.spatialRole)}。${e.actualPlace?'实际发生地：'+escape(e.actualPlace)+'。':''}</p>`:''}<div class="story-tabs" role="tablist" aria-label="历史学习方式">${[['chain','因果导读'],['evidence','资料详读'],['politics','政治与今天']].map(([k,label])=>`<button type="button" id="tab-${k}" role="tab" aria-controls="story-content" aria-selected="${state.tab===k}" tabindex="${state.tab===k?'0':'-1'}" data-tab="${k}">${label}</button>`).join('')}</div>${galleryMarkup()}<section id="story-content" role="tabpanel" aria-labelledby="tab-${state.tab}"></section>`;
    $('#story').querySelectorAll('[data-tab]').forEach(b=>{
      b.addEventListener('click',()=>changeTab(b.dataset.tab));
      b.addEventListener('keydown',ev=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(ev.key))return;ev.preventDefault();const tabs=['chain','evidence','politics'];let n=tabs.indexOf(state.tab);n=ev.key==='Home'?0:ev.key==='End'?2:(n+(ev.key==='ArrowRight'?1:2))%3;changeTab(tabs[n]);$('#tab-'+state.tab).focus({preventScroll:true});});
    });
    $('#story').querySelectorAll('[data-image]').forEach(b=>b.addEventListener('click',()=>openStoryImage(Number(b.dataset.image))));
    renderContent();$('.story-panel').scrollTop=0;
  }
  function changeTab(tab){state.tab=tab;if(tab==='politics')state.step=3;$('#story').querySelectorAll('[data-tab]').forEach(b=>{b.setAttribute('aria-selected',String(b.dataset.tab===tab));b.tabIndex=b.dataset.tab===tab?0:-1;});$('#story-content').setAttribute('aria-labelledby','tab-'+tab);renderContent();renderScene();if($('#follow-event').checked)focusScene(true);persist();}
  function anchorMarkup(){return `<div class="anchor-section"><span class="section-label">在地图上看 · 点击地点可聚焦</span><div class="anchor-chips">${[...new Set(scene().places)].map((key,i)=>`<button type="button" data-place="${key}">${i+1} · ${escape(P[key].name)}</button>`).join('')}</div></div>`;}
  function linkMarkup(){return cur().links.map(([id,type,note])=>{const e=E.find(x=>x.id===id);if(!e)return '';return `<button type="button" class="related-card" data-related="${id}"><small>${escape(type)} · ${escape(dateLabel(e))}</small><strong>${escape(e.title)} ↗</strong><p>${escape(note)}</p></button>`;}).join('');}
  function reflectionMarkup(){const r=cur().reflection;return `<div class="reflection-box"><h3>今天的启发 <span class="eyebrow">教学分析</span></h3><h4>可以比较的机制</h4><p>${escape(r.mechanism)}</p><h4>应用到公共治理，可以怎样提问</h4><p>${escape(r.application)}</p><h4>类比的边界</h4><p class="limit">${escape(r.limit)}</p><h4>留给你的问题</h4><p>${escape(r.question)}</p></div>`;}
  function routeMarkup(){const routes=cur().routes||[];return routes.length?`<details class="route-reader"><summary>本事件 ${routes.length} 条行动与联系线路</summary><p>点选一条在地图上演示关键节点。播放速度不代表历史耗时，连线不等于精确古道。</p>${routes.map((r,i)=>`<button type="button" data-trace-route="${i}"><strong>${escape(r.label||'关键节点联系')}</strong><span>${r.keys.map(k=>escape(P[k].name.split(/[（(]/)[0])).join(' → ')}</span><small>在地图上演示 →</small></button>`).join('')}</details>`:'';}
  function traceRoute(index,trigger){
    const route=cur().routes[index];if(!route)return;setStep(1);$('#layer-routes').checked=true;setMobileView('map',trigger);renderScene();
    const ps=route.keys.map(k=>projection(coord(k))),xs=ps.map(p=>p[0]),ys=ps.map(p=>p[1]),cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2,k=Math.max(.8,Math.min(12,(width-130)/Math.max(30,Math.max(...xs)-Math.min(...xs)),Math.max(130,height-300)/Math.max(30,Math.max(...ys)-Math.min(...ys))));
    applyCamera(d3.zoomIdentity.translate(width*.5,height*.43).scale(k).translate(-cx,-cy));
    base.selectAll('.route').filter(function(){return this.getAttribute('data-route-label')===route.label;}).each(function(){const path=d3.select(this),length=this.getTotalLength();path.classed('route-tracing',true);if(!reduced)path.attr('stroke-dasharray',`${length} ${length}`).attr('stroke-dashoffset',length).transition().duration(1600).ease(d3.easeLinear).attr('stroke-dashoffset',0).on('end',()=>path.attr('stroke-dasharray',null).attr('stroke-dashoffset',null));});
    $('#selection-body').innerHTML=`<h3>${escape(route.label||'关键节点联系')}</h3><p>${route.keys.map(k=>escape(P[k].name)).join(' → ')}</p><p>${escape(cur().geography)}</p><p class="location-note">按已收录节点演示，不复原每日行军、精确道路或实时兵力。</p>${refs(cur().sources)}`;$('#map-selection').hidden=false;
  }
  function renderContent(){
    const e=cur(),panel=$('#story-content');
    if(state.tab==='chain')panel.innerHTML=`<p class="reading-hint">点选一环，右侧地图会突出对应地点、河流与联系。</p><div class="causal-chain">${e.steps.map((s,i)=>`<div class="causal-step"><button type="button" class="causal-card" data-step="${i}" aria-pressed="${i===state.step}"><span class="step-top"><span class="step-number">0${i+1}</span><span class="step-label">${stepNames[i]}</span><span class="step-badge ${s.interpretation?'analysis':''}">${i===4?'教学分析':s.interpretation?'历史解释':'资料事实'}</span></span><span class="step-title">${escape(s.title)}</span><span class="step-body">${escape(s.text)}</span></button><button type="button" class="step-map-link" data-map-step="${i}" aria-label="查看对应地图：${escape(s.title)}">查看对应地图 <span aria-hidden="true">→</span></button></div>`).join('')}</div><div id="active-anchors">${anchorMarkup()}</div><div class="source-links" id="active-sources">${refs(e.steps[state.step].refs)}</div><button type="button" class="text-button" id="open-politics">追踪政治后果与今天的启发 →</button>`;
    else if(state.tab==='evidence'){
      panel.innerHTML=`<p class="reading-hint">先看资料与年代，再区分史实、考古发现与历史解释。</p>${e.readings.map(r=>`<article class="evidence-card"><div class="evidence-kind">${r.interpretation?'历史解释 · 与事实区分':'史料阅读'}</div><h3>${escape(r.label)}</h3><p>${escape(r.text)}</p>${refs(r.refs)}</article>`).join('')}<div class="source-links"><span class="section-label">本事件全部资料</span>${refs(e.sources)}</div><p class="thought">${escape(e.question)}</p>`;
    }else panel.innerHTML=`<span class="section-label">当时的政治变化 · 历史解释</span><p class="politics-copy">${escape(e.politics)}</p><p class="reading-hint">关联不等于唯一原因。点击节点核对先后、行动与制度变化。</p>${linkMarkup()}${reflectionMarkup()}<div class="source-links">${refs(e.sources)}</div>`;
    if(state.tab==='chain')panel.insertAdjacentHTML('afterbegin',routeMarkup());
    if(e.audit)panel.insertAdjacentHTML('afterbegin',auditMarkup());
    if(e.evidenceNotes&&!e.audit)panel.insertAdjacentHTML('afterbegin',`<p class="evidence-review"><strong>史料核对说明</strong>${escape(e.evidenceNotes)}</p>`);
    wireContent();
  }
  function wireContent(){
    $('#story-content').querySelectorAll('[data-trace-route]').forEach(b=>b.addEventListener('click',()=>traceRoute(Number(b.dataset.traceRoute),b)));
    $('#story-content').querySelectorAll('[data-step]').forEach(b=>b.addEventListener('click',()=>setStep(Number(b.dataset.step))));
    $('#story-content').querySelectorAll('[data-place]').forEach(b=>b.addEventListener('click',()=>openPlaceOnMap(b.dataset.place,b)));
    $('#story-content').querySelectorAll('[data-map-step]').forEach(b=>b.addEventListener('click',()=>{setStep(Number(b.dataset.mapStep));setMobileView('map',b);}));
    $('#story-content').querySelectorAll('[data-related]').forEach(b=>b.addEventListener('click',()=>{setFollow(true);jump(E.findIndex(e=>e.id===b.dataset.related));}));
    $('#open-politics')?.addEventListener('click',()=>changeTab('politics'));
  }
  function updateStepCards(){
    if(state.tab!=='chain')return;
    $('#story-content').querySelectorAll('[data-step]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.step)===state.step)));
    $('#active-anchors').innerHTML=anchorMarkup();$('#active-sources').innerHTML=refs(cur().steps[state.step].refs);
    $('#active-anchors').querySelectorAll('[data-place]').forEach(b=>b.addEventListener('click',()=>openPlaceOnMap(b.dataset.place,b)));
  }
  function renderTime(){
    const e=cur(),list=visibleIndices(),position=list.indexOf(state.index);$('#event-count').textContent=E.length;$('#step-label').textContent=`${String(position+1).padStart(2,'0')} / ${list.length}`;$('#previous').disabled=position<=0;$('#next').disabled=position===list.length-1;
    $('#time-slider').max=Math.max(0,list.length-1);$('#time-slider').value=Math.max(0,position);$('#time-slider').setAttribute('aria-valuetext',dateLabel(e)+' '+e.title);
    $('#map-phase').textContent=periodName(e.period);$('#map-date').textContent=dateLabel(e);$('#map-event').textContent=e.short;
    $('#timeline-current').textContent=dateLabel(e);$('#timeline-current-title').textContent=e.title;$('#timeline-count').textContent=`${state.period==='all'?'通史主线':periodName(state.period)} ${list.length}个节点 · 当前${position+1}`;
    $('#view-china').setAttribute('aria-pressed',String(state.view==='china'));$('#view-event').setAttribute('aria-pressed',String(state.view==='event'));
    const n=mobileLayout.matches?4:7,start=Math.max(0,Math.min(list.length-n,position-Math.floor(n/2)));
    $('#timeline-marks').innerHTML=list.slice(start,start+n).map(i=>{const x=E[i];return `<button type="button" data-index="${i}" aria-current="${i===state.index}" aria-label="${escape(dateLabel(x)+' '+x.title)}"><time>${escape(x.year<0?'前'+Math.abs(x.year):String(x.year))}</time>${escape(x.short)}</button>`;}).join('');
    $('#timeline-marks').querySelectorAll('[data-index]').forEach(b=>b.addEventListener('click',()=>jump(Number(b.dataset.index))));
    $('#period-select').value=state.period;$('#catalog-period').value=state.period;updatePolityInfo();
  }
  function drawSummary(){
    const s=cur().steps[state.step],m=scene();$('#lens-summary').innerHTML=`<span class="lens-kicker">${stepNames[state.step]} · ${state.step===4?'教学分析':s.interpretation?'历史解释':'资料事实'}</span><strong>${escape(s.title)}</strong><p>${m.places.map((key,i)=>`${i+1} ${escape(P[key].name)}`).join('　')}</p>${m.note?`<p class="evidence-note">${escape(m.note)}</p>`:''}`;
  }
  function projectionForView(){
    projection=d3.geoMercator().fitExtent([[22,80],[width-22,height-100]],{type:'MultiPoint',coordinates:[[73,18],[135,54]]}).clipExtent([[-width*12,-height*12],[width*13,height*13]]);
  }
  function resize(reset=false){
    const r=$('.map-panel').getBoundingClientRect();if(!r.width||!r.height)return;
    if(!reset&&Math.abs(r.width-width)<.5&&Math.abs(r.height-height)<.5)return;
    const oldCentre=ready?projection.invert(transform.invert([width/2,height*.45])):null,oldK=transform.k;width=r.width;height=r.height;svg.attr('viewBox',`0 0 ${width} ${height}`);projectionForView();ready=true;
    const target=!reset&&oldCentre?cameraAt(oldCentre,oldK):d3.zoomIdentity;svg.call(zoom.transform,target);renderScene();renderTime();if($('#follow-event').checked)focusScene(false);
  }
  function cameraAt(c,k){const p=projection(c);return d3.zoomIdentity.translate(width*.5,height*.43).scale(Math.max(.55,Math.min(24,k))).translate(-p[0],-p[1]);}
  function applyCamera(target,animate=false){svg.interrupt();if(animate&&!reduced)svg.transition().duration(420).call(zoom.transform,target);else svg.call(zoom.transform,target);}
  function focusScene(animate=false){
    if(!ready)return;state.view='event';const keys=[...new Set(scene().places)].filter(k=>P[k]);if(!keys.length)return;renderTime();
    const ps=keys.map(k=>projection(coord(k)));if(ps.length===1){applyCamera(cameraAt(coord(keys[0]),4),animate);return;}
    const xs=ps.map(p=>p[0]),ys=ps.map(p=>p[1]),dx=Math.max(...xs)-Math.min(...xs),dy=Math.max(...ys)-Math.min(...ys),availableH=Math.max(150,height-(innerWidth<=1000&&innerWidth>600?350:290)),availableW=Math.max(150,width-135),k=Math.max(.65,Math.min(18,availableW/Math.max(16,dx),availableH/Math.max(20,dy)));
    const cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2;applyCamera(d3.zoomIdentity.translate(width*.5,height*.42).scale(k).translate(-cx,-cy),animate);
  }
  function setView(v){state.view=v;hideSelection();if(v==='event'){setFollow(true);focusScene(true);}else{setFollow(false);applyCamera(d3.zoomIdentity);renderTime();}renderScene();persist();}
  function focusPlace(key,show=true){if(!P[key]||!ready)return;stop();setFollow(false);state.focus=key;state.customPoint=null;state.view='event';applyCamera(cameraAt(coord(key),Math.max(5,transform.k)),true);$('#map-announcement').textContent='已聚焦'+P[key].name;if(show)showPlace(key);drawScreen();renderTime();persist();}
  function getForces(){return (cur().forces||[]).map((f,i)=>({...f,nations:[],side:i%2?'qing':'allied',note:f.note||'相关历史地点的概略标示，不复原每日营地、兵力或完整部署。'}));}
  function drawRoster(){
    const f=getForces(),box=$('#army-roster');box.hidden=!checked('armies')||!f.length;if(box.hidden)return;
    box.innerHTML=`<details ${innerWidth>900?'open':''}><summary>本节点相关力量 · ${f.length}组</summary>${f.map((x,i)=>`<button type="button" class="roster-force" data-force="${i}"><span class="roster-symbol ${x.side}">${x.side==='allied'?'◆':x.side==='qing'?'▲':'◇'}</span><span>${x.name}<small>${P[x.place].name}</small></span></button>`).join('')}${f[0]?.nations?.length?`<div class="nations">${f[0].nations.map(n=>`<span>${n}</span>`).join('')}</div>`:''}<p class="roster-note">点选部队：聚焦节点并查看依据</p></details>`;
    box.querySelectorAll('[data-force]').forEach(b=>b.addEventListener('click',()=>showForce(f[Number(b.dataset.force)])));
  }
  function showForce(f){focusPlace(f.place,false);$('#selection-body').innerHTML=`<h3>${escape(f.name)}</h3><p>${escape(f.note)}</p><p class="location-note">${escape(P[f.place].name)} · 城市或战役节点级示意</p>${refs(cur().sources)}`;$('#map-selection').hidden=false;}
  function showPolity(index){
    const snap=politySnapshot(),f=snap?.features[index];if(!f)return;const name=MAP_LOGIC.polityName(f);state.polity=state.polity===name?null:name;renderScene();
    $('#selection-body').innerHTML=`<h3>${escape(name)}</h3><p>${escape(yearText(snap.year))}范围参照，当前事件为${escape(dateLabel(cur()))}。这幅地图不能表示两个年份之间每次扩张、收缩或实际控制变化。</p><p>${escape(f.properties?.note||f.properties?.notes||'大陆尺度概略范围；相邻空白及缺少的岛屿不能解读为没有政治组织或不存在统治关系。')}</p><p class="location-note">完整精度与出处请展开“政权分布”。</p>`;$('#map-selection').hidden=false;
  }
  function hideSelection(){$('#map-selection').hidden=true;}
  function showPlace(key){
    const p=P[key],list=E.filter(e=>e.place===key||e.places.includes(key)||e.places.some(k=>d3.geoDistance(p.coord,P[k].coord)*6371<20));
    $('#selection-body').innerHTML=`<h3>${escape(p.name)}</h3><p>已聚焦此地点。${list.length?`此地及附近20公里内有${list.length}个已收录事件或解读，可继续切换。`:'当前专题暂未收录此处的独立事件。'}</p>${list.map(e=>`<button type="button" class="selection-link" data-related="${e.id}"><small>${escape(dateLabel(e))} · ${e.place===key?escape(e.spatialRole):'解读关联地点'}</small>${escape(e.title)} →</button>`).join('')}`;
    $('#map-selection').hidden=false;$('#selection-body').querySelectorAll('[data-related]').forEach(b=>b.addEventListener('click',()=>{setFollow(true);jump(E.findIndex(e=>e.id===b.dataset.related));}));
  }
  function showPoint(c){
    state.customPoint=c;state.focus=null;const nearest=Object.entries(P).map(([key,p])=>({key,d:d3.geoDistance(c,p.coord)*6371})).sort((a,b)=>a.d-b.d)[0];
    $('#selection-body').innerHTML=`<h3>所选地图位置</h3><p>${c[0].toFixed(2)}°E，${c[1].toFixed(2)}°N</p><button class="primary-action" id="point-focus">聚焦这一点</button>${nearest&&nearest.d<200?`<p>附近已收录地点：${escape(P[nearest.key].name)}（约${Math.round(nearest.d)}公里直线距离）</p><button type="button" class="selection-link" id="nearest-place">查看这个地点的历史关联 →</button>`:'<p>附近尚未收录事件，不能据此判断这里没有历史活动。</p>'}`;
    $('#map-selection').hidden=false;$('#point-focus').addEventListener('click',()=>{setFollow(false);applyCamera(cameraAt(c,Math.max(transform.k,2.5)),true);});$('#nearest-place')?.addEventListener('click',()=>focusPlace(nearest.key));drawScreen();
  }
  function defaultRoutes(){return [];}
  function renderScene(){
    if(!ready)return;base.selectAll('*').remove();const path=d3.geoPath(projection),s=scene();
    base.append('path').datum(d3.geoGraticule().step([5,5])()).attr('class','graticule').attr('d',path);
    base.selectAll('.country').data(ATLAS_GEO.countries.features).join('path').attr('class','country neutral').attr('d',path);
    drawRelief(path);drawPolities(path);
    if(checked('rivers'))base.selectAll('.lake').data(ATLAS_GEO.lakes.features).join('path').attr('class','lake').attr('d',path);
    if(checked('rivers'))base.selectAll('.river').data(ATLAS_GEO.rivers.features).join('path').attr('class',f=>'river'+(s.rivers?.includes(f.properties.name)?' highlight':'')).attr('d',path);
    if(checked('routes'))for(const r of s.routes.length?s.routes:defaultRoutes()){
      const keys=r.keys.filter(k=>P[k]);if(keys.length<2)continue;
      base.append('path').datum({type:'LineString',coordinates:keys.map(coord)}).attr('class','route '+r.type).attr('data-route-type',r.type).attr('data-route-label',r.label).attr('d',path).attr('marker-end',r.type==='policy'||r.type==='rail'?null:'url(#arrow-'+r.type+')');
    }
    base.attr('transform',transform);drawRoster();drawSummary();drawScreen();
  }
  function drawRelief(path){
    const enabled=checked('relief');$('#elevation-key').hidden=!enabled;
    if(!enabled||!window.ATLAS_RELIEF)return;
    let clip=defs.select('#relief-land-clip');
    if(clip.empty()){clip=defs.append('clipPath').attr('id','relief-land-clip');clip.append('path');}
    clip.select('path').datum(ATLAS_GEO.countries).attr('d',path);
    const relief=base.append('g').attr('class','relief-surface').attr('clip-path','url(#relief-land-clip)').attr('aria-hidden','true');
    for(const tile of ATLAS_RELIEF){const a=projection(tile.bounds[0]),b=projection(tile.bounds[1]);relief.append('image').attr('class','relief-image').attr('href','assets/'+tile.file).attr('x',a[0]).attr('y',a[1]).attr('width',b[0]-a[0]).attr('height',b[1]-a[1]).attr('preserveAspectRatio','none');}
  }
  function drawPolities(path){
    updatePolityInfo();const snap=politySnapshot();if(!checked('polities')||!snap)return;
    base.selectAll('.historical-polity').data(snap.features).join('path').attr('class','historical-polity').attr('d',path).attr('fill',f=>MAP_LOGIC.polityColor(MAP_LOGIC.polityName(f))).attr('stroke',f=>MAP_LOGIC.polityColor(MAP_LOGIC.polityName(f))).attr('fill-opacity',f=>state.polity===MAP_LOGIC.polityName(f) ? .32 : state.polity ? .08 : .20).attr('stroke-opacity',f=>!state.polity||state.polity===MAP_LOGIC.polityName(f) ? .85 : .3);
  }
  function drawScreen(){
    if(!projection||!el.getBoundingClientRect().width)return;screen.selectAll('*').remove();const e=cur(),s=scene(),detailed=state.view==='event'||transform.k>2;
    const snap=politySnapshot();
    if(checked('polities')&&snap){
      const occupied=[],cityPoints=scene().places.map(point);
      snap.features.forEach((f,i)=>{
        const name=MAP_LOGIC.polityName(f),c=f.properties?.labelCoord||d3.geoCentroid(f),origin=transform.apply(projection(c)),w=Math.min(170,name.length*12);
        const candidates=[[0,0],[0,30],[30,-25],[-30,-25],[0,-48],[48,16],[-48,16],[0,52]].map(([x,y])=>[origin[0]+x,origin[1]+y]);
        const p=candidates.find(p=>inFrame(p,-8)&&cityPoints.every(q=>Math.hypot(q[0]-p[0],q[1]-p[1])>23)&&!occupied.some(q=>Math.abs(q[0]-p[0])<(q[2]+w)/2+5&&Math.abs(q[1]-p[1])<24)&&d3.geoContains(f,projection.invert(transform.invert(p))));
        if(!p)return;occupied.push([p[0],p[1],w]);
        const g=screen.append('g').attr('class','map-pin polity-pin').attr('data-polity-index',i).attr('transform',`translate(${p})`);g.append('rect').attr('class','polity-hit').attr('x',-w/2-8).attr('y',-18).attr('width',w+16).attr('height',44).attr('fill','transparent');g.append('text').attr('class','polity-label').attr('text-anchor','middle').attr('fill',MAP_LOGIC.polityColor(name)).text(name.length>13?name.slice(0,12)+'…':name);g.append('title').text(name+' · '+yearText(snap.year)+'概略范围，点击查看说明');
      });
    }
    const sceneKeys=[...new Set(s.places)],visibleKeys=new Set([...sceneKeys,...(state.focus?[state.focus]:[])]);
    if(checked('cities'))for(const key of visibleKeys){const p=point(key);if(!inFrame(p,0))continue;const g=screen.append('g').attr('class','map-pin').attr('data-place',key).attr('transform',`translate(${p})`);g.append('circle').attr('class','city-hit').attr('r',17);g.append('circle').attr('class','place-dot').attr('r',2.4);const offsets={beijing:[-8,-14],tianjin:[-9,21],dagu:[10,5],langfang:[-9,-10],beicang:[-10,-9],yangcun:[-10,-10],tongzhou:[9,-6],shanghai:[10,12],nanjing:[-10,-9],wuchang:[-10,15]};let [dx,dy]=offsets[key]||[8,4];g.append('text').attr('class','place-label'+(state.focus===key?' focus':'')).attr('x',dx).attr('y',dy).attr('text-anchor',dx<0?'end':'start').text(P[key].name.split(/[（(]/)[0]);g.append('title').text(P[key].name+'，点击聚焦并查看关联事件');}
    if(checked('events')){
      const seen=new Set();for(const evt of E.slice(0,state.index+1).filter(x=>x.period===e.period)){if(seen.has(evt.place))continue;seen.add(evt.place);const p=point(evt.place);if(!inFrame(p))continue;const g=screen.append('g').attr('class','map-pin').attr('data-place',evt.place).attr('transform',`translate(${p})`);g.append('circle').attr('class','city-hit').attr('r',16);g.append('circle').attr('class','event-ring'+(evt.place===e.place?' current':'')+(evt.actualPlace?' impact':'')).attr('r',evt.place===e.place?6:3.5);}
    }
    sceneKeys.forEach((key,i)=>{const p=point(key);if(!inFrame(p))return;const g=screen.append('g').attr('class','map-pin').attr('data-place',key).attr('transform',`translate(${p})`);g.append('circle').attr('class','scene-halo').attr('r',17);g.append('circle').attr('class','city-hit').attr('r',19);g.append('circle').attr('class','anchor-number').attr('cx',11).attr('cy',-13).attr('r',8);g.append('text').attr('class','anchor-text').attr('x',11).attr('y',-10).text(i+1);});
    if(state.focus){const p=point(state.focus);if(inFrame(p))screen.append('circle').attr('class','focus-ring').attr('cx',p[0]).attr('cy',p[1]).attr('r',27);}
    if(checked('armies'))getForces().forEach((f,i)=>{const p=point(f.place);if(!inFrame(p))return;const dx=detailed?(f.side==='allied'?0:-80):(i%2?10:-10),dy=detailed?(f.side==='allied'?-43:26):-9,g=screen.append('g').attr('class','map-pin').attr('data-force-index',i).attr('transform',`translate(${p[0]+dx},${p[1]+dy})`),symbol=f.side==='allied'?'◆':f.side==='qing'?'▲':'◇';g.append('line').attr('class','force-leader').attr('x1',-dx).attr('y1',-dy).attr('x2',0).attr('y2',0);g.append('circle').attr('class','force-anchor').attr('cx',-dx).attr('cy',-dy).attr('r',2.5);g.append('circle').attr('class','city-hit').attr('r',17);if(detailed){const w=f.name.length*10+18;g.append('rect').attr('class','force-box '+f.side).attr('x',-w/2).attr('y',-11).attr('width',w).attr('height',22).attr('rx',3);}g.append('text').attr('class','force-label '+f.side).attr('text-anchor','middle').attr('y',4).text(detailed?symbol+' '+f.name:symbol);g.append('title').text(f.name+'，点击聚焦并查看军队与依据');});
    if(state.customPoint){const p=transform.apply(projection(state.customPoint));if(inFrame(p))screen.append('path').attr('class','point-mark').attr('d',`M${p[0]-10},${p[1]}h20M${p[0]},${p[1]-10}v20`);}
    drawTerrain();
  }
  // Labels stay in screen space: zoom reveals detail without enlarging the type.
  function drawTerrain(){
    const data=window.ATLAS_TERRAIN;if(!data||!checked('terrain'))return;
    const group=screen.insert('g',':first-child').attr('class','terrain-labels');
    const root=el.getBoundingClientRect(),sx=width/root.width,sy=height/root.height,blocked=[];
    const rectOf=node=>{const b=node.getBoundingClientRect();return {x:(b.left-root.left)*sx,y:(b.top-root.top)*sy,w:b.width*sx,h:b.height*sy};};
    // History, city labels, controls and reading panels always win a collision.
    screen.selectAll('.place-label,.polity-label,.region-label,.scene-halo,.anchor-number,.force-box,.force-label,.event-ring,.focus-ring,.point-mark').each(function(){blocked.push(rectOf(this));});
    for(const selector of ['.map-toolbar','.map-status','.polity-readout','.zoom-tools','.lens-summary','.army-roster','.map-selection','.map-foot','.map-tip','.layer-menu']){
      const node=$(selector);if(node&&!node.hidden&&getComputedStyle(node).display!=='none')blocked.push(rectOf(node));
    }
    if(checked('routes'))base.selectAll('.route').each(function(){const len=this.getTotalLength(),n=Math.min(180,Math.ceil(len*transform.k/18));for(let i=0;i<=n;i++){const p=this.getPointAtLength(len*i/Math.max(1,n)),t=transform.apply([p.x,p.y]);if(inFrame(t))blocked.push({x:t[0]-9,y:t[1]-9,w:18,h:18});}});
    const intersects=(a,b)=>a.x<b.x+b.w+6&&a.x+a.w+6>b.x&&a.y<b.y+b.h+5&&a.y+a.h+5>b.y;
    const pxDegree=Math.abs(projection([116,39])[0]-projection([117,39])[0])*transform.k;
    const detail=pxDegree>28,cap=Math.min(26,Math.max(8,Math.floor(width*height/23000)));let count=0;
    function place(text,candidates,kind,peak=null){
      if(count>=cap)return false;
      for(const c of candidates){
        if(!inFrame(c,0))continue;
        const g=group.append('g').attr('class','terrain-item '+kind).attr('transform',`translate(${c[0]},${c[1]}) rotate(${c[2]||0})`);
        const label=g.append('text').attr('class','terrain-label '+kind).attr('text-anchor',peak?'start':'middle').attr('x',peak?9:0).attr('y',peak?0:4).text(text);
        if(peak){g.append('path').attr('class','summit-symbol').attr('d','M-3,1L0,-5L3,1Z');g.append('text').attr('class','terrain-elevation').attr('x',9).attr('y',14).text((peak.approx?'约 ':'')+peak.elevation.toLocaleString('en-US')+' m');}
        const b=rectOf(g.node());
        if(b.x<10||b.y<10||b.x+b.w>width-10||b.y+b.h>height-12||blocked.some(r=>intersects(b,r))){g.remove();continue;}
        blocked.push(b);count++;return true;
      }return false;
    }
    const at=c=>transform.apply(projection(c));
    // River candidates come from the existing watercourse, never an invented line.
    if(checked('rivers')){
      const rivers=new Map();for(const f of ATLAS_GEO.rivers.features){const name=f.properties.name;if(!data.riverNames[name])continue;const parts=f.geometry.type==='LineString'?[f.geometry.coordinates]:f.geometry.type==='MultiLineString'?f.geometry.coordinates:[];if(!rivers.has(name))rivers.set(name,[]);rivers.get(name).push(...parts);}
      const priority=['Hai','Yongding','Huang','Chang Jiang','Yangtze','Tarim','Songhua','Heilong Jiang','Yarlung'];
      const drawn=new Set();
      for(const [name,lines]of [...rivers].sort((a,b)=>(scene().rivers?.includes(b[0])?100:0)+(priority.includes(b[0])?20-priority.indexOf(b[0]):0)-(scene().rivers?.includes(a[0])?100:0)-(priority.includes(a[0])?20-priority.indexOf(a[0]):0))){
        const label=data.riverNames[name];if(drawn.has(label)||(!detail&&!priority.includes(name)))continue;const candidates=[];
        for(const line of lines){const ps=line.map(at);let run=0;for(let i=1;i<ps.length;i++){const a=ps[i-1],b=ps[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]);run+=len;if(run<38||!inFrame(b,0))continue;run=0;let angle=Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI;if(angle>90)angle-=180;if(angle< -90)angle+=180;angle=Math.max(-55,Math.min(55,angle));candidates.push([b[0],b[1]-8,angle]);}}
        if(place(label,candidates,'water'))drawn.add(label);
      }
    }
    for(const peak of data.peaks){if(peak.detail&&!detail)continue;const p=at(peak.coord);place(peak.name,[[p[0],p[1]-3]],'peak',peak);}
    for(const region of data.regions){const candidates=[region.coord,...(detail?region.anchors||[]:[])].flatMap(c=>{const p=at(c);return [[p[0],p[1]],[p[0],p[1]-14],[p[0],p[1]+14]];});place(region.name,candidates,region.kind);}
  }
  function localPoint(e){const r=el.getBoundingClientRect();return [(e.clientX-r.left)*width/r.width,(e.clientY-r.top)*height/r.height];}
  el.addEventListener('pointerdown',e=>{
    if(e.button!==0||!e.isPrimary)return;svg.interrupt();const target=e.target.closest?.('[data-force-index],[data-place],[data-polity-index]');pan={id:e.pointerId,x:e.clientX,y:e.clientY,base:transform,moved:false,target:target?{place:target.dataset.place,force:target.dataset.forceIndex,polity:target.dataset.polityIndex}:null};el.setPointerCapture(e.pointerId);e.preventDefault();
  });
  el.addEventListener('pointermove',e=>{if(!pan||e.pointerId!==pan.id)return;const dx=e.clientX-pan.x,dy=e.clientY-pan.y;if(!pan.moved&&Math.hypot(dx,dy)<4)return;if(!pan.moved){pan.moved=true;setFollow(false);hideSelection();el.classList.add('dragging');$('#map-announcement').textContent='地图已进入手动浏览，拖动位置已保留';}svg.call(zoom.transform,d3.zoomIdentity.translate(pan.base.x+dx,pan.base.y+dy).scale(pan.base.k));e.preventDefault();});
  el.addEventListener('pointerup',e=>{if(!pan||e.pointerId!==pan.id)return;const done=pan;pan=null;el.classList.remove('dragging');if(el.hasPointerCapture(e.pointerId))el.releasePointerCapture(e.pointerId);if(done.moved){suppressClickUntil=Date.now()+220;return;}if(Date.now()<suppressClickUntil)return;if(done.target?.force!==undefined){const f=getForces()[Number(done.target.force)];if(f)showForce(f);}else if(done.target?.polity!==undefined){showPolity(Number(done.target.polity));}else if(done.target?.place)focusPlace(done.target.place);else{const c=projection.invert(transform.invert(localPoint(e)));if(c&&Number.isFinite(c[0])&&Number.isFinite(c[1]))showPoint(c);}});
  el.addEventListener('pointercancel',()=>{pan=null;el.classList.remove('dragging');});
  el.addEventListener('dblclick',e=>{e.preventDefault();const c=projection.invert(transform.invert(localPoint(e)));if(c){setFollow(false);state.customPoint=c;applyCamera(cameraAt(c,transform.k*1.8),true);}});
  el.addEventListener('keydown',e=>{const delta={ArrowLeft:[75,0],ArrowRight:[-75,0],ArrowUp:[0,75],ArrowDown:[0,-75]}[e.key];if(delta){e.preventDefault();setFollow(false);applyCamera(d3.zoomIdentity.translate(transform.x+delta[0],transform.y+delta[1]).scale(transform.k));}else if(['+','='].includes(e.key)){e.preventDefault();svg.call(zoom.scaleBy,1.4);}else if(e.key==='-'){e.preventDefault();svg.call(zoom.scaleBy,1/1.4);}});
  function locate(){const input=$('#place-search'),v=input.value.trim(),match=Object.entries(P).find(([,p])=>p.name===v)||Object.entries(P).find(([,p])=>p.name.includes(v)&&v);if(match){input.value=P[match[0]].name;focusPlace(match[0]);}else{$('#map-announcement').textContent='未找到地点，请从候选列表选择';input.setCustomValidity('请从候选列表选择一个已收录地点');input.reportValidity();}}
  $('#place-options').innerHTML=Object.values(P).map(p=>`<option value="${escape(p.name)}"></option>`).join('');$('#place-go').addEventListener('click',locate);$('#place-search').addEventListener('input',e=>e.target.setCustomValidity(''));$('#place-search').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();locate();}});
  $('#event-focus').addEventListener('click',()=>{hideSelection();setFollow(true);state.focus=null;state.customPoint=null;focusScene(true);});$('#follow-event').addEventListener('change',e=>{setFollow(e.target.checked);if(e.target.checked)focusScene(true);});
  $('#view-china').addEventListener('click',()=>setView('china'));$('#view-event').addEventListener('click',()=>setView('event'));$('#zoom-in').addEventListener('click',()=>{setFollow(false);svg.transition().duration(reduced?0:250).call(zoom.scaleBy,1.4);});$('#zoom-out').addEventListener('click',()=>{setFollow(false);svg.transition().duration(reduced?0:250).call(zoom.scaleBy,1/1.4);});$('#zoom-reset').addEventListener('click',()=>{hideSelection();state.focus=null;setFollow(false);applyCamera(d3.zoomIdentity,true);});
  $('#layer-open').addEventListener('click',()=>{const hidden=!$('#layer-menu').hidden;$('#layer-menu').hidden=hidden;$('#layer-open').setAttribute('aria-expanded',String(!hidden));drawScreen();});document.querySelectorAll('.layer-menu input').forEach(c=>c.addEventListener('change',renderScene));$('#selection-close').addEventListener('click',hideSelection);
  function moveEvent(delta,{pause=true}={}){const list=visibleIndices(),p=list.indexOf(state.index);jump(list[Math.max(0,Math.min(list.length-1,p+delta))],{pause});}
  $('#previous').addEventListener('click',()=>moveEvent(-1));$('#next').addEventListener('click',()=>moveEvent(1));$('#time-slider').addEventListener('input',e=>jump(visibleIndices()[Number(e.target.value)]));
  function setPeriod(id){state.period=id;setFollow(false);jump(visibleIndices()[0]);}
  $('#period-select').addEventListener('change',e=>setPeriod(e.target.value));
  function jumpToYear(){const input=$('#year-jump'),year=Number(input.value);if(!input.value||!Number.isInteger(year)||year===0||year< -700000||year>1839){input.setCustomValidity('请输入史前至1839年的整数年份，公元前用负数，没有公元0年');input.reportValidity();return;}input.setCustomValidity('');const index=E.reduce((best,e,i)=>Math.abs(e.year-year)<Math.abs(E[best].year-year)?i:best,0);state.period='all';jump(index);if($('#timeline-more').matches(':popover-open'))$('#timeline-more').hidePopover();$('#map-announcement').textContent='已跳到最接近'+yearText(year)+'的收录节点：'+dateLabel(cur());}
  $('#year-go').addEventListener('click',jumpToYear);$('#year-jump').addEventListener('input',e=>e.target.setCustomValidity(''));$('#year-jump').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();jumpToYear();}});
  function play(){if(state.playing){stop();return;}let list=visibleIndices();if(state.index===list.at(-1))jump(list[0]);state.playing=true;$('#play').textContent='Ⅱ 暂停';$('#play').setAttribute('aria-pressed','true');timer=setInterval(()=>{list=visibleIndices();if(state.index===list.at(-1)){stop();return;}moveEvent(1,{pause:false});if(state.index===list.at(-1))stop();},Number($('#speed').value));}$('#play').addEventListener('click',play);$('#speed').addEventListener('change',()=>{if(state.playing){stop();play();}});document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  const regionBoxes={north:[105,34,120,42],east:[117,23,123,35],south:[105,18,117,26],southwest:[97,24,108,34],northwest:[73,34,106,48],northeast:[118,39,136,54],plateau:[78,27,100,37]};
  function renderCatalog(){
    const needle=$('#event-search').value.trim().toLowerCase(),kind=$('#catalog-kind').value,box=regionBoxes[$('#catalog-region').value];
    const matches=visibleIndices().map(i=>({e:E[i],i})).filter(({e})=>(kind==='all'||e.kind===kind)&&(!box||e.places.some(k=>{const [x,y]=coord(k);return x>=box[0]&&x<=box[2]&&y>=box[1]&&y<=box[3];}))&&(!needle||[e.title,e.short,e.history,e.geography,e.politics,...e.steps.flatMap(s=>[s.title,s.text]),...e.readings.map(r=>r.text),...e.places.map(k=>P[k].name)].join(' ').toLowerCase().includes(needle)));
    $('#catalog-scope').textContent=`找到${matches.length}个节点 · 按关联地点筛选，可跨区；主线止于1839年`;
    $('#event-list').innerHTML=matches.map(({e,i})=>`<button type="button" class="catalog-item ${i===state.index?'active':''}" data-index="${i}"><time>${escape(dateLabel(e))}</time><strong>${escape(e.title)}<small>${escape(periodName(e.period))}</small></strong><span>${e.kind}</span></button>`).join('');$('#search-empty').hidden=matches.length>0;$('#event-list').querySelectorAll('[data-index]').forEach(b=>b.addEventListener('click',()=>{setFollow(false);jump(Number(b.dataset.index));$('#catalog-dialog').close();}));
  }
  $('#catalog-period').addEventListener('change',e=>{setPeriod(e.target.value);renderCatalog();});$('#catalog-kind').addEventListener('change',renderCatalog);$('#catalog-region').addEventListener('change',renderCatalog);
  $('#catalog-open').addEventListener('click',()=>{stop();$('#event-search').value='';$('#catalog-kind').value='all';$('#catalog-region').value='all';renderCatalog();$('#catalog-dialog').showModal();});$('#event-search').addEventListener('input',renderCatalog);$('#source-open').addEventListener('click',()=>{stop();$('#sources-dialog').showModal();});document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>document.getElementById(b.dataset.close).close()));document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target!==d)return;const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}));
  $('#source-list').innerHTML=[...new Map(Object.values(S).map(s=>[s.url,s])).values()].map(s=>`<div class="source-item"><span>${escape(s.role==='background'?'目录入口 · 用于检索，不作独立的逐句证据':s.type||'历史资料')}</span><a href="${s.url}" target="_blank" rel="noopener noreferrer">${escape(s.name)} ↗</a></div>`).join('');
  $('#map-gap-list').innerHTML=(window.ATLAS_HISTORY_MAPS.coverageGaps||[]).map(t=>`<li>${escape(t)}</li>`).join('');
  $('#reference-source-list').innerHTML=(window.ATLAS_HISTORY_MAPS.referenceMaps||[]).map(m=>`<div class="source-item"><a href="${escape(m.url)}" target="_blank" rel="noopener noreferrer">${escape(m.title)} ↗</a><p>${escape(m.credit)} · ${escape(m.license)}。${escape(m.notes)}</p></div>`).join('');
  $('#terrain-source-list').innerHTML=Object.values(window.ATLAS_TERRAIN?.sources||{}).map(s=>`<div class="source-item"><a href="${s.url}" target="_blank" rel="noopener noreferrer">${escape(s.name)} ↗</a></div>`).join('');
  const periodOptions='<option value="all">全部时期</option>'+PERIODS.map(p=>`<option value="${p.id}">${escape(p.name)}</option>`).join('');$('#period-select').innerHTML=periodOptions;$('#catalog-period').innerHTML=periodOptions;
  if(state.period!=='all'&&cur().period!==state.period)state.index=visibleIndices()[0];
  $('#coverage-description').textContent=`已纳入${PERIODS.length}个时期、${E.length}个专题节点和${Object.keys(P).length}处历史地理参照，覆盖史前至清前期。每个节点连接地理、行动、结果、政治与今天的提问。`;
  $('#map-coverage-description').textContent=`已提供${MAPS.length}幅不同年份的政权范围参照。其中自动匹配${E.filter(e=>MAP_LOGIC.selectSnapshot(MAPS,e.year,'auto')).length}／${E.length}个事件，其他事件仍可查看地形、地点与行动线，部分另附独立史图。地图显示真实参照年，不把相近年份的图当作事件当日疆域；并存势力使用不同色彩。点击地图上的政权名称或展开“政权分布”可查范围说明和来源，也可独立选择地图年份对照。缺乏合格数据的阶段保留空缺，不插值、不补画。`;
  $('#polity-year').innerHTML='<option value="auto">跟随当前历史事件</option>'+MAPS.map(m=>`<option value="${escape(m.id)}">${escape(yearText(m.year)+' · '+m.label)}</option>`).join('');
  $('#polity-year').addEventListener('change',e=>{state.mapYear=e.target.value;state.polity=null;$('#layer-polities').checked=true;hideSelection();renderScene();persist();});
  $('#polity-readout').addEventListener('toggle',()=>requestAnimationFrame(drawScreen));
  new ResizeObserver(()=>resize()).observe($('.map-panel'));renderStory();renderTime();resize(true);if(state.view==='event'&&ready)focusScene(false);persist();
})();
