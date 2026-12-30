/* Historical simulations. Only summaries and quarterly snapshots are distributed. */
const tradeState={fund:'SOYB',h:4,bps:25,delay:0,chart:'equity'};
function tradesPage(){
 const state=tradeState;
 let fund,v,diag,points;
 const key=()=>[state.h,state.bps,state.delay].join('-');
 const crop=()=>state.fund==='SOYB'?'soybeans':'corn';
 const names={SOYB:'Teucrium Soybean Fund',CORN:'Teucrium Corn Fund'};
 el('work').innerHTML=`<div class="shell tradePage">
   <div class="pageHead"><div><h1>US crop backtests</h1><p class="lede">Separate historical tests for soybean and corn funds.</p></div>
     <button id="resetRule" class="quiet">Reset assumptions</button></div>
   <div class="experiment">
     <div><span class="controlLabel">US fund</span>${group('fund','US fund',[['SOYB','SOYB'],['CORN','CORN']],state.fund)}</div>
     <div><span class="controlLabel">Holding period</span>${weeks('hold',state.h)}</div>
     <div><label for="cost">Cost per side</label>${menu('cost','Cost per side',[[10,'0.10% each way'],[25,'0.25% each way'],[50,'0.50% each way']],state.bps)}</div>
     <div><label for="entry">Simulated entry</label>${menu('entry','Simulated entry',[[0,'Next session'],[1,'One session later']],state.delay)}</div>
   </div>
   <div class="tradeMethod"><p id="tradeRule"></p><span class="verdict">Historical research only</span></div>
   <div class="tradeGrid">
    <section class="panel wealth"><div class="row"><div><h2 id="wealthTitle" tabindex="-1">Growth of $100</h2><p id="fundName" class="small"></p></div>
    ${group('path','Chart measure',[['equity','Value'],['draw','Drawdown']],state.chart)}</div>
    <div id="profit"></div><div class="graph" id="tradingChart"></div>
    <div class="row legend"><div class="legend">${dot(chartColours.main,'Rule')}${dot(chartColours.other,'Buy & hold')}${dot(chartColours.cash,'Cash')}</div>${dlBtn('saveCurve','Quarterly CSV')}</div>
    <div id="pathStats" class="metrics three"></div>
    <p class="tiny">Price-only, in USD · Initial and quarter-end values through the last session. Drawdowns use daily peaks. Cash earns zero.</p>
    </section>
    <aside class="panel bridge"><div class="row"><h2>Results after costs</h2><span id="testLabel" class="tag"></span></div>
    <div id="bridge"></div><div id="grossEvent"></div></aside>
   </div>
   <div class="lower sensitivity">
     <section class="panel"><div class="row"><h2>Timing &amp; costs</h2>${dlBtn('saveSensitivity','All cases')}</div>
     <p class="small">Total return by holding period and one-way cost. Select any cell to see how the result changes.</p>
     <div id="matrix"></div><div id="recentTest"></div></section>
     <section class="panel"><div class="row"><h2>Calendar returns</h2><span class="tiny">Rule · USD</span></div>
     <div id="annualTrade"></div><p class="tiny" id="yearBlock"></p></section>
   </div>
   ${note('USDA reports and Teucrium sponsor market prices are separate from the olive model. The prices are reference marks. Historical spreads, volume, fills, corporate actions and distributions have no full independent verification.')}
   ${foot()}</div>`;
 function drawCurve(){
    const eq=state.chart==='equity';
    el('wealthTitle').textContent=eq?'Growth of $100':'Loss from the prior peak';
    const options=eq?{format:x=>dollars(x,2),axis:v=>dollars(v,0),base:100}:{format:x=>signed(x,2,'%'),axis:v=>tick(v,0)+'%',base:0};
    const keys=eq?['strategy','passive']:['drawdown','buyDrawdown'];
    lineChart('tradingChart',points.map(t=>t.session),[...keys.map((k,j)=>({name:j?'Buy & hold':'Rule',data:points.map(t=>t[k]),color:j?chartColours.other:chartColours.main})),
       {name:'Cash',data:points.map(()=>options.base),color:chartColours.cash,dash:true}],
       {height:window.innerWidth<520?216:262,fill:false,title:state.fund+' simulated quarterly '+(eq?'value':'drawdown'),...options});
 }
 function load(){
   fund=db.studies[state.fund];
   v=fund.variants[key()];
   diag=db.audit[state.fund].cases[key()];
   points=v.curve;
 }
 function summary(){
   const st=v.strategy,other=v.buy_hold;
   el('tradeRule').innerHTML=`When the USDA share of ${crop()} rated good or excellent fell by at least <b>2 percentage points</b> in a week, the simulation held <b>${state.fund}</b> for at least ${state.h*7} days. Only one position could be open.`;
   el('fundName').textContent=names[state.fund];
   el('profit').innerHTML=`<div class="quoteLine"><strong>${dollars(points.at(-1).strategy)}</strong><em class="${colour(st.total)}">${pct(st.total,2)}</em></div><div class="small">${displayDate(fund.start)} – ${displayDate(fund.end)} · ${tick(fund.sessions,0)} sessions</div>`;
   el('pathStats').innerHTML=tile('Worst drawdown',pct(st.drawdown,1),'Rule','neg')+tile('Buy & hold',pct(other.total,1),dollars((1+other.total)*100),colour(other.total))+tile('Annualised return',pct(st.cagr,2),'Rule',colour(st.cagr));
   el('testLabel').textContent=key()==='4-25-0'?'Fixed rule':'Sensitivity';
   el('bridge').innerHTML=`<div class="metrics three compact">${tile('Report pairs',diag.report_count)}${tile('Qualifying drops',diag.shocks)}${tile('Positions',v.entries)}</div>`+
    row2('Skipped while invested',diag.skipped)+row2('Winning trades',v.wins+' / '+v.completed)+row2('Time invested',rate(v.exposure,1))+
    row2('Compounded before costs',pct(diag.gross,2))+row2('Cost impact',signed(-diag.trading_drag_pp,2,' pp'))+
    row2('After costs',`<span class="${colour(st.total)}">${pct(st.total,2)}</span>`)+row2('Annualised Sharpe · cash 0%',tick(st.sharpe,2))+
    row2('Annualised volatility',rate(st.vol,2))+
    `<p class="small">${st.total<=0?'The rule lost money against idle cash.':st.total<=other.total?'This variant beat cash but trailed buy and hold.':'Positive on this setting alone.'} No version is approved for paper use.</p>`;
   const data=fund.variants[[state.h,state.bps,0].join('-')].matched_events;
   el('grossEvent').innerHTML=`<details><summary>What if every drop counted?</summary>
       ${row2(data.signal.n+' drops',pct(data.signal.gross_mean,2))}${row2(data.other.n+' other reports',pct(data.other.gross_mean,2))}
       <p class="small">Mean gross moves over ${state.h} weeks starting the next session. Events can overlap. The strategy skips overlaps, compounds and pays costs.</p></details>
    <details><summary>Price and exposure checks</summary>
      ${row2('Exposure-scaled passive',pct(diag.exposure_scaled_passive,2))}
      ${row2('Fund value test after costs',pct(diag.nav_diagnostic,2))}
      ${row2('Entry or exit gaps of 2%+',diag.premium_gap_count)}
      <p class="small">The first comparison starts with the fraction invested, ${rate(v.exposure,1)}, in the fund and holds the rest in cash. This uses the realized time exposure. The second substitutes daily net asset values for quoted prices as a diagnostic only. Gaps count entry or exit dates where price differed from net asset value by at least 2%.</p></details>`;
 }
 function matrix(){
    const vv=fund.variants;
    el('matrix').innerHTML=[0,1].map(d=>`<table class="caseMatrix"><thead><tr><th>${d?'Extra session':'Next session'}</th>${[10,25,50].map(b=>`<th>${(b/100).toFixed(2)}%</th>`).join('')}</tr></thead><tbody>${[4,8,12].map(h=>`<tr><th>${h} weeks</th>${[10,25,50].map(b=>{
     const k=[h,b,d].join('-');return `<td><button data-variant="${k}" aria-label="${pct(vv[k].strategy.total)} return, ${h} weeks, ${b} basis points, ${d?'delayed':'next'} session" aria-pressed="${k===key()}">${heatValue(vv[k].strategy.total,.65)}</button></td>`}).join('')}</tr>`).join('')}</tbody></table>`).join('');
    bind('variant',id=>{[state.h,state.bps,state.delay]=id.split('-').map(Number);draw();el('wealthTitle').scrollIntoView({block:'center'});el('wealthTitle').focus({preventScroll:true})});
    const timing=db.stressTests.timing[state.fund];
    el('recentTest').innerHTML=row2('From 2019 · rule',pct(v.recent.total,2))+row2('From 2019 · buy & hold',pct(v.recent_buy_hold.total,2))+`<p class="tiny">Starts in cash in January 2019. This period is part of the full test. It was never a fresh holdout.</p>`;
    if(key()==='4-25-0')el('recentTest').innerHTML+=`<details open><summary>Did report timing matter?</summary><p class="small">The fixed rule finished above ${rate(timing.percentile,1)} of 10,000 random paths with the same trade count per year and costs.</p>${row2('Median random result',pct(timing.quantiles[1],1))}${row2('Middle 95% of paths',pct(timing.quantiles[0],1)+' to '+pct(timing.quantiles[2],1))}<p class="tiny">Post-test diagnostic. Each path uses eligible reports and skips overlaps. Annual trade counts were already known.</p></details>`;
    el('annualTrade').innerHTML=diverge(Object.entries(v.by_year).map(([yr,r])=>[yr,100*r]),'%',false);
    el('yearBlock').textContent=diag.positive_years+' of 15 years were positive. The 95% resampling range for the mean annual return was '+v.year_mean_interval.map(x=>pct(x,1)).join(' to ')+'.'
 }

 function draw(){
    load();active('fund',state.fund);active('hold',state.h);el('entry').value=state.delay;el('cost').value=state.bps;
    summary();drawCurve();matrix()
 }
 bind('fund',id=>{state.fund=id;draw()});
 bind('hold',h=>{state.h=+h;draw()});
 bind('path',id=>{state.chart=id;active('path',id);drawCurve()});
 el('cost').onchange=e=>{state.bps=+e.target.value;draw()};
 el('entry').onchange=e=>{state.delay=+e.target.value;draw()};
 el('resetRule').onclick=()=>{Object.assign(state,{h:4,delay:0,bps:25,chart:'equity'});active('path',state.chart);draw()};
 el('saveCurve').onclick=()=>download(state.fund+'-quarterly-'+key(),points);
 el('saveSensitivity').onclick=()=>download('trading-variants',Object.values(db.studies).flatMap(d=>Object.values(d.variants).map(r=>({
     symbol:r.symbol,weeks:r.weeks,one_way_bps:r.bps,extra_wait:r.delay,trades:r.completed,win_rate:r.win_rate,total:r.strategy.total,passive:r.buy_hold.total,
     cagr:r.strategy.cagr,max_drawdown:r.strategy.drawdown,sharpe:r.strategy.sharpe,exposure:r.exposure,from_2019:r.recent.total
 }))));
 draw();onResize=drawCurve
}
