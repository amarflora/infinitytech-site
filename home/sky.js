/* The sky behind the story: Toronto from the lake at blue hour, then streams of records, a phone,
   and the infinity loop at sunrise. Plain WebGL, no library.
   One set of points takes every shape; `stage` (0 to 5) follows the scroll.
   Without WebGL, with reduced motion or with data saver on, the page keeps its still pictures. */
{
const story=document.querySelector('#story'),canvas=document.querySelector('#lights')
const still=matchMedia('(prefers-reduced-motion:reduce)').matches||navigator.connection?.saveData
const gl=!still&&canvas.getContext('webgl',{alpha:false,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:/[?&]shot/.test(location.search)})
if(gl)start()

function start(){
const chapters=[...story.querySelectorAll('.ch')],someone=document.querySelector('#someone'),header=document.querySelector('#top')
const phone=document.querySelector('#phone'),flaps=[...document.querySelectorAll('.flaps b')],pause=document.querySelector('#pause')
const small=Math.min(screen.width,screen.height)<700
let count=small?17000:42000,N=count

/* ---------- the skyline, in tower heights, tower at x = 0 ---------- */
let s=7;const rnd=()=>(s=(s*16807)%2147483647)/2147483647
const front=[],back=[],shapes=[]
const quad=(l,x0,y0,x1,y1,x2,y2,x3,y3,c)=>shapes.push([l,x0,y0,x1,y1,x2,y2,x3,y3,c])
const box=(l,x,w,h,b=0)=>{(l?back:front).push([x,b,w,h-b]);quad(l,x,b,x+w,b,x+w,h,x,h)}
for(let x=-4.2;x<4.2;){const w=.07+rnd()*.1,d=Math.exp(-Math.pow((x-.75)/.75,2));box(1,x,w,.1+rnd()*.13+d*.2);x+=w*.93+rnd()*.03}
for(let x=-4.2;x<-.55;){const w=.06+rnd()*.08,d=Math.exp(-Math.pow((x+.95)/.5,2));box(0,x,w,.05+rnd()*.1+d*.17);x+=w+rnd()*.06}
for(const [x,w,h] of [[.12,.075,.25],[.2,.06,.33],[.27,.08,.29],[.36,.065,.37],[.435,.09,.34],[.535,.075,.43],[.62,.105,.56],[.735,.07,.4],[.81,.085,.5],[.9,.06,.36],[.965,.095,.45],[1.07,.075,.33],[1.155,.06,.4],[1.225,.08,.27],[1.32,.09,.31],[1.42,.07,.22],[1.5,.1,.26]])box(0,x,w,h)
box(0,.64,.065,.6);box(0,.83,.045,.545);box(0,.985,.055,.475)
for(let x=1.63;x<4.2;){const w=.07+rnd()*.1;box(0,x,w,.05+rnd()*.15*Math.exp(-(x-1.6)/1.6)+.03);x+=w+rnd()*.07}
/* the stadium dome */
for(let i=0;i<14;i++){const a=i/14*Math.PI,b=(i+1)/14*Math.PI,X=t=>-.3-.19*Math.cos(t),Y=t=>.05+.085*Math.sin(t);quad(0,X(a),0,X(b),0,X(b),Y(b),X(a),Y(a))}
/* the tower */
quad(0,-.028,0,.028,0,.0085,.6,-.0085,.6);quad(0,-.0085,.6,.0085,.6,.007,.8,-.007,.8)
quad(0,-.02,.605,.02,.605,.036,.63,-.036,.63);quad(0,-.036,.63,.036,.63,.03,.662,-.03,.662);quad(0,-.03,.662,.03,.662,.012,.685,-.012,.685)
quad(0,-.011,.79,.011,.79,.011,.812,-.011,.812);quad(0,-.0042,.81,.0042,.81,.0012,1,-.0012,1)

const lit=[]
for(const [list,l,p] of [[back,1,.26],[front,0,.44]])for(const [x,b,w,h] of list){
  const dx=.0118,dy=.0152,nx=Math.max(2,Math.floor((w-.008)/dx)),ny=Math.floor((h-.012)/dy),busy=p*(.55+rnd()*.9)
  for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)if(rnd()<busy)lit.push([x+(w-(nx-1)*dx)/2+i*dx,b+.012+j*dy,l,.35+rnd()*.65])
}
for(let i=0;i<150;i++){const y=rnd();lit.push([(rnd()-.5)*(y<.6?.05*(1-y*1.2):.012),y*.8,0,.9])}
for(let i=0;i<130;i++)lit.push([(rnd()-.5)*.07,.612+rnd()*.05,0,1.5])
for(let i=0;i<30;i++)lit.push([0,.82+i/30*.18,0,1.1])
for(let i=0;i<220;i++){const a=rnd()*Math.PI;lit.push([-.3-.18*Math.cos(a)*rnd(),.05+.08*Math.sin(a)*rnd(),0,.8])}
for(let i=0;i<420;i++)lit.push([(rnd()-.5)*8.4,.004+rnd()*.01,0,1.25])
for(let i=lit.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[lit[i],lit[j]]=[lit[j],lit[i]]}

/* city: x, y, kind (0 far window, 1 near window, 2 reflection, 3 star, 4 glint), brightness */
const seed=new Float32Array(N*4),city=new Float32Array(N*4)
for(let i=0,k=0,r=0;i<N;i++){
  const o=i*4;for(let j=0;j<4;j++)seed[o+j]=rnd()
  const f=i/N;let c
  const t=(i*.61803)%1
  if(t<.36&&k<lit.length){const w=lit[k++];c=[w[0],w[1],w[2]?0:1,w[3]]}
  else if(t<.84){const w=lit[r++%lit.length];c=[w[0],w[1],2,w[3]*(.5+rnd()*.6)]}
  else if(t<.875)c=[(rnd()-.5)*7,.25+Math.pow(rnd(),.7)*2.2,3,.15+rnd()*rnd()*.7]
  else c=[(rnd()-.5)*7,rnd(),4,rnd()]
  city.set(c,o)
}

const noise=`float h1(float n){return fract(sin(n)*43758.5453);}`
const compile=(vs,fs)=>{const p=gl.createProgram();for(const [t,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const sh=gl.createShader(t);gl.shaderSource(sh,'precision highp float;'+src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));gl.attachShader(p,sh)}
  gl.linkProgram(p);const u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const a=gl.getActiveUniform(p,i);u[a.name]=gl.getUniformLocation(p,a.name)}return{p,u}}

