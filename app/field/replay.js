/* No current signals. Every dated case here has a realized historical target. */
const studyNames={weather:'Weather',satellite:'Satellite greenness',balance:'Stocks and flows',stocks:'Stocks',production:'Production',exits:'Market exits',backfill:'Revised balances'};
const replayState={kind:'weather',h:8,stress:0,origin:null,revealed:false};
function replayPage(){
 const state=replayState;
 let sample,stats,dates,row,match;
 const prices=db.prices,lookup=dataRows(prices,'week_end');
 const supply=dataRows(db.supply,'period');
 const ref=()=>state.kind==='weather'?'Prices + season':'Prices + weather';
 const added=()=>studyNames[state.kind];
 el('work').innerHTML=`<div class="shell replayPage">
 <div class="pageHead"><div><h1>Forecasts</h1><p class="lede">Did extra data improve historical estimates of the Jaén oil price?</p></div>
 <div class="headControls"><a class="soft" href="#evidence">How the tests work ${ico('arrow',16)}</a>${dlBtn('saveForecast','Scores CSV')}</div></div>
 <div class="experiment">
   <div><label for="study">Data added</label>${menu('study','Data added',Object.entries(studyNames),state.kind)}</div>
   <div><span class="controlLabel">Weeks ahead</span>${weeks('horizon',state.h)}</div>
   <div><label for="latency">Reporting delays</label>${menu('latency','Reporting delays',[[0,'Base delays'],[1,'Slower data']],state.stress)}</div>
   <button id="goScores" type="button" class="soft">See all errors ${ico('down',15)}</button>
 </div>
 <div id="reading" class="reading" aria-live="polite"></div>
 <div class="replayGrid">
  <section class="panel testBox">
   <div class="row"><h2>Replay a week</h2><input id="origin" type="date" aria-label="Historical forecast date"></div>
   <div id="originBar"></div>
   <div class="small" id="timeNotes"></div>
   <div class="graph" id="historyChart"></div>
   <div class="row small" id="historyPrice"></div>
   <div id="estimates" class="metrics three"></div>
   <div id="resolution" aria-live="polite"></div>
   <div class="row revealRow"><span class="tiny" id="target"></span><button type="button" class="primary" id="reveal">Reveal outcome</button></div>
  </section>
  <section class="panel explaining">
    <div class="row"><h2>Inside the estimate</h2>${dlBtn('saveOne','Inputs CSV')}</div>
    <div id="effects"></div>
    <div id="observations"></div>
    <div id="cutoffMeta"></div>
  </section>
 </div>
 <div class="row sectionHead"><div><h2 id="allErrors" tabindex="-1">Errors across all weeks</h2><p class="muted" id="cohort"></p></div><button id="backCase" type="button" class="soft">Return to replay ↑</button></div>
 <div class="lower scoreGrid">
  <section class="panel scorePanel">
    <h3>Average absolute error</h3><p class="small">Lower values mean smaller misses. Each point is one percentage point of price change.</p>
    <div id="scoreChart"></div>
    <div id="scoreResult"></div><div id="scoreFoot"></div>
  </section>
  <section class="panel"><div class="row"><h2>Error change by year</h2><span class="tiny">← Better &nbsp; | &nbsp; Worse →</span></div>
    <div id="scoreYears"></div>
    <p class="tiny">Each row groups forecasts by origin year. Adjacent forecasts overlap, so the number of dates overstates independent evidence.</p>
  </section>
 </div>
 <div id="studyNotes"></div>
 ${foot()}</div>`;
 function drawHistory(){
    const latest=lookup[row.price_cutoff].jaen;
    const obs=prices.filter(v=>v.week_end<=row.price_cutoff).slice(-105);
    lineChart('historyChart',obs.map(v=>v.week_end),[{name:'Jaén',data:obs.map(q=>q.jaen),color:chartColours.main}],{height:194,format:euro,axis:v=>euro(v,0),title:'Two years of prices through the input cutoff'});
    el('historyPrice').innerHTML=dot(chartColours.main,'Latest input · '+displayDate(row.price_cutoff))+'<span>'+euro(latest)+' / 100 kg</span>'
 }
 function inputs(){
    const w=match,k=state.kind;
    const fx=[['Training mean',row.fit_mean],['Price history',row.fx_p4+row.fx_p12+row.fx_p52],['Price spreads',row.fx_cordoba_basis+row.fx_virgin_basis],
        ['Season',row.fx_sin+row.fx_cos],['Rain',row.fx_rain],['Hot days',row.fx_heat],['Greenness',row.fx_greenness],['Closing stocks',row.fx_stocks],['Oil produced',row.fx_production],['Market exits',row.fx_exits]].filter(t=>present(t[1]));
    el('effects').innerHTML=`<p class="small">Each bar shows how much an input moved the estimate in percentage points. These are associations.</p>${diverge(fx,'',false)}${row2('Estimated change',signed(row.extended,2,'%'))}`;
    let details=row2('Rainfall vs normal',signed(w.rain,1,' mm'))+row2('Hot days vs normal',signed(w.heat,1,' days'));
    let caveat='Weather and weekly prices are reconstructed from revised archives. Exact first-release dates are unknown.';
    if(k==='satellite'){
      details+=row2(displayDate(w.scene_period)+' · '+w.scene_count+' sites',signed(w.greenness,3,' NDVI'));
      const contributing=db.scenes.filter(v=>v.period===w.scene_period&&present(v.anomaly));
      details+='<div class="contributions">'+contributing.map(v=>`<a href="#fields" data-field="${v.site}" class="soft">${siteNames[v.site]} ${signed(v.anomaly,3)} ${ico('arrow',13)}</a>`).join('')+'</div>';
      caveat=(row.vintage_checked?'Recorded generation and catalogue dates pass the date screen.':'Some imagery was processed or catalogued later, or lacks a date.')+' The footprint and this replay are retrospective.'
    }else if(k!=='weather'){
      const r=supply[w.balance_period],names={stocks:'Stocks',production:'Production',exits:'Market exits'};
      for(const field of Object.keys(names))if(present(row['fx_'+field]))details+=row2(names[field]+' · '+displayDate(w.balance_period),tick(r[field+'_t'],0)+' t');
      details+=row2('Later document date',displayDate(w.balance_date));
      caveat=k==='backfill'?'Revision test only. This variant ignores document dates and can use later workbooks.':'Both document dates precede or match the origin. First-public release dates remain unknown.'
    }
    el('observations').innerHTML=`<div class="measureLabel">90 days through ${displayDate(row.weather_cutoff)}</div>${details}`;
    all('[data-field]').forEach(a=>a.onclick=()=>{
       const [y,m]=w.scene_period.split('-').map(Number);
       Object.assign(fieldState,{site:a.dataset.field,a:y-1,b:y,month:m,type:'both',split:50,mask:true})
    });
    el('cutoffMeta').innerHTML=`<details><summary>Training and availability</summary>
      ${row2('Matured training cases',tick(row.matured,0))}${row2('Last training target',displayDate(row.train_last_target))}
      ${row2('Assumed known by',displayDate(row.train_last_available))}${k==='satellite'?row2('Latest scene processing or listing',displayDate(w.scene_revision)):''}
      <p class="small">Historical weekly moves use the observation at the origin and exactly ${state.h} weeks later for scoring only. The chart ends at the earlier price cutoff.</p></details>${note(caveat)}`
 }
 function reveal(){
    const on=state.revealed;
    el('reveal').textContent=on?'Hide outcome':'Reveal outcome';el('reveal').setAttribute('aria-expanded',String(on));
    el('resolution').innerHTML=on?`<div class="actual"><div><span class="small">Observed change</span><strong class="${colour(row.actual)}">${signed(row.actual,2,'%')}</strong></div><div>${euro(row.origin_price)} → ${euro(row.target_price)}<small>${displayDate(row.origin)} → ${displayDate(row.target)}</small></div></div>
    <div class="small">Absolute errors · No change ${tick(row.flat_error,2)} · Reference ${tick(row.ref_error,2)} · Extended ${tick(row.ext_error,2)} pp</div>${link('market','Open the target week')}`:'';
    if(on)el('resolution').querySelector('a').onclick=()=>Object.assign(marketState,{date:prices.findIndex(r=>r.week_end===row.target),loc:'jaen',compare:'cordoba',span:52})
 }
 function setCase(i){
    row=sample[i];state.origin=row.origin;state.revealed=false;
    match=db.feat[state.stress][row.origin];
    el('origin').value=row.origin;syncStop('caseWeek',dates,i);
    el('timeNotes').innerHTML='Trained on '+row.matured+' earlier cases with known outcomes'+
       (row.vintage_checked===0?'<span class="late">Later or unverified inputs · Retrospective only</span>':'');
    el('target').textContent='Target week · '+displayDate(row.target);
    el('estimates').innerHTML=tile('No change','0.00%','Baseline')+tile(ref(),signed(row.reference,2,'%'),'Reference')+tile('+ '+added(),signed(row.extended,2,'%'),'Extended model','posPlain');
    drawHistory();inputs();reveal()
 }
 function paintScores(){
    const s=stats;
    const label=state.kind==='backfill'?'Revised balances, using later reports':added();
    const verb=s.delta===0?'matched the reference error':s.delta>0?'increased the average error':'reduced the average error';
    el('reading').innerHTML=`<div><h2>${label} ${verb}${s.delta===0?'':' by '+tick(Math.abs(s.delta),3)+' points'}.</h2><p>Across ${tick(s.n,0)} matched weeks, the reference model (${ref().toLowerCase()}) missed by ${tick(s.reference,3)} percentage points on average. Assuming an unchanged price missed by ${tick(s.flat,3)}.</p></div><div><span>With ${added().toLowerCase()}</span><strong>${tick(s.extended,3)} <small>points</small></strong></div>`;
    el('cohort').textContent=tick(s.n,0)+' matched dates · '+displayDate(s.start)+' – '+displayDate(s.end)+' · '+state.h+' weeks';
    el('scoreChart').innerHTML=compareBars([{value:s.flat,name:'No change',color:chartColours.cash},{value:s.reference,name:ref(),color:chartColours.ref},{value:s.extended,name:'+ '+added(),color:chartColours.main}]);
    const [lo,hi]=s.block_range||[null,null];
    el('scoreResult').innerHTML=`<div class="metrics two">${tile('Error vs reference',signed(s.delta,3,' pp'),s.improved_years+' of '+Object.keys(s.years).length+' years improved',colour(s.delta,true))}${tile('Error vs no change',signed(s.extended-s.flat,3,' pp'),'Same dates',colour(s.extended-s.flat,true))}</div>
    ${row2('Direction correct',rate(s.extended_dir,1)+' · '+s.extended_dir_n+' moves')}${row2('Year resampling range',signed(lo,2)+' to '+signed(hi,2)+' pp')}`;
    const min=Math.min(...Object.values(s.omit_year||{})),max=Math.max(...Object.values(s.omit_year||{}));
    let msg=s.extended>=s.flat?'A flat price had less error than the extended model.':'The extended model beat a flat price on this sample.';
    if(s.delta<0&&hi>0)msg+=' The gain over the reference can reverse when years are resampled.';
    if(state.kind==='satellite')msg+=' Only '+s.screened+' of '+s.n+' dates pass the image processing and catalogue screen. This count does not re-fit the model.';
    if(state.kind==='backfill')msg+=' Only '+s.screened+' of '+s.n+' cases meet the document date screen.';
    el('scoreFoot').innerHTML=`<p>${msg}</p><p class="small">Dropping one year at a time gives ${signed(min,2)} to ${signed(max,2)} pp vs the reference. Direction excludes zero moves or estimates.</p>`;
    const dkey=state.h+'-'+state.stress;
    if(state.kind==='satellite'){
      const d=db.stressTests.satellite_proxy_refits[dkey];
      el('scoreFoot').innerHTML+=`<details open><summary>Refit after screening image dates</summary>
       <p class="small">Follow-up check · Both models were trained again after removing late or undated imagery. Only ${d.n} scored forecasts remain, starting ${displayDate(d.start)}.</p>
       ${row2('No change',tick(d.flat,3)+' pp')}${row2('Prices + weather',tick(d.reference,3)+' pp')}${row2('With satellite',tick(d.extended,3)+' pp')}
       <p class="small">Adding imagery increased error by ${tick(d.delta,3)} pp on this smaller sample. Document dates still cannot verify the first public version.</p></details>`
    }else if(state.kind==='weather'){
       const cases=db.stressTests.offsets[dkey].map(t=>t.delta);
       el('scoreFoot').innerHTML+=`<details><summary>What if the forecast windows never overlap?</summary><p class="small">Across ${state.h} start offsets, keeping only every ${state.h}th week changes the error by ${signed(Math.min(...cases),3)} to ${signed(Math.max(...cases),3)} points vs the price model. The same fitted estimates were used.</p></details>`
    }
    el('scoreYears').innerHTML=diverge(Object.entries(s.years).map(([k,v])=>[k,v.delta,v.n+' dates']));
    el('studyNotes').innerHTML=note('Expanding historical fit · Prices delayed '+(state.stress?28:14)+' days, weather and imagery '+(state.stress?44:30)+' days, balances '+(state.stress?90:60)+' days. A separate model is fitted to every paired sample. The 95% resampling range describes 5,000 calendar-year draws. No untouched forward period was available.')
 }
 function draw(){
   const key=[state.kind,state.h,state.stress].join('-');
   sample=db.groups[key];stats=db.forecasts[key];dates=sample.map(r=>r.origin);
   const i=state.origin?guessWeek(dates,state.origin):sample.length-1;
   el('originBar').innerHTML=stops('caseWeek',dates,i,'scored week');attachStops('caseWeek',dates,i,setCase);
   wireDate('origin',dates,setCase);setCase(i);paintScores()
 }
 el('goScores').onclick=()=>{el('allErrors').scrollIntoView({block:'start'});el('allErrors').focus({preventScroll:true})};
 el('backCase').onclick=()=>{$('.testBox').scrollIntoView({block:'start'});el('origin').focus({preventScroll:true})};
 el('study').onchange=e=>{state.kind=e.target.value;draw()};
 el('latency').onchange=e=>{state.stress=+e.target.value;draw()};
 bind('horizon',v=>{state.h=+v;active('horizon',v);draw()});
 el('reveal').onclick=()=>{state.revealed=!state.revealed;reveal()};
 el('saveForecast').onclick=()=>download('resolved-'+state.kind+'-'+state.h+'w-delay'+state.stress,sample);
 el('saveOne').onclick=()=>{
   const r={origin:row.origin,study:state.kind,weeks:state.h,stress:state.stress,price_date:row.price_cutoff,weather_date:row.weather_cutoff,matured:row.matured,reference:row.reference,extended:row.extended};
   for(const [k,v] of Object.entries(row))if(k.startsWith('fx_')&&present(v)){r[k.slice(3)]=match[k.slice(3)];r[k]=v}
   download('inputs-'+row.origin,[r])
 };
 draw();onResize=drawHistory
}
