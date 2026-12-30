/* Satellite viewer. Only verified, co-located Sentinel-2 crops. */
const seasons=Array.from({length:9},(_,i)=>2018+i);
const sat={a:2023,b:2024,mode:'ndvi',split:50,play:null,token:0,old:null};
const modes={ndvi:'Vegetation',photo:'True colour',layers:'Both layers',diff:'Change'};
const photoMode=()=>sat.mode==='photo'||sat.mode==='layers';
const signed=n=>!valid(n)?'—':(n>0?'+':n<0?'−':'')+Math.abs(n).toFixed(3);
const precision=n=>valid(n)?Number(n).toFixed(3):'—';
const arrays=new Map(),assets=new Map();
function readImage(url){
 if(!assets.has(url)){
 const img=new Image();img.src=url;
 assets.set(url,img.decode().then(()=>img).catch(e=>{assets.delete(url);throw e}))
 }
 return assets.get(url)
}
function pixels(s){
 const url=sceneImage(s,'ndvi_float32_le');
 if(!arrays.has(url))arrays.set(url,Promise.all([
 fetch(url).then(r=>{if(!r.ok)throw Error('Missing raster');return r.arrayBuffer()}),
 readImage(sceneImage(s,'valid_mask_png'))
 ]).then(([buf,mask])=>{
 if(buf.byteLength!==40000||mask.width!==100||mask.height!==100)throw Error('Unexpected image size');
 const view=new DataView(buf),c=document.createElement('canvas');c.width=c.height=100;
 const ctx=c.getContext('2d');ctx.drawImage(mask,0,0);
 const m=ctx.getImageData(0,0,100,100).data,values=new Float32Array(10000);
 let count=0;
 for(let i=0;i<10000;i++){const valid=m[i*4]===255;values[i]=valid?view.getFloat32(4*i,true):NaN;if(valid)count++}
 if(count!==+s.csv_fields.valid_pixels)throw Error('Mask mismatch');
 return values
 }).catch(e=>{arrays.delete(url);throw e}));
 return arrays.get(url)
}
function paintChange(canvas,a,b){
 const ctx=canvas.getContext('2d'),im=ctx.createImageData(100,100);
 let usable=0;
 for(let i=0;i<a.length;i++){
 const delta=b[i]-a[i];if(!Number.isFinite(delta))continue;
 const tone=delta>0?[150,243,126]:[253,141,83],v=Math.min(1,Math.abs(delta)/.2);
 for(let j=0;j<3;j++)im.data[4*i+j]=[29,43,51][j]*(1-v)+tone[j]*v;
 im.data[4*i+3]=255;usable++
 }
 ctx.putImageData(im,0,0);return usable
}
function sceneLegend(mode){
 if(mode==='photo')return '<span>Natural colours</span><span>Sentinel-2 · 10 m per pixel</span>';
 if(mode==='diff')return '<span>−0.20</span><i class="changeKey"></i><span>+0.20</span>';
 const stops=satIndex.ndvi_png.palette_stops.filter(x=>x.ndvi>=0).map(x=>x.hex+' '+(x.ndvi*100)+'%');
 return '<span>0 · Sparse</span><i style="background:linear-gradient(90deg,'+stops.join(',')+')"></i><span>Dense · 1</span>'
}
function near(year,list){return list.slice().sort((x,y)=>Math.abs(year-x)-Math.abs(year-y)||x-y)[0]}
function syncSceneButton(){
 if(!el('animate'))return;
 const label=sat.play?'Pause':'Play seasons';
 el('animate').title=label;el('animate').setAttribute('aria-label',label);
 el('animate').innerHTML=icon(sat.play?'pause':'play',16)
}
window.stopScenes=()=>{
 if(!sat.play)return;
 clearInterval(sat.play);sat.play=null;syncSceneButton();
 if(el('viewer'))el('viewer').classList.remove('playing')
};
function renderSatellite(){
 window.stopScenes();
 if(!satIndex){
 el('main').innerHTML='<div class="loading">'+(satIndex===null?'Satellite archive unavailable. Reload to try again.':'Opening the satellite archive…')+'</div>';return
 }
 const fragment=new URLSearchParams(location.hash.split('?')[1]||'');
 const linked=fragment.has('site')&&sites.some(s=>s.site_id===fragment.get('site'))&&state.sceneYear==null;
 if(linked)state.site=fragment.get('site');
 const site=sites.find(s=>s.site_id===state.site)||siteFor('ESP'),k=site.site_id;
 const scenes=seasons.map(y=>sceneFor(k,y));
 const photos=seasons.filter((y,i)=>scenes[i].files.true_colour_png);
 const item=y=>scenes[y-2018], years=()=>photoMode()?photos:seasons;
 if(state.sceneYear!=null||sat.site!==k||linked){
 const initial=sat.site==null&&state.sceneYear==null;
 sat.b=state.sceneYear??clip(state.year,2018,2026);sat.a=sat.b===2018?2019:sat.b-1;
 sat.site=k;sat.mode=initial&&photos.includes(sat.b)?'layers':'ndvi';sat.old=null;sat.split=50;
 if(linked){
  if(seasons.includes(+fragment.get('from')))sat.a=+fragment.get('from');
  if(seasons.includes(+fragment.get('to')))sat.b=+fragment.get('to');
  if(Object.keys(modes).includes(fragment.get('layer')))sat.mode=fragment.get('layer');
 }
 if(photoMode()){
  sat.old=[sat.a,sat.b];sat.b=near(sat.b,photos);sat.a=near(sat.a,photos.filter(y=>y!==sat.b))??sat.b
 }
 delete state.sceneYear;
 }
 const siteName=labelSite(site);
 const ll=(n,p,q)=>Math.abs(n).toFixed(3)+'°'+(+n>=0?p:q);
 el('main').innerHTML='<div class="satPage">'+
 '<header class="satHead"><div class="siteHead"><button id="siteName" aria-label="Select satellite site, '+esc(siteName)+'">'+esc(siteName)+icon('down',21)+'</button>'+(byPlace.has(site.iso3)?'<button class="link" data-country="'+site.iso3+'">'+icon('pin',15)+esc(nameOf(site.iso3))+'</button>':'<span class="muted small">'+esc(nameOf(site.iso3))+'</span>')+'</div>'+
 '<div class="seg" id="satMode">'+Object.entries(modes).map(([m,t])=>'<button data-mode="'+m+'">'+t+'</button>').join('')+'</div></header>'+
 '<section class="sceneStage"><div class="dates"><label>From<select id="dateA" aria-label="Baseline season"></select></label>'+btn('swap','swap','Swap seasons')+'<label><span id="toLabel">To</span><select id="dateB" aria-label="Selected season"></select></label>'+btn('expandScene','expand','Expand image')+'</div>'+
 '<div id="viewer" style="--wipe:'+sat.split+'%"><canvas id="rasterB" width="100" height="100"></canvas><canvas id="rasterA" width="100" height="100"></canvas><div id="datesOnImage"></div>'+
 '<div class="wipe"><i>'+icon('back',15)+icon('next',15)+'</i></div><input id="divider" aria-label="Reveal baseline image" type="range" min="0" max="100" step="1" value="'+sat.split+'">'+
 '<span id="scale">200 m</span><span class="north">N ↑</span><div id="frameStatus" role="status">Opening images…</div></div>'+
 '<div id="colorKey"></div><div class="filmRow">'+btn('animate','play','Play seasons','play')+'<div id="film" aria-label="Select a season"></div></div>'+
 '<div class="sceneCredit">Sentinel-2 · Contains modified Copernicus Sentinel data 2017–2026 · Element 84</div></section>'+
 '<aside class="sampleInfo"><div class="topLine"><button class="eyebrow" id="browseScenes">'+icon('grid',16)+'Browse 8 sites</button><span>'+ll(site.lat,'N','S')+' &nbsp; '+ll(site.lon,'E','W')+'</span></div>'+
 '<div id="satReading"></div><div id="satBars"></div><div id="pixelRead" role="group" aria-label="Pixel inspector"></div>'+
 '<div id="sceneGuide"></div><div id="sceneNote"></div><div class="links"><button class="link" id="satSource">'+icon('info',15)+'Scene details</button><button class="link" id="satCsv">'+icon('download',15)+'Site CSV</button></div>'+
 '<p class="sampleCaveat">One square kilometre of mixed landscape. Greenness can change with vegetation, soil, water, shadows and timing. It does not measure olive yield.</p></aside></div>';
 const viewer=el('viewer'),divider=el('divider');
 const compareGrid=(a,b)=>a!==b&&seasons.filter(y=>y>Math.min(a,b)&&y<=Math.max(a,b)).every(y=>item(y).grid_comparable_to_previous_year===true);
 let currentPixel=null,loaded=null;
 function inspect(){
 const o=el('pixelRead');if(!o)return;
 if(currentPixel===null||!loaded){
 o.innerHTML=icon('aim',18)+'<span>'+(sat.mode==='diff'?'Move over the image to read a 10 m pixel.':sat.a===sat.b?'Move over the image to read a 10 m pixel.':'Drag to compare. Point to read a 10 m pixel.')+'</span>';return
 }
 const a=loaded.a[currentPixel],b=loaded.b[currentPixel],v=b-a;
 if(sat.mode==='layers'||sat.a===sat.b){
 o.innerHTML=icon('aim',16)+'<div>'+sat.b+' &nbsp; · &nbsp; 10 m pixel &nbsp; · &nbsp; NDVI &nbsp;<b>'+precision(b)+'</b></div>';return
 }
 o.innerHTML=icon('aim',16)+'<div>'+sat.a+' &nbsp;<b>'+precision(a)+'</b></div><div>'+sat.b+' &nbsp;<b>'+precision(b)+'</b></div><div>Δ &nbsp;<b>'+signed(v)+'</b></div>';
 }
 function handle(e){
 const r=viewer.getBoundingClientRect();
 const x=clip((e.clientX-r.left)/r.width,0,.99999),y=clip((e.clientY-r.top)/r.height,0,.99999);
 currentPixel=Math.floor(x*100)+100*Math.floor(y*100);inspect();
 if(e.buttons===1&&divider.disabled===false){
 if(sat.play)window.stopScenes();
 sat.split=Math.round(x*100);divider.value=sat.split;viewer.style.setProperty('--wipe',sat.split+'%')
 }
 }
 viewer.onpointerdown=e=>{if(e.button===0){viewer.setPointerCapture(e.pointerId);if(!divider.disabled)divider.focus({preventScroll:true});handle(e)}};
 viewer.onpointermove=handle;
 viewer.onpointerleave=()=>{currentPixel=null;inspect()};
 divider.oninput=e=>{sat.split=+e.target.value;viewer.style.setProperty('--wipe',sat.split+'%')};
 function controls(){
 const choices=years(),layers=sat.mode==='layers';
 el('dateA').parentNode.hidden=layers;
 el('swap').hidden=layers;el('toLabel').textContent=layers?'Season':'To';
 for(const [id,y] of [['dateA',sat.a],['dateB',sat.b]]){
 el(id).innerHTML=opts(choices,y);
 el(id).disabled=choices.length===1;
 }
 el('swap').disabled=sat.a===sat.b;el('animate').disabled=choices.length<2;
 $$('[data-mode]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.mode===sat.mode)));
 el('colorKey').innerHTML=sceneLegend(sat.mode);
 el('film').innerHTML=scenes.map((s,i)=>{
 const y=seasons[i],inactive=!choices.includes(y),photo=photoMode(),t=inactive?'True colour was not archived for '+y:'Season '+y+' · '+showDate(s.date);
 return '<button data-season="'+y+'" title="'+t+'" aria-label="'+t+'"'+active(sat.b,y)+(inactive?' disabled':'')+'>'+(inactive?'<i>—</i>':'<img alt="" src="'+sceneImage(s,photo?'true_colour_png':'ndvi_png')+'">')+'<span>'+y+'</span></button>'
 }).join('');
 const medians=scenes.map(s=>+s.csv_fields.ndvi),high=Math.max(.15,...medians);
 el('satBars').innerHTML=medians.map((v,i)=>'<button data-season="'+seasons[i]+'" '+(!choices.includes(seasons[i])?'disabled':'')+' aria-label="'+seasons[i]+', NDVI '+precision(v)+'" title="'+seasons[i]+' · '+precision(v)+'"'+active(sat.b,seasons[i])+'><i style="height:'+clip(v/high*100,2,100)+'%"></i><span>’'+String(seasons[i]).slice(-2)+'</span></button>').join('');
 }
 async function paint(){
 const token=++sat.token;
 if(state.mode==='sites'){state.mapSite=k;state.mapYear=sat.b}
 const layers=sat.mode==='layers';
 const a=item(layers?sat.b:sat.a),b=item(sat.b),diff=sat.mode==='diff',photo=photoMode(),same=layers||sat.a===sat.b;
 const fragment=new URLSearchParams({site:k,from:sat.a,to:sat.b,layer:sat.mode});

 history.replaceState(null,'','#satellite?'+fragment);
 delete viewer.dataset.ready;
 const img=photo?'true_colour_png':'ndvi_png',A=a.csv_fields,B=b.csv_fields;
 if(!same&&!compareGrid(sat.a,sat.b))throw Error('Unaligned image grids');
 controls();
 loaded=null;inspect();
 const delta=+B.ndvi-Number(A.ndvi);
 viewer.classList.toggle('single',diff||(same&&!layers));divider.disabled=diff||(same&&!layers);
 viewer.classList.toggle('playing',!!sat.play&&!diff&&!layers);
 el('datesOnImage').innerHTML=layers?'<span>True colour</span><span>Vegetation</span>':(same?'':'<span>'+showDate(a.date)+'</span>')+'<span>'+showDate(b.date)+'</span>';
 el('frameStatus').hidden=false;el('frameStatus').textContent='Opening images…';
 el('satReading').innerHTML='<div class="historyTop"><span>Median greenness · NDVI</span><span>'+sat.b+' season</span></div><div class="sceneValue">'+precision(B.ndvi)+(same?'':'<small class="'+(delta>0?'positive':delta<0?'negative':'')+'">'+signed(delta)+' <span>vs '+sat.a+'</span></small>')+'</div>';
 let note=photo?photos.length+' of 9 seasons have true colour. '+(photos.length===1?'Switch to vegetation for a comparison.':'Blank frames have no image in this layer.'):diff?'Green shows an increase in vegetation index, orange a decrease. Only pixels usable on both dates are included.':'Darker green indicates denser vegetation. The scale is fixed for all years.';
 if(same&&diff)note='Both dates match. Choose another season to see change.';
 if(same&&photo&&photos.length===9)note='Both dates match. Choose another season to compare.';
 if(photo&&photos.length===9&&!same)note='Both views use the original true-colour composite.';
 if(layers)note=showDate(b.date,true)+' · Drag to compare true colour with greenness from the same observation.'+(photos.length===9?'':' Images in both layers exist for '+photos.length+' of 9 seasons.');
 el('sceneNote').innerHTML='<p>'+esc(note)+'</p><p id="validity"></p>'+((A.quality_note||B.quality_note)?'<p class="negative">Possible residual shadow in the true-colour image for '+(A.quality_note?sat.a:sat.b)+'.</p>':'');
 if(k==='ITA-PUG'&&[A,B].some(x=>x.year==='2018'))el('sceneNote').innerHTML+='<p class="negative">2018 is sensitive to nearby clouds. A 60 m buffer reduces usable coverage from 64.64% to 38.32%.</p>';
 el('sceneGuide').innerHTML='<h3>Reading the landscape</h3><p>Each square spans 1 km. A 10 m pixel combines light reflected by vegetation, soil and shadow. The index compares near-infrared and red reflectance. Higher values usually mean greener cover.</p><a class="link" href="#study">Read the field notes '+icon('arrow',15)+'</a>';
 try{
 const [fa,fb,ia,ib]=await Promise.all([pixels(a),pixels(b),readImage(sceneImage(a,img)),readImage(sceneImage(b,layers?'ndvi_png':img))]);
 if(token!==sat.token||!el('viewer'))return;
 const ca=el('rasterA'),cb=el('rasterB');
 for(const [c,i] of [[ca,ia],[cb,ib]]){
 const ctx=c.getContext('2d');ctx.clearRect(0,0,100,100);ctx.drawImage(i,0,0)
 }
 const usable=diff?paintChange(cb,fa,fb):null;
 el('validity').textContent=diff?fmt(usable/100,2)+'% shared land coverage · scale clips at ±0.20.':
 'Usable land for NDVI · '+(same?'':sat.a+'  '+fmt(A.valid_fraction*100,2)+'%   /   ')+sat.b+'  '+fmt(B.valid_fraction*100,2)+'%';
 if((diff&&usable<10000)||+A.valid_fraction<1||+B.valid_fraction<1)el('validity').textContent+=' The checkerboard marks excluded pixels.';
 loaded={a:fa,b:fb};inspect();el('frameStatus').hidden=true;
 viewer.dataset.ready=sat.mode+'-'+sat.a+'-'+sat.b;
 }catch(e){if(token===sat.token&&el('frameStatus')){window.stopScenes();el('frameStatus').textContent='This image could not load. Select another date.'}}
 }
 function change(key,y){
 window.stopScenes();sat[key]=y;if(photoMode()&&sat.old)sat.old[key==='b'?1:0]=y;paint()
 }
 el('dateA').onchange=e=>change('a',+e.target.value);
 el('dateB').onchange=e=>change('b',+e.target.value);
 el('swap').onclick=()=>{window.stopScenes();[sat.a,sat.b]=[sat.b,sat.a];if(sat.old)sat.old=[sat.a,sat.b];paint()};
 el('browseScenes').onclick=el('siteName').onclick=()=>picker(id=>{state.site=id;state.sceneYear=sat.b;renderSatellite()},[],true);
 $$('#satMode button').forEach(b=>b.onclick=()=>{
 window.stopScenes();
 const m=b.dataset.mode;if(m===sat.mode)return;
 if(['photo','layers'].includes(m)){
 if(!photoMode())sat.old=[sat.a,sat.b];
 sat.b=near(sat.b,photos);sat.a=near(sat.a,photos.filter(y=>y!==sat.b))??sat.b;
 if(sat.old[0]!==sat.a||sat.old[1]!==sat.b)toast('Showing available true-colour dates')
 }else if(photoMode()&&sat.old){[sat.a,sat.b]=sat.old;sat.old=null}
 sat.mode=m;paint()
 });
 for(const id of ['film','satBars'])el(id).onclick=e=>{const b=e.target.closest('button');if(b&&!b.disabled)change('b',+b.dataset.season)};
 el('animate').onclick=()=>{
 if(sat.play){window.stopScenes();return}
 const list=years();
 let i=0;
 const next=()=>{if(i===list.length){window.stopScenes();return}sat.b=list[i++];if(sat.old)sat.old[1]=sat.b;paint()};
 sat.play=setInterval(next,1300);syncSceneButton();next()
 };
 el('expandScene').onclick=()=>{
 const full=$('.satPage').classList.toggle('cinema'),b=el('expandScene');
 b.innerHTML=icon(full?'close':'expand');b.title=full?'Restore view':'Expand image';b.setAttribute('aria-label',b.title)
 };
 el('satCsv').onclick=()=>dl(k+'-sentinel2',['Landscape sample','Season','Acquired UTC','Median NDVI','Usable fraction','True colour available','Notes','Source','Image credit'],scenes.map(s=>[siteName,s.csv_fields.year,s.date,s.csv_fields.ndvi,s.csv_fields.valid_fraction,s.files.true_colour_png?'Yes':'No',s.csv_fields.quality_note,s.csv_fields.source_url,satIndex.credit]));
 el('satSource').onclick=()=>showDialog(siteName+' · Sentinel-2','<p>NDVI is the normalized difference vegetation index. It compares near-infrared and red reflectance. The median uses clear land pixels in a 100 × 100 grid at 10 m resolution. The change map subtracts the left season from the right at each shared pixel. The headline compares the two scene medians.</p><p>Each season contains one observation. In the southern hemisphere that date may be in the preceding calendar year. Differences in timing and light still matter.</p>'+
 unique(sat.mode==='layers'?[sat.b]:[sat.a,sat.b]).map(y=>{
 const s=item(y),r=s.csv_fields;
 return '<h3>Season '+y+'</h3>'+facts([['Capture date',showDate(s.date,true)],['Usable land pixels',fmt(r.valid_pixels)+' / 10,000'],['Cloud in sample',fmt(r.cloud_fraction*100,2)+'%'],['Typical greenness',precision(r.ndvi)],['True colour',s.files.true_colour_png?'Available':'Unavailable'],['Anchor',ll(site.lat,'N','S')+' · '+ll(site.lon,'E','W')]])+'<a class="btn" target="_blank" rel="noopener" href="'+esc(r.source_url)+'">Element 84 source record '+icon('out',14)+'</a>'
 }).join('')+'<p class="muted">'+esc(satIndex.credit)+'</p><a href="sources.txt">Sources and methodology</a>');
 paint()
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!el('dialog').open&&$('.satPage.cinema'))el('expandScene').click()});

