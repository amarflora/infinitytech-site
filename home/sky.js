/* The picture behind the story: Toronto from the lake at blue hour, a number and the systems it comes from,
   a pipeline, a warehouse, the corrected number and the person behind it, a phone, and the infinity loop
   above the clouds at sunrise. Plain WebGL 2, no library. `scene` (0 to 7) follows the scroll. Each frame:
   sky and clouds, buildings, glass, water, points of light, glow, then the finished picture.
   Without WebGL 2, with reduced motion or with data saver on, the page keeps its still pictures. */
{
const story=document.querySelector('#story'),canvas=document.querySelector('#lights')
const still=matchMedia('(prefers-reduced-motion:reduce)').matches||navigator.connection?.saveData
const shot=/[?&]shot/.test(location.search)
const gl=!still&&canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:shot})
if(gl)start();else document.documentElement.classList.remove('gl')

function start(){
const $=s=>document.querySelector(s)
const chapters=[...story.querySelectorAll('.ch')],copies=chapters.map(c=>c.querySelector('.copy')),someone=$('#someone'),header=$('#top')
const phone=$('#phone'),hold=$('.hold'),pause=$('#pause'),who=$('#who'),hint=$('.hint'),tags=[...document.querySelectorAll('#tags span')]
const small=Math.min(screen.width,screen.height)<700
const N=small?20000:52000
let count=N
const lerp=(a,b,t)=>a+(b-a)*t,ease=t=>t*t*(3-2*t),clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v))

/* ---------- the skyline, in tower heights, tower at x = 0 ---------- */
let s=11;const rnd=()=>(s=(s*16807)%2147483647)/2147483647
const tris=[],lit=[];let bid=0
/* one quad: x,y | layer,id | u,v (from the building's left foot) | width,height */
const quad=(l,id,P,w,h,ox,oy)=>{for(const i of [0,1,2,0,2,3])tris.push(P[i][0],P[i][1],l,id,P[i][0]-ox,P[i][1]-oy,w,h)}
const box=(l,x,w,h,cut=0)=>{const id=++bid;quad(l,id,[[x,0],[x+w,0],[x+w,h-(cut>0?cut:0)],[x,h+(cut<0?cut:0)]],w,h,x,0)
  if(l<2)for(let i=0,n=w*h*(l?900:2600);i<n;i++)lit.push([x+.006+rnd()*(w-.012),.012+rnd()*(h-.03),l])}
for(let x=-5;x<5;){const w=.05+rnd()*.1,d=Math.exp(-Math.pow((x-.6)/1.1,2));box(2,x,w,.07+rnd()*.12+d*.2);x+=w*.9}
for(let x=-5;x<5;){const w=.06+rnd()*.09,d=Math.exp(-Math.pow((x-.75)/.7,2)),e=Math.exp(-Math.pow((x+1)/.5,2));box(1,x,w,.06+rnd()*.13+d*.25+e*.08);x+=w*.97+rnd()*.05}
for(let x=-5;x<-.56;){const w=.055+rnd()*.075,d=Math.exp(-Math.pow((x+.95)/.5,2));box(0,x,w,.04+rnd()*.1+d*.19,rnd()<.2?.02:0);x+=w+rnd()*.07}
for(const [x,w,h,c] of [[.115,.07,.25],[.195,.058,.34,.02],[.262,.08,.29],[.352,.06,.39],[.425,.09,.34],[.53,.072,.45,-.03],[.62,.1,.565],[.735,.066,.41],[.812,.082,.51],[.905,.06,.37,.03],[.972,.092,.46],[1.075,.075,.34],[1.158,.058,.42,-.025],[1.226,.08,.28],[1.32,.09,.32],[1.42,.07,.23],[1.5,.1,.27]])box(0,x,w,h,c)
box(0,.641,.058,.61);box(0,.83,.046,.555);box(0,.99,.056,.49);box(0,.665,.006,.67);box(0,.85,.004,.6)
for(let x=1.63;x<5;){const w=.07+rnd()*.1;box(0,x,w,.04+rnd()*.16*Math.exp(-(x-1.6)/1.6)+.02);x+=w+rnd()*.08}
/* the stadium dome */
{const id=++bid;for(let i=0;i<22;i++){const p=t=>[-.3-.19*Math.cos(t),.045+.09*Math.sin(t)],a=p(i/22*Math.PI),b=p((i+1)/22*Math.PI);quad(4,id,[[a[0],0],[b[0],0],b,a],.38,.135,-.49,0)}}
/* the tower, as a stack of slices */
{const id=++bid,T=[[0,.034],[.05,.024],[.14,.0165],[.3,.0125],[.6,.0092],[.602,.017],[.618,.031],[.632,.0375],[.646,.0375],[.655,.031],[.672,.026],[.688,.013],[.69,.0078],[.79,.0066],[.792,.0115],[.812,.0115],[.816,.0046],[.9,.0028],[1,.0009]]
 for(let i=0;i<T.length-1;i++){const [y,a]=T[i],[z,b]=T[i+1];quad(3,id,[[-a,y],[a,y],[b,z],[-b,z]],.075,1,0,0)}}
/* the island ferry, drawn over the water */
const wallCount=tris.length/8
{const id=++bid;for(const [x,y,w,h,k] of [[-.062,0,.124,.012,.012],[-.05,.012,.1,.013,0],[-.04,.025,.08,.011,0],[-.009,.036,.018,.01,0]])quad(5,id,[[x+(k||0),y],[x+w-(k||0),y],[x+w,y+h],[x,y+h]],w,h,x,y)}
const ferryCount=tris.length/8-wallCount

for(let i=lit.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[lit[i],lit[j]]=[lit[j],lit[i]]}
/* city: x, y, kind (0 far window, 1 near window, 3 star, 4 glint), brightness */
const seed=new Float32Array(N*4),city=new Float32Array(N*4)
for(let i=0;i<N;i++){const o=i*4;for(let j=0;j<4;j++)seed[o+j]=rnd()
  const t=(i*.61803)%1,w=lit[i%lit.length]
  city.set(t<.9?[w[0],w[1],w[2]?0:1,.4+rnd()*.6]:t<.955?[(rnd()-.5)*7,.2+Math.pow(rnd(),.7)*2.2,3,.2+rnd()*rnd()*.9]:[(rnd()-.5)*7,rnd(),4,rnd()],o)}

/* ---------- small WebGL helpers ---------- */
const hdr=gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float')
const FMT=hdr?[gl.RGBA16F,gl.RGBA,gl.HALF_FLOAT]:[gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE]
const samples=Math.min(4,(gl.getInternalformatParameter(gl.RENDERBUFFER,FMT[0],gl.SAMPLES)||[0])[0]||0)
const compile=(vs,fs)=>{const p=gl.createProgram();for(const [t,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const sh=gl.createShader(t);gl.shaderSource(sh,'precision highp float;precision highp sampler2D;'+src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));gl.attachShader(p,sh)}
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));const u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const a=gl.getActiveUniform(p,i);u[a.name]=gl.getUniformLocation(p,a.name)}return{p,u}}
const buf=d=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,d,gl.STATIC_DRAW);return b}
const bind=(P,name,b,n,stride=0,off=0)=>{const i=gl.getAttribLocation(P.p,name);if(i<0)return;gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,stride,off)}
const target=()=>({t:gl.createTexture(),f:gl.createFramebuffer(),w:0,h:0})
const fit=(o,w,h)=>{w=Math.max(1,Math.round(w));h=Math.max(1,Math.round(h));if(o.w===w&&o.h===h)return;o.w=w;o.h=h
  gl.bindTexture(gl.TEXTURE_2D,o.t);gl.texImage2D(gl.TEXTURE_2D,0,FMT[0],w,h,0,FMT[1],FMT[2],null)
  for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v)
  gl.bindFramebuffer(gl.FRAMEBUFFER,o.f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,o.t,0)}
const into=o=>{gl.bindFramebuffer(gl.FRAMEBUFFER,o?o.f:null);gl.viewport(0,0,o?o.w:canvas.width,o?o.h:canvas.height)}
const tex=(unit,t,loc)=>{gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);gl.uniform1i(loc,unit)}
const FULL=`attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}`
const HASH=`float h1(float n){return fract(sin(n)*43758.5453);}float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}`

/* tiling noise; the second channel is the first one shifted, which gives cheap 3D noise */
s=282672073 // the same clouds on every device
const noiseTex=gl.createTexture();{const n=256,r=new Uint8Array(n*n),d=new Uint8Array(n*n*4);for(let i=0;i<n*n;i++)r[i]=rnd()*256
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const o=(y*n+x)*4;d[o]=r[y*n+x];d[o+1]=r[((y+17)%n)*n+(x+37)%n];d[o+3]=255}
  gl.bindTexture(gl.TEXTURE_2D,noiseTex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,d);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)}


/* ---------- the person: a jointed figure, made of points ----------
   Seen from the front its points spell a number; seen from the side they are someone walking.
   pose() gives each bone's joint (forward, up) and angle; the shader reads it from a small table. */
const PI=Math.PI,REST=.2,BONES=12,ROWS=64
const turnBy=(q,r,a)=>[q*Math.cos(a)-r*Math.sin(a),q*Math.sin(a)+r*Math.cos(a)]
function pose(p){
  const b=[],lean=.05
  const leg=(q,i)=>{const hip=.42*Math.sin(q)+.03,knee=.08+1.02*Math.pow(Math.max(0,Math.cos(q-.3)),1.5),shin=hip-knee,foot=clamp(shin*.7,-1.3,.3)
    const k=turnBy(0,-.245,hip),a=turnBy(0,-.245,shin),y=k[1]+a[1]
    b[i]=[0,0,hip];b[i+1]=[k[0],k[1],shin];b[i+2]=[k[0]+a[0],y,foot]
    return y+Math.min(turnBy(-.04,-.042,foot)[1],turnBy(.1,-.04,foot)[1])}
  const y=-Math.min(leg(p,2),leg(p+PI,5))
  for(let i=2;i<8;i++)b[i][1]+=y
  const on=(q,r)=>{const v=turnBy(q,r,-lean);return[v[0],v[1]+y]},n=on(0,.31),s=on(0,.262)
  b[0]=[0,y,-lean];b[1]=[n[0],n[1],-lean*.35]
  const arm=(i,a,e)=>{const v=turnBy(0,-.16,a);b[i]=[s[0],s[1],a];b[i+1]=[s[0]+v[0],s[1]+v[1],a+e];}
  arm(8,-.42*Math.sin(p),.32);arm(10,.42*Math.sin(p),.32)
  return b
}
const poseTex=gl.createTexture();{const d=new Float32Array(BONES*ROWS*4)
  for(let r=0;r<ROWS;r++)pose(r/ROWS*2*PI).forEach(([z,y,a],i)=>d.set([z,y,Math.cos(a),Math.sin(a)],(r*BONES+i)*4))
  gl.bindTexture(gl.TEXTURE_2D,poseTex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,BONES,ROWS,0,gl.RGBA,gl.FLOAT,d)
  for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v)}
