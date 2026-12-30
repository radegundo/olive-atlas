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
// The source splits rings at the antimeridian. Reject far-away rings
// before doing a ray crossing test on every pointer movement.
function indexRing(ring){
 let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity,area=0;
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [x,y]=ring[i],[px,py]=ring[j];
  left=min(x,left);right=max(x,right);bottom=min(y,bottom);top=max(y,top);
  area+=px*y-x*py;
 }
 return {ring,left,right,bottom,top,area:abs(area)/2}
}
function insideRing({ring,left,right,bottom,top},lon,lat){
 if(lon<left||lon>right||lat<bottom||lat>top)return false;
 let hit=false;
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const a=ring[j],b=ring[i];
  if((a[1]>lat)!==(b[1]>lat)&&lon<(b[0]-a[0])*(lat-a[1])/(b[1]-a[1])+a[0])hit=!hit
 }
 return hit
}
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
 this.host=host;this.geo=geo;
 this.areas=new Map(Object.entries(geo).map(([id,shape])=>{
  const rings=shape.rings.map(indexRing);
  return [id,{rings,area:rings.reduce((n,r)=>n+r.area,0)}]
 }));
 this.change=change;this.pos=initial||{lon:10,lat:34,zoom:1};this.points=[];this.hit=[];
 this.canvas=host.querySelector('.earth');this.layer=host.querySelector('.overlay');this.ctx=this.layer.getContext('2d');
 this.tip=host.querySelector('.mapTip');this.coords=host.querySelector('.coords');this.pointerPos=null;this.hoverId='';this.keyboardItems=[];this.keyboardIndex=-1;this.holdTimer=0;this.touchInspect=false;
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
 const zoom=this.host.querySelector('.zoom').getBoundingClientRect(),stage=this.layer.getBoundingClientRect();
 this.zoomBox={x:zoom.left-stage.left,y:zoom.top-stage.top,w:zoom.width,h:zoom.height};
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
 update(points,selected,mode){
 this.points=points;this.selected=selected;this.mode=mode||'heat';this.draw();
 if(this.pointerPos&&!this.pointers.size)this.refreshHover(true)
 }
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
 const heat=this.mode==='heat'||this.mode==='delta';
 if(heat){this.drawHeat();this.hit=this.heatLabels;return}
 const active=this.selected, geo=this.geo[active];
 if(geo&&this.mode!=='sites'){
  for(const ring of geo.rings){
   g.beginPath();let began=false,whole=true;
   for(const [lon,lat] of ring){const [x,y,z]=this.project(lat,lon);if(z>0){began?g.lineTo(x,y):g.moveTo(x,y);began=true}else{whole=false;began=false}}
   if(whole){g.closePath();g.fillStyle='rgba(207,252,117,.26)';g.fill()}
   g.lineWidth=1.3;g.strokeStyle='#fff2bd';g.stroke()
  }
 }
 const list=points.map(o=>{const [x,y,z]=this.project(o.lat,o.lon);return {...o,x,y,z}})
 .filter(o=>o.z>.025&&o.x>=0&&o.x<=w&&o.y>=0&&o.y<=h).sort((a,b)=>(a.id===active)-(b.id===active)||a.size-b.size);
 this.hit=[];const large=w>600;
 for(const o of list){
 const {x,y}=o,sel=o.id===active,r=(sel?7:2.8+o.size*3.4)*(large?1:.87);
 const col=sel?'#fff1ad':(o.color||'#efffee');
 g.save();g.strokeStyle='rgba(6,16,20,.78)';g.lineWidth=1.1;
 g.fillStyle=col;
 g.shadowBlur=sel?18:7;g.shadowColor=sel?'#f5dc82':'#031617';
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
 g.font=(sel?'600 ':'500 ')+(large?'13px':'11px')+' "IBM Plex Sans",sans-serif';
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
 g.save();g.strokeStyle=sel?'#fff3b9':'rgba(242,250,247,.7)';g.lineWidth=sel?1.3:.85;
 g.shadowColor='#080a09';g.shadowBlur=3;
 g.beginPath();g.moveTo(o.x,o.y);g.lineTo(tx-b.sx*12,ty);g.lineTo(tx,ty);g.stroke();
 g.beginPath();g.roundRect(b.x,b.y,bw,bh,sel?6:4);g.fillStyle=sel?'#f5e794':'rgba(9,18,22,.86)';g.fill();
 g.shadowBlur=0;g.fillStyle=sel?'#111b13':'#f1f5f2';g.textAlign='center';g.textBaseline='middle';g.fillText(o.name,b.x+bw/2,ty);g.restore()
 }
 }
 // Only the camera or viewport changes the projected geometry. A stationary
 // pointer and the year player can reuse the same paths while values change.
 countryPaths(){
  const {width:w,height:h,R,pos}=this;
  const key=[w,h,R,pos.lon,pos.lat].join('/');
  if(this.projected?.key===key)return this.projected.paths;
  const paths=new Map(),cx=w/2,cy=h/2;
  const project=([lon,lat])=>this.project(lat,lon);
  const horizon=(a,b,visible)=>{
   const d=wrap(b[0]-a[0]);
   let lo=0,hi=1;
   for(let i=0;i<18;i++){
    const t=(lo+hi)/2;
    const point=this.project(a[1]+(b[1]-a[1])*t,a[0]+d*t);
    if((point[2]>=0)===visible)lo=t;else hi=t;
   }
   const t=(lo+hi)/2;
   return this.project(a[1]+(b[1]-a[1])*t,a[0]+d*t);
  };
  for(const [id,shape] of Object.entries(this.geo)){
   const path=new Path2D();
   let visible=false;
   for(const ring of shape.rings){
    if(ring.length<3)continue;
    const pts=ring.map(project);
    if(pts.every(p=>p[2]<0))continue;
    visible=true;
    const start=pts.findIndex(p=>p[2]<0);
    if(start===-1){
     path.moveTo(pts[0][0],pts[0][1]);
     for(let i=1;i<pts.length;i++)path.lineTo(pts[i][0],pts[i][1]);
     path.closePath();
     continue;
    }
    // Trace only the visible side of each ring. At the limb close each
    // visible section along the short arc rather than across the Earth.
    let entry;
    for(let n=0;n<pts.length;n++){
     const i=(start+n)%pts.length,j=(i+1)%pts.length;
     const a=pts[i],b=pts[j];
     if(a[2]<0&&b[2]>=0){
      const [x,y]=horizon(ring[i],ring[j],false);
      entry=atan2(y-cy,x-cx);
      path.moveTo(x,y);
     }
     if(b[2]>=0)path.lineTo(b[0],b[1]);
     else if(a[2]>=0){
      const [x,y]=horizon(ring[i],ring[j],true);
      path.lineTo(x,y);
      const exit=atan2(y-cy,x-cx);
      const turn=atan2(sin(entry-exit),cos(entry-exit));
      path.arc(cx,cy,R,exit,exit+turn,turn<0);
      path.closePath();
     }
    }
   }
   if(visible)paths.set(id,path);
  }
  this.projected={key,paths};
  return paths;
 }
 drawHeat(){
  const g=this.ctx,paths=this.countryPaths();
  const visible=this.points.filter(o=>paths.has(o.id));
  const measured=visible.filter(o=>o.color);
  g.save();
  g.globalAlpha=.78;
  for(const o of measured){g.fillStyle=o.color;g.fill(paths.get(o.id))}
  g.globalAlpha=1;
  g.lineWidth=.68;
  for(const o of visible){
   g.strokeStyle=o.color?'rgba(5,15,18,.72)':'rgba(224,238,232,.28)';
   g.stroke(paths.get(o.id));
  }
  const highlight=paths.get(this.hoverId||this.selected);
  if(highlight){g.lineWidth=1.7;g.strokeStyle='#fff2ab';g.stroke(highlight)}
  g.restore();
  this.heatHit=visible;
  this.keyboardItems=measured.filter(o=>{
   const [x,y,z]=this.project(o.lat,o.lon);
   return z>0&&x>0&&y>0&&x<this.width&&y<this.height;
  }).sort((a,b)=>b.size-a.size);
  this.drawHeatLabels(measured);
 }
 drawHeatLabels(items){
 const g=this.ctx,w=this.width,h=this.height,large=w>760,limit=large?6:3;
 const selected=this.selected;
 const candidates=items.slice().sort((a,b)=>(b.id===selected)-(a.id===selected)||b.size-a.size);
 this.heatLabels=[];const boxes=[],leaders=[];
 const anchors=candidates.map(o=>{const p=this.project(o.lat,o.lon);return {x:p[0],y:p[1],z:p[2],id:o.id}});
 const reserve=[this.zoomBox,{x:0,y:h-93,w:Math.min(w,367),h:93}];
 const gap=(a,b,pad=7)=>a.x<b.x+b.w+pad&&a.x+a.w>b.x-pad&&a.y<b.y+b.h+pad&&a.y+a.h>b.y-pad;
 const orient=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
 const crosses=(a,b,c,d)=>orient(a,b,c)*orient(a,b,d)<0&&orient(c,d,a)*orient(c,d,b)<0;
 const inside=(p,r)=>p.x>r.x+.5&&p.x<r.x+r.w-.5&&p.y>r.y+.5&&p.y<r.y+r.h-.5;
 const cutsBox=(a,b,r)=>inside(a,r)||inside(b,r)
  ||crosses(a,b,{x:r.x,y:r.y},{x:r.x+r.w,y:r.y})
  ||crosses(a,b,{x:r.x+r.w,y:r.y},{x:r.x+r.w,y:r.y+r.h})
  ||crosses(a,b,{x:r.x+r.w,y:r.y+r.h},{x:r.x,y:r.y+r.h})
  ||crosses(a,b,{x:r.x,y:r.y+r.h},{x:r.x,y:r.y});
 for(const o of candidates){
  if(boxes.length>=limit)break;
  const a=anchors.find(q=>q.id===o.id);
  if(a.z<(o.id===selected ? .13 : .2)||a.x<22||a.x>w-22||a.y<25||a.y>h-70)continue;
  const phone=!large;
  g.font=(phone?'500 10px':'500 12px')+' "IBM Plex Sans",sans-serif';
  let name=o.name||o.id;while(name.length>15&&g.measureText(name).width>86)name=name.slice(0,-2)+'…';
  g.font=(phone?'650 12px':'650 14px')+' "IBM Plex Sans",sans-serif';
  let value=o.short||o.value||'No data';
  while(value.length>14&&g.measureText(value).width>(phone?69:88))value=value.slice(0,-2)+'…';
  const bw=clamp(Math.ceil(Math.max(g.measureText(name).width,g.measureText(value).width)+19),phone?60:78,phone?96:116);
  const bh=phone?37:43,side=phone?28:54,vert=phone?53:70;
  const rings=phone?[1,1.18,1.35,1.55]:[1,1.12,1.25,1.42];
  const minLeader=phone?20:42;
  const opts=[];
  for(const [sx,sy] of [[1,0],[-1,0],[1,.41],[-1,.41],[1,-.41],[-1,-.41],[0,1],[0,-1],[1,-.65],[-1,-.65],[1,.65],[-1,.65],[1,-1.2],[-1,-1.2],[1,1.2],[-1,1.2],[0,1.7],[0,-1.7],[1,-1.7],[-1,1.7]]){
   for(const ring of rings)opts.push([sx,sy,ring])
  }
  let box=null,leader=null;
  for(const [sx,sy,ring] of opts){
   const x=sx<0?a.x-side*ring-bw:sx===0?a.x-bw/2:a.x+side*ring;
   const y=a.y+sy*vert*ring-bh/2;
   const b={x,y,w:bw,h:bh};
   if(x<8||x+bw>w-8||y<78||y+bh>h-80)continue;
   if(reserve.some(r=>gap(b,r,5))||boxes.some(r=>gap(b,r,7)))continue;
   if(anchors.some(t=>t.id!==a.id&&t.z>.16&&t.x>x-4&&t.x<x+bw+4&&t.y>y-4&&t.y<y+bh+4))continue;
   const dx=Math.max(x-a.x,0,a.x-(x+bw)),dy=Math.max(y-a.y,0,a.y-(y+bh));
   const length=hypot(dx,dy);
   if(length<minLeader||length>(phone?88:128))continue;
   const horizontal=dx>0&&(dx>=dy||dy===0);
   const end=horizontal?
    {x:a.x<x?x:x+bw,y:clamp(a.y,y+8,y+bh-8)}:
    {x:clamp(a.x,x+8,x+bw-8),y:a.y<y?y:y+bh};
   const origin={x:a.x,y:a.y};
   if(leaders.some(l=>crosses(origin,end,l.a,l.b)||cutsBox(origin,end,l.r)||cutsBox(l.a,l.b,b)))continue;
   if(anchors.some(t=>t.id!==a.id&&t.z>.16&&cutsBox(origin,end,{x:t.x-3,y:t.y-3,w:6,h:6})))continue;
   box=b;leader={a:origin,b:end,r:b};break
  }
  if(!box)continue;
  boxes.push(box);leaders.push(leader);this.heatLabels.push({...box,o});
  g.save();g.lineWidth=.85;g.strokeStyle='rgba(232,246,236,.58)';
  g.beginPath();g.moveTo(a.x,a.y);g.lineTo(leader.b.x,leader.b.y);g.stroke();
  g.beginPath();g.arc(a.x,a.y,1.8,0,2*PI);g.fillStyle='#f7fbf5';g.fill();g.lineWidth=.9;g.strokeStyle='#091113';g.stroke();
  g.fillStyle='rgba(9,17,20,.94)';g.beginPath();g.roundRect(box.x,box.y,box.w,box.h,6);g.fill();
  g.lineWidth=.7;g.strokeStyle='rgba(226,239,231,.24)';g.stroke();
  g.fillStyle=o.color||'#e3e9e2';g.fillRect(box.x,box.y+5,3,box.h-10);
  g.textAlign='left';g.textBaseline='top';
  g.font=(phone?'500 10px':'500 12px')+' "IBM Plex Sans",sans-serif';g.fillStyle='#c2cece';
  g.fillText(name,box.x+9,box.y+(phone?3:4),bw-14);
  g.font=(phone?'650 12px':'650 14px')+' "IBM Plex Sans",sans-serif';g.fillStyle='#f0f5ef';
  g.fillText(value,box.x+9,box.y+(phone?19:22),bw-14);
  g.restore()
 }
 }
 countryAt(x,y){
  const ll=this.inverse(x,y);if(!ll)return;
  const candidates=this.mode==='harvest'?this.points:(this.heatHit||[]);
  let smallest=Infinity,match;
  for(const item of candidates){
   const shape=this.areas.get(item.id);
   if(shape&&shape.area<smallest&&shape.rings.some(r=>insideRing(r,ll[1],ll[0]))){
    smallest=shape.area;match=item;
   }
  }
  return match
 }
 showHover(o,x,y,force=false){
  if(!o){this.clearHover();return}
  const changed=this.hoverId!==o.id;this.hoverId=o.id;this.host.dataset.hover=o.id;
  this.keyboardIndex=this.keyboardItems.findIndex(q=>q.id===o.id);
  if(force||!this.tip.dataset.key||this.tip.dataset.key!==o.id){
   if(this.tooltip)this.tip.innerHTML=this.tooltip(o);else this.tip.textContent=(o.name||o.id)+' · '+(o.value||'');
   this.tip.dataset.key=o.id
  }
  this.tip.hidden=false;
  this.tip.style.left=clamp(x+12,7,this.width-this.tip.offsetWidth-5)+'px';
  this.tip.style.top=clamp(y-this.tip.offsetHeight-12,8,this.height-this.tip.offsetHeight-8)+'px';
  if(changed)this.draw()
 }
 clearHover(redraw=true){
  const changed=!!this.hoverId;this.tip.hidden=true;this.tip.dataset.key='';this.hoverId='';delete this.host.dataset.hover;this.keyboardIndex=-1;
  if(changed&&redraw)this.draw()
 }
 refreshHover(force=false){
  if(!this.pointerPos)return;
  const [x,y]=this.pointerPos,o=this.pick(x,y);
  this.showHover(o,x,y,force)
 }
 pick(x,y){
 const boxes=this.hit.filter(t=>t.w&&x>=t.x&&x<=t.x+t.w&&y>=t.y&&y<=t.y+t.h);
 const closest=this.hit.filter(t=>t.r&&hypot(t.x-x,t.y-y)<=t.r).sort((a,b)=>hypot(a.x-x,a.y-y)-hypot(b.x-x,b.y-y));
 return (boxes[0]||closest[0])?.o||(this.mode==='sites'?undefined:this.countryAt(x,y))
 }
 move(lon,lat,zoom=this.pos.zoom,animate=true){
 cancelAnimationFrame(this.frame);this.pointerPos=null;this.clearHover(false);
 const start=performance.now(),p=this.pos,d=wrap(lon-p.lon),dy=clamp(lat,-84,84)-p.lat,dz=clamp(zoom,.68,5.8)-p.zoom;
 const duration=animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches?min(930,350+abs(d)*3):0;
 const step=t=>{
 let k=duration?clamp((t-start)/duration,0,1):1,e=k*k*(3-2*k);
 this.pos={lon:wrap(p.lon+d*e),lat:p.lat+dy*e,zoom:p.zoom+dz*e};
 this.render(k<1);
 if(k<1)this.frame=requestAnimationFrame(step);else this.refreshHover()
 };step(start)
 }
 wire(){
 const el=this.layer,ptr=this.pointers;
 let drag=null,dist=0,touchId=null;
 const local=e=>{const r=el.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
 const distance=()=>{const [a,b]=[...ptr.values()];return hypot(a[0]-b[0],a[1]-b[1])};
 const paint=()=>{cancelAnimationFrame(this.frame);this.frame=requestAnimationFrame(()=>this.render(true))};
 el.onpointerdown=e=>{
 if(e.button!==0)return;this.pointerPos=null;this.clearHover();el.setPointerCapture(e.pointerId);cancelAnimationFrame(this.frame);
 const [x,y]=local(e);ptr.set(e.pointerId,[x,y]);
 if(ptr.size===1){
  drag={x,y,ox:x,oy:y,moved:false};el.classList.add('dragging');
  if(e.pointerType==='touch'&&(this.mode==='heat'||this.mode==='delta')){
   touchId=e.pointerId;this.touchInspect=false;
   this.holdTimer=setTimeout(()=>{if(ptr.has(touchId)&&!drag?.moved){
    this.touchInspect=true;const q=ptr.get(touchId);this.pointerPos=q.slice();this.showHover(this.pick(q[0],q[1]),q[0],q[1],true)
   }},460)
  }
 }
 else{drag.moved=true;dist=distance()}
 };
 el.onpointermove=e=>{
 const [x,y]=local(e);
 if(ptr.has(e.pointerId)&&drag){
  ptr.set(e.pointerId,[x,y]);
  if(this.touchInspect&&ptr.size===1){
   this.pointerPos=[x,y];this.showHover(this.pick(x,y),x,y);return
  }else if(ptr.size===2){clearTimeout(this.holdTimer);let v=distance();if(dist>1)this.pos.zoom=clamp(this.pos.zoom*v/dist,.68,5.8);dist=v}
  else if(ptr.size===1){
   if(hypot(x-drag.ox,y-drag.oy)>8){drag.moved=true;clearTimeout(this.holdTimer)}
   if(drag.moved){this.pos.lon=wrap(this.pos.lon-(x-drag.x)*65/this.R/max(.4,this.c));this.pos.lat=clamp(this.pos.lat+(y-drag.y)*65/this.R,-84,84)}
  }
  drag.x=x;drag.y=y;paint()
 }else if(!ptr.size&&e.pointerType!=='touch'){
  this.pointerPos=[x,y];
  const o=this.pick(x,y);
  el.style.cursor=o?'pointer':'grab';this.showHover(o,x,y)
 }
 };
 const end=e=>{
 if(!ptr.has(e.pointerId))return;
 clearTimeout(this.holdTimer);
 const inspected=this.touchInspect&&e.pointerId===touchId;
 if(inspected){this.touchInspect=false;this.pointerPos=null;this.clearHover(false)}
 if(!ptr.delete(e.pointerId))return;
 if(ptr.size){[drag.x,drag.y]=[...ptr.values()][0];return}
 el.classList.remove('dragging');cancelAnimationFrame(this.frame);this.render();
 if(e.type==='pointerup'&&!drag?.moved&&!inspected){
  const [x,y]=local(e),o=this.pick(x,y);
  if(o)this.change(o.id);
 }
 drag=null;touchId=null;if(!inspected)this.refreshHover()
 };
 el.onpointerup=end;el.onpointercancel=end;el.onlostpointercapture=end;
 el.addEventListener('contextmenu',e=>{if(this.touchInspect)e.preventDefault()});
 el.onblur=()=>{this.pointerPos=null;this.clearHover()};
 el.onpointerleave=()=>{if(!this.touchInspect){this.pointerPos=null;this.clearHover()}};
 el.addEventListener('wheel',e=>{
 if(e.ctrlKey||e.metaKey||matchMedia('(max-width:760px)').matches)return;
 e.preventDefault();this.pointerPos=null;this.clearHover();this.pos.zoom=clamp(this.pos.zoom*Math.exp(-clamp(e.deltaY,-160,160)*.0019),.68,5.8);
 this.tip.hidden=true;paint();clearTimeout(this.rest);this.rest=setTimeout(()=>this.render(),125)
 },{passive:false});
 el.onkeydown=e=>{
 if((this.mode==='heat'||this.mode==='delta')&&(e.key==='['||e.key===']')){
  e.preventDefault();if(!this.keyboardItems.length)return;
  if(this.keyboardIndex<0)this.keyboardIndex=e.key===']'?-1:0;
  this.keyboardIndex=(this.keyboardIndex+(e.key===']'?1:-1)+this.keyboardItems.length)%this.keyboardItems.length;
  const q=this.keyboardItems[this.keyboardIndex],p=this.project(q.lat,q.lon);
  this.pointerPos=[p[0],p[1]];this.showHover(q,p[0],p[1],true);return
 }
 if(e.key==='Escape'&&(this.hoverId||this.tip.dataset.key)){e.preventDefault();this.pointerPos=null;this.clearHover();return}
 if(e.key==='Enter'&&this.hoverId){e.preventDefault();this.change(this.hoverId);return}
 const {lon,lat,zoom}=this.pos,s=14/zoom;
 const options={ArrowLeft:[lon-s,lat],ArrowRight:[lon+s,lat],ArrowUp:[lon,lat+s],ArrowDown:[lon,lat-s],'+':[lon,lat,zoom*1.3],'-':[lon,lat,zoom/1.3],Home:[10,34,1]};
 if(options[e.key]){e.preventDefault();this.move(...options[e.key])}
 };
 }
 destroy(){this.dead=true;clearTimeout(this.holdTimer);this.ro.disconnect();cancelAnimationFrame(this.frame);clearTimeout(this.rest);this.engine?.dispose()}
}
return Globe;
})();
