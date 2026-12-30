/* The annual context and weekly quotations are deliberately separate layers. */
const places={
 jaen:['Jaén','Spain',37.77,-3.79],cordoba:['Córdoba','Spain',37.89,-4.78],sevilla:['Sevilla','Spain',37.39,-5.99],malaga:['Málaga','Spain',36.72,-4.42],
 toledo:['Toledo','Spain',39.86,-4.02],tarragona:['Tarragona','Spain',41.12,1.25],bari:['Bari','Italy',41.12,16.87],chania:['Chania','Greece',35.51,24.02],
 tras:['Trás-os-Montes','Portugal',41.6,-7.2],spain:['Spain average','Spain',40.3,-3.7],jaen_virgin:['Jaén · virgin','Spain',37.77,-3.79]
};
const marketOptions=Object.entries(places).map(([id,a])=>[id,a[0]]);
const marketState={date:0,loc:'jaen',compare:'cordoba',span:260,mode:'heat',year:2024,area:'ESP',stock:0,sortBy:'fixed',sortDir:-1,book:'stocks_t',pos:null};
let globe=null;
function marketPage(){
 const m=marketState, prices=db.prices, dates=prices.map(p=>p.week_end), get=k=>places[k][0];
 const moves=(id,h)=>diff(prices[m.date][id],prices[m.date-h]?.[id]);
 const width=()=>window.innerWidth;
 const now=()=>prices[m.date];
 const farmSelect=()=>menu('benchmark','Primary market',marketOptions,m.loc,'bigSelect');
 el('work').innerHTML=`<div class="shell marketPage">
 <div class="pageHead"><div><h1>Olive oil prices</h1><p class="lede">Weekly mill prices in euros per 100 kg.</p></div>
 <div class="headControls"><a class="soft" id="priceToGlobe" href="#world">${ico('globe',17)} Mill map</a>${dlBtn('saveOil','Price CSV')}</div></div>
 <div class="priceGrid">
  <section class="quote panel">
    <div class="row marketPick"><div><label for="benchmark">Primary market</label>${farmSelect()}</div><div><label for="oilDate">Week ending</label><input type="date" id="oilDate"></div></div>
    <div class="quoteLine" id="quoteLine"></div>
    <div class="small grade"><span id="product">Extra virgin</span> olive oil</div>
    <div class="quoteMetrics" id="changes"></div>
    <div class="row trends"><div class="chartHead"><span class="key"><i class="mainDot"></i><b id="mainName"></b></span><i class="secondDot"></i>${menu('compareBench','Compare with',[['','No comparison'],...marketOptions],m.compare,'mini')}</div>
      ${group('span','Chart period',[[52,'1Y'],[260,'5Y'],[0,'All']],m.span)}</div>
    <div class="graph" id="oilChart"></div>
    <div class="small marketHint">Select a point to move the end of the chart. The slider covers all weeks.</div>
    ${stops('priceWeek',dates,m.date,'market week')}
  </section>
  <section class="panel board">
   <div class="row"><h2>Across the mills</h2><span class="tag" id="boardDate"></span></div>
   <p class="small">Extra virgin · €/100 kg and percentage change</p>
   <div class="tableWrap"><table class="heatBoard"><thead><tr>${[['place','Market'],['price','Price'],['curve','Last year'],['w4','4w'],['w8','8w'],['w52','1y']].map(([k,n])=>`<th class="${k==='curve'?'curveCol':''}">${k==='curve'?n:`<button data-sort="${k}">${n} <span></span></button>`}</th>`).join('')}</tr></thead><tbody id="marketRows"></tbody></table></div>
   <div class="legend small">${dot('#e6ac90','Lower')}${dot('#b4cc98','Higher')}<span>— No quote</span></div>
   <div class="row priceLinks">${link('fields','View field history')}${link('replay','Check forecasts')}</div>
  </section>
 </div>
 <section class="balance">
   <div class="row"><div><h2 id="supplyHeading">Oil in storage</h2><p class="small">Spain · Monthly oil balance</p></div>${dlBtn('saveBalances','Supply CSV')}</div>
   <div class="supplyGrid"><div>
    <div class="row stockTools">${menu('balanceMetric','Balance measure',[['stocks_t','Closing stocks'],['production_t','Production'],['exits_t','Market exits']],m.book)}${menu('stockMonth','Balance month',db.supply.map((r,i)=>[i,displayDate(r.period)]),m.stock,'mini')}</div>
    <div id="supplyValue"></div><div class="graph" id="stockGraph"></div>
   </div><div><div id="balanceRow"></div>
    <p class="small">MAPA / AICA · Dates are approximate. Annual workbooks may revise earlier data. Blanks mean no report.</p></div>
   </div>
 </section>
 ${note('Prices are physical benchmarks. Market weeks end on Sunday. The supply month is independent of the selected price week. Only the historical forecast tests apply information delays.')}
 ${foot()}</div>`;
 function drawMain(){
    const a=now(),v=a[m.loc],entry=places[m.loc];
    const win=prices.slice(m.span?Math.max(0,m.date-m.span):0,m.date+1);
    el('oilDate').value=a.week_end;el('product').textContent=m.loc==='jaen_virgin'?'Virgin':'Extra virgin';
    el('benchmark').value=m.loc;el('mainName').textContent=get(m.loc);
    el('compareBench').value=m.compare;
    [...el('compareBench').options].forEach(o=>o.disabled=o.value===m.loc);
    $('.secondDot').hidden=!m.compare;
    el('quoteLine').innerHTML=present(v)?`<strong>${euro(v)}</strong><span> / 100 kg</span><em class="${colour(moves(m.loc,1))}">${pct(moves(m.loc,1))} <small>1w</small></em>`:`<strong class="na">No quote</strong><span>${displayDate(a.week_end)}</span>`;
    el('changes').innerHTML=[4,8,52].map(n=>tile(n===52?'One year':n+' weeks',pct(moves(m.loc,n)),'',colour(moves(m.loc,n)))).join('');
    lineChart('oilChart',win.map(p=>p.week_end),[m.loc,m.compare].filter(Boolean).map((id,j)=>({name:get(id),data:win.map(p=>p[id]),color:j?chartColours.other:chartColours.main})),{
      height:width()<580?212:248,axis:(v,dp)=>euro(v,dp),format:euro,title:'Historical oil prices in euros per 100 kg',select:i=>changeDate(m.date+1-win.length+i)});
    el('boardDate').textContent=displayDate(a.week_end);syncStop('priceWeek',dates,m.date)
 }
 function board(){
    const a=now(), w=prices.slice(Math.max(0,m.date-52),m.date+1);
    const list=Object.keys(places).filter(k=>k!=='jaen_virgin').map(k=>({k,place:get(k),price:a[k],w4:moves(k,4),w8:moves(k,8),w52:moves(k,52)}));
    if(m.sortBy!=='fixed')list.sort((u,v)=>{const a=u[m.sortBy],b=v[m.sortBy];if(a==null||b==null)return (a==null)-(b==null);return m.sortDir*(typeof a==='string'?a.localeCompare(b):a-b)});
    all('[data-sort]').forEach(x=>{const on=x.dataset.sort===m.sortBy;x.firstElementChild.textContent=on?(m.sortDir===1?'↑':'↓'):'';x.parentElement.setAttribute('aria-sort',on?(m.sortDir===1?'ascending':'descending'):'none')});
    el('marketRows').innerHTML=list.map(r=>`<tr class="${r.k===m.loc?'chosen':''}"><td><button class="marketName" aria-pressed="${r.k===m.loc}" data-place="${r.k}">${r.place}</button></td><td>${tick(r.price,2)}</td><td class="curveCol">${spark(w.map(p=>p[r.k]),r.w52>=0?chartColours.main:chartColours.loss)}</td><td>${heatValue(r.w4)}</td><td>${heatValue(r.w8)}</td><td>${heatValue(r.w52,.42)}</td></tr>`).join('');
    bind('place',k=>{choose(k);el('benchmark').focus({preventScroll:true});window.scrollTo({top:0,behavior:'instant'})})
 }
 function stock(){
    const q=db.supply[m.stock],prev=db.supply[m.stock-12],v=q[m.book];
    const name={stocks_t:'Closing stocks',production_t:'Production',exits_t:'Market exits'}[m.book];
    el('supplyHeading').textContent={stocks_t:'Oil in storage',production_t:'Oil produced',exits_t:'Domestic use and exports'}[m.book];
    const change=diff(v,prev?.[m.book]);
    el('supplyValue').innerHTML=`<div class="stockValue"><strong>${present(v)?tick(v,0)+' t':'Unreported'}</strong><span class="${colour(change)}">${present(change)?pct(change)+' YoY':'No annual pair'}</span></div>`;
    el('stockMonth').value=m.stock;
    lineChart('stockGraph',db.supply.map(r=>r.period),[{name,data:db.supply.map(r=>r[m.book]),color:chartColours.main}],{height:194,title:'Spanish '+name.toLowerCase()+' in tonnes',format:x=>present(x)?tick(x,0)+' t':'—',axis:compact,cursor:m.stock,select:i=>{m.stock=i;stock()}});
    el('balanceRow').innerHTML=[['stocks_t','Closing stocks'],['production_t','Oil produced'],['exits_t','Domestic movement + exports']].map(([k,n])=>row2(n,present(q[k])?tick(q[k],0)+' t':'Unreported')).join('')+row2('Document date',outside(q.raw_url,displayDate(q.issue_date)))+row2('Source',q.vintage_class.startsWith('monthly')?'Monthly report':'Campaign workbook')
 }
 function choose(k){
    if(k===m.compare)m.compare=m.loc;m.loc=k;drawMain();board()
 }
 function changeDate(i){
    m.date=i;drawMain();board()
 }
 el('benchmark').onchange=e=>choose(e.target.value);
 el('compareBench').onchange=e=>{m.compare=e.target.value;drawMain()};
 bind('span',k=>{m.span=+k;active('span',k);drawMain()});
 bind('sort',k=>{m.sortDir=m.sortBy===k?-m.sortDir:k==='place'?1:-1;m.sortBy=k;board()});
 el('balanceMetric').onchange=e=>{m.book=e.target.value;stock()};
 el('stockMonth').onchange=e=>{m.stock=+e.target.value;stock()};
 el('saveOil').onclick=()=>download('oil-weeks-to-'+now().week_end,prices.slice(0,m.date+1));
 el('saveBalances').onclick=()=>download('spain-supply',db.supply,['period','stocks_t','production_t','exits_t','release_date','issue_date','date_basis','vintage_class','raw_url']);
 attachStops('priceWeek',dates,m.date,changeDate);wireDate('oilDate',dates,changeDate);
 el('priceToGlobe').onclick=()=>{m.mode='prices';m.pos={lon:7,lat:38,zoom:2.55}};
 drawMain();board();stock();
 onResize=()=>{drawMain();stock()}
}
