/* The sky behind the story: Toronto from the lake at blue hour, a wet runway, a stream of records,
   a phone, and the infinity loop above the clouds at sunrise. Plain WebGL 2, no library.
   `stage` (0 to 5) follows the scroll. Each frame: sky and clouds (half size), buildings, water,
   points of light, glow, then the finished picture.
   Without WebGL 2, with reduced motion or with data saver on, the page keeps its still pictures. */
{
const story=document.querySelector('#story'),canvas=document.querySelector('#lights')
const still=matchMedia('(prefers-reduced-motion:reduce)').matches||navigator.connection?.saveData
const shot=/[?&]shot/.test(location.search)
const gl=!still&&canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:shot})
if(gl)start()

function start(){
const $=s=>document.querySelector(s)
const chapters=[...story.querySelectorAll('.ch')],copies=chapters.map(c=>c.querySelector('.copy')),someone=$('#someone'),header=$('#top')
const phone=$('#phone'),hold=$('.hold'),board=$('.flaps'),flaps=[...board.children],pause=$('#pause'),who=$('#who'),hint=$('.hint')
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
    float a=n2(w*vec2(2.2,3.)+vec2(uT*.35,uT*.7))-.5,b=n2(w*vec2(5.1,8.)+vec2(-uT*.5,uT*1.1))-.5,s=n2(vec2(v.x*uA*3.,k*9.-uT*.05))-.5;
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
const DOTS=compile(`attribute vec4 a,b;uniform float uT,uS,uA,uPx,uDay,uNarrow,uHz,uOn;uniform vec4 uC,uPhone;uniform vec3 uZ,uLight;uniform vec2 uTurn,uLoop,uVan,uPar;uniform float uR;
varying vec4 vC;varying vec3 vK;${HASH}
const float PI=3.14159265;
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
    float z,x,h=.0;float f=1.15;
    if(a.z<.022){float i=floor(a.y*70.);z=mod(i*.55-uT*.5,38.5)+.5;x=(a.x<.5?-1.:1.)*1.05;h=.05;col=vec3(1.4,1.2,.86);o.z=11./z+1.;o.w=.6;}
    else if(a.z<.034){float i=floor(a.y*110.);z=mod(i*.35-uT*.5,38.5)+.5;x=0.;col=vec3(1.2,1.25,1.4);o.z=5./z+.9;o.w=.42;}
    else if(a.z<.042){float i=floor(a.y*8.);z=26.+i*1.;x=(floor(a.x*9.)-4.)*.26;col=vec3(1.,.36,.24);o.z=2.6;o.w=.8;}
    else if(a.z<.11){float i=floor(a.y*46.);z=mod(i*.84-uT*.5,38.6)+.7;float r=floor(a.x*10.);x=(r<4.5?-1.:1.)*(2.1+mod(r,5.)*1.7);h=.03;col=mix(vec3(.22,.5,1.5),vec3(.2,1.1,.8),step(.86,h1(r*3.)));o.z=8./z;o.w=.4;}
    else if(a.z<.3){o=vec4((a.x-.5)*2.3,uHz+.004+.035*a.w*a.w*a.w,1.+a.y,.3*(1.-a.w));col=mix(vec3(1.,.72,.42),vec3(.8,.9,1.),step(.7,a.y));return o;}
    else if(a.z<.62){float k=pow(a.y,1.7);o=vec4((a.x-.5)*2.3,uHz-.02-k*1.1,1.+k*2.2,.42*pow(max(0.,sin(uT*(.4+a.w)+a.x*90.)),4.));st=vec2(1.,3.);col=vec3(.7,.82,1.1);return o;}
    else{float g=step(.9972,a.z);o.x=(fract(a.x+uT*.004)-.5)*2.4;o.y=(fract(a.y+uT*.003*(.5+a.w))-.5)*2.4;o.z=g>.5?mix(26.,84.,a.w):1.+a.w;o.w=(g>.5?.05+.06*a.y:.2*a.w*a.w)*mix(mix(.3,1.,smoothstep(-.25,.35,o.x)),.6,uNarrow);col=mix(vec3(1.,.76,.46),vec3(.6,.76,1.2),step(.45,a.x));return o;}
    float mirror=step(.6,a.w);
    float y=uHz-(.5-(mirror>.5?-h*1.4:h))*f/z;
    o.x=uVan.x+x*f/(z*uA)-(uVan.x-.0)*.0;o.y=y;
    float fade=smoothstep(.55,1.1,z);
    if(mirror>.5){st=vec2(2.4,.62);o.z*=2.1;o.w*=.34;}
    o.w*=fade*mix(1.,.5,smoothstep(9.,24.,o.z));o.z=min(o.z,46.);
    return o;
  }
  if(n==2){
    float x=fract(a.x+uT*.024*(.75+.5*h1(floor(a.y*28.)+3.)))*2.7-1.35;
    float k=smoothstep(-.75,.1,x+(h1(lane*51.+1.)-.5)*.42);
    float mid=mix(-.42,-.31,uNarrow),wide=mix(.5,.44,uNarrow);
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
  if(n==3){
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
  return vec4(uLoop+c.xy*per*uR*vec2(1./uA,1.),mix(1.5,2.9,near)*per,mix(.5,.97,near));
}
void main(){
  float f=clamp(uS,0.,4.),i=min(floor(f),3.),t=f-i;
  float d=a.w*.38;t=smoothstep(d,d+.62,t);
  vec3 c0,c1;vec4 p0,p1;vec2 s0,s1;
  if(i<.5){p0=shape(0,c0,s0);p1=shape(1,c1,s1);}
  else if(i<1.5){p0=shape(1,c0,s0);p1=shape(2,c1,s1);}
  else if(i<2.5){p0=shape(2,c0,s0);p1=shape(3,c1,s1);}
  else{p0=shape(3,c0,s0);p1=shape(4,c1,s1);}
  vec4 p=mix(p0,p1,t);vec3 col=mix(c0,c1,t);
  float sw=sin(PI*t);
  p.xy+=sw*vec2(sin(a.z*40.+p.y*3.),cos(a.x*40.+p.x*3.))*vec2(.16/uA,.16);
  float ld=length((p.xy-uLight.xy)*vec2(uA,1.));
  col=mix(col,vec3(1.3,.8,.3),uLight.z*exp(-ld*ld*20.)*(1.-uDay));
  float big=smoothstep(9.,20.,p.z);
  vK=vec3(mix(s0,s1,t),big);
  vC=vec4(col*mix(1.25,1.,uDay),p.w*(1.-smoothstep(4.2,4.8,uS)));
  gl_PointSize=max(1.,p.z*uPx*max(1.,max(vK.x,vK.y)*.6));
  gl_Position=vec4(p.xy,0.,1.);
}`,`
varying vec4 vC;varying vec3 vK;uniform float uDay;
void main(){vec2 q=(gl_PointCoord-.5)*2.*vK.xy;float r=dot(q,q);
  float m=mix(1.-smoothstep(.2,1.,r),(1.-smoothstep(.82,1.,r))*(.55+.45*smoothstep(.3,.95,r)),vK.z);
  float al=vC.w*m;if(al<.004)discard;gl_FragColor=vec4(vC.rgb*al,al*mix(.08,1.,uDay));}`)

/* a handful of moving sprites: the plane, its trail, the ferry's reflection */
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
const skyT=target(),sceneT=target(),waterT=target(),mips=Array.from({length:6},target),msF=gl.createFramebuffer(),msR=gl.createRenderbuffer()
const full=P=>{bind(P,'p',bQuad,2);gl.drawArrays(gl.TRIANGLES,0,3)}

/* ---------- colours by stage ---------- */
const hex=h=>[1,3,5].map(i=>parseInt(h.substr(i,2),16)/255)
const KEYS=[ // top, middle, horizon, sun, glow, cloud, glow strength of lights, vignette
 ['#0a1c63','#2a53bf','#93a8ea','#ff9f6b',.8,.95,.62,.3],
 ['#0b1f6b','#1f489f','#7f95dd','#ff9f6b',.62,.8,.72,.34],
 ['#0c2470','#163b9b','#2453c4','#6fa6ff',.2,0,.72,.34],
 ['#173d9f','#2a5bcb','#e59a92','#ffb27d',.55,.35,.66,.26],
 ['#5a93f6','#b9ceff','#ffd0c2','#ffae86',1,.7,.2,0],
 ['#ffffff','#ffffff','#ffffff','#ffffff',0,0,0,0]].map(k=>k.map(v=>typeof v==='string'?hex(v):v))
const key=(st,n)=>{const i=Math.min(4,Math.floor(st)),t=ease(st-i),a=KEYS[i][n],b=KEYS[i+1][n];return typeof a==='number'?lerp(a,b,t):a.map((v,j)=>lerp(v,b[j],t))}

/* ---------- size, scroll, pointer ---------- */
let W,H,A,dpr,tops=[],end=0,quality=1,roof=1,rest0=0,leave=[1,1,1,1,1]
const words=[...chapters[0].querySelectorAll('h1,p:not(.hint),.actions')]
function size(){
  const r=canvas.getBoundingClientRect();W=r.width;H=r.height;A=W/H
  dpr=Math.min(devicePixelRatio||1,small?2:1.75)*quality
  const w=Math.round(W*dpr),h=Math.round(H*dpr)
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  const k=Math.min(1,(small?.7:1)/dpr*quality)
  fit(skyT,w*k,h*k);fit(sceneT,w,h);fit(waterT,w,h);mips.forEach((m,i)=>fit(m,w/2**(i+1),h/2**(i+1)))
  gl.bindRenderbuffer(gl.RENDERBUFFER,msR);if(samples)gl.renderbufferStorageMultisample(gl.RENDERBUFFER,samples,FMT[0],w,h);else gl.renderbufferStorage(gl.RENDERBUFFER,FMT[0],w,h)
  gl.bindFramebuffer(gl.FRAMEBUFFER,msF);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,msR)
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
let mx=0,my=0,px=0,py=0,yaw=0,spin=0,drag=null,over=false,lamp=0,C=[0,0,1,1],shift=0
const point=e=>{mx=e.clientX/innerWidth*2-1;my=e.clientY/innerHeight*2-1}
addEventListener('pointermove',e=>{point(e);over=!e.target.closest?.('a,button,header,h1');if(drag!==null){spin+=(e.clientX-drag)*.006;drag=e.clientX}},{passive:true})
addEventListener('pointerdown',e=>{point(e);over=!e.target.closest?.('a,button,header')},{passive:true})
document.documentElement.addEventListener('pointerleave',()=>over=false)
chapters[4].addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&!e.target.closest('a,button,h2,p')){drag=e.clientX;e.preventDefault()}})
addEventListener('pointerup',()=>drag=null);addEventListener('blur',()=>drag=null)