/* body parts: bone | from x,q,r | to x,q,r | radius at each end | how much wider than deep */
const PARTS=[
 [0,0,0,.05,0,-.012,-.13,.07,.088,1.35],[0,0,0,.05,0,.004,.17,.07,.079,1.5],[0,0,.004,.17,0,0,.25,.079,.056,1.65],[0,-.1,0,.255,.1,0,.255,.046,.046,1],[0,0,.002,.265,0,.012,.35,.035,.029,1],[0,0,-.05,.262,0,-.036,.292,.034,.03,1.7],
 [1,0,.004,.094,0,.006,.106,.056,.056,.84],[1,0,.034,.044,0,.02,.078,.023,.043,.86],[1,0,.055,.076,0,.063,.064,.008,.009,1],
 [8,-.128,0,0,-.134,0,-.16,.039,.031,1],[9,-.134,0,0,-.13,0,-.15,.031,.022,1],[9,-.13,.002,-.15,-.13,.01,-.185,.021,.015,.8],
 [10,.128,0,0,.134,0,-.16,.039,.031,1],[11,.134,0,0,.126,0,-.15,.031,.022,1],[11,.126,.002,-.15,.12,.004,-.18,.021,.015,.8],
 [2,-.05,0,0,-.05,0,-.245,.064,.045,1],[3,-.05,0,0,-.05,-.002,-.235,.045,.027,1],[3,-.05,-.014,-.05,-.05,-.01,-.13,.038,.032,1],[4,-.05,-.026,-.018,-.052,.088,-.026,.024,.015,1.35],
 [5,.05,0,0,.05,0,-.245,.064,.045,1],[6,.05,0,0,.05,-.002,-.235,.045,.027,1],[6,.05,-.014,-.05,.05,-.01,-.13,.038,.032,1],[7,.05,-.026,-.018,.052,.088,-.026,.024,.015,1.35]]
const bone3=new Float32Array(N*4),norm3=new Float32Array(N*4),digit=new Float32Array(N*2),first=new Float32Array(N*2)
let numW=2,numC=0,firstW=2.3,firstC=0
function people3(){
  const rest=pose(REST*2*PI),out=(b,q,r)=>{const v=turnBy(q,r,rest[b][2]);return[rest[b][0]+v[0],rest[b][1]+v[1]]}
  const P=PARTS.map(p=>{const [b,ax,aq,ar,bx,bq,br,ra,rb,lat]=p,d=[bx-ax,bq-aq,br-ar],len=Math.hypot(...d)||1e-6
    return{b,a:[ax,aq,ar],d,len,ra,rb,lat,A:out(b,aq,ar),B:out(b,bq,br),bx,area:(ra+rb)*(len+ra+rb)*Math.sqrt(lat)*(b===1?1.9:b>7?1.2:1)}})
  const total=P.reduce((t,p)=>t+p.area,0)
  const inside=(x,z,y,own)=>P.some((p,j)=>{if(j===own)return false;const sx=1/p.lat,dx=(p.bx-p.a[0])*sx,dz=p.B[0]-p.A[0],dy=p.B[1]-p.A[1],ex=(x-p.a[0])*sx,ez=z-p.A[0],ey=y-p.A[1],t=clamp((ex*dx+ez*dz+ey*dy)/(dx*dx+dz*dz+dy*dy+1e-9));return Math.hypot(ex-t*dx,ez-t*dz,ey-t*dy)<lerp(p.ra,p.rb,t)-.005})
  const sample=()=>{
    for(let tries=0;tries<12;tries++){
      let k=rnd()*total,j=0;while(j<P.length-1&&(k-=P[j].area)>0)j++
      const p=P[j],d=p.d.map(v=>v/p.len),e1=Math.abs(d[0])>.8?[0,1,0]:[1,0,0],e2=[d[1]*e1[2]-d[2]*e1[1],d[2]*e1[0]-d[0]*e1[2],d[0]*e1[1]-d[1]*e1[0]]
      let n,t,r;if(rnd()<p.len/(p.len+p.ra+p.rb)){const f=rnd()*2*PI;t=rnd();n=[0,1,2].map(i=>e1[i]*Math.cos(f)+e2[i]*Math.sin(f))}
      else{const h=rnd()*2-1,f=rnd()*2*PI,s=Math.sqrt(1-h*h);n=[s*Math.cos(f),s*Math.sin(f),h];t=n[0]*d[0]+n[1]*d[1]+n[2]*d[2]>0?1:0}
      r=lerp(p.ra,p.rb,t);const x=p.a[0]+p.d[0]*t+n[0]*r*p.lat,q=p.a[1]+p.d[1]*t+n[1]*r,z=p.a[2]+p.d[2]*t+n[2]*r,w=out(p.b,q,z)
      if(!inside(x,w[0],w[1],j)){const m=Math.hypot(n[0]/p.lat,n[1],n[2]);return[x,q,z,p.b,n[0]/p.lat/m,n[1]/m,n[2]/m]}}
    return[0,0,.1,0,0,1,0]}
  /* a number, as filled pixels per row; x from its middle, y up from its foot, in number heights */
  const HT=256,c=document.createElement('canvas'),x=c.getContext('2d',{willReadFrequently:true});c.width=900;c.height=HT
  const glyphs=text=>{
    x.clearRect(0,0,900,HT);x.font='800 100px Manrope,Arial,sans-serif';const m=x.measureText(text),fs=100*HT/(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent)
    x.font=`800 ${fs}px Manrope,Arial,sans-serif`;let at=20;const mids=[];for(const ch of text){const w=x.measureText(ch).width;x.fillText(ch,at,HT-1);mids.push(at+w/2);at+=w*.98}
    const px=x.getImageData(0,0,900,HT).data,rows=[];let lo=900,hi=0
    for(let j=0;j<HT;j++){const r=[];for(let i=0;i<900;i++)if(px[(j*900+i)*4+3]>120){r.push(i);if(i<lo)lo=i;if(i>hi)hi=i}rows.push(r)}
    const cx=(lo+hi)/2;return{rows,cx,w:(hi-lo)/HT,mid:(mids[1]-cx)/HT}}
  /* the wrong number: any filled pixel will do */
  {const g=glyphs('214'),all=[];g.rows.forEach((r,j)=>r.forEach(i=>all.push(i,j)));firstW=g.w;firstC=g.mid
    for(let i=0;i<N;i++){const k=Math.floor(rnd()*all.length/2)*2;first[i*2]=(all[k]+rnd()-g.cx)/HT;first[i*2+1]=1-(all[k+1]+rnd())/HT}}
  /* the right number: each point keeps its height when the number turns into the person */
  const {rows,cx,w:wide,mid}=glyphs('187');numW=wide;numC=mid
  const BINS=64,own=new Float32Array(BINS),width=new Float32Array(BINS),spot=(y)=>{const r=rows[clamp(Math.round((1-y)*(HT-1)),0,HT-1)];return r.length?(r[Math.floor(rnd()*r.length)]+rnd()-cx)/HT:0}
  for(let j=0;j<HT;j++)width[Math.min(BINS-1,Math.floor((1-j/HT)*BINS))]+=rows[j].length
  const ys=new Float32Array(N);let F=0
  for(let i=0;i<N;i++){const p=sample(),y=clamp(out(p[3],p[1],p[2])[1]/1.02,0,.999);bone3.set(p.slice(0,4),i*4);norm3.set([p[4],p[5],p[6],0],i*4);ys[i]=y;if(seed[i*4+2]>.5)own[Math.floor(y*BINS)]++;else F++}
  let a=0,b=1e6;for(let k=0;k<40;k++){const l=(a+b)/2;let t=0;for(let j=0;j<BINS;j++)t+=Math.max(0,l*width[j]-own[j]);t>F?b=l:a=l}
  const fill=[...width].map((w,j)=>Math.max(0,a*w-own[j])),cum=[];fill.reduce((t,v,j)=>cum[j]=t+v,0)
  for(let i=0;i<N;i++){const main=seed[i*4+2]>.5;let y=ys[i]
    if(!main){const k=rnd()*cum[BINS-1];let j=cum.findIndex(v=>v>=k);y=(j+rnd())/BINS}
    const j=Math.min(BINS-1,Math.floor(y*BINS));norm3[i*4+3]=spot(y);digit[i*2]=clamp(a*width[j]/(own[j]+fill[j]+1),.3,1.4);digit[i*2+1]=y}
  for(const [bf,d] of [[bBone,bone3],[bNorm,norm3],[bDigit,digit],[bFirst,first]]){gl.bindBuffer(gl.ARRAY_BUFFER,bf);gl.bufferData(gl.ARRAY_BUFFER,d,gl.STATIC_DRAW)}
}
const bBone=buf(bone3),bNorm=buf(norm3),bDigit=buf(digit),bFirst=buf(first)