/* sky, sun and water */
const SKY=compile(`attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}`,`
varying vec2 v;uniform vec3 uTop,uMid,uHor,uSun;uniform vec4 uP;uniform vec2 uSunAt;uniform float uT,uWater;${noise}
void main(){
  float A=uP.x,hz=uP.y,glow=uP.z;
  float up=(v.y-hz)/(1.-hz);
  vec3 c=up>0.?mix(mix(uHor,uMid,smoothstep(0.,.42,up)),uTop,smoothstep(.3,1.05,up)):mix(uHor,uMid,smoothstep(0.,.9,-up)*uP.w);
  vec2 d=(v-uSunAt)*vec2(A,1.);
  float r=length(d*vec2(.62,1.25));
  c=mix(c,uSun,glow*exp(-r*r*2.6)*.8);
  c=mix(c,vec3(1.,.965,.87),glow*glow*exp(-r*r*9.)*.9);
  if(v.y<hz&&uWater>0.){
    float k=(hz-v.y)/(1.+hz);
    vec3 w=mix(mix(uHor,uMid,.55),uTop*.62,smoothstep(0.,.75,k));
    float rip=sin(v.y*190./(k+.25)+sin(v.x*A*7.+uT*.5)*2.+uT*1.1);
    w+=(.018+.05*glow*exp(-abs(d.x)*2.2))*rip*uSun*(1.-k);
    w=mix(w,uSun,.32*glow*exp(-abs(d.x)*3.)*(1.-k));
    c=mix(c,w,uWater);
  }
  c+=(h1(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))-.5)/170.;
  gl_FragColor=vec4(c,1.);
}`)

