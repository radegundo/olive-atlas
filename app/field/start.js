let researchReady=false;
const routes={atlas:['Atlas',atlasPage],world:['World',worldPage],fields:['Field history',fieldsPage,'Fields'],market:['Prices',marketPage],replay:['Forecasts',replayPage],trades:['Backtests',tradesPage,'Tests'],evidence:['Sources',evidencePage]};
function openView(){
 if(openHarvestLink())return;
 const hash=location.hash.slice(1).toLowerCase();
 const section=Object.hasOwn(routes,hash)?hash:'atlas';
 if(hash==='work'&&current){el('work').focus();return}
 if(!researchReady&&section!=='atlas'){
   const message='Opening '+routes[section][0].toLowerCase()+'…';
   if(current)notifyUser(message);
   else el('work').querySelector('.loading').textContent=message;
   el('work').setAttribute('aria-busy','true');
   return
 }
 if(el('work').getAttribute('aria-busy')){
   el('work').removeAttribute('aria-busy');el('toast').classList.remove('on');el('toast').textContent=''
 }
 if(current===section){window.scrollTo(0,0);return}
 const first=!current;
 teardown();teardown=()=>{};onResize=()=>{};
 if(el('guide').open)el('guide').close();
 current=section;document.body.dataset.view=section;
 for(const a of all('#nav a,.sources'))if(a.hash==='#'+(section==='world'?'atlas':section))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
 document.title=routes[section][0]+' · Olive Atlas Research';
 routes[section][1]();
 window.scrollTo({top:0,behavior:'instant'});
 if(!first)el('work').focus({preventScroll:true})
}
function failOpen(e){
 console.error(e);document.body.dataset.ready='failed';
 window.removeEventListener('hashchange',openView);
 teardown();onResize=()=>{};
 if(el('guide').open)el('guide').close();
 el('work').removeAttribute('aria-busy');
 el('toast').classList.remove('on');el('toast').textContent='';
 el('nav').replaceChildren();el('help').disabled=true;$('.sources').hidden=true;
 $('.brand').onclick=event=>{event.preventDefault();location.reload()};
 el('work').innerHTML='<div class="loading"><h2>Unable to open the atlas</h2><p>Check your connection and reload in a current browser. You can also <a href="harvest.html#explore">open the harvest explorer</a>.</p></div>'
}
function startMap(){
 if(!('DecompressionStream' in window))throw Error('This viewer requires gzip support in your browser.');
 const context=JSON.parse(el('contextData').textContent);el('contextData').remove();
 if(context.opening.length!==48||new Set(context.opening.map(s=>s.site+s.period)).size!==48||Object.keys(context.maps).length!==8)throw Error('Incomplete field map');
 db={maps:context.maps,fontLicense:context.fonts,geo:{ESP:context.spain},scenes:context.opening};
 for(const [code,view] of Object.entries(db.maps)){
   const r=db.scenes.find(s=>s.site===view.site&&s.period===code.slice(8));
   if(!r||view.id!==r.scene||view.date!==r.observation||Math.abs(r.landscape_ndvi-view.plot)>1e-6)throw Error('Mismatched map '+code);
   const raw=bytes(view.grid);
   if(raw.length!==51200)throw Error('Incorrect map size');
   view.samples=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);delete view.grid
 }
 el('nav').innerHTML=Object.entries(routes).filter(([id])=>!['world','evidence'].includes(id)).map(([id,[text,,small]])=>`<a href="#${id}">${ico(id,19)}<span class="longNav">${text}</span><span class="shortNav">${small||text}</span></a>`).join('');
 el('help').innerHTML=ico('help',21);el('help').onclick=guide;
 $('.skip').onclick=e=>{e.preventDefault();el('work').focus({preventScroll:true});window.scrollTo(0,0)};
 document.addEventListener('keydown',e=>{if(document.body.dataset.ready!=='failed'&&e.key==='?'&&!e.ctrlKey&&!e.metaKey&&!el('guide').open&&!e.target.matches('input,select,textarea')){e.preventDefault();guide()}});
 document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(a&&a.hash===location.hash&&!e.defaultPrevented&&a.hash!=='#work'){window.scrollTo(0,0);el('work').focus({preventScroll:true})}});
 if('scrollRestoration' in history)history.scrollRestoration='manual';
 window.addEventListener('hashchange',openView);
 let timer;
 window.addEventListener('resize',()=>{clearTimeout(timer);timer=setTimeout(()=>onResize(),120)});
 openView();
 document.addEventListener('DOMContentLoaded',()=>readArchive().catch(failOpen),{once:true})
}
async function readArchive(){
 const response=await fetch('field/observations.bin');
 if(!response.ok)throw Error('Missing observations ('+response.status+')');
 const binary=new Uint8Array(await response.arrayBuffer());
 const stream=new Blob([binary]).stream().pipeThrough(new DecompressionStream('gzip'));
 const bundle=await new Response(stream).json();
 for(const [k,[keys,values]] of Object.entries(bundle.grids)){
    bundle[k]=values.map(row=>{const r={};for(let i=0;i<keys.length;i++)r[keys[i]]=row[i];return r})
 }
 delete bundle.grids;
 // Reject a disagreement before enabling any research view. Preserve the active map DOM
 // and its camera, selection and scroll position while the rest of the archive becomes available.
 for(const siteMonth of db.scenes){
   const row=bundle.scenes.find(s=>s.site===siteMonth.site&&s.period===siteMonth.period);
   if(!row||Object.keys(siteMonth).some(k=>row[k]!==siteMonth[k]))throw Error('Mismatched field record')
 }
 if(!window.Globe||JSON.stringify(db.geo.ESP)!==JSON.stringify(bundle.geo.ESP))throw Error('Incomplete mapping data');
 db={...bundle,maps:db.maps,fontLicense:db.fontLicense};
 db.groups=Object.create(null);db.feat=[{},{}];db.wx={};
 for(const r of db.traces)(db.groups[[r.study,r.weeks,r.stress].join('-')]??=[]).push(r);
 for(const r of db.features)db.feat[r.stress][r.origin]=r;
 for(const r of db.weather)(db.wx[r.site]??={})[r.date]=r;
 if(db.prices.length!==862||db.scenes.length!==428||db.traces.length!==8193||['SOYB','CORN'].some(sym=>Object.keys(db.studies[sym].variants).length!==18)||Object.keys(db.groups).length!==42)throw Error('Incomplete file.');
 for(const [k,a] of Object.entries(db.groups))if(a.length!==db.forecasts[k].n)throw Error('Forecast check failed.');
 marketState.date=db.prices.length-1;marketState.stock=db.supply.length-1;
 researchReady=true;
 if(!current||el('work').hasAttribute('aria-busy'))openView();
 await document.fonts.ready;onResize();
 if(globe)globe.render();
 document.body.dataset.ready='yes'
}
try{startMap()}catch(e){failOpen(e)}