/* ---------- sky, high cloud, sun, and the sea of cloud ---------- */
const SKY=compile(FULL,`
varying vec2 v;uniform sampler2D uN;uniform vec3 uTop,uMid,uHor,uSun;uniform float uA,uHz,uGlow,uT,uCloud,uSea,uUnder;uniform vec2 uSunAt;${HASH}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture2D(uN,(i+f+.5)/256.).r;}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 r=texture2D(uN,(i.xy+vec2(37.,17.)*i.z+f.xy+.5)/256.).rg;return mix(r.x,r.y,f.z);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
float dens(vec3 p){vec3 q=p*vec3(.62,.95,.62)+vec3(uT*.05,0.,uT*.03);float s=.5*n3(q);q=q*2.03+3.1;s+=.25*n3(q);q=q*2.02+1.7;s+=.125*n3(q);q=q*2.01;s+=.075*n3(q);return s*2.15-.72-(p.y+.35)*1.05;}
void main(){
  float up=(v.y-uHz)/(1.-uHz);
  vec3 c=up>0.?mix(mix(uHor,uMid,smoothstep(0.,.45,up)),uTop,smoothstep(.3,1.05,up)):mix(uHor,uMid,smoothstep(0.,.9,-up)*uUnder);
  vec2 d=(v-uSunAt)*vec2(uA,1.);float r=length(d*vec2(.55,1.2)),rr=length(d);
  c=mix(c,uSun,uGlow*exp(-r*r*2.2)*.78);
  if(uCloud>0.&&up>-.02){
    float k=max(up,0.)*1.25+.085;vec2 q=vec2(v.x*uA*.62,1.)/k;q+=vec2(uT*.02,uT*.006);
    float a=fbm(q*vec2(.62,1.35)),b=fbm(q*vec2(.62,1.35)+vec2(.34*clamp(-d.x*1.6,-1.,1.),.4));
    float m=smoothstep(.37,.7,a)*smoothstep(0.,.14,up)*(1.-smoothstep(.62,1.15,up)*.6);
    float edge=clamp((a-b)*2.6+.5,0.,1.);
    vec3 warm=mix(uSun,vec3(1.,.62,.55),.35),lit=mix(mix(uMid*1.35+.05,uTop*1.5+.06,smoothstep(.2,.9,up)),warm,clamp(uGlow*1.25*exp(-rr*rr*.75)+uGlow*.25*(1.-up),0.,1.));
    c=mix(c,mix(c*.82,lit*1.06,edge),m*uCloud);
  }
  float core=exp(-rr*rr*210.),halo=exp(-rr*rr*9.);
  c+=uGlow*uGlow*(core*vec3(.9,.72,.46)+halo*vec3(.2,.1,.02))*smoothstep(.72,1.,uGlow);
  if(uSea>0.){
    float H=mix(4.6,1.18,uSea);
    vec3 ro=vec3(0.,H,uT*.1),rd=normalize(vec3(v.x*uA*.62,(v.y-uHz)*.62,1.));
    vec3 sun=normalize(vec3(uSunAt.x*uA*.62,(uSunAt.y-uHz)*.62+.1,1.));
    if(rd.y<-.002){
      float t=(.72-H)/rd.y;t*=1.+.03*h2(gl_FragCoord.xy);vec4 acc=vec4(0.);
      for(int i=0;i<56;i++){
        if(acc.a>.98||t>46.)break;
        vec3 p=ro+rd*t;if(p.y<-1.5)break;
        float e=dens(p);
        if(e>.01){
          float dif=clamp((e-dens(p+sun*vec3(.55,1.,.55)*.42))/.42,0.,1.);
          vec3 col=mix(vec3(.4,.5,.86),vec3(1.16,.96,.8),smoothstep(0.,.85,dif));
          col=mix(col,vec3(1.,.72,.56),.35*(1.-dif)*exp(-abs(v.x-uSunAt.x)*1.6));
          col*=mix(.82,1.08,smoothstep(-.9,.5,p.y));
          col=mix(col,mix(uHor,uSun,.35),1.-exp(-t*t*.0022));
          float al=clamp(e*2.4,0.,1.)*.7;acc+=vec4(col*al,al)*(1.-acc.a);
        }
        t+=max(.06,.026*t);
      }
      c=mix(c,acc.rgb/max(acc.a,.001),acc.a*smoothstep(0.,.35,uSea));
    }
  }
  gl_FragColor=vec4(c,1.);
}`)
const COPY=compile(FULL,`varying vec2 v;uniform sampler2D uX;void main(){gl_FragColor=texture2D(uX,v*.5+.5);}`)

/* ---------- buildings with real windows ---------- */
const WALL=compile(`attribute vec4 p,q;uniform vec4 uC;uniform vec3 uZ;uniform vec2 uPar,uAt;varying vec4 vQ;varying vec3 vP;varying vec2 vL;
void main(){vL=p.zw;vQ=q;vP=vec3(p.xy,0.);float dep=p.z<.5||p.z>2.5?1.:p.z<1.5?.62:.34;
  vec2 w=p.xy;if(p.z>4.5)w=uAt+w;
  vec2 n=vec2(uC.x+w.x*uC.z,uC.y+w.y*uC.w);n.x=uZ.x+(n.x-uZ.x)*mix(1.,uZ.z,dep)-uPar.x*dep;n.y=uC.y+(n.y-uC.y)*mix(1.,uZ.z,dep);vP.z=n.x;gl_Position=vec4(n,0.,1.);}`,`
varying vec4 vQ;varying vec3 vP;varying vec2 vL;uniform float uFade,uT,uOn,uPix,uSunX;uniform vec3 uHaze;uniform vec3 uPtr;${HASH}
void main(){
  float l=vL.x,id=vL.y;vec2 q=vQ.xy;float near=exp(-pow(vP.z-uSunX,2.)*2.2);
  vec3 haze=mix(uHaze,vec3(1.,.7,.55),near*.42);
  float amt=l<.5?.05:l<1.5?.4:l<2.5?.7:.08;
  float foot=exp(-max(vP.y,0.)*9.);
  vec3 body=vec3(.024,.054,.19);
  float face=smoothstep(.0,.004,q.x-vQ.z*(.6+.16*h1(id)));
  body*=mix(1.,1.7,face)*(1.+.5*h1(id*7.));
  body+=vec3(.42,.24,.22)*near*(.09*face+.42*smoothstep(vQ.z-max(.0025,uPix*1.6),vQ.z,q.x));
  vec3 c=mix(body,haze,clamp(amt+foot*(l<.5?.1:.22),0.,1.));
  vec3 L=vec3(0.);
  if(l<1.5){
    float kind=h1(id*3.7);
    vec2 cell=max(vec2(.0074,.0102)*(l<.5?1.:.9)*(.85+.45*h1(id*1.9)),vec2(3.1,4.)*uPix);
    if(kind>.72)cell.x*=2.6;
    vec2 g=(q-vec2(.004,.01))/cell,i=floor(g),f=fract(g);
    float in_=step(.004,q.x)*step(q.x,vQ.z-.004)*step(.01,q.y)*step(q.y,vQ.w-.014);
    float win=smoothstep(.12,.24,f.x)*smoothstep(.9,.78,f.x)*smoothstep(.2,.32,f.y)*smoothstep(.86,.74,f.y);
    float r=h2(i+id*13.),slow=floor(uT*.09+r*9.);
    float want=(kind<.3?.34:.24)+(kind>.72?.18*step(.62,h1(i.y+id*5.)):0.);
    float on=step(h2(i*1.7+id*3.+slow*.37),want*(l<.5?1.15:.8));
    on*=step(r*.7+.3*h1(id*2.3),uOn*1.06);
    float pd=length(vP.xy-uPtr.xy),touch=uPtr.z*exp(-pd*pd*190.);
    on=max(on,step(r,touch*1.1));
    vec3 lamp=mix(vec3(1.,.66,.3),vec3(.8,.9,1.),step(.76,h2(i+id)));
    lamp=mix(lamp,vec3(1.,.62,.2),clamp(touch*1.6,0.,1.));
    L=lamp*on*win*in_*(.5+.95*r)*(1.+touch*1.8)*(l<.5?1.:.5);
    L+=win*in_*(1.-on)*haze*.07;
    if(l<.5)L+=mix(vec3(.55,.8,1.5),vec3(1.2,1.1,1.),step(.5,h1(id*4.1)))*smoothstep(vQ.w-.0125,vQ.w-.0095,q.y)*step(.24,vQ.w)*step(vQ.z,.12)*step(.03,vQ.z)*step(h1(id*9.3),.62)*.9*uOn;
    L+=vec3(1.,.8,.5)*.5*exp(-vP.y*90.)*step(l,.5)*uOn;
  }else if(l>2.5&&l<3.5){
    float y=vP.y,pod=step(.602,y)*step(y,.69),w=.5+.5*sin(uT*.35);
    vec3 led=mix(vec3(.22,.5,1.5),vec3(1.5,.62,.2),smoothstep(.3,.75,y)*(.25+.55*w));
    float a=abs(vP.x);
    c=mix(c,vec3(.07,.13,.36),.5);
    L=led*(pod>.5?.12:.5)*(1.-smoothstep(.0,.02+.02*(1.-y),a)*.6)*uOn;
    L+=pod*vec3(1.4,1.05,.6)*(.35+.65*step(.45,fract(a*150.)))*step(.45,fract(y*105.))*uOn*1.25;
    L+=step(.79,y)*step(y,.815)*vec3(1.3,1.1,.8)*uOn;
    L+=step(.985,y)*vec3(4.,.5,.35)*pow(.5+.5*sin(uT*2.2),6.);
  }else if(l>3.5&&l<4.5){
    float a=(vP.x+.3)/.19,rib=smoothstep(.86,1.,abs(fract(a*3.5+.5)-.5)*2.);
    vec3 roof=mix(vec3(.2,.32,.72),vec3(.72,.62,.74),near*.6+.25*(1.-abs(a)));
    c=vP.y>.05?mix(roof*(.45+3.6*(vP.y-.045)),vec3(.07,.13,.36),rib*.55):c;
    L=vP.y<.05?vec3(1.,.8,.5)*step(.35,fract(vP.x*92.))*step(.018,vP.y)*step(vP.y,.038)*uOn:vec3(0.);
  }else if(l>4.5){c=vec3(.03,.06,.19);float g=fract(q.x*105.);L=vec3(1.5,1.05,.55)*step(.004,q.y)*step(q.y,.0088)*step(.35,g)*step(.013,vP.y)*uOn;}
  gl_FragColor=vec4((c+L)*uFade,uFade);
}`)

/* ---------- water and wet tarmac: the picture above the horizon, mirrored and broken up ---------- */
const WATER=compile(FULL,`
varying vec2 v;uniform sampler2D uX,uN;uniform float uA,uHz,uT,uWet,uRough;uniform vec3 uDeep,uSun;uniform vec2 uSunAt;${HASH}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture2D(uN,(i+f+.5)/256.).r;}
void main(){
  vec3 c=texture2D(uX,v*.5+.5).rgb;float k=uHz-v.y;
  if(k>0.){
    float z=1./(k+.02);vec2 w=vec2(v.x*uA*z*1.1,z*2.2);
    float a=n2(w*vec2(2.2,3.)+vec2(uT*.35,uT*.7))-.5,b=n2(w*vec2(5.1,8.)+vec2(-uT*1.15,uT*1.1))-.5,s=n2(vec2(v.x*uA*3.,k*9.-uT*.05))-.5;
    vec2 wob=vec2(a*.016+b*.01,(a*.075+b*.05)*(.35+k*1.6))*uRough;
    vec3 sum=vec3(0.);float tot=0.,spread=(.012+k*.62)*uRough;
    float j=h2(gl_FragCoord.xy+fract(uT)*0.)-.5;
    for(int i=0;i<14;i++){float f=(float(i)+.5+j)/14.;float y=uHz+k*(1.02)+wob.y+(f-.38)*spread;y=max(y,uHz+.002);float g=1.-abs(f-.42)*1.2;sum+=min(texture2D(uX,vec2(v.x+wob.x*(1.+f),min(y,.998))*.5+.5).rgb,vec3(2.4))*g;tot+=g;}
    vec3 r=sum/tot;
    float deep=smoothstep(0.,.62,k);
    vec3 m=mix(r*mix(.98,.74,deep),uDeep,deep*.66+.05);
    m+=r*(b*.42+a*.2)*uRough*(1.-deep*.5);
    float glit=smoothstep(.3,.5,n2(w*vec2(7.,15.)+vec2(uT*.8,uT*1.6))-.33)*exp(-abs(v.x-uSunAt.x)*uA*1.8)*(1.-deep);
    m+=uSun*glit*.3*uRough;
    m+=exp(-k*130.)*vec3(.16,.15,.2);
    c=mix(c,m,uWet);
  }
  gl_FragColor=vec4(c,1.);
}`)