/* dark shapes of the buildings */
const WALL=compile(`attribute vec3 p;uniform vec4 uC;uniform vec3 uZ;varying vec2 v;
void main(){v=p.yz;vec2 q=vec2(uC.x+(p.x*(p.z>.5?.94:1.))*uC.z,uC.y+p.y*uC.w);q=uZ.xy+(q-uZ.xy)*uZ.z;gl_Position=vec4(q,0.,1.);}`,`
varying vec2 v;uniform float uA;uniform vec3 uNear,uFar;
void main(){vec3 c=v.y>.5?uFar:mix(uNear*1.35,uNear,smoothstep(0.,.35,v.x));gl_FragColor=vec4(c*uA,uA);}`)

/* the points */
const DOTS=compile(`attribute vec4 a,b;uniform float uT,uS,uA,uPx,uDay,uNarrow;uniform vec4 uC,uPhone;uniform vec3 uZ,uLight;uniform vec2 uTurn,uLoop;uniform float uR;
varying vec4 vC;varying float vFlat;${noise}
const float PI=3.14159265;
vec4 shape(int n,out vec3 col){
  float lane=floor(a.y*28.)/27.;vec4 o=vec4(0.);col=vec3(.86,.92,1.);
  if(n==0){
    float tw=.78+.22*sin(uT*(.6+a.x*1.6)+a.y*40.);
    vec2 q;float al=b.w,sz=1.55;
    if(b.z<1.5){q=vec2(uC.x+b.x*(b.z<.5?.94:1.)*uC.z,uC.y+b.y*uC.w);al*=b.z<.5?.5:1.;sz=b.z<.5?1.35:2.;col=mix(vec3(1.,.83,.55),vec3(.86,.92,1.),step(.58,a.z));}
    else if(b.z<2.5){float dp=b.y*.62;float sh=sin(b.y*70.+uT*1.3+a.x*5.)*.012+sin(b.y*23.-uT*.8)*.008;
      q=vec2(uC.x+(b.x+(a.w-.5)*.012+sh*(.4+dp*3.))*uC.z,uC.y-(.012+dp+(a.z-.5)*.03)*uC.w);al*=.62*exp(-dp*2.6);sz=2.6;vFlat=3.2;col=mix(vec3(1.,.82,.56),vec3(.8,.89,1.),step(.58,a.z));}
    else if(b.z<3.5){q=vec2(b.x/uA,uC.y+b.y);al*=.7;sz=1.4;}
    else{float k=b.y*b.y;q=vec2(b.x/uA,uC.y-.02-k*(1.+uC.y));al=.2*pow(max(0.,sin(uT*(.5+a.x)+a.y*50.)),3.);sz=2.2+k*3.;vFlat=4.;}
    q=uZ.xy+(q-uZ.xy)*uZ.z;
    return vec4(q,sz*mix(1.,uZ.z,.45),al*tw);
  }
  if(n==1){
    float big=step(.9945,a.z);
    float dp=.35+a.w;
    o.x=(fract(a.x+uT*.0035*dp)-.5)*2.5;o.y=(fract(a.y+uT*.0025*dp)-.5)*2.5;
    o.z=big>.5?mix(18.,92.,h1(a.w*91.)):1.+a.w*a.w*2.2;
    o.w=big>.5?.05+.1*a.x:step(.45,h1(a.w*17.))*(.03+.5*pow(a.w,6.));
    col=mix(vec3(1.,.9,.76),vec3(.78,.87,1.),step(.4,h1(a.y*33.)));
    return o;
  }
  if(n==2){
    float x=fract(a.x+uT*.022*(.75+.5*h1(floor(a.y*28.)+3.)))*2.6-1.3;
    float k=smoothstep(-.7,.1,x+(h1(lane*51.+1.)-.5)*.42);
    float mid=mix(-.42,-.31,uNarrow),wide=mix(.52,.46,uNarrow);
    float mess=mid+(a.w-.5)*1.25*wide+.09*sin(x*5.+a.z*30.+uT*.5)+.05*sin(x*13.-a.w*20.);
    float tidy=mid+(lane-.5)*wide*mix(1.,.72,smoothstep(.1,1.2,x));
    o.y=mix(mess,tidy,k);o.x=x;
    float out_=step(a.z,.13)*smoothstep(-.35,.1,x);
    o.y-=out_*(.25+.9*(x+.35)*(x+.35))*.7;
    float pulse=pow(.5+.5*sin(x*7.-uT*1.4+lane*9.),6.);
    o.z=mix(1.3+1.8*a.w*a.w,1.75+pulse*1.1,k);
    o.w=mix(.6,.62+.38*pulse,k)*(1.-out_*smoothstep(-.1,.45,x));
    col=mix(mix(vec3(1.,.72,.62),vec3(.7,.82,1.),step(.34,a.z)),vec3(.88,.95,1.),k);
    return o;
  }
  if(n==3){
    vec2 hf=uPhone.zw*(1.02+.02*a.y);
    if(a.z<.4){
      float r=hf.x*.3,per=a.x*4.;vec2 e;float rx=r,ry=r*uA;
      if(per<1.)e=vec2(-hf.x,mix(-hf.y+ry,hf.y-ry,per));else if(per<2.)e=vec2(hf.x,mix(-hf.y+ry,hf.y-ry,per-1.));
      else if(per<2.4)e=vec2(mix(-hf.x+rx,hf.x-rx,(per-2.)/.4),hf.y);else if(per<2.8)e=vec2(mix(-hf.x+rx,hf.x-rx,(per-2.4)/.4),-hf.y);
      else{float q=(per-2.8)/1.2*4.,c=floor(q),t=fract(q)*PI*.5+c*PI*.5;vec2 cc=vec2(c<.5||c>2.5?1.:-1.,c<1.5?1.:-1.);e=cc*(hf-vec2(rx,ry))+vec2(cos(t)*rx,sin(t)*ry);}
      float puff=pow(a.w,3.)*.09;e+=normalize(e*vec2(uA,1.))*vec2(1./uA,1.)*puff*(1.+.3*sin(uT+a.x*30.));
      o=vec4(uPhone.xy+e,1.3+a.y,.62*(1.-a.w*.85));
    }else{
      float t=a.x*2.*PI+uT*(.02+.03*a.w),rr=.25+2.3*a.w;
      o=vec4(uPhone.x+cos(t)*rr*uPhone.w*1.05/uA*1.1,uPhone.y+sin(t)*rr*uPhone.w*1.05,1.+1.7*a.y*a.y,.5*(1.-a.w)*(.35+.65*a.y));
    }
    return o;
  }
  float u=a.x*2.*PI+uT*.03,q=(lane-.5)*2.;
  float den=1.+sin(u)*sin(u);
  vec3 c=vec3(1.3*cos(u)/den,1.42*sin(u)*cos(u)/den,.3*sin(u));
  float u2=u+.02,den2=1.+sin(u2)*sin(u2);
  vec3 c2=vec3(1.3*cos(u2)/den2,1.42*sin(u2)*cos(u2)/den2,.3*sin(u2));
  vec3 tg=normalize(c2-c),nn=normalize(vec3(-tg.y,tg.x,0.)),bb=cross(tg,nn);
  float ph=u+.9;c+=(nn*cos(ph)+bb*sin(ph))*q*.235;
  if(a.z>.93)c+=(vec3(h1(a.x*77.),h1(a.y*55.),h1(a.w*31.))-.5)*1.1*a.w;
  float cy=cos(uTurn.x),sy=sin(uTurn.x),cx=cos(uTurn.y),sx=sin(uTurn.y);
  c=vec3(c.x*cy+c.z*sy,c.y,-c.x*sy+c.z*cy);c=vec3(c.x,c.y*cx-c.z*sx,c.y*sx+c.z*cx);
  c.xy=vec2(c.x*.94-c.y*.34,c.x*.34+c.y*.94);
  float per=1./(1.-c.z*.3);
  float near=smoothstep(-.7,.7,c.z);
  col=mix(vec3(.24,.46,.95),vec3(.04,.14,.6),near);
  return vec4(uLoop+c.xy*per*uR*vec2(1./uA,1.),mix(1.5,2.7,near)*per,mix(.5,.95,near));
}
void main(){
  vFlat=1.;
  float f=clamp(uS,0.,4.),i=min(floor(f),3.),t=f-i;
  float d=a.w*.38;t=smoothstep(d,d+.62,t);
  vec3 c0,c1;vec4 p0,p1;
  if(i<.5){p0=shape(0,c0);float fl=vFlat;vFlat=1.;p1=shape(1,c1);vFlat=mix(fl,1.,t);}
  else if(i<1.5){p0=shape(1,c0);p1=shape(2,c1);}
  else if(i<2.5){p0=shape(2,c0);p1=shape(3,c1);}
  else{p0=shape(3,c0);p1=shape(4,c1);}
  vec4 p=mix(p0,p1,t);vec3 col=mix(c0,c1,t);
  float sw=sin(PI*t);
  p.xy+=sw*vec2(sin(a.z*40.+p.y*3.),cos(a.x*40.+p.x*3.))*vec2(.13/uA,.13);
  float ld=length((p.xy-uLight.xy)*vec2(uA,1.));
  col=mix(col,vec3(1.,.72,.3),uLight.z*exp(-ld*ld*22.));
  float al=p.w*(1.-smoothstep(4.15,4.85,uS));
  vC=vec4(col,al);
  gl_PointSize=max(1.,p.z*uPx);
  gl_Position=vec4(p.xy,0.,1.);
}`,`
varying vec4 vC;varying float vFlat;uniform float uDay;
void main(){vec2 q=(gl_PointCoord-.5)*2.;q.y*=vFlat;float r=dot(q,q);float m=1.-smoothstep(.25,1.,r);float al=vC.w*m;if(al<.004)discard;gl_FragColor=vec4(vC.rgb*al,al*mix(.12,1.,uDay));}`)

