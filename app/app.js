'use strict';
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const el=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const glyphs={
 globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18M5 6.5q7 3 14 0M5 17.5q7-3 14 0"/>',
 satellite:'<path d="m8 10 5-5 6 6-5 5zM7 16l3-3M4 13q-2 7 7 7M3 6l4-4 4 4-4 4zM14 17l4-4 4 4-4 4zM15 7l3-3"/>',
 compare:'<path d="M4 20V10m5 10V4m6 16V13m5 7V7" stroke-width="2.5"/>',
 study:'<path d="m3 5 6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15m6-12v15"/>',
 library:'<path d="M3 4v16m5-16v16m4-16v16m3-15 5 14"/>',
 arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',
 up:'<path d="m5 14 7-7 7 7"/>',down:'<path d="m5 9 7 7 7-7"/>',
 next:'<path d="m9 6 6 6-6 6"/>',back:'<path d="m15 6-6 6 6 6"/>',
 out:'<path d="M5 19 19 5M6 5h13v13"/>',close:'<path d="M5 5l14 14m0-14L5 19"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.3" stroke-width="2.1"/>',
 plus:'<path d="M5 12h14M12 5v14"/>',minus:'<path d="M5 12h14"/>',
 aim:'<circle cx="12" cy="12" r="7"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/><circle cx="12" cy="12" r="1"/>',
 grid:'<path d="M8 3v18m8 0V3M3 8h18M3 16h18"/><rect x="3" y="3" width="18" height="18" rx="3"/>',
 layers:'<path d="m2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5"/>',
 play:'<path d="M7 4v16l13-8z" fill="currentColor"/>',pause:'<path d="M8 5v14m8-14v14" stroke-width="4"/>',
 download:'<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>',
 search:'<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
 expand:'<path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"/>',
 pin:'<path d="M12 22S4.5 14 4.5 9a7.5 7.5 0 0 1 15 0C19.5 14 12 22 12 22Z"/><circle cx="12" cy="9" r="2.6"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
 swap:'<path d="M3 8h17l-5-5M21 16H4l5 5"/>',
 chart:'<path d="M3 18l6-8 4 4 8-10m-7 0h7v7"/>',
 list:'<path d="M4 6h1m0 6H4m0 6h1M9 6h11M9 12h11M9 18h11"/>'
};
function icon(k,n=18){return '<svg width="'+n+'" height="'+n+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+glyphs[k]+'</svg>'}
const btn=(id,g,label,cl='icon')=>'<button id="'+id+'" class="'+cl+'" title="'+esc(label)+'" aria-label="'+esc(label)+'">'+icon(g)+'</button>';
const fold=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replaceAll('ı','i');
const aliases=k=>({TUR:'Turkey',ESP:'España Espana',ITA:'Italia',GRC:'Hellas Grecia',USA:'United States of America',DEU:'Deutschland',MAR:'Maroc',EGY:'Egipto',FRA:'Francia',PRT:'Portuguese',PER:'Perú'}[k]||'');
const valid=x=>x!==null&&x!==undefined&&x!==''&&Number.isFinite(+x);
const fmt=(x,n=0)=>!valid(x)?'—':(+x).toLocaleString('en-US',{maximumFractionDigits:n});
const compact=x=>!valid(x)?'—':(+x>=1e6?fmt(+x/1e6,2)+'M':+x>=1e3?fmt(+x/1e3,1)+'k':fmt(x,2));
const number=x=>valid(x)?+x:null;
const clip=(x,l,h)=>Math.max(l,Math.min(h,x));
const unique=a=>[...new Set(a)];
const slug=s=>String(s||'').replaceAll('_',' ').replace(/\bkg ha\b/gi,'kg/ha').replace(/\bndvi\b/ig,'NDVI').replace(/^\w/,c=>c.toUpperCase());
const opts=(a,value,label=x=>x)=>a.map(k=>'<option value="'+esc(k)+'" '+(k==value?'selected':'')+'>'+esc(label(k))+'</option>').join('');
const metrics={fruit_t:['Olive fruit','t','fruit_flag','Fruit'],harvested_ha:['Harvested area','ha','area_flag','Area'],yield_kg_ha:['Fruit yield','kg/ha','yield_flag','Yield'],oil_t:['Olive oil','t','oil_flag','Oil']};
const palette=['#d3f58a','#8dceff','#ffbf83','#daaeff'];
const state={country:'ESP',metric:'fruit_t',year:2024,span:20,mode:'heat',site:'ITA-PUG',compare:['ESP','TUR','ITA'],view:'explore',grid:false};
let data,rows,geo,byPlace,places,sites,globe,satIndex,playTimer=null,camera,epoch=0,toastTimer,ready=false;
const cache=new Map();
async function request(url){
 if(!cache.has(url))cache.set(url,fetch(url).then(r=>{if(!r.ok)throw Error('Missing local layer');return r.json()}).catch(e=>{cache.delete(url);throw e}));
 return cache.get(url)
}
function unpack([fields,values]){return values.map(a=>Object.fromEntries(fields.map((f,i)=>[f,a[i]])))}
const nameOf=k=>({WLD:'World',CHE:'Switzerland',NOR:'Norway',SRB:'Serbia',USA:'United States',TUR:'Türkiye',TWN:'Taiwan',IRN:'Iran',SYR:'Syria',NLD:'Netherlands',GBR:'United Kingdom',PSE:'Palestine',BRN:'Brunei',ZAF:'South Africa'}[k]||byPlace.get(k)?.values().next().value?.area||geo[k]?.name||k);
const record=(k,y)=>byPlace.get(k)?.get(+y);
const value=(k,y,m=state.metric)=>number(record(k,y)?.[m]);
const maxYear=()=>state.metric==='oil_t'?2023:2024;
const labelSite=s=>s.label;
function toast(text){const t=el('toast');t.textContent=text;t.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('visible'),3300)}
function showDialog(title,body,cls=''){
 stopPlay();
 const d=el('dialog');d.className=cls;
 d.innerHTML='<div class="dialogHead"><h2 id="modalName">'+esc(title)+'</h2>'+btn('dismiss','close','Close')+'</div><div class="dialogBody">'+body+'</div>';
 el('dismiss').onclick=()=>d.close();
 if(!d.open)d.showModal();
 d.onclick=e=>{if(e.target===d&&!(e.clientX>d.getBoundingClientRect().left&&e.clientX<d.getBoundingClientRect().right&&e.clientY>d.getBoundingClientRect().top&&e.clientY<d.getBoundingClientRect().bottom))d.close()};
}
function dl(name,cols,list){
 const text=[cols,...list].map(row=>row.map(cell=>{
  let s=String(cell??'');if(!valid(s)&&/^[\s]*[=+@-]/.test(s))s="'"+s;
  return '"'+s.replaceAll('"','""')+'"'
 }).join(',')).join('\r\n');
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff',text],{type:'text/csv;charset=utf-8'}));a.download='olive-atlas-'+name+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
const help=()=>showDialog('Reading Olive Atlas','<p>Hover over any mapped country or hold a finger on it to see exact figures. Select a country to keep its history in the side panel. All countries opens a sortable list. Drag to rotate, pinch or scroll to zoom, and play the years to watch the map change.</p><p>With the globe focused, use [ and ] to inspect locations, Enter to select and Escape to dismiss. The arrow keys rotate the globe. Use + or − to zoom.</p><h3>Map colours</h3><p>Heat map shows the national figure for the selected measure. The scale stays fixed through time. The labels under the colour bar mark where each band changes. Annual change uses the same units, with green for increases and orange for decreases. Slate marks zero. Unshaded land has no figure for that layer. The colour covers the whole country and does not locate olive groves.</p><h3>Harvest data</h3><p>Annual fruit, harvested land and yield run from 1961 to 2024. The annual oil table ends in 2023. A dash means no value was published in this edition. Zero remains zero. Published world totals may differ from the sum of available country records.</p><p>'+esc(data.credit)+'</p><h3>Two scales of imagery</h3><p>The globe uses a fixed <a target="_blank" rel="noopener" href="https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography/">NASA Blue Marble</a> June 2004 composite with shaded terrain. Country markers use Natural Earth label locations, with generalized boundaries for orientation. Neither layer depicts orchard locations.</p><p>Satellite shows 1 km samples of mixed landscapes. Vegetation change can reflect crops, soil, water, shadows and observation timing. It cannot establish changes in olive yields.</p><p>Contains modified Copernicus Sentinel data 2017–2026. Sentinel-2 L2A via Element 84 Earth Search.</p><p><a href="sources.txt" target="_blank">Data and image credits</a></p><p><a href="dm-sans-LICENSE.txt" target="_blank">DM Sans</a> and <a href="newsreader-LICENSE.txt" target="_blank">Newsreader</a> under the Open Font License.</p>');
function facts(a){return '<dl class="facts">'+a.map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v||'—')+'</dd></div>').join('')+'</dl>'}
function annualSource(k=state.country,y=state.year,m=state.metric){
 const r=record(k,y),[label,unit,flag]=metrics[m],t=nameOf(k)+' · '+y;
 const reason=r?.[flag]==='M'?'FAOSTAT marks this measure as inapplicable. The source says the value cannot exist for this place and year.':k==='GRC'&&+y===2024&&m==='fruit_t'?'This release reports harvested land for Greece but gives no fruit total. The gap is preserved.':'No figure is available for this country, measure and year.';
 showDialog(t,'<p class="large">'+label+' · '+fmt(r?.[m],4)+' '+unit+'</p><p>'+(valid(r?.[m])?esc(data.flags[r[flag]]||'No status supplied'):reason)+'</p>'+facts([['Series','FAOSTAT · Crops and livestock products'],['Source edition','31 December 2025'],['Reference period','Calendar year '+y],['Country or territory',r?.area||nameOf(k)],['Previous year',fmt(value(k,y-1,m),3)],['Prior five-year median',fmt(r?.[m+'_median5'],3)],['Earlier years available',String(r?.[m+'_prior5_n']||0)+' of 5']])+annualContext(k,y,m,r)+'<p class="muted">'+esc(data.credit)+'</p>'+(r?'<details><summary>Source identifiers</summary><p>'+esc(r.locator)+'</p></details>':'')+'<a class="btn" target="_blank" href="https://www.fao.org/faostat/en/#data/QCL">FAOSTAT '+icon('out',14)+'</a>')
}
function picker(onChoose,omit=[],siteMode=false){
 const photoTiles=siteMode&&!!satIndex;
 const list=siteMode?sites.map(r=>({id:r.site_id,name:labelSite(r),thumb:sceneFor(r.site_id,siteMap()?mapYear():sat.b),side:nameOf(r.iso3),match:r.site_id+' '+r.label+' '+nameOf(r.iso3)+' '+aliases(r.iso3)})):places.filter(k=>!omit.includes(k)).map(k=>{
 const r=byPlace.get(k).values().next().value;
 return {id:k,name:nameOf(k),side:fmt(value(k,state.year),1)+' '+metrics[state.metric][1],match:[nameOf(k),aliases(k),k,r.area,r.area_code,r.m49].join(' ')}
 });
 showDialog(siteMode?'8 satellite sites':'Choose a country or territory','<div class="search">'+icon('search')+'<input type="search" autocomplete="off" placeholder="'+(siteMode?'Search sites or countries':'Find a country, territory or code')+'" aria-label="Search" id="searchBox"></div><div id="matches"></div>',photoTiles?'picker gallery':'picker');
 const search=el('searchBox'),matches=el('matches');
 function paint(){
 const q=fold(search.value.trim());
 const items=list.filter(x=>fold(x.match).includes(q));
 if(!q&&siteMode)items.sort((a,b)=>(a.id===state.site?-1:b.id===state.site?1:0));
 else if(!q&&!siteMode)items.sort((a,b)=>(a.id==='WLD'?-1:b.id==='WLD'?1:(value(b.id,state.year)??-1)-(value(a.id,state.year)??-1)));
 else items.sort((a,b)=>Number(fold(b.name).startsWith(q))-Number(fold(a.name).startsWith(q))||a.name.localeCompare(b.name));
 matches.innerHTML=items.map(x=>'<button data-pick="'+x.id+'">'+(photoTiles?'<img alt="" loading="lazy" src="'+sceneImage(x.thumb)+'">':'')+'<span>'+esc(x.name)+'</span><span class="muted">'+esc(x.side)+'</span></button>').join('')||'<p class="muted">No matching location.</p>';
 matches.scrollTop=0;
 }
 matches.onclick=e=>{const b=e.target.closest('[data-pick]');if(!b)return;el('dialog').close();onChoose(b.dataset.pick)};
 search.oninput=paint;search.onkeydown=e=>{
 if(e.key==='ArrowDown'){e.preventDefault();matches.querySelector('button')?.focus()}
 if(e.key==='Enter'){let a=matches.querySelectorAll('button'),exact=[...a].filter(b=>fold(b.dataset.pick)===fold(search.value)||fold(b.firstElementChild.textContent)===fold(search.value));if(a.length===1)a[0].click();else if(exact.length===1)exact[0].click();else a[0]?.focus()}
 };
 matches.onkeydown=e=>{if(e.key==='ArrowDown'){e.preventDefault();e.target.nextElementSibling?.focus()}if(e.key==='ArrowUp'){e.preventDefault();(e.target.previousElementSibling||search).focus()}};
 paint();search.focus()
}
const active=(k,v)=>' aria-pressed="'+(k===v)+'"';
function switcher(){
 return '<div class="seg metrics">'+Object.keys(metrics).map(k=>'<button data-metric="'+k+'"'+active(state.metric,k)+'>'+metrics[k][3]+'</button>').join('')+'</div>'
}
function changeMetric(m){
 stopPlay();const all=state.span>20;state.metric=m;if(all)state.span=maxYear()-1960;
 if(state.year>maxYear()){state.year=maxYear();toast('Annual oil figures end in 2023.')}
 if(!valid(value(state.country,state.year))&&m==='oil_t'&&state.year<2023)toast('No annual oil figure for this selection.');
 if(state.view==='explore'){el('metricBar').innerHTML=switcher();side();timebar();points()}
 else compareView()
}
function delta(k,y,m=state.metric){
 const v=value(k,y,m),prev=value(k,+y-1,m);
 if(!valid(prev)||!valid(v))return '<span class="muted">No comparable previous year</span>';
 const d=v-prev;
 return '<span class="delta '+(d<0?'negative':d>0?'positive':'')+'">'+(d>0?'↗ +':d<0?'↘ −':'')+(prev?fmt(Math.abs(d/prev*100),1)+'%':fmt(Math.abs(d),1)+' '+metrics[m][1])+'</span> <span class="muted">vs '+(y-1)+'</span>'
}
function chart(node,keys,first,last,selected,metric,callback){
 const wide=keys.length>1||node.classList.contains('wideChart'),w=Math.max(230,node.clientWidth),h=wide?(w>620?302:223):(innerHeight<=730&&innerWidth>860?114:134);
 const L=wide?54:0,R=wide?16:6,T=13,B=24,plot=w-L-R;
 const years=Array.from({length:last-first+1},(_,i)=>first+i);
 const raw=keys.map(k=>years.map(y=>value(k,y,metric))),all=raw.flat().filter(valid);
 let peak=Math.max(1,...all),step=10**Math.floor(Math.log10(peak));
 const top=Math.ceil(peak/(step/4))*step/4;
 const X=y=>L+(y-first)*plot/(last-first),Y=v=>h-B-v/top*(h-B-T);
 let html='<svg width="100%" height="'+h+'" viewBox="0 0 '+w+' '+h+'" class="series" aria-hidden="true"><defs><linearGradient id="wash" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#cdf77b" stop-opacity=".26"/><stop offset="100%" stop-color="#cdf77b" stop-opacity="0"/></linearGradient></defs>';
 for(let n=0;n<=4;n++){
 const v=top*n/4,y=Y(v);
 html+='<path d="M'+L+','+y+'H'+(w-R)+'" stroke="#ffffff1c" stroke-dasharray="'+(n?'3 4':'0')+'"/>';
 if(wide)html+='<text x="'+(L-12)+'" y="'+(y+4)+'" text-anchor="end">'+compact(v)+'</text>';
 }
 const ticks=w>750?8:w>460?6:4;
 for(let n=0;n<=ticks;n++){const y=first+Math.round((last-first)*n/ticks);html+='<text x="'+X(y)+'" y="'+(h-3)+'" text-anchor="'+(n===0?'start':n===ticks?'end':'middle')+'">'+y+'</text>'}
 raw.forEach((vals,i)=>{
 let part=[];
 function flush(){
 if(!part.length)return;
 const path='M'+part.map(p=>p.join(',')).join('L');
 if(!wide)html+='<path d="'+path+'V'+(h-B)+'H'+part[0][0]+'Z" fill="url(#wash)"/>';
 html+='<path d="'+path+'" stroke="'+palette[i]+'" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" fill="none"/>';
 if(part.length===1)html+='<circle cx="'+part[0][0]+'" cy="'+part[0][1]+'" r="3" fill="'+palette[i]+'"/>';
 part=[]
 }
 vals.forEach((v,j)=>{if(valid(v))part.push([X(first+j),Y(v)]);else flush()});flush()
 });
 html+='<g class="cursor"></g></svg><div class="tip" hidden></div>';
 node.innerHTML=html;node.setAttribute('role','slider');node.setAttribute('aria-valuemin',first);node.setAttribute('aria-valuemax',last);node.setAttribute('aria-valuenow',selected);node.setAttribute('aria-label',metrics[metric][0]+' by year. Use the arrow keys to select a year.');node.tabIndex=0;
 const tip=node.querySelector('.tip'),cursor=node.querySelector('.cursor');
 function show(y,hover){
 const x=X(y);
 cursor.innerHTML='<path d="M'+x+','+T+'V'+(h-B)+'" stroke="#b0bcbc88" stroke-dasharray="3 3"/>'+raw.map((vals,i)=>valid(vals[y-first])?'<circle cx="'+x+'" cy="'+Y(vals[y-first])+'" r="4.3" stroke="#10171c" stroke-width="1.5" fill="'+palette[i]+'"/>':'').join('');
 tip.hidden=!hover;
 if(hover){
 tip.innerHTML='<b>'+y+'</b>'+keys.map((k,i)=>'<div><span style="color:'+palette[i]+'">'+esc(nameOf(k))+'</span> '+fmt(raw[i][y-first],2)+' '+metrics[metric][1]+'</div>').join('');
 tip.style.left=clip(x-tip.offsetWidth/2,0,w-tip.offsetWidth)+'px'
 }}
 const from=e=>clip(Math.round(first+(e.clientX-node.getBoundingClientRect().left-L)/plot*(last-first)),first,last);
 node.onpointermove=e=>show(from(e),true);node.onpointerleave=()=>show(selected,false);
 node.onclick=e=>callback(from(e));
 node.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();callback(clip(selected+(e.key==='ArrowLeft'?-1:1),first,last));requestAnimationFrame(()=>el(node.id)?.focus())}};
 show(selected,false)
}