/* ---------- the points of light ---------- */
const DOTS=compile(`attribute vec4 a,b,c,d;attribute vec2 e,f;uniform sampler2D uPose;uniform vec4 uFig,uNum,uHub;uniform vec4 uGo;uniform vec3 uInk;uniform vec3 uStream;uniform float uGlass,uT,uS,uA,uPx,uDay,uNarrow,uHz,uOn;uniform vec4 uC,uPhone;uniform vec3 uZ,uLight;uniform vec2 uTurn,uLoop,uPar;uniform float uR;
varying vec4 vC;varying vec3 vK;${HASH}
const float PI=3.14159265;
vec4 bn(float ph){float y=fract(ph)*64.,i=floor(y),x=(c.w+.5)/12.;return mix(texture2DLod(uPose,vec2(x,(i+.5)/64.),0.),texture2DLod(uPose,vec2(x,(mod(i+1.,64.)+.5)/64.),0.),y-i);}
void limb(vec4 B,out vec2 p,out vec2 n){p=B.xy+vec2(c.y*B.z-c.z*B.w,c.y*B.w+c.z*B.z);n=vec2(d.y*B.z-d.z*B.w,d.y*B.w+d.z*B.z);}
vec3 proj(float x,float y,float z){float cs=cos(uGo.z),sn=sin(uGo.z),p=1./(1.+(z*cs-x*sn)*.22*(1.-uFig.w));return vec3(uFig.x+(x*cs+z*sn)*uFig.z*p/uA,uFig.y+y*uFig.z*p,p);}
vec3 ink(float x){return mix(vec3(.34,.56,1.35),vec3(1.5,.86,.5),smoothstep(-1.1,1.25,x+a.w*.5-.25))*(.8+.5*step(.9,a.y));}
/* the one we follow */
vec4 figure(out vec3 col,out vec2 st){
  float nm=uFig.w,cs=cos(uGo.z),sn=sin(uGo.z);vec2 p,n;st=vec2(1.);
  limb(mix(bn(.2),bn(uGo.x),uGo.y),p,n);
  vec3 s=proj(mix(c.x,d.w,nm),p.y/mix(1.,1.02,nm),p.x),nv=vec3(d.x*cs+n.x*sn,n.y,n.x*cs-d.x*sn);
  float face=smoothstep(.35,-.3,nv.z),key=max(0.,dot(nv,vec3(.86,.34,-.38))),rim=pow(1.-abs(nv.z),2.2);
  col=vec3(.1,.22,.85)*(.35+.65*face)+vec3(1.9,.92,.4)*key*key*key*1.5+vec3(.5,.72,1.3)*rim*.75;
  col=mix(col,ink((s.x-uFig.x)*uA/uFig.z),nm);
  float al=mix(uInk.x*(.1+.9*face),uInk.y*e.x,nm)*(.5+a.w),big=clamp(uFig.z/.9,.8,1.25);
  if(a.y<.15){s.y=uFig.y-(s.y-uFig.y)*.92;s.x+=.006*sin(s.y*70.+uT*2.6)*(uFig.y-s.y)*4.;al*=1.9*exp((s.y-uFig.y)*2.6);st=vec2(1.,1.7);}
  return vec4(s.xy,(1.05+1.1*a.w)*big*mix(1.,.95,nm),al);
}
/* the other 186 */
vec4 crowd(out vec3 col,out vec2 st){
  float id=floor(a.x*186.),r1=h1(id+1.7),r2=h1(id*1.7+5.),r3=h1(id*3.1+9.),k=.017+.04*r1*r1,H=k*5.2,w=r2<.7?1.:-1.;
  vec4 B=bn(r3*7.+uT*.95);vec2 l=vec2(c.y*.4,c.z),n;float fat=30.;st=vec2(1.);
  /* limbs are drawn as thick strokes along the bones, so a few dozen points make a solid little person */
  if(c.w<.5)fat=46.;else if(c.w<1.5){l=vec2(.01,.095);fat=52.;}
  vec2 p=B.xy+vec2(l.x*B.z-l.y*B.w,l.x*B.w+l.y*B.z);n=vec2(d.y*B.z-d.z*B.w,0.);
  float x=(fract(r2*9.7+w*uT*.8*H/14.4)-.5)*14.4/uA,foot=uHz-k,al=(.05+.05*r1)*mix(.12,1.,smoothstep(-.3,.2,x+uNarrow))*mix(.12,1.,smoothstep(.22,.55,abs(x+.09/uA-uFig.x)*uA));if(c.w>.5&&c.w<1.5)al*=.45;
  al*=1.-smoothstep(.34,.52,r1)*(1.-smoothstep(-.22,.08,x+uNarrow));
  float y=foot+p.y*H;if(a.y<.24){y=foot-p.y*H*.85;al*=.4;}
  col=vec3(.3,.5,1.25)+vec3(1.5,.7,.2)*max(0.,n.x*w);
  return vec4(x+p.x*w*H/uA,y,max(1.2,fat*H),al);
}
vec4 shape(int n,out vec3 col,out vec2 st){
  float lane=floor(a.y*28.)/27.;vec4 o=vec4(0.);col=vec3(.86,.92,1.);st=vec2(1.);
  if(n==0){
    vec2 q;float al=b.w,sz=1.6,dep=b.z<.5?.62:1.;
    if(b.z<1.5){q=vec2(uC.x+b.x*uC.z,uC.y+b.y*uC.w);q.x=uZ.x+(q.x-uZ.x)*mix(1.,uZ.z,dep)-uPar.x*dep;q.y=uC.y+(q.y-uC.y)*mix(1.,uZ.z,dep);
      al*=smoothstep(.03,.3,uS)*.62;col=mix(vec3(1.,.74,.4),vec3(.82,.91,1.),step(.6,a.z));sz=1.9;}
    else if(b.z<3.5){q=vec2(b.x/uA,-.5+b.y);al*=smoothstep(.05,.7,q.y-uC.y)*(.55+.45*sin(uT*(.7+a.x*2.)+a.y*40.));sz=1.1+a.z*.9;}
    else{float k=b.y*b.y;q=vec2(b.x/uA,uC.y-.015-k*(1.+uC.y));al=.5*pow(max(0.,sin(uT*(.5+a.x)+a.y*50.)),6.);sz=1.6+k*2.4;st=vec2(1.,3.4);}
    return vec4(q,sz,al);
  }
  if(n==1){
    /* a number, and the four systems it was added up from */
    vec2 num=vec2(uNum.x+f.x*uNum.z/uA,uNum.y+f.y*uNum.z);
    col=ink(f.x);o=vec4(num,(1.05+1.1*a.w)*clamp(uNum.z/.9,.45,1.25),uInk.z*(.5+a.w));
    if(a.y<.15){o.y=uNum.y-(o.y-uNum.y)*.92;o.w*=.8*exp((o.y-uNum.y)*2.6);}
    if(a.z>.45){
      float src=floor(a.x*4.),t=fract(a.y*7.+uT*(.05+.05*a.w)),r1=h1(a.x*91.+a.w*7.)-.5,r2=h1(a.y*57.+a.w*3.)-.5,g=smoothstep(a.w*.4,a.w*.4+.6,uNum.w),b=sin(PI*t);
      vec2 S=vec2(mix(.05+.235*src,-.8+.38*src,uNarrow),uGo.w);
      vec2 q=vec2(mix(S.x,num.x,t*t*(3.-2.*t)),mix(S.y,num.y,t*t*(3.-2.*t)));
      q+=vec2(r1/uA,r2)*(.012+.15*b*b*(1.-t))+vec2(0.,.02*b*sin(t*11.-uT*1.3+src*2.+a.w*3.));
      vec3 hue=src<.5?vec3(.34,.6,1.5):src<1.5?vec3(.3,1.,1.3):src<2.5?vec3(.8,.62,1.5):vec3(1.4,.55,.4);
      float glow=1.-smoothstep(.0,.08,t);
      vec4 k=vec4(q,(1.2+1.9*a.w*a.w)*(1.+glow*.6),(.34+.16*glow)*smoothstep(0.,.02,t)*mix(1.,.6,t)*uStream.z);
      col=mix(col,mix(hue,col,smoothstep(.55,1.,t)),g);o=mix(o,k,g);
    }
    return o;
  }
  if(n==3){
    /* the warehouse: raw records, checked tables, and the figures people read */
    float L=a.z<.3?0.:a.z<.62?1.:a.z<.93?2.:3.,G=L<.5?20.:L<1.5?14.:7.;vec3 q;vec2 g=floor(a.xy*G),in_=fract(a.xy*G)-.5;float k=h1(a.w*71.+a.x*5.);if(L>1.5&&L<2.5&&k<.8){if(abs(in_.x)>abs(in_.y))in_.x=sign(in_.x)*.5;else in_.y=sign(in_.y)*.5;}
    vec2 cell=(g+.5)/G*2.-1.;float rnd1=h2(g+L*31.),al,sz=1.5;
    if(L<2.5){
      cell+=in_*2./G*(L<.5?.5:L<1.5?.74:.6);
      float lift=.035*sin(cell.x*2.2+cell.y*1.5+uT*.9-L*1.3);
      if(L<.5){cell+=(vec2(rnd1,h2(g.yx+3.))-.5)*.09;lift+=(rnd1-.5)*.09;al=rnd1<.16?0.:.36;col=rnd1>.86?vec3(1.4,.5,.38):rnd1>.7?vec3(1.15,.78,.42):vec3(.4,.6,1.3);}
      else if(L<1.5){al=.34+.3*pow(.5+.5*sin(uT*1.1-g.x*.55-g.y*.3),8.);col=vec3(.3,.62,1.5);}
      else{float up=.06+.52*pow(rnd1,1.7)*(.9+.1*sin(uT*.8+rnd1*40.)),hi=min(1.,k/.8);lift+=hi*up;al=k<.8?mix(.36,.44,hi):.5;col=mix(vec3(.16,.42,1.5),vec3(.75,1.05,1.5),hi*hi);}
      q=vec3(cell.x,(L-1.)*.86+lift,cell.y);
    }else{
      vec2 gg=(floor(vec2(h1(floor(a.x*26.)),h1(floor(a.x*26.)+9.))*7.)+.5)/7.*2.-1.;float t=fract(a.y+uT*.16+a.w*.1);
      q=vec3(gg.x,mix(-.86,.86,t),gg.y);al=.55*sin(PI*t);sz=2.;st=vec2(3.2,1.);col=mix(vec3(1.2,.8,.5),vec3(.8,1.15,1.6),t);
    }
    float cs=cos(uHub.w),sn=sin(uHub.w),cp=.93,sp=.37;q=vec3(q.x*cs+q.z*sn,q.y,q.z*cs-q.x*sn);
    float y=q.y*cp-q.z*sp,z=q.z*cp+q.y*sp,per=1./(1.-z*.13);
    o=vec4(uHub.xy+vec2(q.x/uA,y)*per*uHub.z,(sz+.9*a.w)*per*clamp(uHub.z/.45,.7,1.3),al*mix(.6,1.15,smoothstep(-1.2,1.2,z)));
    return o;
  }
  if(n==4){
    if(a.z>.5)return figure(col,st);
    float go=smoothstep(a.w*.45,a.w*.45+.5,1.-uFig.w);
    vec3 s=proj(d.w,e.y,(a.w-.5)*.06),k1;vec2 s1;float al=uInk.y*e.x*(.5+a.w);
    if(a.y<.15){s.y=uFig.y-(s.y-uFig.y)*.92;al*=.8*exp((s.y-uFig.y)*2.6);}
    vec4 q=crowd(k1,s1);col=mix(ink((s.x-uFig.x)*uA/uFig.z),k1,go);
    o=mix(vec4(s.xy,(1.05+1.1*a.w)*clamp(uFig.z/.9,.45,1.25),al),q,go);o.xy+=sin(PI*go)*.05*vec2(sin(a.x*60.),cos(a.y*60.));o.zw*=1.-vec2(.5,.8)*sin(PI*go);return o;
  }
  if(n==2){
    float x=fract(a.x+uT*.024*(.75+.5*h1(floor(a.y*28.)+3.)))*2.7-1.35;
    float k=smoothstep(-.75,.1,x+(h1(lane*51.+1.)-.5)*.42);
    float mid=uStream.x,wide=uStream.y;
    float per=mix(.72,1.5,smoothstep(-.2,1.35,x));
    float mess=mid+(a.w-.5)*1.2*wide+.09*sin(x*5.+a.z*30.+uT*.5)+.05*sin(x*13.-a.w*20.);
    float wave=.035*sin(x*2.6-uT*.35+lane*3.);
    float tidy=mid+((lane-.5)*wide*per*.82+wave*per);
    o.y=mix(mess,tidy,k);o.x=x;
    float out_=step(a.z,.12)*smoothstep(-.35,.1,x);
    o.y-=out_*(.25+.9*(x+.35)*(x+.35))*.7;
    float pulse=pow(.5+.5*sin(x*6.-uT*1.5+lane*9.),9.);
    o.z=mix(1.2+2.6*a.w*a.w*a.w,(1.5+pulse*1.5)*per,k);
    o.w=mix(.42,.3+.5*pulse,k)*(1.-out_*smoothstep(-.1,.45,x));
    vec3 raw=a.z<.36?vec3(1.15,.5,.42):a.z<.52?vec3(1.1,.78,.4):vec3(.6,.76,1.15);
    col=mix(raw,mix(vec3(.62,.84,1.3),vec3(1.2,1.25,1.3),pulse),k);
    return o;
  }
  if(n==5){
    float arm=floor(a.y*4.),life=fract(a.x-uT*.028);
    float r=.3+1.75*life*life+.12*a.w;
    float an=arm*PI*.5-2.3*log(r+.18)+uT*.16+(a.w-.5)*(1.5-.45*life)+a.z*.35;
    vec2 e=vec2(cos(an),sin(an)*.4)*r;float ti=-.34;e=vec2(e.x*cos(ti)-e.y*sin(ti),e.x*sin(ti)+e.y*cos(ti));
    float R=uPhone.w*1.12;
    o.xy=uPhone.xy+e*R*vec2(1./uA,1.)+vec2(0.,(h1(a.z*71.)-.5)*.1*R*(1.3-life));
    float front=.6-.4*sin(an);
    o.z=(1.1+2.2*a.w*a.w)*mix(.8,1.5,front);
    o.w=(.14+.42*pow(1.-life,2.))*smoothstep(1.,.82,life)*(.5+.6*front);
    col=mix(vec3(.55,.76,1.3),vec3(1.25,.86,.5),smoothstep(.55,.05,life)*step(.35,a.z));
    return o;
  }
  float u=a.x*2.*PI+uT*.035,q=(lane-.5)*2.;
  float den=1.+sin(u)*sin(u);
  vec3 c=vec3(1.3*cos(u)/den,1.42*sin(u)*cos(u)/den,.32*sin(u));
  float u2=u+.02,den2=1.+sin(u2)*sin(u2);
  vec3 c2=vec3(1.3*cos(u2)/den2,1.42*sin(u2)*cos(u2)/den2,.32*sin(u2));
  vec3 tg=normalize(c2-c),nn=normalize(vec3(-tg.y,tg.x,0.)),bb=cross(tg,nn);
  float ph=u+.9;vec3 ax=nn*cos(ph)+bb*sin(ph),nr=cross(tg,ax);c+=ax*q*.25;
  float loose=step(.95,a.z);
  c+=loose*(vec3(h1(a.x*77.),h1(a.y*55.),h1(a.w*31.))-.5)*1.2*a.w;
  float cy=cos(uTurn.x),sy=sin(uTurn.x),cx=cos(uTurn.y),sx=sin(uTurn.y);
  c=vec3(c.x*cy+c.z*sy,c.y,-c.x*sy+c.z*cy);c=vec3(c.x,c.y*cx-c.z*sx,c.y*sx+c.z*cx);
  nr=vec3(nr.x*cy+nr.z*sy,nr.y,-nr.x*sy+nr.z*cy);nr=vec3(nr.x,nr.y*cx-nr.z*sx,nr.y*sx+nr.z*cx);
  c.xy=vec2(c.x*.94-c.y*.34,c.x*.34+c.y*.94);
  float per=1./(1.-c.z*.32),near=smoothstep(-.7,.7,c.z);
  float gleam=pow(abs(dot(nr,normalize(vec3(.35,-.55,.62)))),5.),run=pow(.5+.5*sin(u*2.-uT*1.1),24.);
  col=mix(vec3(.2,.42,.95),vec3(.025,.1,.5),near);
  col=mix(col,vec3(.36,.66,1.15),gleam*.75);
  col=mix(col,vec3(1.2,.66,.2),clamp(run*.85+smoothstep(.86,1.,abs(q))*gleam*.5,0.,1.)*(1.-loose));
  return vec4(uLoop+c.xy*per*uR*vec2(1./uA,1.),mix(1.5,2.9,near)*per,mix(.5,.97,near)*mix(1.,mix(.0,.75,loose),uGlass));
}
void main(){
  float at=clamp(uS,0.,6.),i=min(floor(at),5.),t=at-i;
  float d=a.w*.38;t=smoothstep(d,d+.62,t);
  vec3 c0,c1;vec4 p0,p1;vec2 s0,s1;
  if(i<.5){p0=shape(0,c0,s0);p1=shape(1,c1,s1);}
  else if(i<1.5){p0=shape(1,c0,s0);p1=shape(2,c1,s1);}
  else if(i<2.5){p0=shape(2,c0,s0);p1=shape(3,c1,s1);}
  else if(i<3.5){p0=shape(3,c0,s0);p1=shape(4,c1,s1);}
  else if(i<4.5){p0=shape(4,c0,s0);p1=shape(5,c1,s1);}
  else{p0=shape(5,c0,s0);p1=shape(6,c1,s1);}
  vec4 p=mix(p0,p1,t);vec3 col=mix(c0,c1,t);
  float sw=sin(PI*t);
  p.xy+=sw*vec2(sin(a.z*40.+p.y*3.),cos(a.x*40.+p.x*3.))*vec2(.16/uA,.16);
  float ld=length((p.xy-uLight.xy)*vec2(uA,1.));
  col=mix(col,vec3(1.3,.8,.3),uLight.z*exp(-ld*ld*20.)*(1.-uDay));
  float big=smoothstep(9.,20.,p.z);
  vK=vec3(mix(s0,s1,t),big);
  vC=vec4(col*mix(1.25,1.,uDay),p.w*(1.-smoothstep(6.2,6.8,uS)));
  gl_PointSize=max(1.,p.z*uPx*max(1.,max(vK.x,vK.y)*.6));
  gl_Position=vec4(p.xy,0.,1.);
}`,`
varying vec4 vC;varying vec3 vK;uniform float uDay;
void main(){vec2 q=(gl_PointCoord-.5)*2.*vK.xy;float r=dot(q,q);
  float m=mix(1.-smoothstep(.2,1.,r),(1.-smoothstep(.82,1.,r))*(.55+.45*smoothstep(.3,.95,r)),vK.z);
  float al=vC.w*m;if(al<.004)discard;gl_FragColor=vec4(vC.rgb*al,al*mix(.08,1.,uDay));}`)