const buf=(d)=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,d,gl.STATIC_DRAW);return b}
const bQuad=buf(new Float32Array([-1,-1,3,-1,-1,3])),bSeed=buf(seed),bCity=buf(city)
const tris=[];for(const l of [1,0])for(const [k,x0,y0,x1,y1,x2,y2,x3,y3] of shapes)if(k===l)tris.push(x0,y0,l,x1,y1,l,x2,y2,l,x0,y0,l,x2,y2,l,x3,y3,l)
const bWall=buf(new Float32Array(tris))
const bind=(P,name,b,n)=>{const i=gl.getAttribLocation(P.p,name);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,0,0)}

/* ---------- colours by stage ---------- */
const hex=h=>[1,3,5].map(i=>parseInt(h.substr(i,2),16)/255)
const KEYS=[ // top, middle, horizon, sun, glow, water, day
 ['#0d2272','#2a56c2','#86a6ee','#ffb27a',.62,1,0],
 ['#0e2678','#1d439f','#3463c8','#ffb27a',.1,.25,0],
 ['#11307f','#1c47ab','#2a5ac6','#7fb0ff',.12,0,0],
 ['#1a43a6','#2a59c4','#e2a49b','#ffc089',.45,0,0],
 ['#8fb8ff','#d6e4ff','#ffe2c2','#ffc266',1,0,1],
 ['#ffffff','#ffffff','#ffffff','#ffffff',0,0,1]].map(k=>k.map(v=>typeof v==='string'?hex(v):v))