/* ---------- who is behind the window ---------- */
const PEOPLE=['A nurse, starting at seven','Someone packing for Lisbon','A baker, already up','A student with one more chapter','A dad warming a bottle','Someone closing the books','A dispatcher on the late shift','Two friends who lost track of time','Someone waiting on a result','A pilot, up before the sun','Someone writing home','A cleaner with three floors to go','A grandmother on a video call','Someone learning to code','A driver’s first coffee','Someone who just got the job']
const near=lit.filter(w=>w[2]===0)
let chosen=null,still_=0
function people(sky,dt){
  const x=(mx-C[0]+shift)/C[2],y=(-my*innerHeight/H+(1-innerHeight/H)-C[1])/C[3]
  let hit=null
  if(over&&stage<.12&&born>2&&y>.0&&y<.72){let best=.0022;for(const w of near){const d=(w[0]-x)**2+((w[1]-y)*1.1)**2;if(d<best){best=d;hit=w}}}
  if(hit){if(!chosen||((chosen[0]-x)**2+(chosen[1]-y)**2>.0016)){chosen=hit;const wx=(C[0]+hit[0]*C[2]-shift+1)/2*W,wy=(1-(C[1]+hit[1]*C[3]))/2*H
      who.dataset.name=PEOPLE[Math.abs(Math.round(hit[0]*911+hit[1]*577))%PEOPLE.length];who.style.transform=`translate(${wx.toFixed(1)}px,${wy.toFixed(1)}px)`;who.classList.toggle('left',wx>W-260)}}
  else chosen=null
  who.classList.toggle('on',!!chosen)
  lamp+=((chosen?1:0)-lamp)*Math.min(1,dt*7)
  return chosen?[chosen[0],chosen[1]]:last_
}
let last_=[0,.2]