/* ---------- the loop in sapphire glass: a band that bends the sky behind it ---------- */
const GLASS=compile(`attribute vec2 p;uniform float uA,uR;uniform vec2 uTurn,uLoop;varying vec3 vN,vP;varying vec2 vU;
const float PI=3.14159265;
vec3 at(float u){float n=1.+sin(u)*sin(u);return vec3(1.3*cos(u)/n,1.42*sin(u)*cos(u)/n,.32*sin(u));}
vec3 rot(vec3 c){float cy=cos(uTurn.x),sy=sin(uTurn.x),cx=cos(uTurn.y),sx=sin(uTurn.y);c=vec3(c.x*cy+c.z*sy,c.y,-c.x*sy+c.z*cy);c=vec3(c.x,c.y*cx-c.z*sx,c.y*sx+c.z*cx);return vec3(c.x*.94-c.y*.34,c.x*.34+c.y*.94,c.z);}
void main(){float u=p.x*2.*PI,v=p.y*2.*PI,cs=cos(v),sn=sin(v);vec3 c=at(u),tg=normalize(at(u+.012)-at(u-.012)),nn=normalize(vec3(-tg.y,tg.x,0.)),bb=cross(tg,nn);
  float ph=u+.9;vec3 ax=nn*cos(ph)+bb*sin(ph),nr=cross(tg,ax);
  c+=ax*.262*sign(cs)*pow(abs(cs),.62)+nr*.05*sign(sn)*pow(abs(sn),.8);
  vN=rot(normalize(ax*sign(cs)*pow(abs(cs),1.38)/.262+nr*sign(sn)*pow(abs(sn),1.2)/.05));c=rot(c);vP=c;vU=vec2(p.x,cs);
  float per=1./(1.-c.z*.32);gl_Position=vec4(uLoop+c.xy*per*uR*vec2(1./uA,1.),-c.z*.3,1.);}`,`
varying vec3 vN,vP;varying vec2 vU;uniform sampler2D uX;uniform vec3 uTop,uMid,uHor,uSun;uniform vec2 uPx2,uSunAt,uLoop;uniform float uA,uR,uFade,uT;
vec3 env(vec3 r){
  vec3 sky=mix(mix(uHor,uMid,smoothstep(0.,.35,r.y)),uTop*.8,smoothstep(.25,.95,r.y)),low=mix(vec3(.4,.47,.86),vec3(1.12,.84,.72),smoothstep(-.7,.8,r.x));
  vec3 c=mix(low,sky,smoothstep(-.16,.05,r.y));
  vec3 s=normalize(vec3((uSunAt.x-uLoop.x)*uA,uSunAt.y-uLoop.y,-.55));float d=max(dot(r,s),0.);
  c+=vec3(2.6,1.7,.85)*pow(d,46.)+vec3(.55,.3,.12)*pow(d,6.);
  c+=vec3(1.5,1.6,1.8)*smoothstep(.1,.02,abs(r.y-.66+.12*r.x))*smoothstep(-.2,.3,r.z);
  c+=vec3(1.1,.7,.42)*smoothstep(.09,.0,abs(r.x-.86))*smoothstep(-.5,.1,r.z);
  return c;}
void main(){
  vec3 n=normalize(vN),v=normalize(vec3(-vP.xy*.3,1.));if(dot(n,v)<0.)n=-n;float k=dot(n,v);
  vec3 r=reflect(-v,n),t=refract(-v,n,.66);float f=.055+.945*pow(1.-k,5.);
  vec2 uv=gl_FragCoord.xy*uPx2;vec3 bg=texture2D(uX,uv+t.xy*vec2(1./uA,1.)*.17).rgb;
  float mid=sqrt(max(0.,1.-vU.y*vU.y)),path=mix(.3,1.5,pow(1.-k,1.3))*(.35+.65*mid);
  vec3 body=bg*exp(-vec3(3.1,1.45,.2)*path)*1.06+vec3(.0,.028,.17)*path;
  float run=fract(vU.x-uT*.045);run=min(run,1.-run);float glow=exp(-run*run*2600.);
  body=mix(body,vec3(1.32,.6,.13),clamp(exp(-run*run*300.)*.42*mid+glow*mid*.8,0.,1.));
  vec3 c=mix(body,env(r),clamp(f*1.25+.07,0.,1.));
  c+=vec3(1.,.93,.86)*smoothstep(.965,1.,abs(vU.y))*.16;
  gl_FragColor=vec4(c*uFade,uFade);}`)