const lerp=(a,b,t)=>a+(b-a)*t,ease=t=>t*t*(3-2*t),clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v))
const key=(st,n)=>{const i=Math.min(4,Math.floor(st)),t=ease(st-i),a=KEYS[i][n],b=KEYS[i+1][n];return typeof a==='number'?lerp(a,b,t):a.map((v,j)=>lerp(v,b[j],t))}

/* ---------- size, scroll, pointer ---------- */
let W,H,A,dpr,tops=[],end=0,quality=1,roof=1,rest0=0,leave=[1,1,1,1,1]
const copies=chapters.map(c=>c.querySelector('.copy'))
const words=[...chapters[0].querySelectorAll('h1,p,.actions')]
function size(){
  const r=canvas.getBoundingClientRect();W=r.width;H=r.height;A=W/H
  dpr=Math.min(devicePixelRatio||1,small?2:1.75)*quality
  canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);gl.viewport(0,0,canvas.width,canvas.height)
  const top=story.getBoundingClientRect().top+scrollY
  /* the tower's tip stays below any words it stands behind */
  const cr=chapters[0].getBoundingClientRect().top,hz=A<1?-.4:-.5,tx=(A<.75?.56:lerp(.56,.6,clamp((A-1)/.6)))*W
  let low=0;for(const w of words){const b=w.getBoundingClientRect(),right=w.matches('.actions')?w.lastElementChild.getBoundingClientRect().right:b.right;if(right>tx-24)low=Math.max(low,b.bottom-cr)}
  roof=Math.max(.42,(1-(low+22)/H*2)-hz)
  rest0=copies[0].getBoundingClientRect().top-cr
  leave=copies.map((c,i)=>Math.max(64,c.querySelector('h1,h2').getBoundingClientRect().top-c.getBoundingClientRect().top+(i?0:rest0)-52))
  tops=chapters.map(c=>c.getBoundingClientRect().top+scrollY-top);end=story.offsetHeight
}
function wanted(){
  const y=scrollY,v=innerHeight
  let st=0
  for(let i=1;i<tops.length;i++)st+=clamp((y-(tops[i]-v*.8))/(v*.72))
  return st+clamp((y-(end-v*1.12))/(v*.5))
}
let mx=0,my=0,px=0,py=0,yaw=0,spin=0,drag=null
addEventListener('pointermove',e=>{mx=e.clientX/innerWidth*2-1;my=e.clientY/innerHeight*2-1;if(drag!==null){spin+=(e.clientX-drag)*.006;drag=e.clientX}},{passive:true})
chapters[4].addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&!e.target.closest('a,button,h2,p'))drag=e.clientX})
addEventListener('pointerup',()=>drag=null);addEventListener('blur',()=>drag=null)

