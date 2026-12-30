/* Time series include explicit gaps. Hover provides details without changing the saved date. */
let pathNumber=0;
function lineChart(id,dates,lines,{format=v=>tick(v,1),axis=v=>tick(v,0),height=244,base=null,cursor=null,select=null,title='Time series',fill=true,label=displayDate,periodic=false,events=[]}={}){
 const host=el(id);if(!host)return;
 const W=Math.max(210,host.clientWidth),H=height,L=9,T=16,B=H-30,R=W-(W<420?53:64),N=dates.length;
 let raw=lines.flatMap(s=>s.data.filter(present));
 if(!N||!raw.length){
   // A previous series may have drawn into the same element. Don't leave its
   // handlers or slider values active when the whole visible range is empty.
   for(const event of ['pointermove','pointerdown','pointerleave','blur','click','keydown'])host['on'+event]=null;
   for(const attr of ['tabindex','role','aria-label','aria-valuemin','aria-valuemax','aria-valuenow','aria-valuetext'])host.removeAttribute(attr);
   host.innerHTML='<div class="blank" role="status">No observation in this window</div>';return
 }
 if(present(base))raw.push(base);
 let lo=Math.min(...raw),hi=Math.max(...raw),gap=hi-lo||Math.max(1,hi*.05);
 const size=gap/4,dec=10**Math.floor(Math.log10(size)),step=([1,1.5,2,2.5,3,4,5,6,8,10].find(v=>v*dec>=size)||10)*dec;
 const nonnegative=lo>=0,nonpositive=hi<=0&&lo<0;
 lo=Math.floor((lo-gap*.035)/step)*step;hi=Math.ceil((hi+gap*.055)/step)*step;
 if(nonnegative)lo=Math.max(0,lo);
 if(nonpositive)hi=Math.min(0,hi);
 const decimals=[0,1,2,3,4].find(n=>Math.abs(step*10**n-Math.round(step*10**n))<1e-8)??4;
 const X=i=>N<2?(L+R)/2:L+(R-L)*i/(N-1),Y=v=>T+(B-T)*(hi-v)/(hi-lo);
 const clip=n=>Number(n.toFixed(2)),uid='oa'+(++pathNumber);
 const body=[];
 for(let z=lo;z<=hi+step*.00001;z+=step){
   let t=Math.abs(z)<1e-10?0:z;let y=clip(Y(t));
   body.push(`<path d="M${L} ${y}H${R+4}" class="gridline"/><text x="${W-1}" y="${y+4}" text-anchor="end">${axis(t,decimals)}</text>`)
 }
 if(present(base))body.push(`<path d="M${L} ${Y(base)}H${R}" stroke="#8b9b9e" stroke-dasharray="5 5" fill="none"/>`);
 const labelCount=Math.min(N,Math.max(2,Math.floor((R-L)/90)+1));
 const yearSpan=Number(dates.at(-1).slice(0,4))-Number(dates[0].slice(0,4));
 for(let j=0;j<labelCount;j++){
   const k=labelCount===1?0:Math.round(j*(N-1)/(labelCount-1)),s=dates[k];
   const shortStep=N>1&&(Date.parse(dates[N-1])-Date.parse(dates[0]))/(labelCount-1)<32*86400000;
   const text=N===1?displayDate(s):yearSpan>=labelCount?fmtYr(s):yearSpan>=1&&!shortStep||periodic?monthLabel[+s.slice(5,7)-1]+' '+s.slice(2,4):displayDate(s,true);
   body.push(`<text x="${X(k)}" y="${H-6}" text-anchor="${j===0?'start':j===labelCount-1?'end':'middle'}">${text}</text>`)
 }
 for(const evt of events){
   body.push(`<rect x="${X(evt.a)}" y="${T}" width="${Math.max(.7,X(evt.b)-X(evt.a))}" height="${B-T}" fill="${evt.color||'#c6e697'}" opacity=".072"/>`)
 }
 for(const [j,l] of lines.entries()){
   const parts=[];let run=[];
   l.data.forEach((v,i)=>{if(present(v)){run.push([clip(X(i)),clip(Y(v)),i])}else if(run.length){parts.push(run);run=[]}});
   if(run.length)parts.push(run);
   if(j===0&&fill)body.push(`<defs><linearGradient id="${uid}" x1="0" x2="0" y1="0" y2="1"><stop stop-color="${l.color}" stop-opacity=".21"/><stop offset="1" stop-color="${l.color}" stop-opacity=".005"/></linearGradient></defs>`);
   for(const a of parts){
     const path='M'+a.map(([x,y])=>x+','+y).join('L');
     if(j===0&&fill)body.push(`<path d="${path} L${a.at(-1)[0]},${B} H${a[0][0]} Z" fill="url(#${uid})"/>`);
     if(a.length===1)body.push(`<circle cx="${a[0][0]}" cy="${a[0][1]}" r="2" fill="${l.color}"/>`);
     body.push(`<path d="${path}" fill="none" stroke="${l.color}" stroke-width="${j===0?2.2:1.55}" stroke-linejoin="round" stroke-linecap="round" opacity="${j===0?1:.9}" ${l.dash?'stroke-dasharray="5 4"':''}/>`)
   }
   if(present(l.data.at(-1)))body.push(`<circle cx="${X(N-1)}" cy="${Y(l.data.at(-1))}" r="${j===0?4.7:3.4}" fill="${l.color}" stroke="#fffefa" stroke-width="1.5"/>`)
 }
 if(present(cursor)&&cursor>=0&&cursor<N)body.push(`<path d="M${X(cursor)} ${T}V${B}" stroke="#374d32" stroke-dasharray="2 3" opacity=".68"/>`);
 host.innerHTML=`<svg role="img" aria-label="${escapeText(title)}" width="100%" height="${H}" viewBox="0 0 ${W} ${H}">${body.join('')}<g class="cursor"></g></svg><div class="tip" hidden></div>`;
 host.tabIndex=0;host.setAttribute('role','slider');host.setAttribute('aria-label',title);host.setAttribute('aria-valuemin','1');host.setAttribute('aria-valuemax',String(N));
 const tip=host.querySelector('.tip'),g=host.querySelector('.cursor');
 let k=present(cursor)&&cursor>=0&&cursor<N?cursor:N-1;
 function textAt(i){return label(dates[i])+' • '+lines.map(l=>l.name+' '+format(l.data[i])).join(' • ')}
 function aria(){host.setAttribute('aria-valuenow',String(k+1));host.setAttribute('aria-valuetext',textAt(k))}
 aria();
 function show(i){
   k=lim(i,0,N-1);aria();
   const x=X(k);
   g.innerHTML=`<path d="M${x} ${T} V${B}" stroke="#a8b8b8" stroke-dasharray="2 4"/>`+lines.map(l=>present(l.data[k])?`<circle cx="${x}" cy="${Y(l.data[k])}" r="4.3" fill="${l.color}" stroke="#faf9f5" stroke-width="1.6"/>`:'').join('');
   tip.innerHTML=`<span>${label(dates[k])}</span>`+lines.map(l=>`<div>${dot(l.color,l.name)}<b>${format(l.data[k])}</b></div>`).join('');
   tip.hidden=false;tip.style.left=lim(x<(L+R)/2?x+12:x-12-tip.offsetWidth,0,W-tip.offsetWidth)+'px';
   tip.style.top='12px'
 }
 function hide(){g.replaceChildren();tip.hidden=true}
 const idx=e=>lim(Math.round(((e.clientX-host.getBoundingClientRect().left)*W/host.clientWidth-L)/(R-L)*(N-1)),0,N-1);
 host.onpointermove=e=>show(idx(e));host.onpointerdown=e=>show(idx(e));
 host.onpointerleave=e=>{if(e.pointerType!=='touch')hide()};host.onblur=hide;
 host.onclick=e=>{if(select)select(idx(e))};
 host.onkeydown=e=>{
  if(e.key==='Escape'){hide();return}
  if(e.key==='Enter'&&select){e.preventDefault();select(k);return}
  const keys={ArrowLeft:k-1,ArrowRight:k+1,ArrowUp:k+1,ArrowDown:k-1,Home:0,End:N-1,PageUp:k+10,PageDown:k-10};
  if(e.key in keys){e.preventDefault();show(keys[e.key])}
 }
}
function spark(arr,col){
 const vals=arr.filter(present);if(!vals.length)return '<span class="muted">—</span>';
 const base=Math.min(...vals),span=Math.max(...vals)-base||1;
 let pen=false,s='';
 arr.forEach((v,i)=>{if(!present(v)){pen=false;return}s+=(pen?'L':'M')+(1+94*i/Math.max(1,arr.length-1)).toFixed(1)+' '+(23-20*(v-base)/span).toFixed(1);pen=true});
 return `<svg width="96" height="26" viewBox="0 0 96 26" class="spark" aria-hidden="true"><path d="${s}" stroke="${col}" fill="none" stroke-width="1.65" stroke-linejoin="round"/></svg>`
}
function heatValue(v,scale=.18){
 if(!present(v))return '<span class="missing" title="No observation">—</span>';
 const alpha=lim(.05+Math.abs(v)/scale*.31,.06,.47);
 return `<span class="heatValue ${colour(v)}" style="background:rgba(${v>=0?'141,176,112':'219,142,98'},${alpha})">${pct(v)}</span>`
}
function compareBars(items,fmt= v=>tick(v,2)+' pp'){
 const max=Math.max(...items.map(q=>q.value))||1;
 return items.map(v=>`<div class="barRow"><span>${v.name}</span><div><i style="width:${v.value*100/max}%;background:${v.color}"></i></div><b>${fmt(v.value)}</b></div>`).join('')
}
function diverge(rows,unit='pp',inv=true){
 const m=Math.max(...rows.map(u=>Math.abs(u[1])))||1;
 return rows.map(([n,v,sub])=>`<div class="divRow"><b>${n}</b><div><i class="${colour(v,inv)}" style="width:${Math.max(.4,Math.abs(v)*50/m)}%;${v<0?'right':'left'}:50%"></i></div><b class="${colour(v,inv)}">${signed(v,2,unit?(' '+unit):'')}</b>${sub?`<small>${sub}</small>`:''}</div>`).join('')
}
