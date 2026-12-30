/* All positions are in native 10 m pixels. The two 16 km window layers are for visual context only. */
const atlasState={site:'ESP-CRE',when:'02',surface:'image',split:50,zoom:1,cx:800,cy:800,followPlot:true};
const siteOrder=['ESP-CRE','ESP-COR','ESP-JAE','ESP-EXT'];
const shortLat=(n,a,b)=>Math.abs(n).toFixed(3)+'° '+(n>0?a:b);
const coordinates=m=>shortLat(m.lat,'N','S')+'   '+shortLat(m.lon,'E','W');
const imageOf=(site,when='02')=>db.maps[site+'-2024-'+when];
const gridAt=(img,x,y)=>{
 if(x<0||y<0||x>=160||y>=160)return null;
 const n=img.samples.getUint16((160*y+x)*2,true);
 return n?(n-1001)/1000:null
};
const switchAtlas=world=>`<div class="scope" role="navigation" aria-label="Map views"><a href="#atlas" ${world?'':'aria-current="page"'}>${ico('atlas',16)}Field map</a><a href="#world" ${world?'aria-current="page"':''}>${ico('globe',17)}World</a></div>`;
function locator(site){
 const xy=([x,y])=>[(x+9.5)*7.5+2,(44.1-y)*9.4+2];
 const spain=db.geo.ESP.rings.filter(p=>p[0][1]>35).map(r=>'M'+r.map(p=>xy(p).map(n=>n.toFixed(1)).join(' ')).join('L')+'Z').join(' ');
 const img=imageOf(site),[x,y]=xy([img.lon,img.lat]);
 return `<svg class="locator" aria-hidden="true" viewBox="0 0 106 83"><path fill="#d8ddc8" stroke="#98a178" stroke-width=".65" d="${spain}"/><circle cx="${x}" cy="${y}" r="8" fill="#556529" opacity=".17"/><circle cx="${x}" cy="${y}" r="4" fill="#384b1c" stroke="#fff" stroke-width="1.6"/></svg>`
}
const greenRamp=[[143,81,39],[195,138,69],[221,189,118],[231,216,149],[184,198,103],[119,156,62],[58,120,54],[18,85,54],[1,61,51]];
const deltaRamp=[[142,61,29],[198,98,45],[230,158,92],[240,204,154],[235,233,206],[167,205,172],[85,157,124],[29,112,96],[7,73,71]];
const rampCss=pal=>'linear-gradient(90deg,'+pal.map(c=>'rgb('+c.join(',')+')').join(',')+')';
function paintSurface(canvas,a,b){
 const ctx=canvas.getContext('2d'),img=ctx.createImageData(160,160);
 for(let y=0;y<160;y++)for(let x=0;x<160;x++){
  const n=gridAt(a,x,y),m=b?gridAt(b,x,y):null;
  if(n===null||(b&&m===null))continue;
  const c=b?ramp(.5+(m-n)/.8,deltaRamp):ramp(n/.8,greenRamp);
  img.data.set([...c,255],(y*160+x)*4)
 }
 ctx.putImageData(img,0,0)
}
function atlasPage(){
 const state=atlasState;
 let feb,jun,plot,peers=[],hot=null,lastButton=null,scrollBefore=0,splitDrag=false,scale=1,left=0,top=0,W=0,H=0,baseScale=1;
 const scene=(k,m)=>db.scenes.find(s=>s.site===k&&s.period==='2024-'+m);
 const change=()=>state.surface==='diff';
 const compare=()=>state.when==='both'&&!change();
 const later=()=>state.when==='06'||change();
 const portrait=()=>matchMedia('(max-width:760px)').matches;
 const scrollHere=()=>{if(portrait()&&!document.body.classList.contains('largeMap'))window.scrollTo({top:0,behavior:'instant'})};
 const colour=()=>state.surface==='image';
 const fieldNav=()=>`<a href="#fields" class="viewHistory" data-history="here">Explore field history ${ico('arrow',18)}</a>`;
 const title=()=>siteNames[state.site];
 el('work').innerHTML=`<div class="atlasLayout" id="atlasLayout">
 <div class="mobileSwitch">${menu('quickSite','Study site',siteOrder.map(s=>[s,siteNames[s]]),state.site)}<a href="#world">${ico('globe',17)}World</a></div>
 <aside class="atlasRail" aria-label="Spanish study sites">
  ${switchAtlas(false)}
  <div class="countryHead"><div><h1>Spain</h1><p>Four olive study sites</p></div><div id="locator"></div></div>
  <div class="siteHead"><span>Study site</span><button type="button" class="indexHelp" id="indexHelp">Greenness ${ico('info',15)}</button></div>
  <div id="siteList"></div>
  <div id="railStory"></div>
  <div class="railEnd">${fieldNav()}</div>
 </aside>
 <section class="landscape" id="landscape" aria-label="Study site satellite map">
  <div id="lens" tabindex="0" role="application" aria-label="Satellite map. Use arrows to pan, plus and minus to zoom. Enter inspects the centre. Home resets the view.">
    <div class="datePlane" id="ground"><img id="month1" alt="" draggable="false"><canvas id="grid1" width="160" height="160"></canvas></div>
    <div id="afterCut"><div class="datePlane" id="secondGround"><img id="month2" alt="" draggable="false"><canvas id="grid2" width="160" height="160"></canvas></div></div>
    <div id="fieldBorder" aria-hidden="true"></div>
    <div id="crosshair" aria-hidden="true"></div><div id="valueProbe" aria-hidden="true" hidden></div>
  </div>
  <div id="inspectors">
    <button id="plot" class="mapPoint focusPlot" type="button" aria-controls="observation" aria-expanded="false"><i></i><span id="plotText"></span></button>
    <button id="spotA" class="mapPoint minor" type="button" aria-controls="observation" aria-expanded="false"><i></i><span></span></button>
    <button id="spotB" class="mapPoint minor" type="button" aria-controls="observation" aria-expanded="false"><i></i><span></span></button>
    <div id="sampleMark" hidden></div>
  </div>
  <div class="mapToolbar">
   ${group('surface','Map layer',[['image',ico('image',17)+' Satellite'],['green',ico('leaf',17)+' Greenness'],['diff',ico('switch',16)+' Change']],state.surface)}
   ${iconBtn('expandMap','Expand map','expand')}
  </div>
  <div id="orientation" aria-hidden="true"><span>N</span><svg width="22" height="25" viewBox="0 0 22 25"><path fill="#fffdf3" d="M11 1 1 24l10-6 10 6z"/><path fill="#344325" d="M11 4v13l7 4z"/></svg></div>
  <div class="landZoom">${iconBtn('magnify','Zoom in','plus')}${iconBtn('shrink','Zoom out','minus')}${iconBtn('recenter','Centre on study plot','target')}</div>
  <div id="swipe" hidden><div class="swipeLabel"><span id="beforeLabel"></span><span id="afterLabel"></span></div>
   <div id="grabLine"><button type="button" id="grab" role="slider" aria-label="Comparison divider" aria-valuemin="0" aria-valuemax="100">${ico('back',15)}${ico('chev',15)}</button></div>
  </div>
  <div class="mapKey" id="mapKey" hidden></div>
  <div id="season"></div>
  <div id="mapFooter"><div class="measure"><span id="scaleLabel"></span><div id="scaleLine"></div></div>
  <div class="mapCredit"><span>Copernicus Sentinel-2</span><button id="mapInfo" type="button" aria-label="Map data and controls" title="Map data and controls">${ico('info',16)}</button></div></div>
  <div id="mapStatus" class="sr" role="status"></div>
  <aside class="observation" id="observation" aria-label="Selected location" hidden></aside>
 </section></div>`;
 const lens=el('lens'),obs=el('observation'),layout=el('atlasLayout');
 const isOpen=()=>!obs.hidden;
 const compactPanel=()=>isOpen()&&el('landscape').clientWidth<760;
 const jump=()=>Object.assign(fieldState,{site:state.site,month:later()?6:2,a:2023,b:2024,type:colour()?'photo':'index',split:50});
 function help(){
  modal('Reading the field map',`<p>Drag the map or use the arrow keys to move. Select the square to inspect the full study plot. The two small circles mark example locations. Select any other point to sample a 100 × 100 m cell. On a phone, expand the map to pan freely in both directions.</p>
   <h3>Two dates in 2024</h3><p>Compare February and June with the divider. Each pair covers the same ground. Seasonal changes can reflect grass, other crops and exposed soil as well as olive trees.</p>
   <h3>What greenness measures</h3><p>NDVI compares near-infrared and red reflectance. Higher values usually mean greener vegetation. It does not measure olive yield. Site values represent all usable land in one square kilometre. Field history also isolates parcels mapped as olives.</p>
   <p>Colour layers use medians of usable 10 m pixels within 100 m cells. Cells with fewer than 50 valid pixels stay uncoloured. Change subtracts February from June. Both dates cover the same ground. Differences are calculated before rounding. Grey areas have no reading.</p>
   <p>${outside(feb.scene,displayDate(feb.date))} · ${outside(jun.scene,displayDate(jun.date))}</p>
   <p class="small">Contains modified Copernicus Sentinel data 2024. The wider maps are for inspection only. ${link('evidence','See methods')}</p>
   <div class="exportMap">${dlBtn('savePlots','Download all eight plot readings')}</div>`);
  el('savePlots').onclick=()=>{
   const rows=siteOrder.flatMap(k=>['02','06'].map(m=>{
      const o=imageOf(k,m),s=scene(k,m);
      return {site:siteNames[k],lat:o.lat,lon:o.lon,date:o.date,plot_median_ndvi:s.landscape_ndvi,plot_usable_pixels:o.valid,olive_median_ndvi:s.ndvi,mapped_olive_pixels:s.mapped,usable_olive_pixels:s.olive_pixels,scene:o.id,source:o.scene}
   }));
   el('guide').close();download('plots-2024',rows)
  }
 }
 function updateRail(){
   el('siteList').innerHTML=siteOrder.map(k=>`<button type="button" class="siteRow" data-sitepick="${k}"><img width="52" height="42" alt=""><span>${siteNames[k]}</span><b></b></button>`).join('');
   bind('sitepick',k=>choose(k,true))
 }
 function story(){
   const pair=change()||compare();
   const month=later()?'06':'02',which=later()?jun:feb;
   el('indexHelp').innerHTML=`${pair?'NDVI change':'NDVI · '+monthLabel[+month-1]} ${ico('info',14)}`;
   el('indexHelp').setAttribute('aria-label',el('indexHelp').textContent.trim()+' · How is greenness measured?');
   for(const b of all('[data-sitepick]')){
     const k=b.dataset.sitepick,n=imageOf(k,month),diff=imageOf(k,'06').plot-imageOf(k,'02').plot;
     b.setAttribute('aria-pressed',String(k===state.site));
     if(b.dataset.date!==month){b.querySelector('img').src=n.picture;b.dataset.date=month}
     b.querySelector('b').textContent=pair?signed(diff,2):tick(n.plot,2)
   }
   const observations=Array.from({length:12},(_,i)=>scene(state.site,monthPad(i+1)));
   const path=observations.map(s=>s?.landscape_coverage>=.5?s.landscape_ndvi:null);
   el('railStory').innerHTML=`<div class="currentHead"><h2>${title()}</h2><span class="coordinates">${coordinates(feb)}</span></div>
     <div class="storyLegend"><span>Plot greenness</span><span>2024</span></div>
     <div class="seasonalChart" id="seasonalChart" tabindex="0" role="slider" aria-label="Monthly plot greenness in 2024" aria-valuemin="1" aria-valuemax="12"></div>
     <div class="seasonFoot" id="seasonFoot">${pair?'February to June':'On '+displayDate(which.date)}<strong>${pair?signed(jun.plot-feb.plot,3):tick(which.plot,3)} NDVI</strong></div>`;
   const chart=el('seasonalChart');
   for(const p of peers){
     const pin=el(p.id),x=Math.floor(p.x/10),y=Math.floor(p.y/10);
     const value=pair?signed(gridAt(jun,x,y)-gridAt(feb,x,y),2)+' change':tick(gridAt(which,x,y),2)+' in '+monthLabel[+month-1];
     const label='Sample '+p.id.slice(-1)+' · '+value;
     pin.querySelector('span').textContent=label;
     pin.setAttribute('aria-label',label+' · Inspect 100 metre cell')
   }
   const points=path.map((v,i)=>[7+i*25,67-76*v]),axis=monthLabel.map((v,i)=>`<text x="${7+i*25}" y="84" text-anchor="middle">${v[0]}</text>`).join('');
   let d='',pen=false;
   for(const [i,p] of points.entries()){if(!present(path[i])){pen=false;continue}d+=(pen?'L':'M')+p.join(',');pen=true}
   chart.innerHTML=`<svg role="img" aria-label="Monthly greenness in 2024. ${path.map((v,i)=>monthLabel[i]+' '+tick(v,2)).join(', ')}" viewBox="0 0 290 90">
    <path d="M6 67H284M6 29H284" fill="none" stroke="#d7dace" stroke-dasharray="3 3"/>
    <path d="${d}" fill="none" stroke="#546931" stroke-width="1.8" stroke-linejoin="round"/>
    ${points.map(([x,y],i)=>{const a=pair?[1,5].includes(i):i===+month-1;return present(path[i])?`<circle cx="${x}" cy="${y}" r="${a?4.8:2.4}" fill="${a?'#334520':'#fcfbf7'}" stroke="${a?'#fcfbf7':'#536931'}" stroke-width="1.5"><title>${monthLabel[i]} · ${tick(path[i],3)}</title></circle>`:''}).join('')}${axis}</svg>`;
   const initialNote=el('seasonFoot').innerHTML;
   const circles=chart.querySelectorAll('circle');
   const markers=points.map(([x])=>Array.from(circles).find(c=>+c.getAttribute('cx')===x));
   let index=+month-1;
   function readMonth(i,scrubbing){
     index=lim(i,0,11);
     const obs=observations[index],n=path[index],stamp=present(n)?displayDate(obs.observation):displayDate(obs?.period||siteKey(2024,index+1));
     const value=present(n)?tick(n,3)+' NDVI':'No reading';
     chart.setAttribute('aria-valuenow',index+1);
     chart.setAttribute('aria-valuetext',stamp+', '+value);
     for(const [j,c] of markers.entries())if(c)c.classList.toggle('picked',scrubbing&&index===j);
     el('seasonFoot').innerHTML=scrubbing?`<span>${stamp}</span><strong>${value}</strong>`:initialNote
   }
   function probe(e){
     const r=chart.querySelector('svg').getBoundingClientRect();
     const w=Math.min(r.width,r.height*290/90);
     readMonth(Math.round(((e.clientX-r.left-(r.width-w)*.5)*290/w-7)/25),true)
   }
   chart.onpointermove=e=>{if(e.pointerType==='mouse'||e.buttons)probe(e)};
   chart.onpointerdown=probe;
   chart.onpointerleave=e=>{if(e.pointerType==='mouse'&&document.activeElement!==chart)readMonth(+month-1,false)};
   chart.onblur=()=>readMonth(+month-1,false);
   chart.onkeydown=e=>{
     const at={Home:0,End:11,ArrowLeft:index-1,ArrowRight:index+1,ArrowUp:index+1,ArrowDown:index-1,PageUp:index+3,PageDown:index-3,Escape:+month-1};
     if(Object.hasOwn(at,e.key)){e.preventDefault();readMonth(at[e.key],e.key!=='Escape')}
   };
   readMonth(index,false);
   el('plotText').innerHTML=`${title()} ${ico('chev',13)}`;
   el('plot').setAttribute('aria-label',title()+' · Inspect the study plot');
   el('mapStatus').textContent=title()+'. '+(pair?'February and June 2024':displayDate(which.date))+'. '+({image:'Satellite photograph',green:'Greenness',diff:'Change in greenness'})[state.surface]
 }
 function season(){
   const dates=el('season');
   if(change()){
     dates.innerHTML=`<div class="changeDate"><span>${displayDate(feb.date,true)} → ${displayDate(jun.date)}</span><button type="button" id="fromChange">Compare photos ${ico('divide',16)}</button></div>`;
     el('fromChange').onclick=()=>{state.when='both';surface('image');el('season').querySelector('[data-when="both"]').focus({preventScroll:true})};
   }else{
     dates.innerHTML=group('when','Observation date',[['02',displayDate(feb.date)],['06',displayDate(jun.date)],['both',ico('divide',18)+' Compare']],state.when);
     bind('when',k=>{state.when=k;refresh();active('when',state.when)})
   }
 }
 function updateSwipe(){
    const t=state.split;
    // Clip the second date in the same viewport as its handle, above the shared camera.
    el('landscape').style.setProperty('--swipe',t+'%');
    const handle=el('grab');
    handle.setAttribute('aria-valuenow',t);handle.setAttribute('aria-valuetext',t+'% February, '+(100-t)+'% June');
    const mid=t/100*W;
    handle.style.setProperty('--shift',lim(mid,24,W-24)-mid+'px');
    el('beforeLabel').hidden=mid<114;
    el('afterLabel').hidden=W-mid<114;
    el('beforeLabel').style.left=mid/2+'px';
    el('afterLabel').style.left=(W+mid)/2+'px';
 }
 function refresh(){
   const diff=change(),pair=compare(),late=later(),rgb=colour();
   active('surface',state.surface);
   el('month1').hidden=late&&!diff;
   el('month2').hidden=!pair&&!late||diff;
   el('grid1').hidden=rgb||late&&!diff;
   el('grid2').hidden=rgb||!pair&&!late||diff;
   lens.classList.toggle('coloured',!rgb);
   el('mapKey').hidden=rgb;el('swipe').hidden=!pair;
   el('landscape').classList.toggle('comparing',pair);
   el('inspectors').inert=pair;
   if(isOpen()&&pair)clear(false);
   el('mapKey').innerHTML=`<div class="rampTitle">${diff?'NDVI change':'Greenness · NDVI'}</div><div class="rampTint" style="background:${rampCss(diff?deltaRamp:greenRamp)}"></div><div class="rampGuide">${(diff?['≤ −0.4','0','≥ +0.4']:['≤ 0','0.4','≥ 0.8']).map(n=>'<span>'+n+'</span>').join('')}</div>`;
   if(!rgb){
    paintSurface(el('grid1'),feb,diff?jun:null);
    if(!diff)paintSurface(el('grid2'),jun)
   }
   story();frame();if(hot)inspect(hot,null,false)
 }
 function surface(k){
    const was=change();
    state.surface=k;
    if(was!==change())season();
    refresh()
 }
 function frame(){
    if(!lens.isConnected)return;
    const compact=compactPanel()&&hot;
    layout.classList.toggle('stacked',Boolean(compact));
    const rect=lens.getBoundingClientRect();W=rect.width;H=rect.height;if(W<=0||H<=0)return;
    if(!compact)baseScale=Math.max(W,H)/1440*state.zoom;
    scale=compact?Math.max(baseScale,Math.max(W,H)/1440):baseScale;
    const x=W/scale/2,y=H/scale/2;
    // Edge sites cannot be centred at the overview scale. Keep their intended
    // target across button zooms until the reader chooses another centre.
    const target=compact?hot:state.followPlot?plot:{x:state.cx,y:state.cy};
    const cx=lim(target.x,80+x,1520-x),cy=lim(target.y,80+y,1520-y);
    if(!compact){state.cx=cx;state.cy=cy}
    left=W/2-cx*scale;top=H/2-cy*scale;
    layout.classList.toggle('dockLeft',Boolean(isOpen()&&!compact&&hot&&hot.x*scale+left>W-398));
    el('valueProbe').hidden=true;
    lens.style.setProperty('--camera',`translate3d(${left}px,${top}px,0) scale(${scale})`);
    const pos=(node,x,y)=>{node.style.left=(x*scale+left)+'px';node.style.top=(y*scale+top)+'px'};
    const border=el('fieldBorder');
    pos(border,feb.left,feb.top);border.style.width=border.style.height=(100*scale)+'px';
    for(const point of [plot,...peers]){
       const pin=el(point.id);
       pos(pin,point.x,point.y);
       const px=point.x*scale+left,py=point.y*scale+top;
       const blocked=px>W-76&&Math.abs(py-H/2)<82;
       pin.hidden=compact?point.id!==hot.id:px<18||px>W-18||py<58||py>H-80||blocked;
       pin.classList.toggle('flip',px>W-214);
       pin.classList.toggle('collide',compare()&&Math.abs(px-W*state.split/100)<24);
       if(point===plot)pin.style.setProperty('--offset',lim(50*scale-14,15,Math.max(15,py-134))+'px');
       pin.classList.toggle('obscured',px<105||px>W-110)
    }
    const s=el('sampleMark');
    s.hidden=!hot||hot.id==='plot';
    if(!s.hidden)pos(s,hot.x,hot.y);
    const meters=[50,100,200,500,1000,2000].filter(v=>v*scale/10<(W<600?74:112)).at(-1)||50;
    el('scaleLabel').textContent=meters>=1000?meters/1000+' km':meters+' m';
    el('scaleLine').style.width=meters*scale/10+'px';
    el('magnify').disabled=state.zoom>=8;el('shrink').disabled=state.zoom<=1;
    updateSwipe()
 }
 function centre(){
   state.followPlot=true;state.zoom=1;state.cx=plot.x;state.cy=plot.y;
   // At the minimum scale stay near the plot, with the full width of the window visible.
   frame()
 }
 function moveZoom(v,x=W/2,y=H/2){
   const old=state.zoom;state.zoom=lim(v,1,8);
   state.cx+=(x-W/2)/scale*(1-old/state.zoom);
   state.cy+=(y-H/2)/scale*(1-old/state.zoom);
   frame()
 }
 function clear(restore=true){
   const wasStacked=compactPanel();
   obs.hidden=true;obs.innerHTML='';hot=null;
   for(const p of all('.mapPoint'))p.setAttribute('aria-expanded','false');
   layout.classList.remove('inspecting');
   el('sampleMark').hidden=true;
   layout.classList.remove('stacked','dockLeft');
   if(feb)frame();
   if(restore&&wasStacked&&portrait()&&!document.body.classList.contains('largeMap'))window.scrollTo({top:scrollBefore,behavior:'instant'});
   if(restore)(lastButton&&!lastButton.hidden?lastButton:lens).focus({preventScroll:true});
   lastButton=null
 }
 function inspect(p,source=null,focus=true){
    if(!isOpen())scrollBefore=scrollY;
    if(source)lastButton=source;
    hot=p;
    const main=p.id==='plot',x=Math.floor(p.x/10),y=Math.floor(p.y/10);
    const a=main?feb.plot:gridAt(feb,x,y),b=main?jun.plot:gridAt(jun,x,y);
    const valid=present(a)&&present(b);
    const caption=main?coordinates(feb):`${feb.xmin+x*100+50} E &nbsp; ${feb.ymax-y*100-50} N`;
    const label=main?title():p.id==='spotA'?'Sample A':p.id==='spotB'?'Sample B':'Map sample';
    const bar=(o,n)=>`<div class="detailValue"><div class="row"><span>${displayDate(o.date)}</span><b>${present(n)?tick(n,3):'No reading'}</b></div><div class="sampleBar"><span style="width:${present(n)?lim(n,0,1)*100:0}%"></span></div></div>`;
    obs.innerHTML=`<div class="row"><h2 tabindex="-1" id="pointTitle">${label}</h2>${iconBtn('closePoint','Close location details','close')}</div>
     <div class="measureLabel">${main?'Study plot · 1 km²':'Land cell · 100 × 100 m'}</div><p class="coordLine">${caption}</p>
     ${main?'':'<p class="small">Cell centre · EPSG '+feb.projection+' · metres</p>'}
     <h3>Greenness <span>NDVI</span></h3>${bar(feb,a)}${bar(jun,b)}
     <div class="pair deltaValue"><span>June minus February</span><strong title="Calculated before display rounding">${valid?signed(b-a,3):'—'}</strong></div>
     <p class="small">${!valid?'This cell has too few clear land pixels on at least one date.':main?'The plot includes all usable land. Follow the mapped olive parcels separately in field history.':'This is a median across usable land. Higher values usually mean greener vegetation. The land here may include other crops.'}</p>
     ${main?fieldNav():`<button type="button" class="viewHistory" id="goPlot">Inspect the study plot ${ico('arrow',17)}</button>`}
     <div class="detailSources">Sentinel-2 &nbsp; ${outside(feb.scene,'February')} &nbsp; ${outside(jun.scene,'June')}</div>`;
    obs.hidden=false;layout.classList.add('inspecting');
    for(const pin of all('.mapPoint'))pin.setAttribute('aria-expanded',String(pin.id===p.id));
    el('closePoint').onclick=()=>clear();
    if(main)obs.querySelector('a[data-history]').onclick=jump;
    else el('goPlot').onclick=()=>{centre();inspect(plot,el('plot'))};
    if(focus){obs.scrollTop=0;el('pointTitle').focus({preventScroll:true})}
    frame();
    if(focus&&portrait()&&!document.body.classList.contains('largeMap'))el('landscape').scrollIntoView({block:'start'})
 }
 function sample(x,y){
    x=Math.floor((x-left)/scale/10);y=Math.floor((y-top)/scale/10);
    if(x<0||x>=160||y<0||y>=160)return;
    inspect({x:x*10+5,y:y*10+5,id:'cell'},lens)
 }
 function choose(k,activate=false){
    clear(false);
    const old=state.site;
    state.site=fieldState.site=k;
    feb=imageOf(k);jun=imageOf(k,'06');
    plot={id:'plot',x:feb.left+50,y:feb.top+50};
    const ax=k==='ESP-JAE'?93:k==='ESP-EXT'?43:60,by=k==='ESP-JAE'?119:k==='ESP-EXT'?78:101;
    peers=[{x:565,y:ax*10+5,id:'spotA'},{x:1035,y:by*10+5,id:'spotB'}];
    for(const p of [plot,...peers]){
      const button=el(p.id);
      button.onclick=()=>hot?.id===p.id?clear():inspect(p,button)
    }
    el('month1').src=feb.picture;el('month2').src=jun.picture;
    el('beforeLabel').textContent=displayDate(feb.date);el('afterLabel').textContent=displayDate(jun.date);
    if(old!==k||activate)centre();
    el('quickSite').value=k;
    el('locator').innerHTML=locator(k);
    season();refresh();if(activate)scrollHere()
 }
 function enlarge(){
    const large=document.body.classList.toggle('largeMap');
    const btn=el('expandMap'),label=large?'Exit expanded map':'Expand map';
    btn.setAttribute('aria-label',label);btn.title=label;btn.innerHTML=ico(large?'focus':'expand',18);
    frame()
 }
 function key(e){
   if(el('guide').open)return;
   if(e.key==='Escape'){
     if(isOpen()){e.preventDefault();clear()}
     else if(document.body.classList.contains('largeMap')){enlarge();el('expandMap').focus({preventScroll:true})}
   }
 }
 el('indexHelp').onclick=el('mapInfo').onclick=help;
 el('expandMap').onclick=enlarge;
 el('magnify').onclick=()=>moveZoom(state.zoom*1.52);
 el('shrink').onclick=()=>moveZoom(state.zoom/1.52);
 el('recenter').onclick=()=>{clear(false);centre()};
 el('quickSite').onchange=e=>choose(e.target.value,true);
 lens.onkeydown=e=>{
   const k=e.key,amount=62/scale;
   if(compactPanel()&&['Home','+','=','-','ArrowLeft','ArrowUp','ArrowDown','ArrowRight'].includes(k))clear(false);
   if(k==='Home')centre();
   else if(k==='Enter'||k===' ')sample(W/2,H/2);
   else if(['+','=','-'].includes(k))moveZoom(state.zoom*(k==='-'?1/1.5:1.5));
   else if(k.startsWith('Arrow')){
     state.followPlot=false;
     state.cx+=amount*((k==='ArrowRight')-(k==='ArrowLeft'));
     state.cy+=amount*((k==='ArrowDown')-(k==='ArrowUp'));frame()
   }else return;
   e.preventDefault()
 };
 lens.addEventListener('wheel',e=>{
   if(e.ctrlKey||e.metaKey||compactPanel()||portrait()&&!document.body.classList.contains('largeMap'))return;
   e.preventDefault();const r=lens.getBoundingClientRect();
   state.followPlot=false;
   moveZoom(state.zoom*Math.exp(-lim(e.deltaY,-160,160)*.0024),e.clientX-r.left,e.clientY-r.top)
 },{passive:false});
 const touches=new Map();let slid=false,start=null;
 function pinch(){
   const [a,b]=[...touches.values()];
   return {dist:Math.hypot(a.x-b.x,a.y-b.y)||1,x:(a.x+b.x)/2,y:(a.y+b.y)/2}
 }
 lens.onpointerdown=e=>{
    if(e.button!==0)return;
    el('valueProbe').hidden=true;lens.setPointerCapture(e.pointerId);
    if(!touches.size){start={x:e.clientX,y:e.clientY};slid=false}
    touches.set(e.pointerId,{x:e.clientX,y:e.clientY});if(touches.size>1)slid=true;
    lens.classList.add('moving')
 };
 lens.onpointermove=e=>{
   const old=touches.get(e.pointerId);
   if(!old){
     if(e.pointerType==='mouse'&&!isOpen()&&!e.buttons&&W>=660){
       const r=lens.getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top;
       const x=Math.floor((px-left)/scale/10),y=Math.floor((py-top)/scale/10);
       const a=gridAt(feb,x,y),b=gridAt(jun,x,y),probe=el('valueProbe');
       if(py<90||py>H-96||Math.abs(px-W/2)<105&&Math.abs(py-H/2)<85){probe.hidden=true;return}
       const msg=change()||compare()?present(a)&&present(b)?'Change '+signed(b-a,3):'No pair':present(later()?b:a)?(later()?'Jun ':'Feb ')+tick(later()?b:a,3):'No reading';
       probe.textContent='NDVI · '+msg;probe.hidden=false;
       probe.style.left=lim(px+18+probe.offsetWidth>W-50?px-18-probe.offsetWidth:px+18,5,W-probe.offsetWidth-5)+'px';
       probe.style.top=lim(py+12,14,H-probe.offsetHeight-16)+'px'
     }
     return
   }
   const two=touches.size===2,before=two?pinch():old;
   touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(!slid&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<5)return;
   slid=true;if(compactPanel())return;const after=two?pinch():touches.get(e.pointerId);
   state.followPlot=false;
   state.cx-=(after.x-before.x)/scale;state.cy-=(after.y-before.y)/scale;
   if(two){const r=lens.getBoundingClientRect();moveZoom(state.zoom*after.dist/before.dist,after.x-r.left,after.y-r.top)}
   else frame()
 };
 lens.onpointerleave=()=>el('valueProbe').hidden=true;
 lens.onpointerup=lens.onpointercancel=lens.onlostpointercapture=e=>{
   if(!touches.delete(e.pointerId))return;
   if(!touches.size){
     lens.classList.remove('moving');
     if(!slid&&e.type==='pointerup'){
       const r=lens.getBoundingClientRect();
       sample(e.clientX-r.left,e.clientY-r.top)
     }
   }
 };
 const split=x=>{state.split=lim(Math.round(x),0,100);frame()};
 const handle=el('grabLine');
 handle.onpointerdown=e=>{if(e.button!==0)return;splitDrag=true;handle.setPointerCapture(e.pointerId);el('grab').focus({preventScroll:true})};
 handle.onpointermove=e=>{if(splitDrag)split((e.clientX-lens.getBoundingClientRect().left)*100/W)};
 handle.onpointerup=handle.onpointercancel=handle.onlostpointercapture=()=>splitDrag=false;
 el('grab').onkeydown=e=>{
   const k={ArrowRight:state.split+2,ArrowLeft:state.split-2,ArrowUp:state.split+2,ArrowDown:state.split-2,PageUp:state.split+10,PageDown:state.split-10,Home:0,End:100};
   if(Object.hasOwn(k,e.key)){e.preventDefault();split(k[e.key])}
 };
 bind('surface',surface);bind('history',jump);
 if(fieldState.site!==state.site){state.followPlot=true;state.zoom=1;state.cx=800;state.cy=800;state.site=fieldState.site}
 updateRail();choose(state.site);
 document.addEventListener('keydown',key);
 onResize=frame;
 const ro=new ResizeObserver(frame);ro.observe(lens);ro.observe(el('landscape'));
 teardown=()=>{document.body.classList.remove('largeMap');document.removeEventListener('keydown',key);ro.disconnect()}
}