/* ---------- the amber light: one person, from headline to headline ---------- */
const stops=[chapters[0].querySelector('.stop'),document.querySelector('.gate .lamp'),null,document.querySelector('.note .lamp'),chapters[4].querySelector('.stop')]
function place(i,sky,t){
  if(i===2){const n=A<1;const k=(Math.sin(t*.22)*.5+.5);const x=lerp(n?.3:.56,n?.86:.9,k);return[x*W,H*(n?.655:.71),n?.62:.85]}
  const r=stops[i].getBoundingClientRect()
  if(i===0||i===4){const fs=parseFloat(getComputedStyle(stops[i]).fontSize);return[r.left-sky.left+r.width*.5,r.top-sky.top+r.height*.5+fs*(i?.262:.275),fs*.165/19.8]}
  return[r.left-sky.left+r.width/2,r.top-sky.top+r.height/2,r.width/19.8]
}

/* ---------- the flaps ---------- */
const first=flaps.map(f=>f.textContent);let turned=false,timers=[]
function gate(on){
  if(on===turned)return;turned=on;timers.forEach(clearTimeout);timers=[]
  flaps.forEach((f,i)=>{timers.push(setTimeout(()=>{f.classList.remove('turn');void f.offsetWidth;f.classList.add('turn');timers.push(setTimeout(()=>f.textContent=on?f.dataset.to:first[i],210))},on?i*170:0))})
  timers.push(setTimeout(()=>f0.classList.toggle('new',on),on?560:0))
}
const f0=document.querySelector('.flaps')

