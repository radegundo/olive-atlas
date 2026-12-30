/* Fixed Sentinel grid. Display bins are rounded to .01, separate from fitted inputs. */
const siteNames={'ESP-JAE':'Jaén','ESP-COR':'Córdoba','ESP-CRE':'Castilla-La Mancha','ESP-EXT':'Extremadura'};
const fieldState={site:'ESP-CRE',a:2023,b:2024,month:2,type:'photo',split:50,mask:'edges',weather:'rain'};
const earthRamp=[[127,71,37],[214,146,78],[229,202,114],[172,199,92],[99,173,83],[40,138,84],[18,102,79],[10,76,71],[9,53,60],[7,36,49]];
const changeRamp=[[170,67,41],[244,147,90],[249,208,161],[229,232,206],[167,213,181],[68,168,143],[20,103,92]];
function ramp(n,palette){
 const r=lim(n,0,1)*(palette.length-1),i=Math.min(Math.floor(r),palette.length-2),t=r-i;
 return palette[i].map((v,j)=>Math.round(v+(palette[i+1][j]-v)*t))
}
const siteKey=(y,m)=>y+'-'+monthPad(m);
function fieldsPage(){
 const state=fieldState;
 let records,imgs,field,dataA,dataB,maskBits,token=0,running=null,played=0;
 let selected=()=>siteKey(state.b,state.month),past=()=>siteKey(state.a,state.month);
 const years=Array.from({length:9},(_,i)=>2018+i);
 const dateMenu=(id,year)=>menu(id,id==='yearA'?'Earlier year':'Later year',years.filter(y=>id==='yearA'?y<2026:y>2018).map(y=>[y,y]),year);
 const typeItems=[['photo','Photos'],['index','NDVI'],['diff','Change'],['both','Photo + NDVI']];
 let half=state.month>6?'b':'a';
 el('work').innerHTML=`<div class="shell fieldPage">
  <div class="pageHead"><div><h1>Field history</h1><p class="lede">Compare the same square kilometre across years.</p></div>
  <div class="headControls">${link('atlas','Back to the map')}${dlBtn('saveField','Field CSV')}</div></div>
  <div class="fieldControls"><div><label for="site">Study site</label>${menu('site','Study site',siteOrder.map(k=>[k,siteNames[k]]),state.site,'bigSelect')}</div>
  <div><label for="month">Month</label>${menu('month','Month',monthLabel.map((n,i)=>[i+1,longMonth[i]]),state.month)}</div>
  <div><div class="controlLabel">Years</div><div class="groupDates">${dateMenu('yearA',state.a)} ${ico('arrow',15)} ${dateMenu('yearB',state.b)}</div></div>
  <span class="fieldResolution">Sentinel-2 &nbsp; / &nbsp; 10 m pixels</span></div>
  <div class="fieldLayout">
   <section class="panel visualPanel">
    <div class="row fieldOptions">${group('type','Image layer',typeItems,state.type)}${iconBtn('expandField','Enlarge field view','expand')}</div>
    <div id="imageShell">
    <div class="split" role="group" id="split">
      <canvas class="raster" width="100" height="100" id="leftPx"></canvas>
      <canvas class="raster" width="100" height="100" id="rightPx"></canvas>
      <svg id="oliveEdges" aria-hidden="true" viewBox="0 0 100 100" fill="none"><path class="outside" fill-rule="evenodd"/><path class="stroke" vector-effect="non-scaling-stroke"/><path class="boundary" vector-effect="non-scaling-stroke"/></svg>
      <div id="pixelGap" hidden></div>
      <span class="imgLabel a" id="firstLabel"></span><span class="imgLabel b" id="lastLabel"></span>
      <div id="handle">${ico('back',15)}${ico('chev',15)}</div>
      <input id="separator" aria-label="Move the comparison divider" type="range" min="0" max="100" value="${state.split}">
      <span class="north">N ↑</span><span class="scaleMeasure">200 m</span><span id="probe"></span>
    </div>
    <div class="row fieldCaption"><div class="footprint"><label for="restrict">Olive map</label>${menu('restrict','Olive map',[['edges','Outline'],['only','Isolate'],['off','Hide']],state.mask,'mini')}</div><span>10 m pixels · 1 km²</span></div>
    <div class="fieldScale" id="fieldScale"></div></div>
    <div class="row filmCaption"><button id="sweepYears" class="soft" type="button" aria-label="Play years" aria-pressed="false">${ico('play',14)} Play years</button><span class="tiny" id="fieldSpan"></span></div>
    <div class="strip" id="film"></div>
    <p class="small" id="fieldMethod"></p>
   </section>
   <div class="sideGrid">
    <section class="panel"><div class="row"><h2>Mapped olive parcels</h2><span class="tag" id="mappedArea"></span></div>
     <div id="fieldStats"></div>
     <p class="small">The outline follows 10 m pixels in the fixed olive map. Greenness is their median vegetation index (NDVI). Other plants and soil can affect it, and parcel boundaries can change.</p>
     <div id="sceneSources"></div>
    </section>
    <section class="panel calendarPanel">
     <div class="row"><h2>Monthly greenness</h2><span class="tag" id="usableCount"></span></div>
     <div class="halfYear">${group('half','Months to display',[['a','Jan – Jun'],['b','Jul – Dec']],half)}</div>
     <div id="calendar"></div>
     <div class="calendarRead" id="calendarRead"></div>
     <div class="row tiny"><span>Lower</span><span class="miniScale"></span><span>Higher</span><span class="missingKey">Gap</span></div>
     <p class="small">Select a month to compare years. Dashes mark missing or insufficient coverage.</p>
    </section>
   </div>
  </div>
  <section class="weatherBand" aria-labelledby="wxTitle">
   <div class="wxDetails">
    <div class="row"><h2 id="wxTitle">Weather over 90 days</h2><span id="weatherStamp" class="tag"></span></div>
    <div id="weatherReadings"></div>
    <p class="small">NASA POWER · Each point covers the previous 90 days. The comparison uses the same season over the prior 20 years. Hot days reached at least 35 °C.</p>
    <div id="fieldToReplay"></div>
   </div>
   <div class="wxSeries">
    <div class="row wxHead">${group('wxmetric','Weather variable',[['rain','Rainfall'],['heat','Hot days']],state.weather)}${dlBtn('saveWeather','Weather CSV')}</div>
    <div class="graph" id="weatherChart"></div>
    <div class="legend">${dot(chartColours.main,'90-day total')}${dot(chartColours.other,'20-year average')}</div>
   </div>
  </section>
  ${note('Contains modified Copernicus Sentinel data 2018–2026. Image processing and catalogue dates can be later than observation. The Spanish FEGA footprint is a fixed map with no verified campaign year.')}
  ${foot()}</div>`;
 const readers=()=>{records=dataRows(db.scenes.filter(v=>v.site===state.site),'period');field=db.fields[state.site];imgs=db.rgb[state.site]||{};maskBits=bytes(field.bits)};
 const inside=i=>Boolean(maskBits[i>>3]&(128>>(i&7)));
 // Trace only transitions in the archived 100 × 100 inclusion mask.
 // The outline is a grid boundary, separate from the observed colour and the missing-data hatch.
 function outline(){
   const svg=el('oliveEdges');
   svg.style.display=state.mask==='off'?'none':'block';
   svg.classList.toggle('isolate',state.mask==='only');
   if(state.mask==='off'||svg.dataset.site===state.site)return;
   let d='';
   for(let j=0;j<=100;j++){
     let h=-1,v=-1;
     for(let i=0;i<=100;i++){
       const horizontal=i<100&&((j>0&&inside((j-1)*100+i))!==(j<100&&inside(j*100+i)));
       const vertical=i<100&&((j>0&&inside(i*100+j-1))!==(j<100&&inside(i*100+j)));
       if(horizontal&&h<0)h=i;
       if(vertical&&v<0)v=i;
       if(!horizontal&&h>=0){d+='M'+h+' '+j+'H'+i;h=-1}
       if(!vertical&&v>=0){d+='M'+j+' '+v+'V'+i;v=-1}
     }
   }
   // The even-odd knockout keeps each included pixel clear, even around holes.
   let area='M0 0H100V100H0Z';
   for(let y=0;y<100;y++){
     for(let start=-1,x=0;x<=100;x++){
       if(x<100&&inside(y*100+x)){if(start<0)start=x}
       else if(start>=0){area+='M'+start+' '+y+'H'+x+'v1H'+start+'Z';start=-1}
     }
   }
   svg.querySelector('.outside').setAttribute('d',area);
   for(const p of svg.querySelectorAll('.stroke,.boundary'))p.setAttribute('d',d);
   svg.dataset.site=state.site
 }
 const fieldBytes=d=>field.layers[d]?bytes(field.layers[d]):null;
 const ndvi=n=>(n-101)/100;
 function clip(){
   el('split').style.setProperty('--divide',state.split+'%');
   el('separator').value=state.split;
   el('separator').setAttribute('aria-valuetext',state.split+'% from the left');
 }
 function drawIndex(canvas,arr,b=null){
   const ctx=canvas.getContext('2d'),image=ctx.createImageData(100,100);
   for(let i=0;i<10000;i++){
     if(!arr[i]||b&&!b[i])continue;
     const c=b?ramp(.5+(b[i]-arr[i])/40,changeRamp):ramp(ndvi(arr[i])/.82,earthRamp);
     image.data.set([...c,255],4*i)
   }
   ctx.putImageData(image,0,0)
 }
 async function imageLayer(canvas,period,t){
   if(!imgs[period])return false;
   const img=new Image();img.src=imgs[period];
   try{await img.decode()}catch{return false}
   if(t!==token)return false;
   const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0);
   return true
 }
 async function visual(){
    const t=++token;
    const a=el('leftPx'),b=el('rightPx'),single=state.type==='diff',both=state.type==='both',photo=state.type==='photo';
    const u=past(),v=selected();outline();
    el('split').setAttribute('aria-label',siteNames[state.site]+' · '+displayDate(u)+' to '+displayDate(v)+' · '+({both:'True colour and greenness on the later date',photo:'True colour on two dates',index:'Vegetation index on two dates',diff:'Vegetation index change'})[state.type]);
    dataA=fieldBytes(u);dataB=fieldBytes(v);
    [a,b].forEach(c=>c.getContext('2d',{willReadFrequently:true}).clearRect(0,0,100,100));
    el('probe').hidden=true;el('split').classList.toggle('single',single);
    el('firstLabel').textContent=both?'True colour · '+state.b:single?'Greenness change':displayDate(records[u]?.observation||u);
    el('lastLabel').textContent=both?'NDVI · '+state.b:single?state.a+' → '+state.b:displayDate(records[v]?.observation||v);
    el('separator').disabled=single;el('pixelGap').hidden=true;el('split').dataset.ready='pending';
    let msg='';
    if(!dataB||!both&&!dataA)msg='No clear scene for '+displayDate(!dataB?v:u)+'. Choose a different date.';
    else if(single)drawIndex(a,dataA,dataB);
    else if(photo){
      const loaded=await Promise.all([imageLayer(a,u,t),imageLayer(b,v,t)]);
      if(!loaded.every(Boolean))msg='True colour is unavailable for this pair.'
    }else if(both){
      drawIndex(b,dataB);
      if(!await imageLayer(a,v,t))msg='True colour is unavailable for this scene.'
    }else{drawIndex(a,dataA);drawIndex(b,dataB)}
    if(t!==token)return;
    const gap=Boolean(msg);el('split').classList.toggle('gap',gap);el('pixelGap').hidden=!gap;el('pixelGap').textContent=msg;
    el('separator').disabled=gap||single;
    el('fieldScale').innerHTML=photo?'True colour · Same reflectance scale on both dates':single?'<span>−0.20</span><i class="diffScale"></i><span>+0.20 NDVI</span>':'<span>0 · Sparse</span><i class="vegScale"></i><span>Dense · 0.82+</span>';
    el('fieldMethod').textContent=({both:'Drag to compare one acquisition with its vegetation index. The earlier year is used for the change figures.',photo:'Drag to compare the same month across two years. Both images use the same reflectance scale.',index:'Drag to compare greenness across two years. Each colour represents the same index value on both dates.',diff:'Green indicates a higher index on the later date, orange a lower one. Only pixels usable on both dates appear.'})[state.type]+' Hatched areas have no usable reading.';
    el('split').dataset.ready=gap?'missing':state.type;clip()
 }
 let weatherRows=[];
 function weatherChart(){
   const rain=state.weather==='rain',key=rain?'rain_mm':'heat_days',unit=rain?'mm':'days';
   active('wxmetric',state.weather);
   lineChart('weatherChart',weatherRows.map(r=>r.date),[
     {name:'90-day total',color:chartColours.main,data:weatherRows.map(r=>r[key])},
     {name:'Average',color:chartColours.other,dash:'5 4',data:weatherRows.map(r=>r[rain?'rain_normal':'heat_normal'])}
   ],{base:0,height:innerWidth<=600?196:220,title:siteNames[state.site]+' · Rolling 90-day '+(rain?'rainfall':'hot days')+' over the last 365 days',
     format:v=>present(v)?tick(v,1)+' '+unit:'—',axis:(v,dp)=>tick(v,dp)+(rain?' mm':' d'),fill:false})
 }
 bind('wxmetric',m=>{state.weather=m;weatherChart()});
 el('saveWeather').onclick=()=>download(state.site+'-weather-'+selected(),weatherRows,['site','date','rain_mm','rain_normal','rain_diff','heat_days','heat_normal','heat_diff']);
 onResize=weatherChart;
 function fieldStats(){
    const a=records[past()],b=records[selected()];
    const q=(r,key)=>r?.[key], d=q(b,'ndvi'),h=q(a,'ndvi'),valid=present(d)&&present(h);
    const delta=valid?d-h:null;
    el('mappedArea').textContent=tick((b||a).mapped/100,2)+' ha';
    el('fieldStats').innerHTML=`<div class="metrics three">${tile(displayDate(past()),tick(h,3),displayDate(a?.observation))}${tile(displayDate(selected()),tick(d,3),displayDate(b?.observation))}${tile('Change in median',signed(delta,3),'NDVI points',colour(delta))}</div>`+
    row2('Usable mapped area',rate(a?.olive_coverage,0)+' → '+rate(b?.olive_coverage,0))+
    row2('Whole area · NDVI',tick(a?.landscape_ndvi,3)+' → '+tick(b?.landscape_ndvi,3))+
    row2('Later vs prior same months',present(b?.anomaly)?signed(b.anomaly,3)+' · '+b.past_months+' years':'Insufficient history');
    el('sceneSources').innerHTML=`<details><summary>Image dates &amp; source files</summary>${[a,b].map((r,i)=>!r?.scene?`<p>${displayDate(i?selected():past())} · No usable scene</p>`:`<div class="sourcePair">${row2('Observation',outside(r.source,displayDate(r.observation)))}${row2('Processed',displayDate(r.generation))}${row2('Catalogued',displayDate(r.catalogued))}${row2('Valid mapped pixels',tick(r.olive_pixels,0)+' of '+tick(r.mapped,0))}${r.status!=='ok'?'<p>Usable landscape, insufficient olive coverage.</p>':''}</div>`).join('')}</details>`;
    const matching=db.groups['satellite-8-0'].filter(t=>t.scene_period===selected());
    const route=el('fieldToReplay');
    if(matching.length&&present(b?.anomaly)){
       const first=matching[0];
       route.innerHTML=link('replay','Replay '+displayDate(first.origin))+'<p class="tiny">This site contributed to '+matching.length+' paired 8-week forecasts. The replay shows the first.</p>';
       route.querySelector('a').onclick=()=>Object.assign(replayState,{kind:'satellite',h:8,stress:0,origin:first.origin,revealed:false})
    }else{
       route.innerHTML='<p class="tiny">This scene has no matched 8-week test at the base delay.</p>'+link('replay','View the satellite study');
       route.querySelector('a').onclick=()=>Object.assign(replayState,{kind:'satellite',h:8,stress:0,origin:null,revealed:false})
    }
    const loc=db.spots[state.site];
    const last=b?.period_end;
    const weather=db.wx[state.site][last];
    el('weatherStamp').textContent='Through '+displayDate(last);
    weatherRows=last?Array.from({length:365},(_,i)=>{
      const date=dayAt(last,i-364);
      return db.wx[state.site][date]||{site:state.site,date}
    }):[];
    el('saveWeather').disabled=!weather;
    weatherChart();
    el('weatherReadings').innerHTML=weather?`<div class="metrics two">${tile('Rainfall',tick(weather.rain_mm,1)+' mm',signed(weather.rain_diff,1,' mm')+' vs normal')}${tile('Hot days',tick(weather.heat_days,0),signed(weather.heat_diff,1,' days')+' vs normal')}</div><span class="tiny">Grid centre · ${tick(loc.grid_lat,3)}° N, ${tick(Math.abs(loc.grid_lon),3)}° W</span>`:'<p class="muted">No complete month on file.</p>'
 }
 function pick(y,m){
    state.month=+m;
    if(+y===2018){state.a=2018;state.b=2019}
    else{state.b=+y;state.a=state.b-1}
    if(state.type==='both')state.type='index';
    update()
 }
 function calendar(){
   const chosen=selected(),baseline=past();
   const cells=years.map(y=>[`<span>${y}</span>`,...monthLabel.map((name,i)=>{
     const k=siteKey(y,i+1),r=records[k],v=r?.ndvi;
     const tip=displayDate(k)+' · '+(present(v)?'NDVI '+tick(v,3):r?'Insufficient coverage':'Outside archive');
     const color=present(v)?'rgb('+ramp(v/.70,earthRamp).join(',')+')':'transparent';
     return `<button type="button" data-halfyear="${i<6?'a':'b'}" class="cell ${k===chosen?'cellB':k===baseline?'cellA':''} ${!present(v)?'empty':''}" data-cell="${k}" style="background-color:${color}" title="${tip}" aria-label="${tip}" aria-pressed="${k===chosen||k===baseline}" ${!r?'disabled':''}>${!present(v)?'–':''}</button>`
   })].join('')).join('');
   el('calendar').innerHTML='<span></span>'+monthLabel.map((n,i)=>'<span data-halfyear="'+(i<6?'a':'b')+'">'+n+'</span>').join('')+cells;
   half=state.month>6?'b':'a';el('calendar').dataset.halfview=half;active('half',half);
   const report=k=>{
      const v=records[k]?.ndvi;
      el('calendarRead').innerHTML='<span>'+displayDate(k)+'</span><b>'+(present(v)?tick(v,3)+' NDVI':records[k]?'Insufficient coverage':'Outside archive')+'</b>'
   };
   for(const node of all('[data-cell]')){
     node.onpointerenter=node.onfocus=()=>report(node.dataset.cell);
     node.onpointerleave=node.onblur=()=>report(chosen)
   }
   report(chosen);
   el('usableCount').textContent=Object.values(records).filter(r=>present(r.ndvi)).length+' / 107';
   bind('cell',k=>{pick(...k.split('-'));$('.visualPanel').scrollIntoView({block:'start'});$('.fieldOptions [aria-pressed=true]').focus({preventScroll:true})});
   el('film').innerHTML=years.map(y=>{
      const key=siteKey(y,state.month);
      return `<button type="button" data-film="${y}" class="${key===chosen?'cellB':key===baseline?'cellA':''}" aria-label="${y} · Compare ${monthLabel[state.month-1]}" aria-pressed="${key===chosen||key===baseline}" ${!records[key]?'disabled':''}>${imgs[key]?`<img width="40" height="40" src="${imgs[key]}" alt="">`:'<i>–</i>'}<span>${y}</span></button>`
   }).join('');
   bind('film',y=>{pick(y,state.month);$('[data-film="'+y+'"]').focus({preventScroll:true})})
 }
 function stopYears(){
    clearInterval(running);running=null;
    el('sweepYears').setAttribute('aria-pressed','false');
    el('sweepYears').setAttribute('aria-label','Play years');
    el('sweepYears').innerHTML=ico('play',14)+' Play years'
 }
 function animate(){
    if(running){stopYears();return}
    const last=state.month===12?2025:2026;
    played=0;
    el('sweepYears').setAttribute('aria-pressed','true');
    el('sweepYears').setAttribute('aria-label','Pause');
    el('sweepYears').innerHTML=ico('pause',14)+' Pause';
    function advance(){
       if(played>=last-2018||document.hidden){stopYears();return}
       state.b=state.b===last?2019:state.b+1;state.a=state.b-1;
       played++;update(true)
    }
    running=setInterval(advance,1250);advance()
 }
 function update(automatic=false){
    if(!automatic&&running)stopYears();
    if(state.b===2026&&state.month===12){state.b=2025;state.a=Math.min(state.a,2024);notifyUser('December 2026 is outside this archive. Showing 2025.')}
    for(const id of ['yearA','yearB'])for(const opt of el(id).options)opt.disabled=state.month===12&&+opt.value===(id==='yearA'?2025:2026);
    el('fieldSpan').textContent=monthLabel[state.month-1]+' '+state.a+' → '+state.b+' · '+(state.type==='both'?'Later scene':'Paired years');
    el('yearA').value=state.a;el('yearB').value=state.b;el('month').value=state.month;
    active('type',state.type);readers();fieldStats();calendar();
    visual().catch(err=>{el('pixelGap').hidden=false;el('pixelGap').textContent='The image file could not be decoded.';throw err})
 }
 bind('half',k=>{half=k;el('calendar').dataset.halfview=k;active('half',k)});
 el('sweepYears').onclick=animate;
 el('yearA').onchange=e=>{state.a=+e.target.value;if(state.a>=state.b)state.b=state.a+1;update()};
 el('yearB').onchange=e=>{state.b=+e.target.value;if(state.a>=state.b)state.a=state.b-1;update()};
 el('month').onchange=e=>{state.month=+e.target.value;update()};
 el('site').onchange=e=>{state.site=e.target.value;update()};
 bind('type',k=>{state.type=k;update()});
 el('separator').oninput=e=>{if(running)stopYears();state.split=+e.target.value;clip()};
 el('restrict').onchange=e=>{state.mask=e.target.value;outline()};
 el('saveField').onclick=()=>download(state.site+'-fields',Object.values(records),['site','period','status','observation','generation','catalogued','revision_floor','ndvi','normal','anomaly','olive_pixels','mapped','landscape_ndvi','source']);
 const box=el('split');
 const drag=e=>{if(running)stopYears();const r=box.getBoundingClientRect();if(!el('separator').disabled){state.split=lim(Math.round((e.clientX-r.left)*100/r.width),0,100);clip()}};
 box.onpointerdown=e=>{if(e.button!==0||el('separator').disabled)return;e.preventDefault();box.setPointerCapture(e.pointerId);el('separator').focus({preventScroll:true});drag(e)};
 box.onpointermove=e=>{
   if(box.hasPointerCapture(e.pointerId))drag(e);
   if(box.classList.contains('gap')||!dataB)return;
   const r=box.getBoundingClientRect(),x=lim(Math.floor(100*(e.clientX-r.left)/r.width),0,99),y=lim(Math.floor(100*(e.clientY-r.top)/r.height),0,99);
   const i=x+y*100,a=dataA?.[i],b=dataB[i];
   el('probe').hidden=false;
   el('probe').textContent=(inside(i)?'Mapped olive':'Surroundings')+' · '+(state.type==='both'?'':(a?tick(ndvi(a),2):'—')+' → ')+(b?tick(ndvi(b),2):'—')+' NDVI'
 };
 box.onpointerleave=()=>el('probe').hidden=true;
 el('expandField').onclick=()=>{
   if(running)stopYears();
   const large=$('.visualPanel').classList.toggle('fullField');document.body.classList.toggle('noScroll',large);
   el('expandField').innerHTML=ico(large?'close':'expand');el('expandField').setAttribute('aria-label',large?'Close enlarged view':'Enlarge field view');el('expandField').title=el('expandField').getAttribute('aria-label');
 };
 const key=e=>{if(e.key==='Escape'){if(running)stopYears();if($('.fullField'))el('expandField').click()}};
 document.addEventListener('keydown',key);

 teardown=()=>{token++;document.body.classList.remove('noScroll');document.removeEventListener('keydown',key);clearInterval(running)};
 update()
}