let chartResize;
const sceneImage=(s,key='ndvi_png')=>s?.files[key]?'satellite/'+s.files[key]:'';
const sceneFor=(id,y)=>satIndex?.scenes.find(s=>s.csv_fields.site_id===id&&+s.csv_fields.year===+y);
const showDate=(d,long=false)=>new Date(d).toLocaleDateString('en-GB',{day:'numeric',month:long?'long':'short',year:'numeric',timeZone:'UTC'});
function siteFor(k){return sites.find(s=>s.iso3===k&&s.primary==='1')||sites.find(s=>s.iso3===k)}
function satelliteCard(){
 const c=state.country,s=siteFor(c)||siteFor('ITA'),r=sceneFor(s.site_id,clip(state.year,2018,2026));
 if(!r)return '<button class="btn" data-sat="'+s.site_id+'">'+icon('satellite')+' View satellite archive</button>';
 const name=labelSite(s),year=r.csv_fields.year;
 return '<button class="sceneCard" data-sat="'+s.site_id+'" aria-label="View '+esc(name)+' in satellite comparison">'+
 '<div class="sceneSlice"><img alt="" src="'+sceneImage(r,r.files.true_colour_png?'true_colour_png':'ndvi_png')+'">'+
 (r.files.true_colour_png?'<img alt="" class="half" src="'+sceneImage(r)+'">':'')+'</div>'+
 '<div class="scBody"><div class="eyebrow">'+icon('satellite',15)+(s.iso3===c?'Satellite view':'Explore a sample')+'</div><strong>'+esc(name)+'</strong><span>'+esc(nameOf(s.iso3))+' · '+showDate(r.date)+'</span></div>'+icon('arrow',19)+'</button>'
}
function side(){
 if(siteMap()){sitePanel();return}
 if(!el('metricBar').querySelector('.metrics'))el('metricBar').innerHTML=switcher();
 const {country:k,year:y,metric:m}=state,r=record(k,y),v=value(k,y),[label,unit,flagKey]=metrics[m];
 const countryName=nameOf(k);
 const since=Math.max(1961,Math.min(y-state.span+1,maxYear()-state.span+1));
 const end=since===1961?1961+state.span-1:y;
 const noData=r?.[flagKey]==='M'?'Not applicable in this FAOSTAT release':k==='GRC'&&y===2024&&m==='fruit_t'?'Fruit output missing in this release':'No recorded figure';
 const rank=r?.[m+'_rank'],share=r?.[m+'_share_pct'],p5=r?.[m+'_anomaly_pct'];
 const small=k==='WLD'||m==='yield_kg_ha';
 el('reading').innerHTML=
 '<div class="locationLine"><button class="placeBtn '+(countryName.length>13?'long':'')+'" id="place" title="Search countries and territories">'+esc(countryName)+icon('down',22)+'</button>'+btn('search','search','Search countries and territories')+'</div>'+
 '<div class="valueHead"><span>'+label+' · '+y+'</span><button class="sourceBtn" id="source" title="View figure and source">'+(r&&(valid(v)||r[flagKey]==='M')?esc(({A:'Official figure',E:'Estimate',I:'Imputed',X:'External figure',M:'Not applicable'})[r[flagKey]]||'Source'):'Source')+icon('info',14)+'</button></div>'+
 '<div class="bigVal '+(String(fmt(v)).length>10?'narrow':'')+'">'+fmt(v,m==='yield_kg_ha'?1:0)+' <span>'+unit+'</span></div>'+
 '<div class="difference">'+(valid(v)?delta(k,y):esc(noData))+(m==='fruit_t'&&r?.attribution_status==='reconciled'?'<button class="breakdown" id="breakdown">Breakdown '+icon('next',13)+'</button>':'')+'</div>'+
 '<div class="stats">'+(small?'<div><small>5-year median</small><b>'+fmt(r?.[m+'_median5'],1)+'</b></div><div><small>vs median</small><b>'+(!valid(p5)?'—':(+p5>0?'+':'')+fmt(p5,1)+'%')+'</b></div>':
 '<div><small>World share</small><b>'+(valid(share)?fmt(share,2)+'%':'—')+'</b></div><div><small>Reported rank</small><b>'+(valid(rank)?'#'+rank:'—')+'</b></div>')+'</div>'+
 '<div class="historyTop"><div><strong>History</strong><span class="muted small"> · '+unit+'</span></div><div class="period">'+[10,20,maxYear()-1960].map(n=>'<button data-span="'+n+'"'+active(state.span,n)+'>'+(n>20?'All':n+'Y')+'</button>').join('')+'</div></div>'+
 '<div id="trend" class="chart"></div><div class="links"><button id="openCompare" class="link">'+icon('compare',15)+'Compare</button><button class="link" id="exportCountry">'+icon('download',15)+'CSV</button></div>';
 el('place').onclick=el('search').onclick=()=>picker(selectPlace);
 el('source').onclick=()=>annualSource();if(el('breakdown'))el('breakdown').onclick=el('source').onclick;
 el('exportCountry').onclick=()=>exportSeries([k],since,end);
 el('openCompare').onclick=()=>{state.compare=unique([k,...state.compare]).slice(0,4);location.hash='compare'};
 el('sceneLink').innerHTML=satelliteCard();
 drawTrend()
}
function drawTrend(){
 if(!el('trend'))return;
 const y=state.year,span=Math.min(state.span,maxYear()-1960),start=Math.max(1961,y-span+1);
 chart(el('trend'),[state.country],start,start+span-1,y,state.metric,selectYear);
}
function exportSeries(keys,start,end){
 const m=state.metric,[label,unit,flag]=metrics[m];
 const list=[];
 for(let y=start;y<=end;y++)for(const k of keys){
  const r=record(k,y);list.push([nameOf(k),k,y,r?.[m]??'',unit,data.flags[r?.[flag]]||(valid(r?.[m])?'Unflagged':'Unavailable'),r?.locator||'',data.credit])
 }
 dl(keys.join('-')+'-'+m+'-'+start+'-'+end,['Country or territory','Code','Year',label,'Unit','Status','Source field','Credit'],list)
}
function selectPlace(k){
 stopPlay();state.country=k;const loc=siteFor(k);if(loc){state.site=loc.site_id;state.sceneYear=clip(state.year,2018,2026)}
 if(state.mode==='sites')state.mode='heat';
 el('mapMode').value=state.mode;
 side();points();focusMap(k)
}
function focusMap(k){
 const a=geo[k];
 if(k==='WLD'||!a)globe.move(10,34,1);
 else globe.move(a.lon,a.lat,Math.max(1,Math.min(globe.pos.zoom,3)));
}
// The same observations drive the map, hover cards and sortable table.
function signedMeasure(n, signed=false, abbreviated=false) {
 if(!Number.isFinite(n))return '—';
 const magnitude=Math.abs(n);
 const digits=abbreviated&&magnitude>=1000
   ? (magnitude>=1e6?fmt(magnitude/1e6,2)+'M':fmt(magnitude/1e3,magnitude<10000?2:1)+'k')
   : fmt(magnitude,2);
 return (n<0?'−':signed&&n>0?'+':'')+digits;
}
function countryValues(){
 const {metric,year,mode}=state,change=mode==='delta';
 const scale=MapScale.scale(metric,change);
 return places.filter(k=>k!=='WLD'&&geo[k]).map(id=>{
  const amount=value(id,year),previous=value(id,year-1);
  const difference=MapScale.difference(amount,previous);
  const mapped=change?difference:amount;
  const unit=' '+metrics[metric][1];
  return {id,name:nameOf(id),lat:geo[id].lat,lon:geo[id].lon,
   amount,previous,difference,mapped,color:scale.color(mapped),
   value:valid(mapped)?signedMeasure(mapped,change)+unit:change?'No comparison':'No data',
   short:valid(mapped)?signedMeasure(mapped,change,true)+unit:'No data'};
 })
}
function drawLegend(){
 const key=el('legend'),heat=state.mode==='heat'||state.mode==='delta';
 key.className=heat?'heatKey':'';
 $('.stage').classList.toggle('shaded',heat);
 el('allCountries').hidden=siteMap();
 if(!heat){
  key.innerHTML=siteMap()?'<span>Fixed landscape samples</span><i class="mapGradient"></i><span>Greener</span>':'<span class="circleKey"><i></i><i></i><i></i></span>'+metrics[state.metric][0]+' · '+metrics[state.metric][1];
  return;
 }
 const [label,unit]=metrics[state.metric],change=state.mode==='delta';
 const {breaks,colors,zero}=MapScale.scale(state.metric,change);
 const title=label+' · '+unit+(change?' vs '+(state.year-1):'');
 const ticks=breaks.map(n=>signedMeasure(n,change,true));
 key.innerHTML='<div class="keyHead"><strong>'+title+'</strong>'+
  (change?'':'<em class="inspectHint" aria-hidden="true"></em>')+
  '<span><i style="background:'+zero+'"></i>'+(change?'No change':'Zero')+'</span>'+
  '<span><i class="noFigure"></i>No data</span></div>'+
  '<div class="keyScale" role="img" aria-label="'+esc(title+'. Low to high. Colour boundaries at '+ticks.join(', ')+'.')+'">'+
  colors.map((color,i)=>'<div style="background:'+color+'">'+(i<ticks.length?'<span>'+ticks[i]+'</span>':'')+'</div>').join('')+'</div>';
}
function showCountries(){
 const [metric,unit]=metrics[state.metric],year=state.year;
 const list=countryValues(),isChange=state.mode==='delta';
 let sort=isChange?'difference':'amount',dir=-1;
 const columns=[['name','Country'],['amount',String(year)],['difference','Change']];
 const count=list.filter(t=>valid(t.amount)).length;
 const units={t:'tonnes',ha:'hectares','kg/ha':'kilograms per hectare'};
 const period=year===1961?'The series starts in 1961.':'Change is measured against '+(year-1)+'.';
 showDialog(metric+' · '+year,
  '<p class="tableNote">Figures in '+units[unit]+' for '+count+' of '+list.length+' countries and territories. '+period+' A dash means no data.</p>'+
  '<div class="countryScroll"><table aria-label="'+esc(metric+' in '+unit+', '+year)+'"><thead><tr>'+
  columns.map(([id,text])=>'<th scope="col"><button data-sort="'+id+'">'+text+'<span aria-hidden="true"></span></button></th>').join('')+
  '</tr></thead><tbody></tbody></table></div>','countryTable');
 const dialog=el('dialog'),scroller=dialog.querySelector('.countryScroll');
 function paint(){
  list.sort((a,b)=>{
   if(sort==='name')return dir*a.name.localeCompare(b.name);
   if(valid(a[sort])!==valid(b[sort]))return valid(a[sort])?-1:1;
   return dir*(a[sort]-b[sort])||a.name.localeCompare(b.name);
  });
  for(const button of dialog.querySelectorAll('[data-sort]')){
   const chosen=button.dataset.sort===sort;
   button.parentElement.setAttribute('aria-sort',chosen?(dir>0?'ascending':'descending'):'none');
   button.querySelector('span').textContent=chosen?(dir>0?'↑':'↓'):'';
  }
  dialog.querySelector('tbody').innerHTML=list.map(o=>
   '<tr><td><button class="readCountry" data-read="'+o.id+'"><i style="--swatch:'+(o.color||'transparent')+'"></i>'+esc(o.name)+'</button></td>'+
   '<td>'+signedMeasure(o.amount)+'</td><td class="'+(o.difference>0?'positive':o.difference<0?'negative':'muted')+'">'+signedMeasure(o.difference,true)+'</td></tr>').join('');
  scroller.scrollTop=0;
 }
 scroller.onclick=e=>{
  const button=e.target.closest('button');
  if(!button)return;
  if(button.dataset.read){dialog.close();selectPlace(button.dataset.read);return}
  const key=button.dataset.sort;
  dir=key===sort?-dir:key==='name'?1:-1;sort=key;paint();
 };
 paint();
}
function points(){
 if(!globe)return;
 let p=[],id=state.country;
 if(siteMap()){
  p=sites.map(s=>{
   const t=sceneFor(s.site_id,state.mapYear),n=+t.csv_fields.ndvi;
   const color=n<.14?'#e79252':n<.25?'#f7d570':n<.4?'#b4e979':n<.55?'#58db88':'#1cc99e';
   return {id:s.site_id,name:labelSite(s),lat:+s.lat,lon:+s.lon,size:clip(n+.25,.25,1),color,value:n.toFixed(3)+' NDVI'}
  });
  id=state.mapSite;
 }else{
  const values=countryValues();
  const peak=Math.max(1,...values.map(t=>Math.abs(t.mapped||0)));
  p=values.filter(t=>state.mode!=='harvest'||valid(t.mapped)||t.id===state.country).map(t=>({
   ...t,size:Math.sqrt(Math.abs(t.mapped||0)/peak),
   color:state.mode==='harvest'?'#fff9e9':t.color
  }));
 }
 drawLegend();
 globe.update(p,id,state.mode);
}
function timebar(){
 const start=mapFirst(),n=mapLast(),y=mapYear();
 const labels=siteMap()?seasons:[start,1970,1980,1990,2000,2010,n];
 const rail=el('timebar');
 rail.innerHTML='<button id="play" class="play" title="Play years" aria-label="Play years">'+icon('play',18)+'</button>'+
 '<div class="yearStepper">'+btn('prev','back','Previous year')+'<select id="year" aria-label="'+(siteMap()?'Image season':'Harvest year')+'">'+opts(Array.from({length:n-start+1},(_,i)=>n-i),y)+'</select>'+btn('next','next','Next year')+'</div>'+
 '<div class="rangeTrack"><input type="range" min="'+start+'"  max="'+n+'" value="'+y+'" id="scrub" aria-label="Scrub through years"><div class="years">'+labels.map(t=>'<button data-year="'+t+'" style="left:'+((t-start)*100/(n-start))+'%">'+t+'</button>').join('')+'</div></div>';
 el('prev').onclick=()=>selectYear(mapYear()-1);
 el('next').onclick=()=>selectYear(mapYear()+1);
 el('year').onchange=e=>selectYear(+e.target.value);
 el('scrub').oninput=e=>selectYear(+e.target.value);
 el('play').onclick=()=>{
 if(playTimer){stopPlay();return}
 if(mapYear()===n)selectYear(start);
 el('play').innerHTML=icon('pause');el('play').title='Pause';el('play').setAttribute('aria-label','Pause');
 playTimer=setInterval(()=>{if(mapYear()===n){stopPlay();return}selectYear(mapYear()+1,true)},850)
 };
 syncYear()
}
function syncYear(){
 if(!el('scrub'))return;
 const y=mapYear(),start=mapFirst(),n=mapLast();
 el('scrub').value=y;el('year').value=y;el('scrub').style.setProperty('--pos',(y-start)/(n-start)*100+'%');
 el('prev').disabled=y===start;el('next').disabled=y===n;
}
function stopPlay(){
 clearInterval(playTimer);playTimer=null;
 if(el('play')){el('play').innerHTML=icon('play');el('play').title='Play years';el('play').setAttribute('aria-label','Play years')}
 if(window.stopScenes)window.stopScenes()
}
function selectYear(y,auto=false){
 if(!auto)stopPlay();
 if(siteMap())state.mapYear=clip(y,2018,2026);else state.year=clip(y,state.view==='explore'?mapFirst():1961,maxYear());
 if(state.view==='explore'){syncYear();side();points()}
 else if(state.view==='compare')compareView()
}
function explorer(){
 if(state.mode==='delta'&&state.year<1962)state.mode='heat';
 el('main').innerHTML='<div class="explorer"><aside class="pane"><div id="metricBar">'+switcher()+'</div><div id="reading"></div><div id="sceneLink"></div></aside>'+
 '<section class="stage" aria-label="World map"><canvas class="stars"></canvas><canvas class="earth"></canvas><canvas class="overlay" tabindex="0" role="application" aria-label="Globe. Drag or use arrows to rotate, plus and minus to zoom. Press [ or ] to inspect visible locations, Enter to select, Escape to dismiss. All countries lists exact values."></canvas>'+
 '<div class="mapLoad">Drawing Earth…</div><div class="mapTip" role="status" aria-live="polite" aria-atomic="true" hidden></div>'+
 '<div class="mapActions"><div class="layerBox">'+icon('layers',17)+'<select id="mapMode" aria-label="Map layer">'+opts(['heat','delta','harvest','sites'],state.mode,k=>({heat:'Heat map',delta:'Annual change',harvest:'Markers',sites:'Satellite sites'}[k]))+'</select>'+icon('down',13)+'</div><button id="allCountries" class="btn" aria-haspopup="dialog">'+icon('list',16)+'All countries</button></div>'+
 '<div class="coords"></div><div class="zoom">'+btn('fullscreen','expand','Expand map')+btn('zoomIn','plus','Zoom in')+btn('zoomOut','minus','Zoom out')+btn('reset','aim','Reset orientation')+btn('grid','grid','Toggle latitude and longitude')+'</div>'+
 '<div id="legend"></div><button class="mapCredit" id="earthCredit">NASA Blue Marble · Jun 2004</button></section>'+
 '<div class="timebar" id="timebar"></div></div>';
 globe=new Globe($('.stage'),geo,k=>state.mode==='sites'?openSite(k):selectPlace(k),camera);
 el('allCountries').onclick=showCountries;globe.tooltip=mapTooltip;el('mapMode').onchange=e=>setMapMode(e.target.value);
 el('earthCredit').onclick=help;
 el('grid').setAttribute('aria-pressed',String(state.grid));globe.grid=state.grid;
 el('grid').onclick=e=>{state.grid=!state.grid;globe.grid=state.grid;e.currentTarget.setAttribute('aria-pressed',String(state.grid));globe.draw()};
 el('fullscreen').onclick=()=>{
 const full=$('.explorer').classList.toggle('expanded');el('fullscreen').title=full?'Restore dashboard':'Expand map';el('fullscreen').setAttribute('aria-label',el('fullscreen').title);
 el('fullscreen').innerHTML=icon(full?'close':'expand');
 };
 el('reset').onclick=()=>globe.move(10,34,1);
 for(const [id,factor] of [['zoomIn',1.33],['zoomOut',.75]])el(id).onclick=()=>globe.move(globe.pos.lon,globe.pos.lat,globe.pos.zoom*factor);
 side();points();timebar()
}
function openSite(site){
 state.site=site;state.sceneYear=clip(mapYear(),2018,2026);if(siteMap())state.mapSite=site;
 if(state.view==='satellite'){renderSatellite()}else location.hash='satellite'
}
function compareView(){
 const y=state.year,keys=state.compare,m=state.metric,[label,unit]=metrics[m],first=Math.max(1961,y-state.span+1),last=Math.min(maxYear(),first+state.span-1);
 el('main').innerHTML='<section class="page compare"><div class="pageHeading"><div><div class="eyebrow">Annual series</div><h1>Compare harvests</h1></div><button class="btn" id="csv">'+icon('download')+'Download CSV</button></div>'+
 '<div class="compareControls">'+switcher()+'<div class="group">'+optsButtonRange()+'<select id="compareYear" aria-label="Comparison year">'+opts(Array.from({length:maxYear()-1960},(_,i)=>maxYear()-i),y)+'</select></div></div>'+
 '<div class="compList">'+keys.map((k,i)=>'<div class="choice" style="--key:'+palette[i]+'"><button data-replace="'+k+'"><i></i>'+esc(nameOf(k))+icon('down',14)+'</button>'+(keys.length>1?'<button data-remove="'+k+'" aria-label="Remove '+esc(nameOf(k))+'">'+icon('close',15)+'</button>':'')+'</div>').join('')+(keys.length<4?'<button class="link" id="addPlace">'+icon('plus',17)+'Add country</button>':'')+'</div>'+
 '<div class="chartTitle"><b>'+label+' in '+unit+'</b> · '+first+'–'+last+'</div><div id="compareChart" class="chart wideChart"></div>'+
 '<div class="scroll"><table><thead><tr><th>Country or territory</th><th>'+y+' · '+unit+'</th><th>Annual change</th><th>Prior 5-year median</th><th>Source</th></tr></thead><tbody>'+
 keys.map((k,i)=>{const r=record(k,y);return '<tr><td><button class="link" data-country="'+k+'"><i class="key" style="background:'+palette[i]+'"></i>'+esc(nameOf(k))+'</button></td><td>'+fmt(value(k,y),2)+'</td><td>'+delta(k,y)+'</td><td>'+fmt(r?.[m+'_median5'],2)+'</td><td><button class="link" data-row="'+k+'">'+(valid(value(k,y))?esc(data.flags[r?.[metrics[m][2]]]||'Details'):r?.[metrics[m][2]]==='M'?'Not applicable':'No figure')+icon('info',15)+'</button></td></tr>'}).join('')+'</tbody></table></div><p class="muted small">Gaps preserve missing years. The lines show published annual figures, including estimates where marked. Oil follows calendar years here. Campaign totals are outside this series.</p></section>';
 drawCompare();
 el('compareYear').onchange=e=>selectYear(+e.target.value);
 el('csv').onclick=()=>exportSeries(keys,first,last);
 if(el('addPlace'))el('addPlace').onclick=()=>picker(k=>{keys.push(k);compareView()},keys);
 $$('[data-replace]').forEach(b=>b.onclick=()=>picker(k=>{keys[keys.indexOf(b.dataset.replace)]=k;compareView()},keys));
 $$('[data-remove]').forEach(b=>b.onclick=()=>{keys.splice(keys.indexOf(b.dataset.remove),1);compareView()});
 $$('[data-row]').forEach(b=>b.onclick=()=>annualSource(b.dataset.row))
}
function optsButtonRange(){return '<div class="period">'+[10,20,maxYear()-1960].map(n=>'<button data-span="'+n+'"'+active(state.span,n)+'>'+(n>20?'All':n+'Y')+'</button>').join('')+'</div>'}
function drawCompare(){if(el('compareChart')){const start=Math.max(1961,state.year-state.span+1);chart(el('compareChart'),state.compare,start,Math.min(maxYear(),start+state.span-1),state.year,state.metric,selectYear)}}