const RINGS=360,SIDES=36,bBand=(()=>{const d=[];for(let i=0;i<=RINGS;i++)for(let j=0;j<=SIDES;j++)d.push(i/RINGS,j/SIDES);return buf(new Float32Array(d))})()
const bandIx=gl.createBuffer();{const d=[];for(let i=0;i<RINGS;i++)for(let j=0;j<SIDES;j++){const a=i*(SIDES+1)+j,b=a+SIDES+1;d.push(a,b,a+1,a+1,b,b+1)}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,bandIx);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(d),gl.STATIC_DRAW)}

/* a handful of moving sprites, such as the ferry's reflection */
const SPRITE=compile(`attribute vec4 a,c;uniform float uPx;varying vec4 vC;varying float vS;void main(){vC=c;vS=a.w;gl_Position=vec4(a.xy,0.,1.);gl_PointSize=a.z*uPx;}`,
`varying vec4 vC;varying float vS;void main(){vec2 q=(gl_PointCoord-.5)*2.;q.y*=vS;float r=dot(q,q);float m=exp(-r*4.)*(1.-smoothstep(.7,1.,r));gl_FragColor=vec4(vC.rgb*vC.a*m,0.);}`)

/* ---------- glow and the finished picture ---------- */
const DOWN=compile(FULL,`varying vec2 v;uniform sampler2D uX;uniform vec2 uE;uniform float uCut;
vec3 s(vec2 o){vec3 c=min(texture2D(uX,v*.5+.5+o*uE).rgb,vec3(6.));float l=max(c.r,max(c.g,c.b));return uCut>0.?c*smoothstep(uCut,uCut+.55,l):c;}
void main(){vec3 c=s(vec2(0.))*4.+s(vec2(1.,1.))+s(vec2(-1.,1.))+s(vec2(1.,-1.))+s(vec2(-1.,-1.));gl_FragColor=vec4(c/8.,1.);}`)
const UP=compile(FULL,`varying vec2 v;uniform sampler2D uX;uniform vec2 uE;uniform float uK;
vec3 s(vec2 o){return texture2D(uX,v*.5+.5+o*uE).rgb;}
void main(){vec3 c=s(vec2(0.))*4.+(s(vec2(1.,0.))+s(vec2(-1.,0.))+s(vec2(0.,1.))+s(vec2(0.,-1.)))*2.+s(vec2(1.,1.))+s(vec2(-1.,1.))+s(vec2(1.,-1.))+s(vec2(-1.,-1.));gl_FragColor=vec4(c/16.*uK,1.);}`)
const FINAL=compile(FULL,`varying vec2 v;uniform sampler2D uX,uB;uniform float uGlow,uWhite,uVig,uT;${HASH}
void main(){vec2 u=v*.5+.5;vec3 c=texture2D(uX,u).rgb+texture2D(uB,u).rgb*uGlow;
  c*=1.-uVig*smoothstep(.55,1.75,length(v*vec2(1.,.85)));
  c=mix(c,.78+.22*(1.-exp(-(c-.78)/.3)),step(.78,c));
  c+=(h2(gl_FragCoord.xy+fract(uT)*61.)-.5)*.016*(1.-uWhite);
  gl_FragColor=vec4(mix(c,vec3(1.),uWhite),1.);}`)

const bQuad=buf(new Float32Array([-1,-1,3,-1,-1,3])),bSeed=buf(seed),bCity=buf(city),bWall=buf(new Float32Array(tris))
const SP=64,sprites=new Float32Array(SP*8),bSprite=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bSprite);gl.bufferData(gl.ARRAY_BUFFER,sprites,gl.DYNAMIC_DRAW)
const skyT=target(),sceneT=target(),waterT=target(),mips=Array.from({length:6},target),msF=gl.createFramebuffer(),msR=gl.createRenderbuffer(),msD=gl.createRenderbuffer()
const full=P=>{bind(P,'p',bQuad,2);gl.drawArrays(gl.TRIANGLES,0,3)}

/* ---------- colours by scene ---------- */
const hex=h=>[1,3,5].map(i=>parseInt(h.substr(i,2),16)/255)
const KEYS=[ // top, middle, horizon, sun, glow, cloud, glow strength of lights, vignette
 ['#0a1c63','#2a53bf','#93a8ea','#ff9f6b',.8,.95,.62,.3],
 ['#0b1f6b','#1f489f','#7f95dd','#ff9f6b',.62,.8,.72,.34],
 ['#0c2470','#163b9b','#2453c4','#6fa6ff',.2,0,.72,.34],
 ['#0b2168','#153a9c','#2a5fd0','#6fa6ff',.2,0,.6,.34],
 ['#0f2a83','#2c55bd','#b98fb4','#ffa679',.62,.8,.52,.32],
 ['#173d9f','#2a5bcb','#e59a92','#ffb27d',.55,.35,.66,.26],
 ['#5a93f6','#b9ceff','#ffd0c2','#ffae86',1,.7,.2,0],
 ['#ffffff','#ffffff','#ffffff','#ffffff',0,0,0,0]].map(k=>k.map(v=>typeof v==='string'?hex(v):v))
const key=(st,n)=>{const i=Math.min(KEYS.length-2,Math.floor(st)),t=ease(st-i),a=KEYS[i][n],b=KEYS[i+1][n];return typeof a==='number'?lerp(a,b,t):a.map((v,j)=>lerp(v,b[j],t))}

/* ---------- size, scroll, pointer ---------- */
let W,H,A,dpr,tops=[],end=0,quality=1,roof=1,rest0=0,leave=[],view=1,tight=0
const words=[...chapters[0].querySelectorAll('h1,p:not(.hint),.actions')]
/* a height within the part that shows, as a height in the whole picture */
const seen=y=>1-(1-y)*view
function size(){
  const r=canvas.getBoundingClientRect();W=r.width;H=r.height;A=W/H
  dpr=Math.min(devicePixelRatio||1,small?2:1.75)*quality
  const w=Math.round(W*dpr),h=Math.round(H*dpr)
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  const k=Math.min(1,(small?.7:1)/dpr*quality)
  fit(skyT,w*k,h*k);fit(sceneT,w,h);fit(waterT,w,h);mips.forEach((m,i)=>fit(m,w/2**(i+1),h/2**(i+1)))
  gl.bindRenderbuffer(gl.RENDERBUFFER,msR);if(samples)gl.renderbufferStorageMultisample(gl.RENDERBUFFER,samples,FMT[0],w,h);else gl.renderbufferStorage(gl.RENDERBUFFER,FMT[0],w,h)
  gl.bindFramebuffer(gl.FRAMEBUFFER,msF);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,msR)
  gl.bindRenderbuffer(gl.RENDERBUFFER,msD);if(samples)gl.renderbufferStorageMultisample(gl.RENDERBUFFER,samples,gl.DEPTH_COMPONENT16,w,h);else gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h)
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,msD)
  /* on phones the picture is as tall as the screen without the browser's bars; `view` is the part that always shows */
  view=A<1?Math.min(1,copies[1].offsetHeight/H):1;tight=W<600&&A<1?clamp((1.95-H*view/W)/.32,0,1.5):0
  const top=story.getBoundingClientRect().top+scrollY
  /* the tower's tip stays below any words it stands behind */
  const cr=chapters[0].getBoundingClientRect().top,hz=seen(A<1?-.4:-.5),tx=(A<.75?.56:lerp(.56,.6,clamp((A-1)/.6)))*W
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
/* how far a number has opened up: 0 a number, 1 what is behind it */
const turning=i=>{const v=innerHeight;return ease(clamp((scrollY-tops[i]-v*.12)/(v*.95)))}
let mx=0,my=0,px=0,py=0,yaw=0,spin=0,drag=null,hand=0,rest=0,held=false,heldAt=0,over=false,lamp=0,C=[0,0,1,1],shift=0
const point=e=>{mx=e.clientX/innerWidth*2-1;my=e.clientY/innerHeight*2-1}
addEventListener('pointermove',e=>{point(e);over=!e.target.closest?.('a,button,header,h1');if(drag!==null){const m=e.clientX-drag;drag=e.clientX;held?rest=hand+=m*.007:spin+=m*.006}},{passive:true})
addEventListener('pointerdown',e=>{point(e);over=!e.target.closest?.('a,button,header')},{passive:true})
document.documentElement.addEventListener('pointerleave',()=>over=false)
for(const i of [4,6])chapters[i].addEventListener('pointerdown',e=>{if(e.target.closest('a,button')||e.pointerType==='mouse'&&e.target.closest('h2,p'))return;drag=e.clientX;held=i===4;if(e.pointerType==='mouse')e.preventDefault()})
/* let go, and the number settles on whichever side is nearer: the number or the person */
const drop=()=>{if(drag!==null&&held){const a=turn*PI/2;rest=Math.round((a+hand)/(PI/2))*PI/2-a;heldAt=turn}drag=null;held=false}
for(const e of ['pointerup','pointercancel','blur'])addEventListener(e,drop)