/* ---------- frame ---------- */
let stage=0,time=0,last=0,running=false,paused=false,slow=0,frames=0
function draw(dt){
  const sky=canvas.getBoundingClientRect()
  px+=(mx-px)*Math.min(1,dt*3);py+=(my-py)*Math.min(1,dt*3);yaw+=(spin-yaw)*Math.min(1,dt*7)
  const narrow=A<1?1:0
  const hz=narrow?-.4:-.5
  const scale=Math.min(narrow?.7:.86,roof)
  const cx=A<.75?.12:lerp(.12,.2,clamp((A-1)/.6))
  const C=[cx-px*.012,hz,scale/A,scale]
  const dive=clamp(stage),zoom=1+Math.pow(dive,1.8)*4.5
  const Z=[C[0]+.67*C[2],hz+.36*scale,zoom]
  const sunX=lerp(C[0]+.8*C[2],narrow?0:.42,clamp(stage-2.6))
  const hzNow=lerp(lerp(hz,Z[1]+(hz-Z[1])*zoom,ease(dive)),lerp(narrow?-.95:-.98,narrow?-.35:-.55,clamp(stage-3)),clamp(stage-2))
  const horizon=clamp(hzNow,-1.6,1)
  gl.disable(gl.BLEND)
  gl.useProgram(SKY.p);bind(SKY,'p',bQuad,2)
  gl.uniform3fv(SKY.u.uTop,key(stage,0));gl.uniform3fv(SKY.u.uMid,key(stage,1));gl.uniform3fv(SKY.u.uHor,key(stage,2));gl.uniform3fv(SKY.u.uSun,key(stage,3))
  gl.uniform4f(SKY.u.uP,A,Math.max(horizon,-1.2),key(stage,4),1-ease(clamp(stage-2)));gl.uniform2f(SKY.u.uSunAt,sunX,Math.max(horizon,-1.1)+lerp(.0,.12,clamp(stage-3)))
  gl.uniform1f(SKY.u.uT,time);gl.uniform1f(SKY.u.uWater,horizon>-1?key(stage,5):0)
  gl.drawArrays(gl.TRIANGLES,0,3)
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
  const wall=1-ease(clamp((stage-.25)/.5))
  if(wall>0){
    gl.useProgram(WALL.p);bind(WALL,'p',bWall,3)
    gl.uniform4fv(WALL.u.uC,C);gl.uniform3fv(WALL.u.uZ,Z);gl.uniform1f(WALL.u.uA,wall)
    gl.uniform3f(WALL.u.uNear,.045,.115,.37);gl.uniform3f(WALL.u.uFar,.135,.27,.66)
    gl.drawArrays(gl.TRIANGLES,0,tris.length/3)
  }
  /* light */
  const i=Math.min(3,Math.floor(stage)),t=ease(clamp(stage-i)),from=place(i,sky,time),to=place(i+1,sky,time)
  let lx=lerp(from[0],to[0],t),ly=lerp(from[1],to[1],t)-Math.sin(Math.PI*t)*H*(i===0?-.1:.09),ls=lerp(from[2],to[2],t)+Math.sin(Math.PI*t)*.35
  if(stage>.02&&stage<3.98)ly=clamp(ly,H*.12,H*.9)
  const fade=1-clamp((stage-4.35)/.4),beat=1+.04*Math.sin(time*1.8)
  someone.style.transform=`translate(${lx.toFixed(1)}px,${ly.toFixed(1)}px) scale(${(ls*beat).toFixed(3)})`
  someone.style.opacity=stage>=3.98?1:1
  const pr=phone.getBoundingClientRect()
  gl.useProgram(DOTS.p);bind(DOTS,'a',bSeed,4);bind(DOTS,'b',bCity,4)
  const u=DOTS.u
  gl.uniform1f(u.uT,time);gl.uniform1f(u.uS,stage);gl.uniform1f(u.uA,A);gl.uniform1f(u.uPx,dpr*clamp(H/860,.8,1.35));gl.uniform1f(u.uDay,key(stage,6));gl.uniform1f(u.uNarrow,narrow)
  gl.uniform4fv(u.uC,C);gl.uniform3fv(u.uZ,Z)
  gl.uniform3f(u.uLight,lx/W*2-1,1-ly/H*2,(stage>.5?clamp((stage-.5)*2):0)*(1-clamp(stage-3.4)))
  gl.uniform4f(u.uPhone,(pr.left-sky.left+pr.width/2)/W*2-1,1-(pr.top-sky.top+pr.height/2)/H*2,pr.width/W,pr.height/H)
  gl.uniform2f(u.uTurn,Math.sin(time*.12)*.3+px*.28+yaw,-.18+Math.sin(time*.09)*.08+py*.14)
  gl.uniform2f(u.uLoop,narrow?0:.51,narrow?-.26:.03);gl.uniform1f(u.uR,narrow?Math.min(.57*A,.4):Math.min(.6,.295*A))
  gl.drawArrays(gl.POINTS,0,count)
  /* words fade as they leave, so they never run under the menu */
  copies.forEach((c,i)=>{const up=(i?0:rest0)-c.getBoundingClientRect().top;c.style.opacity=(1-clamp(up/leave[i])).toFixed(3)})
  phone.classList.toggle('in',stage>2.55&&stage<3.55)
  gate(stage>.9&&stage<2)
  const past=scrollY>story.offsetTop+end-90
  header.classList.toggle('solid',past);header.classList.toggle('day',past||stage>3.55)
}
function frame(now){
  if(!running)return
  requestAnimationFrame(frame)
  const dt=Math.min(.05,(now-last)/1000||.016);last=now
  if(!paused)time+=dt
  const w=wanted();stage+=(w-stage)*(1-Math.exp(-dt*(paused?30:7)));if(Math.abs(w-stage)<.0005)stage=w
  draw(dt)
  /* drop to fewer points, then fewer pixels, if the device can't keep up */
  if(document.hasFocus()&&++frames>30){slow=slow*.96+dt*.04*1000;if(frames>120&&slow>24&&quality>.6){quality-=.2;count=Math.round(count*.75);frames=0;slow=0;size()}}
}
function run(on){if(on===running)return;running=on;if(on){last=performance.now();requestAnimationFrame(frame)}}
story.classList.add('live');pause.hidden=false;size()
/* a page opened part way down starts there instead of playing through */
stage=wanted();draw(.016)
addEventListener('resize',()=>{size();draw(0)});document.fonts?.ready.then(()=>{size();draw(0)});addEventListener('load',()=>{size();draw(0)})
new IntersectionObserver(([e])=>{run(e.isIntersecting);if(!e.isIntersecting)header.classList.add('solid','day')}).observe(story)
pause.onclick=()=>{paused=!paused;pause.setAttribute('aria-label',paused?'Play motion':'Pause motion');pause.querySelector('path').setAttribute('d',paused?'M5 3L17 10L5 17Z':'M5 3h3v14H5zm7 0h3v14h-3z')}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();run(false);story.classList.remove('live');pause.hidden=true})
/* for checks and for remaking the still picture: skyAt(stage, seconds) */
window.skyAt=(st,t=8)=>{running=false;time=t;stage=st;draw(.016);return canvas}
}
}