function study(){
 el('main').innerHTML='<article class="page essay"><div class="eyebrow">Field notes · Spain</div><h1>Can you see a harvest from space?</h1>'+
 '<p class="intro">Spain harvested 8.31 million tonnes of olives in 2024, up 62.9% in one year. What would that rebound look like from a satellite?</p>'+
 '<div class="studyPair">'+[2023,2024].map(y=>'<a href="#satellite?site=ESP-JAE&from=2023&to='+y+'&layer=layers"><img alt="Jaén Sentinel-2 true colour in '+y+'" src="satellite/ESP-JAE-'+y+'-colour.png"><span>Jaén · '+(y===2023?'17 June 2023':'16 June 2024')+'</span></a>').join('')+'</div>'+
 '<section><h2>One country, two moving parts</h2><p>Spain produced 5,101,010 tonnes in 2023 and 8,310,250 in 2024. The harvested area actually fell by 5,430 hectares. The rebound came from more fruit per hectare. Select Breakdown on the globe to trace the arithmetic for another year.</p>'+
 '<a href="#compare" class="link">Compare national harvests '+icon('arrow')+'</a></section>'+
 '<section><h2>One square kilometre</h2><p>Near Jaén, the median vegetation index rose from 0.125 to 0.180 between the June observations. The change map compares the same 10 m pixels. Green shows an increase and orange a decrease. Shadows, soil and other crops all affect the result.</p>'+
 '<a href="#satellite?site=ESP-JAE&from=2023&to=2024&layer=diff" class="link">Inspect the change in Jaén '+icon('arrow')+'</a></section>'+
 '<section><h2>What can the images tell us?</h2><p>We can see where the landscape became greener. One image per season at one location cannot explain a national harvest. Try a second location and drag the divider along the field boundaries.</p>'+
 '<a class="link" href="#satellite?site=TUR-AYD&from=2020&to=2024&layer=ndvi">Explore Aydın across four years '+icon('arrow')+'</a></section>'+
 '<footer>FAOSTAT · Contains modified Copernicus Sentinel data 2023–2024. <a class="link" href="sources.txt">Methods and credits</a></footer></article>'
}
function route(){
 if(!ready)return;
 stopPlay();epoch++;
 if(globe){camera={...globe.pos};globe.destroy();globe=null}
 if(el('dialog').open)el('dialog').close();
 const [page]=location.hash.slice(1).split('?');state.view=['satellite','compare','study'].includes(page)?page:'explore';
 document.body.dataset.view=state.view;
 $$('#tabs a').forEach(a=>a.setAttribute('aria-current',a.hash==='#'+state.view?'page':'false'));
 window.scrollTo(0,0);
 if(state.view==='explore')explorer();
 else if(state.view==='compare')compareView();
 else if(state.view==='study')study();
 else renderSatellite()
}
async function boot(){
 el('tabs').innerHTML=[['explore','globe','Globe'],['satellite','satellite','Satellite'],['compare','compare','Compare'],['study','study','Field notes']].map(([key,g,text])=>'<a href="#'+key+'">'+icon(g,17)+'<span>'+text+'</span></a>').join('');
 el('info').innerHTML=icon('info',19);el('info').onclick=()=>{if(ready)help()};
 $('.library').innerHTML=icon('library',16)+'<span>Sources</span>'+icon('out',13);
 try{
 const satPromise=request('satellite/index.json').catch(()=>null);
 data=await request('atlas.json');
 geo=data.geo;sites=data.sites;
 rows=unpack(data.annual);byPlace=new Map();
 for(const r of rows){if(!byPlace.has(r.iso3))byPlace.set(r.iso3,new Map());byPlace.get(r.iso3).set(+r.year,r)}
 places=[...byPlace.keys()];ready=true;route();
 satIndex=await satPromise;
 if(state.view==='explore'){if(siteMap()){side();points();timebar()}else el('sceneLink').innerHTML=satelliteCard()}
 if(state.view==='satellite')renderSatellite();
 document.fonts.ready.then(()=>{if(globe)globe.draw();drawTrend();drawCompare()})
 }catch(e){console.error(e);el('main').innerHTML='<div class="loading">The atlas could not load. <a href="./">Reload</a></div>'}
}
window.addEventListener('hashchange',route);
window.addEventListener('resize',()=>{clearTimeout(chartResize);chartResize=setTimeout(()=>{drawTrend();drawCompare()},100)});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPlay()});
document.addEventListener('keydown',e=>{
 if(!e.defaultPrevented&&e.key==='Escape'&&!el('dialog').open&&$('.explorer.expanded'))el('fullscreen').click();
 if(e.key==='/'&&!el('dialog').open&&state.view==='explore'&&!/input|select/i.test(e.target.tagName)){e.preventDefault();el('search').click()}
});
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;
 const ds=b.dataset;
 if(ds.metric)changeMetric(ds.metric);
 if(ds.span){state.span=+ds.span;if(state.view==='explore')side();else compareView()}
 if(ds.year)selectYear(+ds.year);
 if(ds.sat)openSite(ds.sat);
 if(ds.country){if(!byPlace.has(ds.country)){toast('No annual series for '+nameOf(ds.country));return}state.country=ds.country;const g=geo[ds.country];camera=g?{lon:g.lon,lat:g.lat,zoom:1}:null;state.mode='heat';location.hash='explore'}
});
window.addEventListener('DOMContentLoaded',boot);

