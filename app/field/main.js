/* Shared controls and formatting. No network library or broker interface. */
let db, current, onResize=()=>{}, teardown=()=>{}, updateAfterDate=()=>{};
const $=q=>document.querySelector(q), all=q=>[...document.querySelectorAll(q)];
const el=id=>document.getElementById(id);
const present=v=>typeof v==='number'&&Number.isFinite(v), lim=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const escapeText=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tick=(v,n=1)=>present(v)?v.toLocaleString('en-GB',{minimumFractionDigits:n,maximumFractionDigits:n}):'—';
const signed=(v,n=1,u='')=>present(v)?(Math.abs(v)<.5*10**(-n)?'':v>0?'+':'−')+tick(Math.abs(v),n)+u:'—';
const pct=(v,n=1)=>present(v)?signed(v*100,n,'%'):'—';
const rate=(v,n=1)=>present(v)?tick(v*100,n)+'%':'—';
const euro=(v,n=2)=>present(v)?'€'+tick(v,n):'—';
const dollars=(v,n=2)=>present(v)?'$'+tick(v,n):'—';
const colour=(v,inv=false)=>!present(v)||Math.abs(v)<1e-10?'':((v>0)!==inv?'pos':'neg');
const diff=(a,b)=>present(a)&&present(b)&&b!==0?a/b-1:null;
const compact=v=>v>=1e6?tick(v/1e6,2)+'m':v>=1e3?tick(v/1e3,1)+'k':tick(v,0);
const monthLabel=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const longMonth=['January','February','March','April','May','June','July','August','September','October','November','December'];
const displayDate=(s,short=false)=>{if(!s)return '—';const [y,m,d]=s.slice(0,10).split('-');return (d?Number(d)+' ':'')+monthLabel[Number(m)-1]+(short?'':' '+y)};
const fullMonth=s=>longMonth[Number(s.slice(5,7))-1]+' '+s.slice(0,4);
const dayAt=(d,offset)=>new Date(Date.parse(d)+86400000*offset).toISOString().slice(0,10);
const bytes=s=>{
 if(Uint8Array.fromBase64)return Uint8Array.fromBase64(s);
 const str=atob(s),arr=new Uint8Array(str.length);
 for(let i=0;i<str.length;i++)arr[i]=str.charCodeAt(i);
 return arr
};
const iconPaths={
 atlas:'<path d="M3 5.5 9 3l6 2.5L21 3v15.5L15 21l-6-2.5L3 21zM9 3v15.5M15 5.5V21"/>',
 scope:'<path d="M2 9V3h6m8 0h6v6M2 15v6h6m8 0h6v-6"/><path d="M12 7v10M7 12h10"/>',
 layers:'<path d="M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5"/>',
 leaf:'<path d="M6 17c-4-7 0-12 15-14-1 14-7 18-15 14ZM3 21l12-12"/>',
 divide:'<path d="M12 2v20M8 5H3v14h5m8-14h5v14h-5M6 10l-2 2 2 2m12-4 2 2-2 2"/>',
 image:'<rect x="3" y="4" width="18" height="16"/><circle cx="9" cy="9" r="2"/><path d="m3 17 5-4 3 2 5-5 5 5"/>',
 focus:'<path d="M3 8h5V3m8 0v5h5m0 8h-5v5M3 16h5v5"/>',
 down:'<path d="m5 9 7 7 7-7"/>',
 list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.5M3 12h.5M3 18h.5"/>',
 help:'<circle cx="12" cy="12" r="9.5"/><path d="M8.8 9.3a3.1 3.1 0 1 1 5 2.5c-1.6 1-1.8 1.4-1.8 2.5m0 3v.1"/>',
 market:'<path d="M3 19V5m0 14h18M6 14l4-5 4 3 6-7m-5 0h5v5"/>',
 fields:'<path d="M5 5l4-3 4 5-4 3zM10 12l5-4 4 5-5 4zM3 13v4a4 4 0 0 0 4 4h4M7 14v1a2 2 0 0 0 2 2h1M14 18l4-3 3 4-4 3z"/>',
 replay:'<path d="M3 11a9 9 0 1 1 2.6 7.4M3 4v7h6m3-4v5l3 2"/>',
 trades:'<path d="M5 5v4m0 8v3m-2-3V9h4v8zm9-15v3m0 8v6m-2-6V5h4v8zm9-6v4m0 7v4m-2-4v-7h4v7z"/>',
 evidence:'<path d="M4 4h13a2 2 0 0 1 2 2v14H6a2 2 0 0 1-2-2zm0 14a2 2 0 0 1 2-2h13M8 8h7M8 11h5"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.3"/>',
 lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
 download:'<path d="M12 3v12m-5-5 5 5 5-5M4 14v6h16v-6"/>',
 globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18M5 7h14M5 17h14"/>',
 arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',chev:'<path d="m8 5 7 7-7 7"/>',back:'<path d="m16 5-7 7 7 7"/>',
 up:'<path d="m6 18 12-12M6 6h12v12"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>',
 expand:'<path d="M8 4H4v4m0 8v4h4m8 0h4v-4m0-8V4h-4"/>',
 plus:'<path d="M5 12h14M12 5v14"/>',minus:'<path d="M5 12h14"/>',target:'<circle cx="12" cy="12" r="7"/><path d="M12 2v6m0 8v6M2 12h6m8 0h6"/>',
 play:'<path d="M7 4l13 8L7 20Z" fill="currentColor"/>',pause:'<path stroke-width="4" d="M8 5v14m8-14v14"/>',
 switch:'<path d="M3 7h17m-4-4 4 4-4 4m5 6H4m4-4-4 4 4 4"/>',
 weather:'<path d="M6 14a4 4 0 0 1-1-8 6 6 0 0 1 11 0 4 4 0 0 1 1 8M9 13l-2 6m6-4-2 6m6-8-2 6"/>',
 search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>'
};
const ico=(k,d=17)=>`<svg aria-hidden="true" focusable="false" width="${d}" height="${d}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${iconPaths[k]}</svg>`;
const iconBtn=(id,name,k,c='icon')=>`<button type="button" class="${c}" id="${id}" aria-label="${name}" title="${name}">${ico(k)}</button>`;
const menu=(id,label,pairs,value,cls='')=>`<select aria-label="${label}" id="${id}" class="${cls}">${pairs.map(([k,v])=>`<option value="${escapeText(k)}" ${k==value?'selected':''}>${escapeText(v)}</option>`).join('')}</select>`;
const group=(key,label,pairs,chosen)=>`<div role="group" aria-label="${label}" class="seg">${pairs.map(([id,text])=>`<button type="button" data-${key}="${id}" aria-pressed="${id==chosen}">${text}</button>`).join('')}</div>`;
const weeks=(key,value)=>group(key,'Horizon in weeks',[[4,'4w'],[8,'8w'],[12,'12w']],value);
const bind=(key,fn)=>all('[data-'+key+']').forEach(b=>b.onclick=()=>fn(b.dataset[key],b));
const active=(key,value)=>all('[data-'+key+']').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset[key]==value)));
const link=(v,label)=>`<a href="#${v}" class="soft">${label} ${ico('arrow',15)}</a>`;
const outside=(url,label)=>{if(!url||!String(url).startsWith('https://'))return escapeText(label); return `<a class="out" target="_blank" rel="noopener noreferrer" aria-label="${escapeText(label||'Open source')}" href="${escapeText(url)}">${escapeText(label||'Open source')} ${ico('up',13)}</a>`};
const tile=(name,num,desc='',cls='')=>`<div class="tile"><span>${name}</span><strong class="${cls}">${num}</strong>${desc?`<small>${desc}</small>`:''}</div>`;
const dot=(color,name)=>`<span class="key"><i style="background:${color}"></i>${name}</span>`;
const dlBtn=(id,text='CSV')=>`<button type="button" id="${id}" class="quiet" title="Save a CSV file">${ico('download',16)} ${text}</button>`;
const row2=(k,v)=>`<div class="pair"><span>${k}</span><strong>${v}</strong></div>`;
const note=(s)=>`<div class="note">${ico('info',16)}<span>${s}</span></div>`;
const foot=()=>`<footer><span>Olive Atlas &nbsp; / &nbsp; Historical research · 30 Dec 2026</span><a href="#evidence">Sources and methods</a></footer>`;
const fmtYr=(y)=>typeof y==='string'?y.slice(0,4):y;
const dataRows=(rows,k)=>Object.fromEntries(rows.map(r=>[r[k],r]));
const monthPad=m=>String(m).padStart(2,'0');
const chartColours={main:'#425f32',other:'#33788a',ref:'#a36022',cash:'#73766d',pos:'#346345',loss:'#a14024'};
function download(name,rows,keys=Object.keys(rows[0]||{})){
 if(!rows.length){notifyUser('This selection has no rows.');return}
 const q=x=>{let s=String(x??'');if(typeof x==='string'&&/^[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
 const data=[keys,...rows.map(v=>keys.map(k=>v[k]))].map(r=>r.map(q).join(',')).join('\r\n');
 const url=URL.createObjectURL(new Blob(['\ufeff',data,'\r\n'],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download='olive-atlas-'+name+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
 notifyUser(tick(rows.length,0)+' rows · CSV');
}
let toastTimer;
function notifyUser(text){const e=el('toast');clearTimeout(toastTimer);e.textContent=text;e.classList.add('on');toastTimer=setTimeout(()=>e.classList.remove('on'),2600)}
function modal(title,body){
 const d=el('guide');d.innerHTML=`<div class="dialogHead"><h2 id="modalHeading">${title}</h2>${iconBtn('closeGuide','Close','close')}</div><div class="dialogBody">${body}</div>`;
 el('closeGuide').onclick=()=>d.close();
 d.querySelectorAll('a[href^="#"]').forEach(a=>a.addEventListener('click',()=>d.close()));
 d.onclick=e=>{const r=d.getBoundingClientRect();if(e.target===d&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))d.close()};
 d.showModal()
}
function stops(id,values,idx,label){
 return `<div class="timebar" id="${id}Bar">${iconBtn(id+'Back','Previous '+label,'back')}<output id="${id}Date" for="${id}">${displayDate(values[idx])}</output>${iconBtn(id+'Next','Next '+label,'chev')}<div class="track"><input type="range" min="0" max="${values.length-1}" value="${idx}" aria-label="Select ${label}" id="${id}"><div><span>${values[0].slice(0,4)}</span><span>${values.at(-1).slice(0,4)}</span></div></div></div>`
}
function syncStop(id,values,i){
 const input=el(id);input.value=String(i);input.setAttribute('aria-valuetext',displayDate(values[i]));el(id+'Date').textContent=displayDate(values[i]);
 input.style.setProperty('--progress',i*100/Math.max(1,values.length-1)+'%');
 el(id+'Back').disabled=i===0;el(id+'Next').disabled=i===values.length-1
}
function attachStops(id,values,i,cb){
 const input=el(id);syncStop(id,values,i);input.oninput=()=>cb(+input.value);
 el(id+'Back').onclick=()=>cb(Math.max(0,+input.value-1));el(id+'Next').onclick=()=>cb(Math.min(values.length-1,+input.value+1))
}
function guessWeek(values,d){
 const t=Date.parse(d);
 let k=0;
 values.forEach((v,i)=>{if(Math.abs(Date.parse(v)-t)<Math.abs(Date.parse(values[k])-t))k=i});return k
}
function wireDate(id,values,fn){
 const input=el(id);input.min=values[0];input.max=values.at(-1);
 input.onchange=()=>{if(!input.value)return;const i=guessWeek(values,input.value);if(values[i]!==input.value)notifyUser('Nearest scored week · '+displayDate(values[i]));fn(i)}
}
