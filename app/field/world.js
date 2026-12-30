/* Separate clocks for FAO fruit tonnage and physical mill prices. */
const placeLabel={A:'Official',E:'Estimate',I:'Imputed',X:'International source',M:'Missing'};
function worldPage(){
 const m=marketState;
 let entries=[],selected,filter='';
 const mills=()=>m.mode==='prices',delta=()=>m.mode==='delta',dates=db.prices.map(p=>p.week_end);
 const boardLabel=()=>mills()?'Mill prices':delta()?'Annual change':'Olive harvest';
 const nTonnes=v=>present(v)?tick(v,Number.isInteger(v)?0:2)+' t':'No observation';
 const fourMov=(k)=>diff(db.prices[m.date][k],db.prices[m.date-8]?.[k]);
 const layers=group('layer','World map layer',[['heat','Harvest'],['delta','Annual change'],['prices','Mill prices']],m.mode);
 el('work').innerHTML=`<div class="worldLayout">
 <div class="mobileSwitch"><a href="#atlas">${ico('back',15)} Field map</a><span>World</span></div>
 <aside class="worldRail" aria-label="Map values">
  ${switchAtlas(true)}
  <div class="worldHeading"><h1 id="worldTitle"></h1><p class="small" id="worldUnit"></p></div>
  <div id="worldSelection"></div>
  <label class="findPlace">${ico('search',17)}<input type="search" id="findArea" aria-label="Find a location" autocomplete="off"></label>
  <div class="rankHead"><span id="rankTitle"></span><span id="rankCount"></span></div>
  <div id="worldRows" role="group" aria-label="All locations"></div>
  <a class="soft harvestLink" href="harvest.html#explore">Area, yield &amp; oil ${ico("arrow",15)}</a>
  <div class="mapSources" id="mapSources"></div>
 </aside>
 <section class="worldMap" aria-label="World globe">
   <div class="worldBar">${layers}<div id="mapSelect"></div></div>
   <div class="stage">
     <canvas class="stars"></canvas><canvas class="earth"></canvas>
     <canvas class="overlay" tabindex="0" role="application" aria-label="Interactive globe. Drag to rotate. Arrows move, plus and minus zoom. Square brackets browse areas. Press Enter to select."></canvas>
     <div class="mapLoad">Drawing the globe…</div>
     <div class="zoom">${iconBtn('zoomIn','Zoom in','plus')}${iconBtn('zoomOut','Zoom out','minus')}${iconBtn('homeView','Reset globe','target')}</div>
     <div class="mapTip" hidden></div><div class="coords"></div><button id="mapLegend" type="button" aria-haspopup="dialog" title="Map key and colour ranges"></button>
   </div>
   <div class="mapNote" id="mapNote" role="status"></div>
   <div class="worldTrack" id="worldTrack"></div>
 </section></div>`;
 function annual(){
   const data=dataRows(db.annual.filter(a=>a.year===m.year),'iso3');
   const prev=dataRows(db.annual.filter(a=>a.year===m.year-1),'iso3');
   const scale=MapScale.scale('fruit_t',delta());
   const signedTonnes=(v,short=false)=>present(v)?(v>0?'+':v<0?'−':'')+(short?compact(Math.abs(v))+' t':nTonnes(Math.abs(v))):'—';
   entries=Object.entries(db.geo).map(([id,p])=>{
     const fruit=data[id]?.fruit_t,prior=prev[id]?.fruit_t;
     const change=MapScale.difference(fruit,prior),n=delta()?change:fruit;
     const value=present(n)?delta()?signedTonnes(n):nTonnes(n):delta()?'No pair':'No observation';
     return {id,name:p.name,lat:p.lat,lon:p.lon,amount:n,fruit,prior,change,size:Math.abs(n??0),value,short:present(n)?delta()?signedTonnes(n,true):compact(n)+' t':'—',color:scale.color(n),tag:data[id]?.fruit_flag,previousTag:prev[id]?.fruit_flag}
   });
   globe.tooltip=o=>`<b>${escapeText(o.name)} · ${m.year}</b><br>${o.value} ${!delta()&&present(o.amount)?placeLabel[o.tag]||'':''}`;
   const labels=delta()?['≤ −250k','0','≥ +250k']:['<10k','100k','1m','4m+'];
   el('mapLegend').innerHTML=`<span class="legendTitle">${delta()?'Change in tonnes':'Olives harvested · tonnes'} ${ico('info',13)}</span><span class="scaleChips">${scale.colors.map(c=>`<i style="background:${c}"></i>`).join('')}</span><span class="axisLabels">${labels.map(d=>'<span>'+d+'</span>').join('')}</span>`;
   el('mapLegend').onclick=()=>{
      const names=delta()?['−250,000 t or less','Above −250,000 to −25,000 t','Above −25,000 to below 0 t','Above 0 to below +25,000 t','+25,000 to below +250,000 t','+250,000 t or more']:['Above 0 to below 10,000 t','10,000 to below 100,000 t','100,000 to below 500,000 t','500,000 to below 1 million t','1 million to below 2 million t','2 million to below 4 million t','4 million t or more'];
      modal('Olives harvested',`<p>${delta()?'Tonnes harvested in '+m.year+' minus the previous year. Both years must have an observation.':'FAO fruit production in tonnes for '+m.year+'. This counts whole olives before any oil extraction.'}</p>
        <div class="keyList">${names.map((n,i)=>dot(scale.colors[i],n)).join('')}${dot(scale.zero,'Zero')}</div><p>Unshaded land has no usable ${delta()?'annual pair':'observation'} here. Colours keep the same meaning as you change year. Countries and borders are approximate.</p>`)
   };
 }
 function prices(){
   const a=db.prices[m.date];
   entries=Object.entries(places).filter(([id])=>!['jaen_virgin','spain'].includes(id)).map(([id,[label,country,lat,lon]])=>{
     const v=a[id],change=fourMov(id);
     return {id,name:label+' '+euro(v,0),label,country,lat,lon,amount:v,change,value:present(v)?euro(v):'No quote',short:euro(v),size:present(v)?(.26+Math.min(1,Math.abs(change||0)*4)):.06,
       color:!change?'#bcc6c6':change<0?'#ffa36e':'#d6ee87'}
   });
   globe.tooltip=o=>`<b>${o.label} · ${o.value}</b><br>8 weeks &nbsp; ${pct(o.change)}`;
   el('mapLegend').innerHTML=`<span class="legendTitle">Extra virgin · €/100 kg ${ico('info',13)}</span><span class="legend">${dot('#d6ee87','Up')}${dot('#ffa36e','Down')}${dot('#bcc6c6','Flat or gap')}</span>`;
   el('mapLegend').onclick=()=>modal('Mill prices','<p>These are weekly physical oil prices. Marker colour shows the eight-week change, and larger markers represent larger moves in either direction. A grey marker means no change or an incomplete pair.</p><p>Points identify approximate market locations. The texture is a NASA image from June 2004.</p>')
 }
 function list(){
   const normal=text=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
   const q=normal(filter.trim()),visible=entries.filter(o=>normal((o.label||o.name)+' '+o.id).includes(q));
   el('rankCount').textContent=visible.filter(o=>present(o.amount)).length+' of '+visible.length+(delta()?' paired':' reported');
   el('worldRows').innerHTML=visible.map(o=>`<button class="worldRow" data-area="${o.id}" aria-pressed="${o.id===selected}"><i style="background:${o.color||'transparent'}"></i><span>${escapeText(o.label||o.name)}</span><b>${present(o.amount)?o.short:'—'}</b></button>`).join('')||'<p class="small">No matching location. Try another name.</p>';
   bind('area',id=>pick(id,true))
 }
 function detail(){
   const o=entries.find(x=>x.id===selected);
   if(!o)return;
   const place=escapeText(o.label||o.name);
   const comparison=mills()?`${o.country} · ${present(o.change)?pct(o.change)+' over 8 weeks':'No 8-week pair'}`:
    delta()?`${m.year-1} → ${m.year} &nbsp; ${present(o.prior)?compact(o.prior)+' t':'—'} → ${present(o.fruit)?compact(o.fruit)+' t':'—'}`:
    `${placeLabel[o.tag]||'No report'} · ${present(o.change)?signed(o.change,0,' t')+' in a year':'No annual pair'}`;
   el('worldSelection').innerHTML=`<h2>${place}</h2><strong>${o.value}</strong><p class="small">${comparison}</p>${mills()?link('market','Open price chart'):''}`;
   const date=mills()?displayDate(dates[m.date]):delta()?(m.year-1)+'–'+m.year:m.year;
   el('mapNote').innerHTML=`<span><b>${place}</b> · ${o.value}</span><span>${date}</span>`;
   if(mills())el('worldSelection').querySelector('.soft').onclick=()=>{if(m.compare===selected)m.compare=m.loc;m.loc=selected};
   active('area',selected)
 }
 function pick(id,fly=false){
   const o=entries.find(x=>x.id===id);if(!o)return;
   selected=id;
   if(mills()){if(id===m.compare)m.compare=m.loc;m.loc=id}else m.area=id;
   detail();globe.update(entries,id,mills()?'sites':m.mode);
   if(!fly&&filter&&!el('worldRows').querySelector('[aria-pressed=true]')){filter='';el('findArea').value='';list()}
   if(fly){
     const zoom=mills()?4:Math.max(globe.pos.zoom,1.35);
     globe.move(o.lon,o.lat,zoom);
     if(innerWidth<=760)window.scrollTo({top:0,behavior:'instant'})
   }
 }
 function update(){
   if(mills()){prices();selected=['spain','jaen_virgin'].includes(m.loc)?'jaen':m.loc}
   else{annual();selected=m.area}
   entries.sort((a,b)=>Number(present(b.amount))-Number(present(a.amount))||(b.amount||0)-(a.amount||0)||a.name.localeCompare(b.name));
   globe.update(entries,selected,mills()?'sites':m.mode);
   list();detail();
   if(mills()){
     syncStop('worldWeek',dates,m.date);el('millWeek').value=dates[m.date]
   }else{
     el('mapYear').value=m.year;el('yearStep').value=m.year;
     el('yearStep').setAttribute('aria-valuetext',m.year);
     el('yearStep').style.setProperty('--progress',((m.year-+el('yearStep').min)*100/(2024-+el('yearStep').min))+'%');
     el('worldYear').textContent=m.year;
     el('prevYear').disabled=m.year===+el('yearStep').min;el('nextYear').disabled=m.year===2024
   }
 }
 function setup(){
   const min=delta()?1962:1961;m.year=Math.max(min,m.year);
   el('worldTitle').textContent=boardLabel();
   el('worldUnit').textContent=mills()?'Weekly extra virgin oil · €/100 kg':delta()?'Difference from last year · tonnes':'Annual fruit production · tonnes';
   el('rankTitle').textContent=mills()?'Markets':'Countries';
   filter='';el('findArea').value='';el('findArea').placeholder=mills()?'Find a market':'Find a country';
   el('findArea').setAttribute('aria-label',el('findArea').placeholder);
   el('mapSources').innerHTML=`<span>${mills()?'Approximate locations':'FAO · 1961–2024'}</span>${dlBtn('saveWorld','Map CSV')}`;
   el('saveWorld').onclick=()=>{
      if(mills()){
        const date=dates[m.date];
        download('mills-'+date,entries.map(o=>({market:o.label,country:o.country,week_end:date,eur_per_100kg:o.amount,change_8_weeks_fraction:o.change,lat_approx:o.lat,lon_approx:o.lon})))
      }else{
        download('harvest-'+m.year,entries.map(o=>({iso3:o.id,area:o.name,year:m.year,fruit_t:o.fruit,flag:o.tag,previous_year:m.year>1961?m.year-1:null,previous_t:o.prior,previous_flag:o.previousTag,change_t:o.change,source:'FAOSTAT QCL'})))
      }
   };
   el('mapSelect').innerHTML=mills()?'<input type="date" id="millWeek" aria-label="Choose a mill week">':menu('mapYear','Harvest year',Array.from({length:2025-min},(_,i)=>[min+i,min+i]),m.year,'mini');
   el('worldTrack').innerHTML=mills()?stops('worldWeek',dates,m.date,'mill week'):`<div class="timebar">${iconBtn('prevYear','Previous harvest year','back')}<output id="worldYear" for="yearStep"></output>${iconBtn('nextYear','Next harvest year','chev')}<div class="track"><input type="range" min="${min}" max="2024" value="${m.year}" aria-label="Harvest year slider" id="yearStep"><div><span>${min}</span><span>2024</span></div></div></div>`;
   if(mills()){
     const setWeek=i=>{m.date=i;update()};
     attachStops('worldWeek',dates,m.date,setWeek);wireDate('millWeek',dates,setWeek)
   }else{
     const setYear=y=>{m.year=lim(y,min,2024);update()};
     el('mapYear').onchange=e=>setYear(+e.target.value);
     el('yearStep').oninput=e=>setYear(+e.target.value);
     el('prevYear').onclick=()=>setYear(m.year-1);el('nextYear').onclick=()=>setYear(m.year+1)
   }
   update()
 }
 const origin=()=>mills()?{lon:7,lat:38,zoom:2.55}:{lon:10,lat:34,zoom:1};
 function reset(){const t=origin();globe.move(t.lon,t.lat,t.zoom)}
 globe=new Globe($('.stage'),db.geo,id=>pick(id),m.pos||origin());
 bind('layer',k=>{const before=mills();m.mode=k;active('layer',k);setup();if(before!==mills())reset()});
 el('zoomIn').onclick=()=>globe.move(globe.pos.lon,globe.pos.lat,globe.pos.zoom*1.35);
 el('zoomOut').onclick=()=>globe.move(globe.pos.lon,globe.pos.lat,globe.pos.zoom/1.35);
 el('homeView').onclick=reset;
 el('findArea').oninput=e=>{filter=e.target.value;list()};
 setup();
 teardown=()=>{m.pos=globe.pos;globe.destroy();globe=null}
}