/* ---------- the amber light: one person, from headline to headline ---------- */
const stops=[chapters[0].querySelector('.stop'),$('.gate .lamp'),null,$('.note .lamp'),chapters[4].querySelector('.stop')]
function place(i,sky,t){
  if(i===2){const n=A<1,k=(Math.sin(t*.22)*.5+.5);return[lerp(n?.3:.56,n?.86:.9,k)*W,H*(n?.655:.71),n?.62:.85]}
  const r=stops[i].getBoundingClientRect()
  if(i===0||i===4){const fs=parseFloat(getComputedStyle(stops[i]).fontSize);return[r.left-sky.left+r.width*.5+fs*.045,r.top-sky.top+r.height*.5+fs*(i?.262:.275),fs*.165/19.8]}
  return[r.left-sky.left+r.width/2,r.top-sky.top+r.height/2,r.width/19.8]
}

/* ---------- the flaps ---------- */
const firstText=flaps.map(f=>f.textContent);let turned=false,timers=[]
function gate(on){
  if(on===turned)return;turned=on;timers.forEach(clearTimeout);timers=[]
  const roll=on?'QA7':'   '
  flaps.forEach((f,i)=>{const steps=on?[roll[i],f.dataset.to]:[firstText[i]]
    steps.forEach((ch,k)=>timers.push(setTimeout(()=>{f.classList.remove('turn');void f.offsetWidth;f.classList.add('turn');timers.push(setTimeout(()=>f.textContent=ch,130))},on?i*150+k*270:0)))})
  timers.push(setTimeout(()=>board.classList.toggle('new',on),on?720:0))
}