/* ---------- who is behind the window ---------- */
const PEOPLE=['A nurse, starting at seven','Someone wrapping a present','A baker, already up','A student with one more chapter','A dad warming a bottle','Someone closing the books','A dispatcher on the late shift','Two friends who lost track of time','Someone waiting on a result','An analyst with a nine o’clock','Someone writing home','A cleaner with three floors to go','A grandmother on a video call','Someone learning to code','A driver’s first coffee','Someone who just got the job']
const near=lit.filter(w=>w[2]===0)
let chosen=null,still_=0
function people(sky,dt){
  const x=(mx-C[0]+shift)/C[2],y=(-my*innerHeight/H+(1-innerHeight/H)-C[1])/C[3]
  let hit=null
  if(over&&scene<.12&&born>2&&y>.0&&y<.72){let best=.0022;for(const w of near){const d=(w[0]-x)**2+((w[1]-y)*1.1)**2;if(d<best){best=d;hit=w}}}
  if(hit){if(!chosen||((chosen[0]-x)**2+(chosen[1]-y)**2>.0016)){chosen=hit;const wx=(C[0]+hit[0]*C[2]-shift+1)/2*W,wy=(1-(C[1]+hit[1]*C[3]))/2*H
      who.dataset.name=PEOPLE[Math.abs(Math.round(hit[0]*911+hit[1]*577))%PEOPLE.length];who.style.transform=`translate(${wx.toFixed(1)}px,${wy.toFixed(1)}px)`;who.classList.toggle('left',wx>W-260)}}
  else chosen=null
  who.classList.toggle('on',!!chosen)
  lamp+=((chosen?1:0)-lamp)*Math.min(1,dt*7)
  return chosen?[chosen[0],chosen[1]]:last_
}
let last_=[0,.2]

/* ---------- the amber light: one person, from headline to headline ---------- */
const stops=[chapters[0].querySelector('.stop'),null,null,null,null,$('.note .lamp'),chapters[6].querySelector('.stop')]
function place(i,sky,t){
  const px=(x,y,s)=>[(x+1)/2*W,(1-y)/2*H,s],n=A<1
  if(i===1)return px(num[0]+firstC*num[2]/A,num[1]+.7*num[2],(num[2]*H*.0092+2.6)/19.8)
  if(i===2)return px(lerp(n?-.4:.12,n?.72:.8,Math.sin(t*.22)*.5+.5),stream[0],n?.62:.85)
  if(i===3)return px(hub[0],hub[1]+hub[2]*1.42,n?.5:.7)
  if(i===4){const f=fig,b=lerp3(pose(REST*2*PI)[0],pose(f.ph*2*PI)[0],f.live),v=turnBy(.012,.2,b[2]),x=f.nm*numC,z=b[0]+v[0],y=lerp(b[1]+v[1],.7,f.nm)
    const cs=Math.cos(f.th),sn=Math.sin(f.th),p=1/(1+(z*cs-x*sn)*.22*(1-f.nm));return px(f.x+(x*cs+z*sn)*f.s*p/A,f.y+y*f.s*p,(f.s*H*.0092+2.6)/19.8)}
  const r=stops[i].getBoundingClientRect()
  if(i===0||i===6){const fs=parseFloat(getComputedStyle(stops[i]).fontSize);return[r.left-sky.left+r.width*.5+fs*.045,r.top-sky.top+r.height*.5+fs*(i?.262:.275),fs*.165/19.8]}
  return[r.left-sky.left+r.width/2,r.top-sky.top+r.height/2,r.width/19.8]
}