/* The globe's site layer has its own nine seasons, independent of FAOSTAT years. */
function siteMap(){return state.view==='explore'&&state.mode==='sites'&&!!satIndex}
function mapYear(){return siteMap()?state.mapYear:state.year}
function mapFirst(){return siteMap()?2018:state.mode==='delta'?1962:1961}
function mapLast(){return siteMap()?2026:maxYear()}
function setMapMode(m){
 stopPlay();
 if(m==='sites'&&!satIndex){el('mapMode').value=state.mode;toast('Satellite archive is still loading.');return}
 if(m==='sites'&&state.mode!=='sites'){
 const primary=siteFor(state.country);
 state.mapSite=primary?.site_id||state.site;
 state.mapYear=clip(state.year,2018,2026);
 if(!primary){const s=sites.find(x=>x.site_id===state.mapSite);globe.move(+s.lon,+s.lat,1);toast('No fixed site here. Showing '+labelSite(s)+'.')}
 }
 state.mode=m;el('mapMode').value=m;
 if(m==='delta'&&state.year<1962){state.year=1962;toast('The first year with a prior harvest is 1962.')}
 side();points();timebar()
}
function sitePanel(){
 const k=state.mapSite,y=state.mapYear,s=sites.find(x=>x.site_id===k),r=sceneFor(k,y),v=+r.csv_fields.ndvi;
 const name=labelSite(s);
 el('metricBar').innerHTML='<div class="historyTop"><span class="eyebrow">'+icon('satellite',16)+'Sentinel-2</span><button class="link" id="backStats">'+icon('back',15)+'Harvests</button></div>';
 el('reading').innerHTML='<div class="locationLine"><button class="placeBtn '+(name.length>9?'long':'')+'" id="place">'+esc(name)+icon('down',21)+'</button>'+btn('search','search','Search landscapes')+'</div>'+
 '<div class="historyTop mapDate"><span>'+esc(nameOf(s.iso3))+'</span><span>'+showDate(r.date)+'</span></div>'+
 '<button class="mapSample" data-sat="'+k+'" title="Open image comparison"><img alt="Vegetation index, '+esc(name)+'" src="'+sceneImage(r)+'"><span>1 km × 1 km</span>'+icon('expand')+'</button>'+
 '<div class="historyTop mapDate"><span>Median greenness</span><strong>'+v.toFixed(3)+' NDVI</strong></div>'+
 '<div class="mapBars">'+seasons.map(t=>{const h=+sceneFor(k,t).csv_fields.ndvi;return '<button data-year="'+t+'" title="'+t+' · '+h.toFixed(3)+'" aria-label="Season '+t+', NDVI '+h.toFixed(3)+'"'+active(y,t)+'><i style="height:'+clip(h*100,2,100)+'%"></i><span>’'+String(t).slice(2)+'</span></button>'}).join('')+'</div>';
 el('sceneLink').innerHTML='<button data-sat="'+k+'" class="btn mapSee">Compare satellite images '+icon('arrow',17)+'</button>';
 el('place').onclick=el('search').onclick=()=>picker(id=>{
 const a=sites.find(v=>v.site_id===id);
 state.mapSite=id;side();points();globe.move(+a.lon,+a.lat,Math.max(1.25,globe.pos.zoom))
 },[],true);
 el('backStats').onclick=()=>{if(byPlace.has(s.iso3))state.country=s.iso3;setMapMode('heat');focusMap(state.country)}
}
function mapTooltip(point){
 if(siteMap()){
 const t=sceneFor(point.id,mapYear());
 return '<div class="tipSite"><img src="'+sceneImage(t)+'" alt=""><div><strong>'+esc(point.name)+'</strong><br>'+showDate(t.date)+'<br>'+esc(point.value)+'</div></div>'
 }
 const last=state.year,first=Math.max(1961,last-9),vals=Array.from({length:last-first+1},(_,i)=>value(point.id,first+i));
 const peak=Math.max(1,...vals.filter(valid));
 const bars=vals.map(x=>'<i'+(!valid(x)?' class="gap"':'')+' style="height:'+Math.max(2,100*(x||0)/peak)+'%"></i>').join('');
 const [metric,unit,flag]=metrics[state.metric],r=record(point.id,last),change=state.mode==='delta';
 const rank=r?.[state.metric+'_rank'],share=r?.[state.metric+'_share_pct'];
 const status=data.flags[r?.[flag]];
 const unitText=valid(point.amount)?signedMeasure(point.amount)+' '+unit:'No data';
 const highlight=point.difference<0?'negative':point.difference>0?'positive':'muted';
 const direction=valid(point.difference)?signedMeasure(point.difference,true)+' '+unit:'No comparison';
 const context=change?unitText+' in '+last:last===1961?'First year in this series':
  valid(point.difference)?direction+' vs '+(last-1):
  valid(point.previous)?signedMeasure(point.previous)+' '+unit+' in '+(last-1):'No figure for '+(last-1);
 const summary=[valid(rank)?'Rank #'+rank:'',valid(share)?fmt(share,2)+'% of world':''].filter(Boolean).join(' · ');
 return '<div class="historyTop"><strong>'+esc(point.name)+'</strong><span>'+last+'</span></div>'+
  '<div class="tipMeasure">'+metric+(change?' · change vs '+(last-1):'')+'</div>'+
  '<b class="'+(change?highlight:'')+'">'+esc(point.value)+'</b>'+
  '<div class="tipDetail '+(change?'':highlight)+'">'+esc(context)+'</div>'+
  (summary?'<div class="tipDetail">'+esc(summary)+'</div>':'')+
  (status&&status!=='Official figure'?'<div class="tipStatus">'+esc(status)+'</div>':'')+
  (vals.some(valid)?'<div class="tipBars" aria-hidden="true">'+bars+'</div><div class="historyTop"><span>'+first+'</span><span>'+metric+' · '+unit+'</span><span>'+last+'</span></div>':'')
}

function annualContext(k,y,m,r){
 if(m!=='fruit_t')return '';
 const note=y===2024?'<p class="sourceWarning">The 2024 world total exceeds the sum of reporting countries by 2,649,999.98 t. Greece has no fruit figure in this edition. The remaining tonnage is unassigned.</p>':'';
 if(r?.attribution_status!=='reconciled'||!valid(r.area_effect_t)||!valid(r.yield_effect_t))return note;
 const sign=x=>(x>0?'+':'')+fmt(x,2)+' t';
 return '<h3>How the harvest changed</h3>'+facts([['Change from '+(y-1),sign(r.fruit_t_delta)],['Harvested area effect',sign(r.area_effect_t)],['Yield effect',sign(r.yield_effect_t)]])+'<p>These figures split the change between harvested land and fruit per hectare. Each part uses the average of the other measure across the two years. They describe the arithmetic, without assigning a cause.</p>'+note
}