/* ---------- frame ---------- */
let plane=true,stage=0,time=0,born=0,last=0,running=false,paused=false,slow=0,frames=0
function draw(dt){
  const sky=canvas.getBoundingClientRect()
  px+=(mx-px)*Math.min(1,dt*3);py+=(my-py)*Math.min(1,dt*3);yaw+=(spin-yaw)*Math.min(1,dt*7)
  const n=A<1?1:0,hero=n?-.4:-.5
  const ground=lerp(lerp(lerp(hero,n?-.42:-.44,ease(clamp(stage*1.05))),-1.35,ease(clamp(stage-1.05))),lerp(-.98,n?-.42:-.36,ease(clamp(stage-3))),clamp((stage-2)*1.2))
  const scale=Math.min(n?.7:.86,roof),cx=A<.75?.12:lerp(.12,.2,clamp((A-1)/.6))
  C=[cx,ground,scale/A,scale];shift=px*.02
  const zoom=1+Math.pow(clamp(stage),1.5)*2.4,Z=[C[0]+.4*C[2],ground,zoom]
  const on=shot?1:clamp(born/2.8),wet=1-ease(clamp((stage-1.1)/.6))
  const van=n?0:.475
  const sunX=lerp(lerp(C[0]+.86*C[2],van,ease(clamp(stage))),n?.16:.5,clamp(stage-2.5)),sunY=Math.max(ground,-1.1)+lerp(.0,n?.07:.09,ease(clamp(stage-3)))
  const wall=1-ease(clamp((stage-.3)/.55)),day=ease(clamp(stage-3.1))
  gl.disable(gl.BLEND)
  /* sky */
  into(skyT);gl.useProgram(SKY.p);let u=SKY.u
  tex(0,noiseTex,u.uN);gl.uniform3fv(u.uTop,key(stage,0));gl.uniform3fv(u.uMid,key(stage,1));gl.uniform3fv(u.uHor,key(stage,2));gl.uniform3fv(u.uSun,key(stage,3))
  gl.uniform1f(u.uA,A);gl.uniform1f(u.uHz,ground);gl.uniform1f(u.uGlow,key(stage,4));gl.uniform1f(u.uT,time);gl.uniform1f(u.uCloud,key(stage,5));gl.uniform1f(u.uSea,ease(clamp((stage-3.05)/.95)));gl.uniform1f(u.uUnder,1-ease(clamp(stage-2)))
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
    gl.uniform1f(u.uPix,2/(H*dpr*scale));gl.uniform1f(u.uSunX,sunX);gl.uniform3fv(u.uHaze,key(stage,2).map((v,i)=>lerp(v,key(stage,1)[i],.42)));gl.uniform3f(u.uPtr,who_[0],who_[1],lamp)
    gl.drawArrays(gl.TRIANGLES,from,num)}
  if(wall>0)walls(0,wallCount)
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,msF);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,sceneT.f)
  gl.blitFramebuffer(0,0,sceneT.w,sceneT.h,0,0,sceneT.w,sceneT.h,gl.COLOR_BUFFER_BIT,gl.NEAREST)
  let cur=sceneT
  /* water */
  if(wet>0&&ground>-1){
    gl.disable(gl.BLEND);into(waterT);gl.useProgram(WATER.p);u=WATER.u
    tex(0,sceneT.t,u.uX);tex(1,noiseTex,u.uN);gl.uniform1f(u.uA,A);gl.uniform1f(u.uHz,ground);gl.uniform1f(u.uT,time);gl.uniform1f(u.uWet,wet);gl.uniform1f(u.uRough,lerp(1,.5,clamp(stage)));gl.uniform3f(u.uDeep,.022,.055,.215);gl.uniform3fv(u.uSun,key(stage,3));gl.uniform2f(u.uSunAt,sunX,sunY)
    full(WATER);cur=waterT;gl.enable(gl.BLEND)
  }
  into(cur)
  if(wall>.02)walls(wallCount,ferryCount)
  /* the amber light */
  const i=Math.min(3,Math.floor(stage)),t=ease(clamp(stage-i)),from=place(i,sky,time),to=place(i+1,sky,time)
  let lx=lerp(from[0],to[0],t),ly=lerp(from[1],to[1],t)-Math.sin(Math.PI*t)*H*(i===0?-.1:.09),ls=lerp(from[2],to[2],t)+Math.sin(Math.PI*t)*.35
  if(stage>.02&&stage<3.98)ly=clamp(ly,H*.12,H*.9)
  const show=shot?1:ease(clamp((born-1.5)/.7)),drop=(1-show)*-H*.1
  someone.style.transform=`translate(${lx.toFixed(1)}px,${(ly+drop).toFixed(1)}px) scale(${(ls*(1+.04*Math.sin(time*1.8))*(1+(1-show)*1.5)).toFixed(3)})`
  someone.style.opacity=show.toFixed(3)
  /* points */
  const pr=hold.getBoundingClientRect(),ph=phone.offsetHeight,pw=phone.offsetWidth
  gl.useProgram(DOTS.p);bind(DOTS,'a',bSeed,4);bind(DOTS,'b',bCity,4);u=DOTS.u
  gl.uniform1f(u.uT,time);gl.uniform1f(u.uS,stage);gl.uniform1f(u.uA,A);gl.uniform1f(u.uPx,dpr*clamp(H/860,.8,1.35));gl.uniform1f(u.uDay,day);gl.uniform1f(u.uNarrow,n);gl.uniform1f(u.uHz,ground)
  gl.uniform4fv(u.uC,C);gl.uniform3fv(u.uZ,Z);gl.uniform2f(u.uPar,shift,0);gl.uniform2f(u.uVan,van-px*.03,0)
  gl.uniform3f(u.uLight,lx/W*2-1,1-ly/H*2,(stage>.5?clamp((stage-.5)*2):0)*(1-clamp(stage-3.4)))
  gl.uniform4f(u.uPhone,(pr.left-sky.left+pr.width/2)/W*2-1,1-(pr.top-sky.top+pr.height/2)/H*2,pw/W,ph/H)
  gl.uniform2f(u.uTurn,Math.sin(time*.12)*.3+px*.28+yaw,-.18+Math.sin(time*.09)*.08+py*.14)
  gl.uniform2f(u.uLoop,n?0:.51,n?-.2:.08);gl.uniform1f(u.uR,n?Math.min(.57*A,.4):Math.min(.6,.295*A))
  gl.drawArrays(gl.POINTS,0,count)
  /* plane and trail */
  if(stage<.8&&plane){
    const k=(time/46+.38)%1,P=q=>n?[lerp(.05,1.2,q),lerp(-.14,.07,q)]:[lerp(-.35,1.25,q),lerp(.02,.86,Math.pow(q,.8))],f=(1-stage/.8)*clamp(k*8)*clamp((1-k)*8)
    let c=0;const put=(x,y,z,st,r,g,b,a)=>{sprites.set([x,y,z,st,r,g,b,a],c*8);c++}
    for(let i=0;i<44;i++){const q=k-i*.0032;if(q<0)break;const [x,y]=P(q);put(x,y,4.2-i*.045,1,1,.86,.76,.2*f*(1-i/44))}
    const [x,y]=P(k);put(x,y,8,1,1.6,1.4,1.2,1.1*f);if((time*1.1)%1<.12)put(x,y,30,1,2,2,2.2,.9*f)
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
  tex(0,cur.t,u.uX);tex(1,mips[0].t,u.uB);gl.uniform1f(u.uGlow,key(stage,6));gl.uniform1f(u.uWhite,ease(clamp((stage-4.1)/.8)));gl.uniform1f(u.uVig,key(stage,7));gl.uniform1f(u.uT,time);full(FINAL)
  /* words fade as they leave, so they never run under the menu */
  copies.forEach((c,i)=>{const up=(i?0:rest0)-c.getBoundingClientRect().top;c.style.opacity=(1-clamp(up/leave[i])).toFixed(3)})
  hint.style.opacity=(1-clamp(stage*7)).toFixed(3)
  phone.classList.toggle('in',stage>2.5&&stage<3.55)
  phone.style.setProperty('--ry',(px*11-7).toFixed(2)+'deg');phone.style.setProperty('--rx',(-py*7+2).toFixed(2)+'deg');phone.style.setProperty('--sh',(50+px*60).toFixed(1)+'%')
  gate(stage>.9&&stage<2)
  const past=scrollY>story.offsetTop+end-90
  header.classList.toggle('solid',past);header.classList.toggle('day',past||stage>3.55)
}
function frame(now){
  if(!running)return
  requestAnimationFrame(frame)
  const dt=Math.min(.05,(now-last)/1000||.016);last=now
  if(!paused)time+=dt
  born+=dt
  const w=wanted();stage+=(w-stage)*(1-Math.exp(-dt*(paused?30:7)));if(Math.abs(w-stage)<.0005)stage=w
  draw(dt)
  /* draw fewer pixels, then fewer points, if the device can't keep up */
  if(document.hasFocus()&&++frames>40){slow=slow*.95+dt*50;if(frames>100&&slow>21&&quality>.45){quality-=.15;count=Math.round(count*.85);frames=0;slow=0;size()}}
}
function run(on){if(on===running)return;running=on;if(on){last=performance.now();requestAnimationFrame(frame)}}
story.classList.add('live');pause.hidden=false;size()
/* a page opened part way down starts there instead of playing through */
stage=wanted();time=40;draw(.016)
addEventListener('resize',()=>{size();draw(0)});document.fonts?.ready.then(()=>{size();draw(0)});addEventListener('load',()=>{size();draw(0)})
new IntersectionObserver(([e])=>{run(e.isIntersecting);if(!e.isIntersecting)header.classList.add('solid','day')}).observe(story)
pause.onclick=()=>{paused=!paused;pause.setAttribute('aria-label',paused?'Play motion':'Pause motion');pause.querySelector('path').setAttribute('d',paused?'M5 3L17 10L5 17Z':'M5 3h3v14H5zm7 0h3v14h-3z')}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();run(false);story.classList.remove('live');pause.hidden=true})
/* for checks and for remaking the still picture: skyAt(stage, seconds, with the plane, tower height) */
window.skyAt=(st,t=40,p=true,tall)=>{running=false;plane=p;if(tall)roof=tall;time=t;born=9;stage=st;draw(.016);return canvas}
window.skyInfo=()=>({quality,count,dpr,hdr:!!hdr,samples,stage})
}
}