/* ---------- frame ---------- */
const lerp3=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t))
let scene=0,turn=0,grow=0,walk=REST,fig={x:0,y:0,s:1,nm:1,th:0,live:0,ph:REST},num=[0,0,1],hub=[0,0,1,0],stream=[0,1],time=0,born=0,last=0,running=false,paused=false,slow=0,frames=0
function draw(dt){
  const sky=canvas.getBoundingClientRect()
  px+=(mx-px)*Math.min(1,dt*3);py+=(my-py)*Math.min(1,dt*3);yaw+=(spin-yaw)*Math.min(1,dt*7)
  const n=A<1?1:0,low=seen(n?-.42:-.44)
  /* the waterline: down as the story goes into the data, up again when it comes back out */
  const ground=(l=>{const i=Math.min(l.length-2,Math.floor(scene));return lerp(l[i],l[i+1],ease(scene-i))})([seen(n?-.4:-.5),low,-1.35,-1.35,low,-.98,seen(n?-.42:-.36),seen(n?-.42:-.36)])
  const scale=Math.min(n?.7:.86,roof),cx=A<.75?.12:lerp(.12,.2,clamp((A-1)/.6))
  C=[cx,ground,scale/A,scale];shift=px*.02
  const zoom=1+Math.pow(clamp(scene),1.5)*2.4,Z=[C[0]+.4*C[2],ground,zoom]
  const on=shot?1:clamp(born/2.8),wet=Math.max(1-ease(clamp((scene-1.1)/.6)),ease(clamp((scene-3.2)/.5))*(1-ease(clamp((scene-4.2)/.6))))
  const van=n?0:.475
  const sunX=lerp(lerp(C[0]+.86*C[2],van,ease(clamp(scene))),n?.16:.5,clamp(scene-3)),sunY=Math.max(ground,-1.1)+lerp(lerp(0,.05,clamp(scene-3)),n?.07:.09,ease(clamp(scene-5)))
  /* the wrong number, the pipeline, the warehouse, then the right number and its person */
  const big=w=>Math.min(n?.42:.76,(n?1.74:1.02)*A/w)*view,deep=ground-low
  num=[n?0:lerp(.42,.45,grow),seen(n?-.52-.06*tight:-.62)+deep*(scene>1?1:0)+(n?.13*view:.26)*grow,big(firstW)*(1-(n?.2:.08)*grow)]
  stream=[seen(n?-.31-.15*tight:-.42),(n?.44*(1-.2*tight):.5)*view]
  hub=[n?.16:.53,seen(n?-.38-.17*tight:-.1),n?Math.min(.5*A,.36-.05*tight)*view:Math.min(.46,.3*A),.62+Math.sin(time*.1)*.16+px*.25]
  {const th=turn*PI/2+hand,c=Math.abs(Math.cos(th)),nm=ease(clamp((c-.2)/.6)),live=1-ease(clamp(nm*1.6))
    walk+=dt*live*.95
    fig={nm,th,live,ph:walk,s:lerp((n?.94-.22*tight:1.18)*view,big(numW),nm),x:lerp(n?0:.5,n?0:.42,nm),y:seen(lerp(n?-.74-.08*tight:-.7,n?-.52-.06*tight:-.62,nm))+(scene>3&&scene<5?deep:0)}}
  const wall=1-ease(clamp((scene-.3)/.55)),day=ease(clamp(scene-5.1))
  gl.disable(gl.BLEND)
  /* sky */
  into(skyT);gl.useProgram(SKY.p);let u=SKY.u
  tex(0,noiseTex,u.uN);gl.uniform3fv(u.uTop,key(scene,0));gl.uniform3fv(u.uMid,key(scene,1));gl.uniform3fv(u.uHor,key(scene,2));gl.uniform3fv(u.uSun,key(scene,3))
  gl.uniform1f(u.uA,A);gl.uniform1f(u.uHz,ground);gl.uniform1f(u.uGlow,key(scene,4));gl.uniform1f(u.uT,time);gl.uniform1f(u.uCloud,key(scene,5));gl.uniform1f(u.uSea,ease(clamp((scene-5.05)/.95)));gl.uniform1f(u.uUnder,1-ease(clamp(scene-3.2)))
  gl.uniform2f(u.uSunAt,sunX,sunY);full(SKY)
  /* buildings */
  gl.bindFramebuffer(gl.FRAMEBUFFER,msF);gl.viewport(0,0,canvas.width,canvas.height)
  gl.useProgram(COPY.p);tex(0,skyT.t,COPY.u.uX);full(COPY)
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
  const who_=people(sky,dt);last_=who_
  const ferry=[-1.9+((time*.012+.95)%1)*4.2,-.105]
  const walls=(from,num)=>{
    gl.useProgram(WALL.p);const u=WALL.u;bind(WALL,'p',bWall,4,32,0);bind(WALL,'q',bWall,4,32,16)
    gl.uniform4fv(u.uC,C);gl.uniform3fv(u.uZ,Z);gl.uniform2f(u.uPar,shift,0);gl.uniform2f(u.uAt,ferry[0],ferry[1]);gl.uniform1f(u.uFade,wall);gl.uniform1f(u.uT,time);gl.uniform1f(u.uOn,on)
    gl.uniform1f(u.uPix,2/(H*dpr*scale));gl.uniform1f(u.uSunX,sunX);gl.uniform3fv(u.uHaze,key(scene,2).map((v,i)=>lerp(v,key(scene,1)[i],.42)));gl.uniform3f(u.uPtr,who_[0],who_[1],lamp)
    gl.drawArrays(gl.TRIANGLES,from,num)}
  if(wall>0)walls(0,wallCount)
  /* the glass loop */
  const glass=ease(clamp((scene-5.42)/.5)),loopAt=[n?0:.51,n?seen(-.2-.24*tight):.08],loopR=n?Math.min(.57*A,.4*view)*(1-.14*tight):Math.min(.6,.295*A),tilt=[Math.sin(time*.12)*.3+px*.28+yaw,-.18+Math.sin(time*.09)*.08+py*.14]
  if(glass>0){
    const band=()=>gl.drawElements(gl.TRIANGLES,RINGS*SIDES*6,gl.UNSIGNED_SHORT,0)
    gl.enable(gl.DEPTH_TEST);gl.clearDepth(0);gl.depthFunc(gl.GREATER);gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(GLASS.p);const u=GLASS.u
    tex(0,skyT.t,u.uX);for(const [k,j] of [['uTop',0],['uMid',1],['uHor',2],['uSun',3]])if(u[k])gl.uniform3fv(u[k],key(scene,j))
    gl.uniform1f(u.uA,A);gl.uniform1f(u.uR,loopR);gl.uniform2fv(u.uTurn,tilt);gl.uniform2fv(u.uLoop,loopAt);gl.uniform2f(u.uPx2,1/canvas.width,1/canvas.height);gl.uniform2f(u.uSunAt,sunX,sunY);gl.uniform1f(u.uFade,glass);gl.uniform1f(u.uT,time)
    bind(GLASS,'p',bBand,2);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,bandIx);band()
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,msF);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,waterT.f);gl.blitFramebuffer(0,0,waterT.w,waterT.h,0,0,waterT.w,waterT.h,gl.COLOR_BUFFER_BIT,gl.NEAREST)
    gl.bindFramebuffer(gl.FRAMEBUFFER,msF);gl.clearDepth(1);gl.depthFunc(gl.LESS);gl.clear(gl.DEPTH_BUFFER_BIT);tex(0,waterT.t,u.uX);band();gl.disable(gl.DEPTH_TEST)
  }
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,msF);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,sceneT.f)
  gl.blitFramebuffer(0,0,sceneT.w,sceneT.h,0,0,sceneT.w,sceneT.h,gl.COLOR_BUFFER_BIT,gl.NEAREST)
  let cur=sceneT
  /* water */
  if(wet>0&&ground>-1){
    gl.disable(gl.BLEND);into(waterT);gl.useProgram(WATER.p);u=WATER.u
    tex(0,sceneT.t,u.uX);tex(1,noiseTex,u.uN);gl.uniform1f(u.uA,A);gl.uniform1f(u.uHz,ground);gl.uniform1f(u.uT,time);gl.uniform1f(u.uWet,wet);gl.uniform1f(u.uRough,lerp(1,.5,clamp(scene)));gl.uniform3f(u.uDeep,.022,.055,.215);gl.uniform3fv(u.uSun,key(scene,3));gl.uniform2f(u.uSunAt,sunX,sunY)
    full(WATER);cur=waterT;gl.enable(gl.BLEND)
  }
  into(cur)
  if(wall>.02)walls(wallCount,ferryCount)
  /* the amber light */
  const i=Math.min(5,Math.floor(scene)),t=ease(clamp(scene-i)),from=place(i,sky,time),to=place(i+1,sky,time)
  let lx=lerp(from[0],to[0],t),ly=lerp(from[1],to[1],t)-Math.sin(Math.PI*t)*H*(i===0?-.06:.09),ls=lerp(from[2],to[2],t)+Math.sin(Math.PI*t)*.35
  if(scene>.02&&scene<5.98)ly=clamp(ly,H*.12,H*.9)
  const show=shot?1:ease(clamp((born-1.5)/.7)),drop=(1-show)*-H*.1
  someone.style.transform=`translate(${lx.toFixed(1)}px,${(ly+drop).toFixed(1)}px) scale(${(ls*(1+.04*Math.sin(time*1.8))*(1+(1-show)*1.5)).toFixed(3)})`
  someone.style.opacity=show.toFixed(3)
  /* points */
  const pr=hold.getBoundingClientRect(),ph=phone.offsetHeight,pw=phone.offsetWidth
  gl.useProgram(DOTS.p);bind(DOTS,'a',bSeed,4);bind(DOTS,'b',bCity,4);bind(DOTS,'c',bBone,4);bind(DOTS,'d',bNorm,4);bind(DOTS,'e',bDigit,2);bind(DOTS,'f',bFirst,2);u=DOTS.u
  tex(0,poseTex,u.uPose);gl.uniform4f(u.uFig,fig.x,fig.y,fig.s,fig.nm);gl.uniform4f(u.uGo,fig.ph%1,fig.live,fig.th,seen(n?-.8:-.8));gl.uniform1f(u.uGlass,glass)
  gl.uniform4f(u.uNum,...num,grow);gl.uniform4fv(u.uHub,hub);gl.uniform3f(u.uStream,...stream,clamp(num[2]*H/2/342*Math.sqrt(52e3/count),.5,.85))
  {const h=(fig.s*H/2)**2,ink=v=>clamp(Math.pow((v*H/2)**2/117e3,.55)*52e3/count*.3,.16,.7);gl.uniform3f(u.uInk,clamp(Math.pow(h/282e3,.6)*52e3/count*.26,.1,.55),ink(fig.s),ink(num[2])*(small?1.15:.85))}
  gl.uniform1f(u.uT,time);gl.uniform1f(u.uS,scene);gl.uniform1f(u.uA,A);gl.uniform1f(u.uPx,dpr*clamp(H/860,.8,1.35));gl.uniform1f(u.uDay,day);gl.uniform1f(u.uNarrow,n);gl.uniform1f(u.uHz,ground)
  gl.uniform4fv(u.uC,C);gl.uniform3fv(u.uZ,Z);gl.uniform2f(u.uPar,shift,0)
  gl.uniform3f(u.uLight,lx/W*2-1,1-ly/H*2,clamp((scene-1.2)*2)*clamp((scene-.5)*2)*(1-clamp(scene-5.4)))
  gl.uniform4f(u.uPhone,(pr.left-sky.left+pr.width/2)/W*2-1,1-(pr.top-sky.top+pr.height/2)/H*2,pw/W,ph/H)
  gl.uniform2fv(u.uTurn,tilt)
  gl.uniform2fv(u.uLoop,loopAt);gl.uniform1f(u.uR,loopR)
  gl.drawArrays(gl.POINTS,0,count)
  /* warning lights on the towers, and the ferry's lamps */
  if(wall>0){
    let c=0;const put=(x,y,z,st,r,g,b,a)=>{sprites.set([x,y,z,st,r,g,b,a],c*8);c++}
    for(const [bx,by,o] of [[.668,.672,0],[.852,.602,.4],[.569,.452,.8],[0,1,.2]]){const X=C[0]+bx*C[2],a=Math.pow(.5+.5*Math.sin(time*2.4+o*6),8)*wall*on;put(Z[0]+(X-Z[0])*zoom-shift,ground+by*C[3]*zoom,11,1,2.2,.3,.2,a)}
    for(let i=0;i<8;i++){const fx=C[0]+(ferry[0]+(i-3.5)*.012)*C[2]*zoom-shift,fy=C[1]+(ferry[1]-.03)*C[3];put(fx,fy,17,.55,1.2,.78,.36,.075*wall*on)}
    gl.useProgram(SPRITE.p);gl.bindBuffer(gl.ARRAY_BUFFER,bSprite);gl.bufferSubData(gl.ARRAY_BUFFER,0,sprites);bind(SPRITE,'a',bSprite,4,32,0);bind(SPRITE,'c',bSprite,4,32,16);gl.uniform1f(SPRITE.u.uPx,dpr*clamp(H/860,.8,1.35));gl.drawArrays(gl.POINTS,0,c)
  }
  /* glow */
  gl.disable(gl.BLEND);gl.useProgram(DOWN.p)
  let src=cur;const cut=lerp(.82,1.02,day)
  mips.forEach((m,i)=>{into(m);tex(0,src.t,DOWN.u.uX);gl.uniform2f(DOWN.u.uE,.75/m.w,.75/m.h);gl.uniform1f(DOWN.u.uCut,i?0:cut);full(DOWN);src=m})
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.useProgram(UP.p)
  for(let i=mips.length-1;i>0;i--){into(mips[i-1]);tex(0,mips[i].t,UP.u.uX);gl.uniform2f(UP.u.uE,1/mips[i].w,1/mips[i].h);gl.uniform1f(UP.u.uK,.92);full(UP)}
  gl.disable(gl.BLEND);into(null);gl.useProgram(FINAL.p);u=FINAL.u
  tex(0,cur.t,u.uX);tex(1,mips[0].t,u.uB);gl.uniform1f(u.uGlow,key(scene,6));gl.uniform1f(u.uWhite,ease(clamp((scene-6.1)/.8)));gl.uniform1f(u.uVig,key(scene,7));gl.uniform1f(u.uT,time);full(FINAL)
  /* names beside the four systems and the three floors of the warehouse */
  tags.forEach((el,i)=>{const at=i<4?[n?-.8+.38*i:.05+.235*i,seen(-.8)-.04]:[n?-.9:hub[0]-hub[2]*1.36/A,hub[1]+(i-5)*.8*hub[2]+(n?.02:0)],on=i<4?ease(clamp((grow-.45)/.4))*(1-clamp((scene-1.05)*5)):ease(clamp((scene-2.75-(i-4)*.06)*6))*(1-clamp((scene-3.1)*5))
    el.style.opacity=on.toFixed(3);if(on>0)el.style.transform=`translate(${((at[0]+1)/2*W).toFixed(1)}px,${((1-at[1])/2*H).toFixed(1)}px)`})
  /* words fade as they leave, so they never run under the menu */
  copies.forEach((c,i)=>{const up=(i?0:rest0)-c.getBoundingClientRect().top;c.style.opacity=(1-clamp(up/leave[i])).toFixed(3)})
  hint.style.opacity=(1-clamp(scene*7)).toFixed(3)
  phone.classList.toggle('in',scene>4.5&&scene<5.55)
  phone.style.setProperty('--ry',(px*11-7).toFixed(2)+'deg');phone.style.setProperty('--rx',(-py*7+2).toFixed(2)+'deg');phone.style.setProperty('--sh',(50+px*60).toFixed(1)+'%')
  for(const [i,v] of [[1,grow],[4,turn]])chapters[i].style.setProperty('--late',ease(clamp((v-.25)/.45)).toFixed(3))
  const past=scrollY>story.offsetTop+end-90
  header.classList.toggle('solid',past);header.classList.toggle('day',past||scene>5.55)
}
function frame(now){
  if(!running)return
  requestAnimationFrame(frame)
  const dt=Math.min(.05,(now-last)/1000||.016);last=now
  if(!paused)time+=dt
  born+=dt
  const w=wanted(),k=1-Math.exp(-dt*(paused?30:7));scene+=(w-scene)*k;if(Math.abs(w-scene)<.0005)scene=w
  grow+=(turning(1)-grow)*k;turn+=(turning(4)-turn)*k;if(!held){if(Math.abs(turn-heldAt)>.03)rest=0;hand+=(rest-hand)*Math.min(1,dt*5)}
  draw(dt)
  /* draw fewer pixels, then fewer points, if the device can't keep up */
  if(document.hasFocus()&&++frames>40){slow=slow*.95+dt*50;if(frames>100&&slow>21&&quality>.45){quality-=.15;count=Math.round(count*.85);frames=0;slow=0;size()}}
}
function run(on){if(on===running)return;running=on;if(on){last=performance.now();requestAnimationFrame(frame)}}
story.classList.add('live');pause.hidden=false;size()
/* a page opened part way down starts there instead of playing through */
scene=wanted();grow=turning(1);turn=turning(4);time=40;draw(.016)
const figures=()=>{people3();draw(0)};document.fonts?.load?document.fonts.load('800 100px Manrope').then(figures,figures):figures()
addEventListener('resize',()=>{size();draw(0)});document.fonts?.ready.then(()=>{size();draw(0)});addEventListener('load',()=>{size();draw(0)})
new IntersectionObserver(([e])=>{run(e.isIntersecting);if(!e.isIntersecting)header.classList.add('solid','day')}).observe(story)
pause.onclick=()=>{paused=!paused;pause.setAttribute('aria-label',paused?'Play motion':'Pause motion');pause.querySelector('path').setAttribute('d',paused?'M5 3L17 10L5 17Z':'M5 3h3v14H5zm7 0h3v14h-3z')}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();run(false);document.documentElement.classList.remove('gl');story.classList.remove('live');pause.hidden=true})
/* for checks and for remaking the still picture: skyAt(scene, seconds, tower height, how far the numbers have opened up) */
window.skyAt=(st,t=40,tall,q=1)=>{running=false;if(tall)roof=tall;time=t;born=9;scene=st;grow=turn=q;hand=0;walk=REST+t*.95;draw(0);return canvas}
window.skyInfo=()=>({quality,count,dpr,hdr:!!hdr,samples,scene,turn,side:fig.nm})
}
}
