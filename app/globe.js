'use strict';
// An analytic orthographic camera. Earth is intersected per fragment. The same
// transform projects geographic overlays and picks the longitude under a finger.
window.Globe = (()=>{
const rad=Math.PI/180, {PI,sin,cos,asin,atan2,sqrt,abs,hypot,min,max}=Math;
const clamp=(x,a,b)=>max(a,min(x,b)),wrap=x=>((x+180)%360+360)%360-180;
const sun=[-.48,.6,.644];
const frag=`precision highp float;
uniform vec2 size;
uniform vec3 camera;
uniform sampler2D earth;
void main(){
 vec2 p=(gl_FragCoord.xy-size*.5)/camera.z;
 float r=length(p);
 if(r>1.0){
  float a=exp(-(r-1.0)*43.)*.23+exp(-(r-1.0)*170.)*.32;
  gl_FragColor=vec4(.34,.62,.79,a*clamp(.65+.4*p.y-.32*p.x,.08,1.));return;
 }
 vec3 n=vec3(p,sqrt(max(0.,1.-r*r)));
 float c=cos(camera.y),s=sin(camera.y);
 float lat=asin(clamp(n.y*c+n.z*s,-1.,1.));
 float lon=camera.x+atan(n.x,n.z*c-n.y*s);
 vec2 uv=vec2(fract(lon/6.28318530718+.5),.5-lat/3.14159265359);
 vec3 col=texture2D(earth,uv).rgb;
 float sea=1.-smoothstep(.028,.088,max(col.r,col.g));
 vec3 sun=normalize(vec3(-.48,.6,.644));
 float d=dot(sun,n), lit=smoothstep(-.25,.84,d);
 float luma=dot(col,vec3(.2126,.7152,.0722));
 vec3 land=mix(vec3(luma),col,.89)*vec3(.97,1.03,1.04);
 vec3 water=vec3(.018,.074,.11)+vec3(.035,.099,.149)*lit+col*.39;
 water+=vec3(.075,.104,.11)*pow(max(0.,dot(n,normalize(sun+vec3(0.,0.,1.)))),15.);
 vec3 rgb=mix(land,water,sea);
 rgb*= (.095+1.04*lit)*(.7+.30*n.z);
 rgb+=vec3(.015,.031,.048)*(1.-lit);
 float haze=pow(1.-n.z,3.);
 rgb+=mix(vec3(.015,.065,.09),vec3(.22,.44,.69),lit)*haze;
 rgb+=vec3(.53,.79,.94)*pow(1.-n.z,12.)*(.14+.86*lit);
 gl_FragColor=vec4(rgb,1.);
}`;
function gpu(canvas,img){
 const g=canvas.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:false,preserveDrawingBuffer:false,powerPreference:'low-power'});
 if(!g) return null;
 const program=g.createProgram();
 function shader(type,source){const sh=g.createShader(type);g.shaderSource(sh,source);g.compileShader(sh);if(!g.getShaderParameter(sh,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(sh));g.attachShader(program,sh)}
 shader(g.VERTEX_SHADER,'attribute vec2 pos;void main(){gl_Position=vec4(pos,0.,1.);}');shader(g.FRAGMENT_SHADER,frag);
 g.linkProgram(program);if(!g.getProgramParameter(program,g.LINK_STATUS)) throw Error('Could not link Earth shader');
 g.useProgram(program);
 const loc=g.getAttribLocation(program,'pos');g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);g.vertexAttribPointer(loc,2,g.FLOAT,false,0,0);g.enableVertexAttribArray(loc);
 g.bindTexture(g.TEXTURE_2D,g.createTexture());
 for(const e of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,e,g.CLAMP_TO_EDGE);
 g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);
 let tex=img;const lim=g.getParameter(g.MAX_TEXTURE_SIZE);
 if(lim<img.width){tex=document.createElement('canvas');tex.width=lim;tex.height=lim/2;tex.getContext('2d').drawImage(img,0,0,lim,lim/2)}
 g.texImage2D(g.TEXTURE_2D,0,g.RGB,g.RGB,g.UNSIGNED_BYTE,tex);
 const size=g.getUniformLocation(program,'size'),cam=g.getUniformLocation(program,'camera');
 return {kind:'gpu',draw(lon,lat,r){g.viewport(0,0,canvas.width,canvas.height);g.uniform2f(size,canvas.width,canvas.height);g.uniform3f(cam,lon,lat,r);g.drawArrays(g.TRIANGLES,0,3)},dispose(){g.getExtension('WEBGL_lose_context')?.loseContext()}};
}
// Fallback keeps a working textured sphere even in browsers without WebGL.
function software(canvas,img){
 const raw=document.createElement('canvas');raw.width=img.width;raw.height=img.height;
 const src=raw.getContext('2d');src.drawImage(img,0,0);
 const tex=src.getImageData(0,0,raw.width,raw.height).data,W=raw.width,H=raw.height;
 raw.width=raw.height=1;
 const ctx=canvas.getContext('2d');
 return {kind:'cpu',draw(lon,lat,r){
 const w=canvas.width,h=canvas.height,buf=ctx.createImageData(w,h),pixels=buf.data,s=sin(lat),c=cos(lat);
 for(let j=0;j<h;j++){const y=(h*.5-j-.5)/r;if(abs(y)>1.12)continue;
 for(let i=0;i<w;i++){
 const x=(i+.5-w*.5)/r,rr=x*x+y*y,idx=4*(j*w+i);
 if(rr>1){if(rr<1.23){pixels[idx]=90;pixels[idx+1]=160;pixels[idx+2]=202;pixels[idx+3]=120*Math.exp(-(rr-1)*32)*clamp(.65+.4*y-.32*x,.08,1)}continue}
 const z=sqrt(1-rr),u=atan2(x,z*c-y*s)+lon,v=asin(clamp(y*c+z*s,-1,1));
 const ptr=4*(min(H-1,Math.floor((.5-v/PI)*H))*W+(Math.floor((u/(2*PI)+.5)*W)+W)%W);
 let a=tex[ptr],b=tex[ptr+1],k=tex[ptr+2];
 const l=clamp((-.48*x+.60*y+.644*z+.25)/1.09,0,1),t=l*l*(3-2*l),f=(.095+1.04*t)*(.7+.3*z);
 if(max(a,b)<14){a=6+10*t;b=19+25*t;k=34+40*t}
 const haze=(1-z)**3*(.16+.84*t),rim=(1-z)**12*(.14+.86*t);
 pixels[idx]=a*f+4*(1-t)+56*haze+135*rim; pixels[idx+1]=b*f*1.03+8*(1-t)+112*haze+202*rim; pixels[idx+2]=k*f*1.04+12*(1-t)+176*haze+240*rim;pixels[idx+3]=255;
 }}
 ctx.putImageData(buf,0,0)
 },dispose(){}};
}
const img=new Image();img.src='earth.jpg';
class Globe {
 constructor(host,geo,change,initial){
 this.host=host;this.geo=geo;this.change=change;this.pos=initial||{lon:10,lat:34,zoom:1};this.points=[];this.hit=[];
 this.canvas=host.querySelector('.earth');this.layer=host.querySelector('.overlay');this.ctx=this.layer.getContext('2d');
 this.tip=host.querySelector('.mapTip');this.coords=host.querySelector('.coords');
 this.ro=new ResizeObserver(()=>this.resize());this.ro.observe(host);this.pointers=new Map();
 this.wire();this.resize();
 img.decode().then(()=>{
 if(this.dead)return;
 try{this.engine=gpu(this.canvas,img)}catch(e){this.useFallback()}
 if(!this.engine)this.useFallback();
 this.canvas.addEventListener('webglcontextlost',e=>{if(!this.dead){e.preventDefault();this.useFallback();this.render()}});
 host.dataset.engine=this.engine.kind;this.render();host.classList.add('loaded')
 }).catch(()=>{if(!this.dead)host.querySelector('.mapLoad').textContent='Texture unavailable · reload the atlas'})
 }
 useFallback(){const el=this.canvas.cloneNode();this.canvas.replaceWith(el);this.canvas=el;this.engine=software(el,img);this.host.dataset.engine='cpu'}
 resize(){
 this.width=this.host.clientWidth;this.height=this.host.clientHeight;
 const d=min(devicePixelRatio||1,2);
 this.layer.width=Math.round(this.width*d);this.layer.height=Math.round(this.height*d);this.ctx.setTransform(d,0,0,d,0,0);
 this.drawStars();this.render()
 }
 drawStars(){
 const canvas=this.host.querySelector('.stars');const {width:w,height:h}=this;canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d');let seed=92031;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 for(let i=0;i<w*h/1300;i++){let x=rand()*w,y=rand()*h;
 ctx.beginPath();ctx.fillStyle='rgba(190,214,228,'+(.055+.48*rand()**3)+')';ctx.arc(x,y,.23+.63*rand()**3,0,2*PI);ctx.fill()}
 }
 project(lat,lon){
 const a=lat*rad,b=(lon-this.pos.lon)*rad,ca=cos(a),sa=sin(a),z=ca*cos(b);
 return [this.width/2+this.R*ca*sin(b),this.height/2-this.R*(sa*this.c-z*this.s),sa*this.s+z*this.c]
 }
 inverse(x,y){
 x=(x-this.width/2)/this.R;y=(this.height/2-y)/this.R;
 if(x*x+y*y>1)return;
 let z=sqrt(1-x*x-y*y);
 return [asin(clamp(y*this.c+z*this.s,-1,1))/rad,wrap(this.pos.lon+atan2(x,z*this.c-y*this.s)/rad)]
 }
 render(fast=false){
 if(this.dead||!this.width||!this.height)return;
 const {pos:p,width:w,height:h}=this;
 this.R=min(w*.483,h*.463)*p.zoom;
 this.s=sin(p.lat*rad);this.c=cos(p.lat*rad);
 if(this.engine){
 const d=this.engine.kind==='gpu'?min(devicePixelRatio||1,fast?1:1.75):min(1.05,(fast?360:1070)/max(w,h));
 const cw=Math.round(w*d),ch=Math.round(h*d);
 if(this.canvas.width!==cw||this.canvas.height!==ch){this.canvas.width=cw;this.canvas.height=ch}
 this.engine.draw(p.lon*rad,p.lat*rad,this.R*d)
 }
 this.draw(fast);
 if(this.coords)this.coords.textContent=abs(p.lat).toFixed(1)+'°'+(p.lat<0?'S':'N')+'   '+abs(p.lon).toFixed(1)+'°'+(p.lon<0?'W':'E')
 }
 update(points,selected,mode){this.tip.hidden=true;this.hoverId='';this.points=points;this.selected=selected;this.mode=mode;this.draw()}
 draw(fast=false){
 const {ctx:g,width:w,height:h,R,points}=this;if(!R)return;
 g.clearRect(0,0,w,h);g.lineCap='round';g.lineJoin='round';
 if(this.grid){
 g.lineWidth=.6;g.strokeStyle='rgba(193,219,232,.23)';
 g.beginPath();
 for(let b=-180;b<180;b+=15){let active=false;for(let a=-90;a<=90;a+=2){const [x,y,z]=this.project(a,b);if(z>0){active?g.lineTo(x,y):g.moveTo(x,y)}active=z>0}}
 for(let a=-75;a<=75;a+=15){let active=false;for(let b=-180;b<=180;b+=2){const [x,y,z]=this.project(a,b);if(z>0){active?g.lineTo(x,y):g.moveTo(x,y)}active=z>0}}
 g.stroke()
 }
 const active=this.selected, geo=this.geo[active];
 if(geo&&this.mode!=='sites'){
  for(const ring of geo.rings){
   g.beginPath();let began=false,whole=true;
   for(const [lon,lat] of ring){const [x,y,z]=this.project(lat,lon);if(z>0){began?g.lineTo(x,y):g.moveTo(x,y);began=true}else{whole=false;began=false}}
   if(whole){g.closePath();g.fillStyle='rgba(207,252,117,.26)';g.fill()}
   g.lineWidth=1.3;g.strokeStyle='#e2ffa3';g.stroke()
  }
 }
 const list=points.map(o=>{const [x,y,z]=this.project(o.lat,o.lon);return {...o,x,y,z}})
 .filter(o=>o.z>.025&&o.x>=0&&o.x<=w&&o.y>=0&&o.y<=h).sort((a,b)=>(a.id===active)-(b.id===active)||a.size-b.size);
 this.hit=[];const large=w>600;
 for(const o of list){
 const {x,y}=o,sel=o.id===active,r=(sel?7:2.8+o.size*3.4)*(large?1:.87);
 const col=sel?'#e1ff9f':(o.color||'#efffee');
 g.save();g.strokeStyle='rgba(6,16,20,.78)';g.lineWidth=1.1;
 g.fillStyle=col;
 g.shadowBlur=sel?18:7;g.shadowColor=sel?'#d9ff65':'#031617';
 if(sel||o.size>.35){g.globalAlpha=sel?.3:.18;g.beginPath();g.arc(x,y,r*(sel?2.45:1.95),0,2*PI);g.fill();g.globalAlpha=1}
 g.beginPath();g.arc(x,y,r,0,2*PI);g.fill();g.stroke();
 if(sel){g.beginPath();g.strokeStyle=col;g.lineWidth=1;g.arc(x,y,r+5,0,2*PI);g.stroke()}
 g.restore();this.hit.push({x,y,r:max(10,r+4),o})
 }
 const turn=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
 const crosses=(p,q,r,s)=>turn(p,q,r)*turn(p,q,s)<0&&turn(r,s,p)*turn(r,s,q)<0;
 const boxes=[],limit=this.mode==='sites'?5:(large?6:3);
 const candidates=list.slice().reverse();
 for(const o of candidates){
 if(boxes.length>=limit)break;
 const sel=o.id===active;
 if(!sel&&(fast||!o.size||o.z<.27))continue;
 const left=o.x<w*.51,dir=left?-1:1;
 g.font=(sel?'600 ':'500 ')+(large?'13px':'11px')+' "DM Sans",sans-serif';
 const bw=Math.ceil(g.measureText(o.name).width)+(sel?27:16),bh=sel?31:23;
 const gap=large?50:29,dist=large?62:37;
 const places=sel?[[dir,-1],[dir,1],[-dir,-1],[-dir,1]]:[[dir,-1],[dir,1],[dir,0],[-dir,-1],[-dir,1]];
 let b;
 for(const step of [1,1.75,2.2]){
  for(const [sx,sy] of places){
   const X=o.x+sx*dist*step-(sx===1?0:bw),Y=o.y+gap*sy*step-bh/2;
   if(X<9||Y<(large?34:20)||X+bw>w-12||Y+bh>h-29)continue;
   if((X<190&&Y<70)||(X+bw>w-68&&(large?Math.abs(Y-h/2)<136:Y<110)))continue;
   if(boxes.some(a=>a.x<X+bw+8&&a.x+a.w>X-8&&a.y<Y+bh+6&&a.y+a.h>Y-6))continue;
   if(list.some(a=>a!==o&&a.x>X-7&&a.x<X+bw+7&&a.y>Y-7&&a.y<Y+bh+7))continue;
   const origin=[o.x,o.y],knee=[X+(sx===1?0:bw)-sx*12,Y+bh/2];
   if(boxes.some(a=>crosses(origin,knee,a.origin,a.knee)))continue;
   if(boxes.some(a=>crosses(origin,knee,[a.x,a.y],[a.x+a.w,a.y+a.h])||crosses(origin,knee,[a.x+a.w,a.y],[a.x,a.y+a.h])))continue;
   b={x:X,y:Y,w:bw,h:bh,sx,sy,origin,knee};break
  }if(b)break
 }
 if(!b)continue;
 boxes.push(b);this.hit.push({...b,o});
 const tx=b.x+(b.sx===1?0:bw),ty=b.y+bh/2;
 g.save();g.strokeStyle=sel?'#dffe94':'rgba(242,250,247,.7)';g.lineWidth=sel?1.3:.85;
 g.shadowColor='#080a09';g.shadowBlur=3;
 g.beginPath();g.moveTo(o.x,o.y);g.lineTo(tx-b.sx*12,ty);g.lineTo(tx,ty);g.stroke();
 g.beginPath();g.roundRect(b.x,b.y,bw,bh,sel?6:4);g.fillStyle=sel?'#d8fa87':'rgba(9,18,22,.86)';g.fill();
 g.shadowBlur=0;g.fillStyle=sel?'#111b13':'#f1f5f2';g.textAlign='center';g.textBaseline='middle';g.fillText(o.name,b.x+bw/2,ty);g.restore()
 }
 }
 pick(x,y){
 const boxes=this.hit.filter(t=>t.w&&x>=t.x&&x<=t.x+t.w&&y>=t.y&&y<=t.y+t.h);
 const closest=this.hit.filter(t=>t.r&&hypot(t.x-x,t.y-y)<=t.r).sort((a,b)=>hypot(a.x-x,a.y-y)-hypot(b.x-x,b.y-y));
 return (boxes[0]||closest[0])?.o
 }
 move(lon,lat,zoom=this.pos.zoom,animate=true){
 cancelAnimationFrame(this.frame);this.tip.hidden=true;
 const start=performance.now(),p=this.pos,d=wrap(lon-p.lon),dy=clamp(lat,-84,84)-p.lat,dz=clamp(zoom,.68,5.8)-p.zoom;
 const duration=animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches?min(930,350+abs(d)*3):0;
 const step=t=>{
 let k=duration?clamp((t-start)/duration,0,1):1,e=k*k*(3-2*k);
 this.pos={lon:wrap(p.lon+d*e),lat:p.lat+dy*e,zoom:p.zoom+dz*e};
 this.render(k<1);
 if(k<1)this.frame=requestAnimationFrame(step)
 };step(start)
 }
 wire(){
 const el=this.layer,ptr=this.pointers;
 let drag=null,dist=0;
 const local=e=>{const r=el.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
 const distance=()=>{const [a,b]=[...ptr.values()];return hypot(a[0]-b[0],a[1]-b[1])};
 const paint=()=>{cancelAnimationFrame(this.frame);this.frame=requestAnimationFrame(()=>this.render(true))};
 el.onpointerdown=e=>{
 if(e.button!==0)return;this.tip.hidden=true;el.setPointerCapture(e.pointerId);cancelAnimationFrame(this.frame);
 const [x,y]=local(e);ptr.set(e.pointerId,[x,y]);
 if(ptr.size===1){drag={x,y,ox:x,oy:y,moved:false};el.classList.add('dragging')}
 else{drag.moved=true;dist=distance()}
 };
 el.onpointermove=e=>{
 const [x,y]=local(e);
 if(ptr.has(e.pointerId)&&drag){
  ptr.set(e.pointerId,[x,y]);
  if(ptr.size===2){let v=distance();if(dist>1)this.pos.zoom=clamp(this.pos.zoom*v/dist,.68,5.8);dist=v}
  else if(ptr.size===1){
   if(hypot(x-drag.ox,y-drag.oy)>4)drag.moved=true;
   if(drag.moved){this.pos.lon=wrap(this.pos.lon-(x-drag.x)*65/this.R/max(.4,this.c));this.pos.lat=clamp(this.pos.lat+(y-drag.y)*65/this.R,-84,84)}
  }
  drag.x=x;drag.y=y;paint()
 }else if(!ptr.size&&e.pointerType!=='touch'){
  const o=this.pick(x,y);el.style.cursor=o?'pointer':'grab';this.tip.hidden=!o;
  if(o){if(this.hoverId!==o.id){if(this.tooltip)this.tip.innerHTML=this.tooltip(o);else this.tip.textContent=o.name+' · '+o.value;this.hoverId=o.id}
  this.tip.style.left=clamp(x+12,6,this.width-this.tip.offsetWidth-5)+'px';this.tip.style.top=clamp(y-this.tip.offsetHeight-12,8,this.height-this.tip.offsetHeight-8)+'px'}
 }};
 const end=e=>{
 if(!ptr.delete(e.pointerId))return;
 if(ptr.size){[drag.x,drag.y]=[...ptr.values()][0];return}
 el.classList.remove('dragging');cancelAnimationFrame(this.frame);this.render();
 if(e.type==='pointerup'&&!drag?.moved){
  const [x,y]=local(e),o=this.pick(x,y);
  if(o)this.change(o.id);
  else if(this.mode!=='sites'){
   const ll=this.inverse(x,y);
   if(ll)for(const obj of this.points){
    const inside=this.geo[obj.id]?.rings.some(ring=>{
     let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){
      const a=ring[i],b=ring[j];
      if((a[1]>ll[0])!==(b[1]>ll[0])&&ll[1]<(b[0]-a[0])*(ll[0]-a[1])/(b[1]-a[1])+a[0])hit=!hit
     }return hit
    });
    if(inside){this.change(obj.id);break}
   }
  }
 }
 drag=null
 };
 el.onpointerup=end;el.onpointercancel=end;el.onlostpointercapture=end;
 el.onpointerleave=()=>this.tip.hidden=true;
 el.addEventListener('wheel',e=>{
 e.preventDefault();this.pos.zoom=clamp(this.pos.zoom*Math.exp(-clamp(e.deltaY,-160,160)*.0019),.68,5.8);
 this.tip.hidden=true;paint();clearTimeout(this.rest);this.rest=setTimeout(()=>this.render(),125)
 },{passive:false});
 el.onkeydown=e=>{
 const {lon,lat,zoom}=this.pos,s=14/zoom;
 const options={ArrowLeft:[lon-s,lat],ArrowRight:[lon+s,lat],ArrowUp:[lon,lat+s],ArrowDown:[lon,lat-s],'+':[lon,lat,zoom*1.3],'-':[lon,lat,zoom/1.3],Home:[10,34,1]};
 if(options[e.key]){e.preventDefault();this.move(...options[e.key])}
 };
 }
 destroy(){this.dead=true;this.ro.disconnect();cancelAnimationFrame(this.frame);clearTimeout(this.rest);this.engine?.dispose()}
}
return Globe;
})();
