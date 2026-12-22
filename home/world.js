/* The picture behind the story, in real 3D. Plain WebGL 2, no library.
   One morning in Toronto: the city at blue hour, a number lit in the windows of a tower, the data behind it
   (a pipeline, then a warehouse), the 187 people the right number stands for, and the city above the fog at sunrise.
   Without WebGL 2 or a graphics chip, with reduced motion or with data saver on, the page keeps its still pictures.
   Units: 1 = 100 metres. x east, y up, z towards the viewer; the lake starts at z = 0. Colours are linear. */
{
const story=document.querySelector('#story'),canvas=document.querySelector('#lights')
const still=matchMedia('(prefers-reduced-motion:reduce)').matches||navigator.connection?.saveData
const shot=/[?&]shot/.test(location.search)
const gl=!still&&canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,powerPreference:'high-performance',failIfMajorPerformanceCaveat:true,preserveDrawingBuffer:shot})
if(gl&&(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float')))start();else document.documentElement.classList.remove('gl')

function start(){
const $=s=>document.querySelector(s)
const small=Math.min(screen.width,screen.height)<700
const lerp=(a,b,t)=>a+(b-a)*t,clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),ease=t=>t*t*(3-2*t),span=(v,a,b)=>clamp((v-a)/(b-a)),soft=(v,a,b)=>ease(span(v,a,b))
const mixv=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t)),PI=Math.PI
let s=11;const rnd=()=>(s=(s*16807)%2147483647)/2147483647

/* ---------- small WebGL helpers ---------- */
/* smoothstep is only defined for rising edges and pow for positive numbers. Graphics chips differ in what they do with the rest,
   so both are replaced by versions that always give the same answer */
const HEAD=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
#define STEP_(T,E) T step_(E a,E b,T x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}
STEP_(float,float) STEP_(vec2,float) STEP_(vec3,float) STEP_(vec4,float) STEP_(vec2,vec2) STEP_(vec3,vec3)
#define POW_(T) T pow_(T x,T y){return pow(max(x,0.),y);}
POW_(float) POW_(vec2) POW_(vec3)
float sq(float x){return x*x;}
#define smoothstep step_
#define pow pow_
`
/* what every scene shares: camera, sky, air. Filled once per view (the view itself, and its mirror image) */
const SHARED=`layout(std140) uniform G{mat4 gVP;vec4 gEye,gRx,gRy,gFw,gTop,gMid,gHor,gWarm,gSun,gSunc,gAir,gPx,gPtr;};
const float PI=3.14159265;
float h1(float n){return fract(sin(n)*43758.5453);}
float hash(vec3 p){uvec3 q=uvec3(ivec3(floor(p)))*uvec3(1597334673u,3812015801u,2798796415u);uint n=(q.x^q.y^q.z)*1597334673u;return float(n)*(1./4294967295.);}
vec3 skyBase(vec3 d){
  float y=max(d.y,0.);vec2 h=d.xz/max(length(d.xz),1e-4);float az=.5+.5*dot(h,gSun.xz/length(gSun.xz));az*=az;
  vec3 c=mix(mix(gTop.rgb,gMid.rgb,exp(-y*gMid.w)),gHor.rgb,exp(-y*gHor.w));
  vec3 w=mix(gWarm.rgb,gWarm.rgb*vec3(1.,.62,.36),exp(-y*30.)*clamp(1.-gSun.y*7.,0.,1.));
  return mix(c,w,gWarm.w*az*az*exp(-y*mix(46.,25.,az*az)));}
vec3 sunGlow(vec3 d){float m=max(dot(d,gSun.xyz),0.);return gSunc.rgb*gSunc.w*(pow(m,12.)*.016+pow(m,70.)*.11+pow(m,700.)*.6);}
/* the air between us and a thing: thicker low down, the colour of the sky behind it */
vec3 haze(vec3 c,vec3 P){vec3 q=P-gEye.xyz;float d=length(q);q/=d;float x=d*gAir.x,f=1.-exp(-x*x*exp(-max(P.y,0.)*gAir.y));
  vec3 h=skyBase(normalize(vec3(q.x,.045,q.z)))+sunGlow(normalize(vec3(q.x,max(q.y,.01),q.z)))*.6+gAir.z*vec3(1.,.5,.22)*exp(-max(P.y,0.)*1.6);
  return mix(c,h,f);}
`
/* the opening's shaders are built at once, those of later scenes one by one while the opening plays */
const made=[];let later=false
const build=P=>{P.sh=[[gl.VERTEX_SHADER,P.vs],[gl.FRAGMENT_SHADER,P.fs]].map(([t,src])=>{const x=gl.createShader(t);gl.shaderSource(x,HEAD+src);gl.compileShader(x);return x});P.p=gl.createProgram();for(const x of P.sh)gl.attachShader(P.p,x);gl.linkProgram(P.p)}
const make=(vs,fs)=>{const P={vs,fs,later};made.push(P);if(!later)build(P);return P}
const fault=P=>gl.getProgramParameter(P.p,gl.LINK_STATUS)?'':P.sh.map(x=>gl.getShaderInfoLog(x)).join('\n')+gl.getProgramInfoLog(P.p)||'no reason given'
const use=P=>{
  if(!P.u){if(!P.p)build(P);const f=fault(P);if(f)throw Error(f)
    P.u={};for(let i=0,n=gl.getProgramParameter(P.p,gl.ACTIVE_UNIFORMS);i<n;i++){const a=gl.getActiveUniform(P.p,i),l=gl.getUniformLocation(P.p,a.name);if(l)P.u[a.name]=l}
    const b=gl.getUniformBlockIndex(P.p,'G');if(b!==gl.INVALID_INDEX)gl.uniformBlockBinding(P.p,b,0)}
  gl.useProgram(P.p);inUse=P;unit=0;if(P.u.uN)set(P,{uN:noiseT});if(P.u.uCl)set(P,{uCl:cloudT});return P}
let unit=0,inUse=null
/* set uniforms by name: numbers, vectors, matrices, textures */
const set=(P,o)=>{for(const k in o){const l=P.u[k],v=o[k];if(!l)continue
  if(typeof v==='number')gl.uniform1f(l,v);else if(v instanceof WebGLTexture){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,v);gl.uniform1i(l,unit++)}
  else if(v.length===2)gl.uniform2fv(l,v);else if(v.length===3)gl.uniform3fv(l,v);else if(v.length===4)gl.uniform4fv(l,v);else gl.uniformMatrix4fv(l,false,v)}}
const buffer=(d,kind=gl.ARRAY_BUFFER,how=gl.STATIC_DRAW)=>{const b=gl.createBuffer();gl.bindBuffer(kind,b);gl.bufferData(kind,d,how);return b}
/* a vertex layout: [buffer, floats per vertex, [[location, size], ...], per instance?] */
const layout=(...parts)=>{const v=gl.createVertexArray();gl.bindVertexArray(v)
  for(const [b,stride,list,each] of parts){gl.bindBuffer(gl.ARRAY_BUFFER,b);let off=0;for(const [loc,n] of list){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,stride*4,off*4);if(each)gl.vertexAttribDivisor(loc,1);off+=n}}
  gl.bindVertexArray(null);return v}
const none=gl.createVertexArray()
const FILTER=(min,mag=gl.LINEAR,wrap=gl.CLAMP_TO_EDGE)=>{for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,min],[gl.TEXTURE_MAG_FILTER,mag],[gl.TEXTURE_WRAP_S,wrap],[gl.TEXTURE_WRAP_T,wrap]])gl.texParameteri(gl.TEXTURE_2D,k,v)}
const target=mip=>({t:gl.createTexture(),f:gl.createFramebuffer(),w:0,h:0,mip})
const fit=(o,w,h,depth)=>{w=Math.max(1,Math.round(w));h=Math.max(1,Math.round(h));if(o.w===w&&o.h===h)return;o.w=w;o.h=h
  gl.bindTexture(gl.TEXTURE_2D,o.t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,w,h,0,gl.RGBA,gl.HALF_FLOAT,null);if(o.mip)gl.generateMipmap(gl.TEXTURE_2D);FILTER(o.mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR)
  gl.bindFramebuffer(gl.FRAMEBUFFER,o.f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,o.t,0)
  if(depth){o.d=o.d||gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,o.d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,o.d)}}
const into=o=>{gl.bindFramebuffer(gl.FRAMEBUFFER,o?o.f:null);gl.viewport(0,0,o?o.w:canvas.width,o?o.h:canvas.height)}
const FULL=`out vec2 v;void main(){v=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;gl_Position=vec4(v,0.,1.);}`
const FAR=FULL.replace('0.,1.)','1.,1.)')
const full=()=>{gl.bindVertexArray(none);gl.drawArrays(gl.TRIANGLES,0,3)}

/* the pictures each frame passes through */
const sceneT=target(),mirT=target(true),extraT=target(),mips=Array.from({length:6},target),msF=gl.createFramebuffer(),msC=gl.createRenderbuffer(),msD=gl.createRenderbuffer()
const samples=Math.min(4,(gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES)||[0])[0]||0)

/* noise to build things from; the second channel is the first one shifted, which gives cheap 3D noise */
const noiseT=gl.createTexture();{let q=282672073;const r2=()=>(q=(q*16807)%2147483647)/2147483647,n=256,r=new Uint8Array(n*n),d=new Uint8Array(n*n*4);for(let i=0;i<n*n;i++)r[i]=r2()*256
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const o=(y*n+x)*4;d[o]=r[y*n+x];d[o+1]=r[((y+17)%n)*n+(x+37)%n];d[o+2]=r[((y+101)%n)*n+(x+59)%n];d[o+3]=255}
  gl.bindTexture(gl.TEXTURE_2D,noiseT);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,d);FILTER(gl.LINEAR,gl.LINEAR,gl.REPEAT)}
const NOISE=`uniform sampler2D uN;
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return textureLod(uN,(i+f+.5)/256.,0.).r;}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 r=textureLod(uN,(i.xy+vec2(37.,17.)*i.z+f.xy+.5)/256.,0.).rg;return mix(r.x,r.y,f.z);}
`

/* ---------- sky: clouds are worked out once, in depth, then only lit ----------
   The picture of the clouds keeps how much sun and how much sky each part catches, so one set of clouds
   serves every hour of the story. It covers the half of the sky around the sun. */
const SPAN=3.7,CW=small?2560:4096,CH=small?640:1024,cloudT=gl.createTexture(),cloudF=gl.createFramebuffer()
gl.bindTexture(gl.TEXTURE_2D,cloudT);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,CW,CH,0,gl.RGBA,gl.UNSIGNED_BYTE,null);FILTER(gl.LINEAR)
gl.bindFramebuffer(gl.FRAMEBUFFER,cloudF);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,cloudT,0);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)
const AZ=.09 // where the sun is: just right of the way we look at the city
const CLOUDS=make(FULL,NOISE+`in vec2 v;out vec4 o;const float LO=31.,HI=38.;
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n3(p);p=p*2.03+vec3(7.3,3.1,5.7);a*=.5;}return s;}
float dens(vec3 p,bool fine){
  float h=(p.y-LO)/(HI-LO);if(h<0.||h>1.)return 0.;
  /* a high, thin deck in rows, thick in some places and open in others */
  vec2 w=mat2(.94,.34,-.34,.94)*p.xz;float big=n2(w*vec2(.0042,.0105)+3.7)*.62+n2(w*vec2(.013,.034)+9.)*.38,az=atan(p.x,-p.z)-${AZ};
  float cov=smoothstep(.3,.74,big+.2*exp(-sq((az-.1)*2.6))-.1);
  float d=fbm(vec3(w.x*.09,p.y*.17,w.y*.15)),lid=smoothstep(0.,.14,h)*smoothstep(1.,.3,h);
  d=d*lid-mix(.66,.395,cov);
  if(fine&&d>-.09){float e=n3(p*.5)*.55+n3(p*1.15)*.3+n3(p*2.6)*.18;d-=.12*e*(1.-.3*h);}
  return clamp(d*6.,0.,1.);}
void main(){
  vec2 u=v*.5+.5;float az=.338*sinh((u.x-.5)*4.8)+${AZ},y=u.y*u.y*.95+.004,c=sqrt(max(0.,1.-y*y));
  vec3 d=vec3(sin(az)*c,y,-cos(az)*c),L=normalize(vec3(sin(${AZ}),-.045,-cos(${AZ})));
  float t0=LO/y,t1=min(HI/y,t0+190.),n=96.,dt=(t1-t0)/n,T=1.,sun=0.,sky=0.;
  float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  for(float i=0.;i<n;i++){
    vec3 p=d*(t0+(i+j)*dt);float e=dens(p,true);
    if(e>.004){
      float od=0.,st=.4;vec3 q=p;for(int k=0;k<6;k++){q+=L*st;od+=dens(q,k<3)*st;st*=1.75;}
      float h=(p.y-LO)/(HI-LO),a=1.-exp(-e*dt*.55);
      float lit=exp(-od*.5)*.8+exp(-od*.1)*.2;lit*=1.-.55*exp(-e*9.);
      sun+=T*a*lit;sky+=T*a*(.38+.62*h)*(.55+.45*exp(-e*2.));T*=1.-a;if(T<.015)break;}
  }
  float al=1.-T;
  /* thin high cloud, combed by the wind */
  vec2 w=d.xz/y*.9;w=mat2(.82,.57,-.57,.82)*w;float ci=0.,am=.5;vec2 q=w*vec2(.16,.7)+4.;q+=.9*vec2(n2(w*.21),n2(w*.21+9.));for(int i=0;i<6;i++){ci+=am*n2(q);q=q*2.07+3.3;am*=.52;}
  ci=smoothstep(.52,.92,ci)*smoothstep(.03,.14,y)*.42*(.2+.8*smoothstep(.35,.7,n2(w*.09+20.)));
  sun+=(1.-al)*ci*.62;sky+=(1.-al)*ci*.85;al+=(1.-al)*ci;
  o=vec4(sqrt(clamp(vec2(sun,sky)/max(al,.001),0.,1.)),0.,al)+(j-.5)/255.;
}`)
/* baked in strips over the first frames, so the page never stops for it */
let baked=0;const STRIPS=small?20:12
const bake=()=>{if(baked>=STRIPS)return;gl.bindFramebuffer(gl.FRAMEBUFFER,cloudF);gl.viewport(0,0,CW,CH);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.enable(gl.SCISSOR_TEST);const w=CW/STRIPS,k=[...Array(STRIPS).keys()].sort((a,b)=>Math.abs(a-STRIPS/2+.5)-Math.abs(b-STRIPS/2+.5))[baked]
  gl.scissor(Math.floor(k*w),0,Math.ceil(w)+1,CH);set(use(CLOUDS),{uN:noiseT});full();gl.disable(gl.SCISSOR_TEST);baked++}
const CLOUDY=NOISE+`uniform sampler2D uCl;
vec4 cloudAt(vec3 d){float az=atan(d.x,-d.z)-${AZ};vec2 u=vec2(asinh(az/.338)/4.8+.5+gEye.w*.00016,sqrt(max(d.y-.004,0.)/.95)),q=vec2(az*20.,u.y*30.);
  /* fine wisps, finer than the kept picture */
  float a=n2(q*1.7+gEye.w*.01),b=n2(q*4.3-gEye.w*.013),e=n2(q*10.7);u+=(vec2(a,b)-.5)*vec2(.0036,.0045)*smoothstep(.1,.5,u.y);
  vec4 c=texture(uCl,u);c.a=clamp(c.a-(a*.45+b*.35+e*.2-.42)*.55*(1.-c.a)*smoothstep(0.,.25,c.a)*2.,0.,1.);c.a*=smoothstep(.5,.47,abs(u.x-.5));return c;}
vec3 sky(vec3 d){
  vec3 c=skyBase(d);float m=max(dot(d,gSun.xyz),0.),y=max(d.y,0.);
  c+=sunGlow(d);
  if(gTop.w>0.&&d.y>.004){
    vec4 k=cloudAt(d);vec2 l=k.rg*k.rg;
    float an=acos(min(m,1.)),nr=exp(-an*an*9.);
    vec3 warm=mix(vec3(.34,.24,.5),mix(vec3(1.,.4,.3),gSunc.rgb*vec3(1.,1.3,1.1),nr*nr),smoothstep(0.,.6,nr))*mix(.2,1.75,nr)*gAir.w,cool=mix(gMid.rgb,gTop.rgb,.36)*1.1+gHor.rgb*.04;
    vec3 lit=warm*l.r*1.25+cool*(.42+.7*l.g)*(1.-.7*l.r*nr);
    float far=1.-exp(-y*26.);
    c=mix(c,mix(c,lit,.35+.65*far),k.a*gTop.w*(.25+.75*far));
  }
  return c;}
`
const SKY=make(FAR,SHARED+CLOUDY+`in vec2 v;out vec4 o;
void main(){vec3 d=normalize(gRx.xyz*(v.x-gRx.w)+gRy.xyz*(v.y-gRy.w)+gFw.xyz);
  vec3 c=sky(d);
  /* the disc itself, once it is up */
  c+=gSunc.rgb*gSun.w*smoothstep(.99994,.99998,dot(d,gSun.xyz))*8.;
  o=vec4(c,.002);}`)

/* ---------- the surface of the lake: a patch of small waves that repeats, with how rough it is ---------- */
const WN=512,waveT=gl.createTexture();{
  const P=make(FULL,`in vec2 v;out vec4 o;float h(float n){return fract(sin(n)*43758.5453);}
  void main(){vec2 u=v*.5+.5,s=vec2(0.);for(float i=0.;i<72.;i++){float r=h(i*1.31+.7),a=(h(i*2.17+.3)-.5)*3.6+.5,k=2.+floor(34.*r*r);vec2 q=floor(vec2(cos(a),sin(a))*k+.5);float l=max(length(q),1.);s+=q/l*cos(6.2831853*(dot(q,u)+h(i*3.7)))*pow(l,-.42);}
  s*=.42;o=vec4(s,dot(s,s),1.);}`)
  gl.bindTexture(gl.TEXTURE_2D,waveT);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,WN,WN,0,gl.RGBA,gl.HALF_FLOAT,null)
  const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,waveT,0);gl.viewport(0,0,WN,WN);use(P);full()
  gl.bindTexture(gl.TEXTURE_2D,waveT);gl.generateMipmap(gl.TEXTURE_2D);FILTER(gl.LINEAR_MIPMAP_LINEAR,gl.LINEAR,gl.REPEAT);const an=gl.getExtension('EXT_texture_filter_anisotropic');if(an)gl.texParameterf(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))}
/* the lake: each spot looks up what it mirrors, spread by the waves too small to see */
const LAKE=make(SHARED+`out vec3 vP;void main(){vec2 q=vec2(gl_VertexID==1||gl_VertexID==2||gl_VertexID==4,gl_VertexID==2||gl_VertexID==4||gl_VertexID==5)*2.-1.;vP=vec3(gEye.x+q.x*260.,0.,gEye.z+q.y*260.);gl_Position=gVP*vec4(vP,1.);}`,
SHARED+NOISE+`in vec3 vP;out vec4 o;uniform sampler2D uMir,uW;uniform vec4 uSea;uniform vec3 uDeep;uniform vec2 uDawn;
/* the ground the city stands on: streets and the pools of light under their lamps */
vec3 land(vec3 P){vec2 q=mat2(cos(.3),sin(.3),-sin(.3),cos(.3))*P.xz,c=vec2(1.08,.8),g=(fract(q/c+.5)-.5)*c,a=abs(g);float d=min(a.x,a.y),s=a.x<a.y?q.y:q.x;
  float road=smoothstep(.09,.07,d),pool=exp(-sq((d-.075)*22.))*pow(.5+.5*cos(s*29.),3.);
  vec3 amb=gMid.rgb*.5+gTop.rgb*.35+gHor.rgb*.16,c0=amb*mix(.05+.06*n2(P.xz*9.),.045,road);
  c0+=gPx.z*(vec3(1.,.5,.18)*(pool*.75+road*.05)+mix(vec3(1.3,.12,.05),vec3(1.2,1.05,.8),step(0.,a.x<a.y?g.x:g.y))*road*smoothstep(.93,1.,n2(vec2(s*13.+gEye.w*1.6*sign(a.x<a.y?g.x:g.y),floor(s*.3)+7.*floor((a.x<a.y?q.x:q.y)/.8))))*1.4);
  return c0;}
vec2 seen(vec3 d){float w=dot(d,gFw.xyz);vec2 q=vec2(dot(d,gRx.xyz)/dot(gRx.xyz,gRx.xyz),dot(d,gRy.xyz)/dot(gRy.xyz,gRy.xyz))/max(w,.02);return (q+vec2(gRx.w,gRy.w))*.5+.5;}
void main(){
  vec3 V=gEye.xyz-vP;float D=length(V);V/=D;float t=gEye.w;vec2 p=vP.xz,s=vec2(0.);float va=0.;
  if(vP.z<-.06-.05*step(.5,fract(vP.x*.23))-.12*step(.7,fract(vP.x*.071))){o=vec4(haze(land(vP),vP),1./D);return;}
  vec4 a;a=texture(uW,p*.23+vec2(.011,.006)*t);s+=a.xy*.5;va+=.25*max(0.,a.z-dot(a.xy,a.xy));
  a=texture(uW,mat2(.8,.6,-.6,.8)*p*.92+vec2(-.016,.021)*t);s+=a.xy*.42;va+=.18*max(0.,a.z-dot(a.xy,a.xy));
  a=texture(uW,mat2(.6,-.8,.8,.6)*p*4.1+vec2(.05,.04)*t);s+=a.xy*.34;va+=.12*max(0.,a.z-dot(a.xy,a.xy));
  s*=uSea.x;float sig=sqrt(va)*uSea.x+uSea.y;
  /* water close to the shore bends the city's reflection less than water close to us */
  float k=clamp((vP.z+2.2)/(gEye.z+2.2),.03,1.);vec3 M=vec3(-V.x,V.y,-V.z);
  vec2 to=normalize(V.xz);vec3 sum=vec3(0.);float tot=0.,j=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)*.6;
  const float n=13.;float lod=clamp(log2(sig*k*3.8/n*2.*float(textureSize(uMir,0).y)/length(gRy.xyz)*.5)+.25,0.,5.);
  for(float i=0.;i<n;i++){float g=(i+.5+j)/n*2.-1.;float z=g*1.9;vec2 q=s+to*z*sig;vec3 N=normalize(vec3(-q.x,1.,-q.y)),R=reflect(-V,N);R.y=abs(R.y);R=mix(M,R,k);R.y+=.0012;
    float w=exp(-z*z*.5)*max(.05,dot(N,V));vec2 u=seen(vec3(R.x,-R.y,R.z));u=clamp(u,vec2(.002),vec2(.998));sum+=min(textureLod(uMir,u,lod).rgb,vec3(10.))*w;tot+=w;}
  vec3 r=sum/tot;float hi=max(r.r,max(r.g,r.b));r*=mix(mix(vec3(1.),vec3(.56,.7,1.),uSea.w),vec3(1.),smoothstep(.75,1.5,hi));float cs=max(dot(V,normalize(vec3(-s.x,1.,-s.y))),.001);
  float F=.02+.98*pow(1.-cs,5.);F=mix(F,.62,clamp(sig*3.2,0.,.55)*(1.-cs));
  vec3 c=mix(uDeep,r,clamp(F*uSea.z,0.,1.));
  /* seen from above, the first light comes across the lake and catches the sides of the waves */
  if(uDawn.y>0.){float rms=sqrt(textureLod(uW,vec2(.5),9.).z)+1e-4;mat2 m=mat2(.8,.6,-.6,.8);
    vec2 w=(texture(uW,m*p*1.7+vec2(-.016,.021)*t).xy*.6+texture(uW,p*6.7+vec2(.05,.04)*t).xy*.6+texture(uW,m*m*p*19.+vec2(-.09,.07)*t).xy*.55)/rms;
    /* a ripple flashes where it mirrors the low sun toward the eye */
    vec3 h=normalize(V+normalize(vec3(.22,.2,-1.)));vec2 e=h.xz/h.y-w*.13;float g=exp(-dot(e,e)*31.);
    c+=uDawn.y*smoothstep(.45,-.45,vP.z-uDawn.x+.4*(n2(p*2.3)-.5))*smoothstep(.08,.45,V.y)*(vec3(.055,.04,.115)*(1.+.3*dot(w,vec2(.4,-.6)))+vec3(.86,.45,.5)*g);}
  o=vec4(haze(c,vP+vec3(0.,.02,0.)),1./D);
}`)

/* ---------- Toronto, seen across the water from the south-west ----------
   Every building is a few boxes; one box is 12 numbers:
   x,z, half width, half depth | bottom, top, turn, id | look, share of lit windows, tint, lit crown
   looks: 0 office glass, 1 flats with balconies, 2 stone, 3 black steel, 4 gold glass, 5 plant room, 9 the tower with the number */
const boxes=[],GRID=.3;let bid=0
const NUM={x:-5.2,z:-1.1,cols:33,rows:45,cw:.033,ch:.036};NUM.w=NUM.cols*NUM.cw;NUM.h=NUM.rows*NUM.ch
const tops=[] // for the red lamps on the highest roofs
function tower(x,z,w,d,h,look,o={}){
  const id=++bid,yaw=o.yaw??GRID+(rnd()<.12?(rnd()-.5)*.5:0),lit=o.lit??(look===1?.14+rnd()*.17:.18+rnd()*.25),tint=o.tint??rnd(),c=Math.cos(yaw),q=Math.sin(yaw)
  const add=(w,d,a,b,l=look,crown=0,ox=0,oz=0)=>boxes.push(x+ox*c+oz*q,z-ox*q+oz*c,w/2,d/2,a,b,yaw,id,l,lit,tint,crown)
  const crown=o.crown??(h>1.1&&rnd()<.42?1:0),plan=o.plan??(h<.5?0:Math.floor(rnd()*5))
  if(h>.45)add(w*1.35,d*1.3,0,.07+rnd()*.07,2)
  if(plan===1){add(w,d,0,h*.8);add(w*.8,d*.8,h*.8,h*.93);add(w*.55,d*.55,h*.93,h,look,crown)}
  else if(plan===2){add(w*.62,d,0,h,look,crown,-w*.19);add(w*.6,d*.86,0,h*(.82+rnd()*.1),look,0,w*.24)}
  else if(plan===3){add(w,d*.8,0,h*.92,look,crown);add(w*.72,d*1.06,0,h*.97,look,0,w*.02)}
  else add(w,d,0,h,look,crown)
  if(h>.6&&plan!==1)add(w*.5,d*.5,h*(plan===3?.97:1),h*(plan===3?.97:1)+.05+rnd()*.03,5)
  if(o.spire)add(.018,.018,h,h+o.spire,5)
  if(h>1.7)tops.push([x,h+(o.spire||.09),z]);return id}
/* the ones people know, about where they stand */
for(const a of [
 [-3.24,-11,.58,.56,2.98,2,{tint:.95,plan:3,lit:.42,spire:.34,crown:1}],[-2.44,-11.6,.5,.42,2.75,2,{tint:.2,plan:1,lit:.4}],[-1.84,-11.2,.68,.36,2.39,0,{tint:.8,plan:0,lit:.45}],[-2.2,-10.4,.72,.36,2.23,3,{plan:0,lit:.5}],[-2.95,-10,.6,.36,1.83,3,{plan:0,lit:.45}],
 [-3.95,-11.9,.46,.5,2.18,0,{plan:3,tint:.4}],[-4.4,-12.2,.44,.44,1.96,0,{plan:0}],[-.68,-11,.44,.44,2.3,0,{plan:1,spire:.33,tint:.3,crown:1}],[-1.12,-11.6,.42,.42,2.08,0,{plan:1,tint:.35}],[-.9,-10.1,.5,.4,1.8,4,{plan:0,lit:.4}],[-1.45,-10.3,.42,.4,1.12,4,{plan:0,lit:.4}],[-3.62,-11.7,.34,.34,2.6,0,{plan:1,spire:.2,crown:1,tint:.6}],
 [-.45,-9.2,.7,.4,1.24,2,{tint:.5,plan:1}],[.3,-7,.42,.5,1.4,0,{plan:3}],[-.6,-6.8,.36,.42,1.62,0,{crown:1,plan:0}],[.84,-5.7,.27,.27,2.34,1,{plan:0,crown:1}],[1.24,-6,.27,.27,2.02,1,{plan:0,crown:1}],[1.6,-7.4,.3,.34,2.37,1,{plan:0}],[2.05,-7.1,.3,.34,2.24,1,{plan:0,crown:1}],[1.95,-6.4,.24,.34,2.1,1,{plan:2}],
 [2.55,-8,.34,.34,1.7,1,{}],[2.95,-7.6,.32,.34,1.95,1,{}],[1.34,-11.9,.36,.3,2.05,1,{plan:3}],[3.35,-11.4,.36,.36,3.38,1,{plan:0,crown:1,lit:.36}],[3.95,-12.6,.3,.3,2.31,1,{}],[4.4,-12.4,.3,.3,2.19,1,{crown:1}],
 [-5.1,-12.8,.44,.5,1.72,0,{}],[-5.8,-11.6,.4,.42,1.5,0,{}],[-4.9,-10.6,.42,.42,1.36,0,{}],[-6.5,-12.6,.42,.4,1.58,1,{crown:1}],[-7.3,-11.8,.34,.36,1.44,1,{}]])tower(...a)
/* flats along the water and behind the dome */
for(const [x,z,h] of [[-3.55,-3.2,1.28],[-4.1,-3.9,1.5],[-4.75,-4.4,1.12],[-3.2,-4.6,1.42],[-6.5,-3.4,1.18],[-7.1,-4.2,1.42],[-7.6,-3.1,1.02],[-8.3,-3.8,1.26],[-9.1,-3.3,.96],[-2.9,-5.6,1.2],[-9.8,-4.4,1.12],[-6.1,-5.2,1.3],[.95,-2.6,1.05],[1.5,-3,1.32],[2.2,-2.4,.98],[2.7,-3.4,1.36],[3.3,-2.6,1.12],[3.95,-3.3,1.44],[4.6,-2.7,1.02],[5.4,-3.4,1.2],[6.2,-2.8,.86],[-6.35,-4.6,.92],[-7.35,-5.4,1.2],[-8.05,-4.9,.84],[-8.8,-5.2,1.32],[-9.5,-3.6,.72],[-10.3,-3.9,1.04],[-10.9,-4.8,.8],[-11.6,-3.5,.9],[-12.4,-4.4,1.16],[-13.2,-3.8,.74],[-14.2,-4.6,.96],[-10,-6.8,1.4],[-8.5,-7.2,1.22],[-7.7,-8.2,1.5],[-11.4,-7.4,1.1]])tower(x,z,.24+rnd()*.16,.26+rnd()*.16,h,rnd()<.75?1:0,{crown:rnd()<.35?1:0})
/* and the rest of town */
const clear=(x,z,r)=>Math.hypot(x+1.75,z+2)>1.15+r&&Math.hypot(x,z+3)>.42+r&&!(Math.abs(x-NUM.x)<NUM.w/2+.12+r&&z>-2.2)
for(let i=0;i<1150;i++){const far=Math.pow(rnd(),.8),z=-.45-far*17,x=(rnd()-.5)*(26+far*30),w=.16+rnd()*.26,d=.16+rnd()*.26;if(!clear(x,z,w*.8))continue
  const core=Math.exp(-(((x+2.4)/3.6)**2)-(((z+10)/4)**2)),shore=Math.exp(-(((z+3)/2.4)**2))*Math.exp(-(((x+1)/7)**2)),h=.1+rnd()*rnd()*.55+core*(.35+rnd()*1.25)+shore*rnd()*.75
  tower(x,z,w,d,h,h>.5?[1,1,0,0,2,3][Math.floor(rnd()*6)]:rnd()<.6?2:1)}
/* the number's tower stands square to us, right at the water */
boxes.push(NUM.x,NUM.z-.26,NUM.w/2+.02,.26,0,NUM.h+.03,0,900,9,.1,.5,0, NUM.x,NUM.z-.26,NUM.w*.3,.14,NUM.h+.03,NUM.h+.12,0,901,5,.1,.5,0)
const boxCount=boxes.length/12,cityV=layout([buffer(new Float32Array(boxes)),12,[[0,4],[1,4],[2,4]],true])

/* 214, one lit window for each order in the report. Each window also knows which system it came from,
   and whether it is one of the 27 that were counted twice */
const GLYPH={2:['..#####..','#########','#########','###...###','......###','......###','....####.','...####..','..####...','.####....','####.....','#########','#########','#########'],
 1:['...###','..####','.#####','######','...###','...###','...###','...###','...###','...###','...###','...###','...###','...###'],
 4:['.....####.','....#####.','...######.','..###.###.','.###..###.','.###..###.','###...###.','###...###.','##########','##########','##########','......###.','......###.','......###.']}
const numT=gl.createTexture(),windows=[];{const d=new Uint8Array(NUM.cols*NUM.rows*4);let col=2
  for(const ch of '214'){const g=GLYPH[ch];g.forEach((r,j)=>[...r].forEach((c,i)=>{if(c==='#')windows.push({i:col+i,j:NUM.rows-6-j})}));col+=g[0].length+2}
  let q=77;const r=()=>(q=(q*16807)%2147483647)/2147483647,order=windows.map((_,i)=>i).sort(()=>r()-.5)
  windows.forEach((w,k)=>{w.src=Math.floor(r()*4);w.twice=order.indexOf(k)<27})
  /* the window we go through: in the 1, about eye height */
  let best=0,bd=9;windows.forEach((w,k)=>{const e=Math.hypot(w.i-15.5,(w.j-NUM.rows+12)*.9);if(e<bd){bd=e;best=k}});windows[best].one=true;NUM.one=windows[best]
  for(const w of windows)d.set([w.one?255:128,w.src*60+20,w.twice?255:0,255],(w.j*NUM.cols+w.i)*4)
  gl.bindTexture(gl.TEXTURE_2D,numT);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,NUM.cols,NUM.rows,0,gl.RGBA,gl.UNSIGNED_BYTE,d);FILTER(gl.NEAREST,gl.NEAREST)}
const numT2=gl.createTexture();function fixNumber(){const d=new Uint8Array(NUM.cols*NUM.rows*4);let col=2,k=0;for(const ch of '187'){TEN[ch].forEach((r,j)=>[...r].forEach((c,i)=>{if(c==='#')d.set([ch==='7'&&j===9&&i===4?255:128,20,0,255],((NUM.rows-6-j)*NUM.cols+col+i+(col>2?1:1))*4)}));col+=TEN[ch][0].length+2}
  gl.bindTexture(gl.TEXTURE_2D,numT2);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,NUM.cols,NUM.rows,0,gl.RGBA,gl.UNSIGNED_BYTE,d);FILTER(gl.NEAREST,gl.NEAREST)}
const windowAt=w=>[NUM.x+(w.i+.5-NUM.cols/2)*NUM.cw,(w.j+.5)*NUM.ch,NUM.z]

const CITY=make(SHARED+`layout(location=0) in vec4 a;layout(location=1) in vec4 b;layout(location=2) in vec4 c;out vec3 vP;out vec2 vU;flat out vec3 vN;flat out vec4 vD,vS;
void main(){int f=gl_VertexID/6,k=gl_VertexID%6;vec2 q=vec2(k==1||k==2||k==4,k==2||k==4||k==5);vec3 p,n;float w=0.;
  if(f<4){float an=float(f)*PI*.5;vec2 nn=vec2(sin(an),cos(an)),tt=vec2(nn.y,-nn.x);float hn=f%2==0?a.w:a.z,ht=f%2==0?a.z:a.w;vec2 g=nn*hn+tt*(q.x*2.-1.)*ht;p=vec3(g.x,mix(b.x,b.y,q.y),g.y);n=vec3(nn.x,0.,nn.y);w=ht*2.;vU=vec2(q.x*w,p.y);}
  else{p=vec3((q.x*2.-1.)*a.z,b.y,(1.-q.y*2.)*a.w);n=vec3(0.,1.,0.);vU=q;}
  float cs=cos(b.z),sn=sin(b.z);p.xz=vec2(p.x*cs+p.z*sn,p.z*cs-p.x*sn)+a.xy;n.xz=vec2(n.x*cs+n.z*sn,n.z*cs-n.x*sn);
  vP=p;vN=n;vD=vec4(w,b.y,b.w*4.+float(f),c.x);vS=vec4(c.yzw,b.x);gl_Position=gVP*vec4(p,1.);}`,
SHARED+CLOUDY+`in vec3 vP;in vec2 vU;flat in vec3 vN;flat in vec4 vD,vS;out vec4 o;uniform sampler2D uNum;uniform vec4 uTell;uniform vec4 uOne;
/* a slit between a and b, smooth at the edges, its average once it is too fine to see */
float slit(float f,float a,float b,float w){float s=clamp((f-a)/w+.5,0.,1.)*clamp((b-f)/w+.5,0.,1.);return mix(s,b-a,smoothstep(.55,1.1,w));}
vec3 lampOf(float r,float cool){return mix(mix(vec3(1.,.5,.17),vec3(1.,.68,.36),fract(r*7.3)),mix(vec3(1.,.8,.56),vec3(.72,.88,1.),fract(r*3.7)),cool);}
vec3 mirror(vec3 N,vec3 V,float y){vec3 R=reflect(-V,N);vec3 c=skyBase(vec3(R.x,abs(R.y),R.z))+sunGlow(R)*.7;
  float town=smoothstep(.02,.2,abs(R.y)+y*.045);return mix(gMid.rgb*.16+vec3(.012,.008,.006),c,town);}
float cap(vec2 p,vec2 a,vec2 b,float r){p-=a;b-=a;return length(p-b*clamp(dot(p,b)/dot(b,b),0.,1.))-r;}
float box(vec2 p,vec2 b){p=abs(p)-b;return max(p.x,p.y);}
float join(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
/* somebody, one tall, feet at 0 */
float somebody(vec2 q,float r){
  float m=length((q-vec2(0.,.915))*vec2(1.1,.92))-.07;m=join(m,cap(q,vec2(0.,.8),vec2(0.,.87),.028),.03);
  float hip=r>.5?.085:.07;m=join(m,cap(q,vec2(0.,.56),vec2(0.,.72),mix(hip,.105,clamp((q.y-.52)*4.,0.,1.))),.05);m=join(m,cap(q,vec2(-.08,.775),vec2(.08,.775),.038),.04);
  if(r>.72)m=min(m,max(abs(q.x)-mix(.15,.07,clamp((q.y-.3)*3.2,0.,1.)),max(.3-q.y,q.y-.6)));
  m=min(m,min(cap(q,vec2(-.052,.52),vec2(-.06-.05*fract(r*7.),.03),.043),cap(q,vec2(.052,.52),vec2(.062,.03),.043)));
  float up=step(.4,fract(r*13.));vec2 e=mix(vec2(.165,.56),vec2(.2,.6),up),h=mix(vec2(.155,.42),vec2(.09,.73),up);
  m=min(m,min(cap(q,vec2(.12,.765),e,.031),cap(q,e,h,.026)));return min(m,min(cap(q,vec2(-.12,.765),vec2(-.17,.58),.031),cap(q,vec2(-.17,.58),vec2(-.15,.43),.026)));}
/* the room behind a window: walls, a ceiling lamp, shelves or a desk, and sometimes somebody */
vec3 room(vec2 f,vec3 D,vec3 T,vec3 lamp,float r,float who,float one){
  vec3 d=vec3(dot(D,T)/.033,D.y/.036,dot(D,-vN)/.055),p=vec3(f,0.),k=(step(0.,d)-p)/(d+1e-5);float t=min(k.x,min(k.y,k.z));vec3 h=p+d*t,c;
  float dim=.2+.95*exp(-2.6*distance(h,vec3(.5,.98,.5)));
  if(t==k.z){c=mix(vec3(.6,.56,.52),vec3(.36,.43,.6),step(.5,fract(r*13.)));float s=step(.08,h.x)*step(h.x,.54)*step(.02,h.y)*step(h.y,.74);
    if(fract(r*5.)>.5){vec2 b=vec2(h.x*17.,h.y*8.);float n=hash(vec3(floor(b),r*99.));c=mix(c,mix(vec3(.05,.05,.07),vec3(.62,.46,.3)*(.4+n),step(.1,fract(b.x))*step(fract(b.y),.35+.6*n)),s);}
    else c=mix(c,vec3(.9,.95,1.05),step(.6,h.x)*step(h.x,.88)*step(.42,h.y)*step(h.y,.72)*.9);}
  else if(t==k.y)c=d.y>0.?vec3(.75)+5.*step(abs(h.x-.5),.3)*step(abs(h.z-.45),.09):vec3(.2,.15,.12);
  else c=vec3(.5,.48,.47);
  c*=lamp*dim*2.1;
  /* a desk and a screen, or a table with a present */
  if(fract(r*5.)<.5||one>.5){vec2 q=p.xy+d.xy*(.6/max(d.z,.01));float w=fwidth(q.y)*1.2+.002,x=one>.5?.66:.7,a=min(box(q-vec2(x,.31),vec2(.23,.016)),min(box(q-vec2(x-.2,.15),vec2(.012,.15)),box(q-vec2(x+.2,.15),vec2(.012,.15))));
    c=mix(c,lamp*.09,clamp(.5-a/w,0.,1.));
    if(one>.5){float g=box(q-vec2(.64,.42),vec2(.1,.094));vec3 gc=mix(vec3(.95,.93,.9),vec3(.9,.1,.07),step(abs(q.x-.64),.018)+step(abs(q.y-.43),.016));c=mix(c,gc*lamp*.75,clamp(.5-g/w,0.,1.));float b=min(length((q-vec2(.605,.54))*vec2(.8,1.2))-.032,length((q-vec2(.675,.54))*vec2(.8,1.2))-.032);c=mix(c,vec3(.9,.1,.07)*lamp*.75,clamp(.5-abs(b)/w*.5,0.,1.));}
    else{float g=box(q-vec2(.7,.46),vec2(.1,.075));c=mix(c,mix(vec3(.5,.75,1.3),lamp,.4)*(.8+.5*step(.5,fract(q.y*46.))*step(q.x,.62+.16*hash(vec3(floor(q.y*46.),r*77.,1.)))),clamp(.5-g/w,0.,1.));}}
  if(who>.5){vec2 q=p.xy+d.xy*(.36/max(d.z,.01))-vec2(one>.5?.36:.24+.5*fract(r*9.1),0.);q/=.6+.08*fract(r*3.3);if(fract(r*17.)>.5)q.x=-q.x;float m=somebody(q,fract(r*23.)),w=fwidth(q.y)*1.2+.003;
    c=mix(c,vec3(.014,.017,.035)+lamp*(.035+.16*smoothstep(-.035,.0,m)),clamp(.5-m/w,0.,1.));}
  return c;}
void main(){
  vec3 V=gEye.xyz-vP;float D=length(V);V/=D;float id=vD.z,ty=vD.w,y=vP.y;vec3 L=vec3(0.),c;
  vec3 amb=gMid.rgb*.5+gTop.rgb*.35+gHor.rgb*.16,side=gWarm.rgb*gWarm.w*max(0.,dot(vN,normalize(vec3(gSun.x,.05,gSun.z)))+.25)*.5;
  float on=gPx.z;
  if(vN.y>.5){c=(amb*.7+.004)*(.35+.3*hash(vec3(id,1.,1.)));o=vec4(haze(c,vP),1./D);return;}
  vec3 T=vec3(vN.z,0.,-vN.x);
  if(ty>8.5&&abs(vN.z)>.9&&vN.z>0.){
    /* the tower with the number */
    vec2 n=vec2(${NUM.cols}.,${NUM.rows}.),g=vec2(vU.x-.02,vU.y)/vec2(${NUM.cw},${NUM.ch}),i=floor(g),f=g-i,w=fwidth(g)*1.2;
    float in_=step(0.,g.x)*step(g.x,n.x)*step(g.y,n.y);
    float wx=slit(f.x,.07,.93,w.x),wy=slit(f.y,.13,.9,w.y),win=wx*wy*in_;
    float r=hash(vec3(i,31.)),r2=hash(vec3(i,57.));
    vec4 k=in_>.5?texelFetch(uNum,ivec2(clamp(i,vec2(0.),n-1.)),0):vec4(0.);
    float is=step(.3,k.r),one=step(.9,k.r),src=floor(k.g*255./60.),twice=k.b;
    vec3 hue=src<.5?vec3(.16,.42,1.9):src<1.5?vec3(.06,1.05,1.25):src<2.5?vec3(.72,.34,1.8):vec3(1.7,.3,.2);
    float show=smoothstep(r*.6,r*.6+.4,uTell.x);
    vec3 lamp=mix(vec3(1.,.72,.4)*(1.+.35*r),hue*(.8+.3*r),show);
    lamp=mix(lamp,vec3(1.,.47,.075)*2.,one);
    float flick=mix(1.,.22+.78*step(.42,fract(gEye.w*(.55+r*.5)+r2*7.)),twice*show);
    float dimw=step(r2,.09)*(1.-is);
    vec3 N=normalize(vN+vec3(r-.5,r2-.5,0.)*.012);float F=.17+.83*pow(1.-max(dot(N,V),0.),5.);
    vec3 R=reflect(-V,N);R=normalize(vec3(R.x,abs(R.y)+.02,R.z));vec3 re=mix(skyBase(R),sky(vec3(R.xy,-abs(R.z))),.3)*smoothstep(-.02,.16,R.y+y*.07)*vec3(.7,.85,1.);
    float near=1.-smoothstep(.07,.2,max(w.x,w.y));
    vec3 inside=vec3(.004,.008,.02);
    if(is>.5||dimw>.5){vec3 q=lamp*(is>.5?1.35:.1);inside=q*1.15;if(near>0.){vec2 fr=(f-vec2(.07,.13))/vec2(.86,.77);inside=mix(inside,room(clamp(fr,0.,1.),-V,T,q,r,step(.45,r2)*(1.-one)+one,one),near);}inside*=flick*mix(1.,on,step(r,.999));inside*=1.-uTell.y*step(r*.8,uTell.y);}
    c=vec3(.012,.02,.045)*(.6+amb*3.);                       // frame
    c+=re*.05;
    vec3 glass=inside*(1.-F)+re*F;
    c=mix(c,glass,win);
    c+=vec3(.5,.65,1.)*.02*slit(f.y,.0,.05,w.y);
    if(y>${NUM.h.toFixed(4)})c=vec3(.02,.03,.06);
    o=vec4(haze(c,vP),1./D);return;
  }
  vec2 cell=ty<.5?vec2(.0165,.04):ty<1.5?vec2(.036,.031):ty<2.5?vec2(.031,.035):ty<3.5?vec2(.0155,.039):vec2(.03,.038);
  float tint=vS.y,r0=hash(vec3(id,3.,9.));cell*=.9+.25*r0;
  vec2 dim=vec2(vD.x,vD.y),n=max(vec2(1.),floor(dim/cell+.5)),g=vU/dim*n,i=min(floor(g),n-1.),f=g-i,w=fwidth(g)*1.15;
  vec3 wall,glassT=vec3(.62,.78,1.);float f0=.2,mx=.06,my=.16;
  if(ty<.5){wall=vec3(.05,.07,.12);glassT=mix(vec3(.5,.74,1.),vec3(.75,.9,.95),tint);f0=.3;}
  else if(ty<1.5){wall=mix(vec3(.3,.34,.43),vec3(.17,.21,.31),tint);mx=.17;my=.34;f0=.2;}
  else if(ty<2.5){wall=tint>.9?vec3(.62,.63,.68):mix(vec3(.3,.2,.17),vec3(.36,.35,.36),tint);mx=.29;my=.3;f0=.1;}
  else if(ty<3.5){wall=vec3(.018,.02,.03);mx=.17;my=.2;f0=.14;}
  else if(ty<4.5){wall=vec3(.2,.13,.04);glassT=vec3(1.25,.82,.32);f0=.42;mx=.05;my=.12;}
  else{c=(amb*.8+side*.5)*.16;o=vec4(haze(c,vP),1./D);return;}
  float win=slit(f.x,mx,1.-mx,w.x)*slit(f.y,my*.75,1.-my*.35,w.y);
  /* who still has a light on: offices by stretches of a floor, homes one by one */
  bool work=ty<.5||ty>2.5;float zone=work?floor(i.x/(3.+floor(r0*6.))):i.x;
  float r=hash(vec3(zone,i.y,id)),q=hash(vec3(i.x,i.y,id+7.)),slow=hash(vec3(zone,i.y,id+floor(gEye.w*.045+r*13.)));
  float p=vS.x,lod=smoothstep(.6,1.2,w.x);
  float fl=work?.65+.7*hash(vec3(i.y,id,2.)):1.;p*=fl;
  float lit=step(mix(r,slow,.0),p);lit=mix(lit,step(slow,p),step(.86,q));
  lit=mix(lit,p,work?smoothstep(1.6,4.,w.x):lod);
  lit*=step(r*.72+.28*r0,on*1.02);
  float bright=.2+2.3*q*q*q*q+(work?.3:0.);
  vec3 lamp=lampOf(hash(vec3(zone,i.y,id+3.)),work?.82:step(.8,q));
  /* the light somebody points at */
  vec3 N=normalize(vN+vec3(hash(vec3(i,id+1.))-.5,(hash(vec3(i,id+2.))-.5),0.)*.022);
  float F=f0+(1.-f0)*pow(1.-max(dot(N,V),0.),5.);
  float foot=.45+.55*smoothstep(0.,.5,y);
  vec3 body=wall*(amb*.9*foot+side*.9);
  float slab=ty>.5&&ty<1.5?slit(f.y,0.,.13,w.y):0.;body+=wall*amb*slab*.9;
  vec3 re=mirror(N,V,y)*glassT;
  L=lamp*bright*lit*(1.-.45*F);
  float pd=distance(vP,gPtr.xyz),touch=gPtr.w*smoothstep(.034,.012,pd);L=mix(L,vec3(1.,.47,.075)*3.4,clamp(touch*1.4,0.,1.));
  c=mix(body,re*F+L+vec3(.002,.004,.01),win);
  /* lit crowns, and the glow of the streets on the lower floors */
  if(vS.z>.5){float e=vD.y-y;c+=mix(vec3(.25,.5,1.5),vec3(1.1,.85,.62),step(.45,r0))*(slit(e,.012,.034,max(fwidth(y)*1.2,.001))*1.5+exp(-e*22.)*.1)*on;}
  c+=vec3(1.,.52,.2)*(exp(-y*15.)*.42+exp(-y*4.)*.035)*on;
  if(y<.045)c+=lampOf(q,.5)*step(.35,q)*.9*on*(1.-lod);
  o=vec4(haze(c,vP),1./D);
}`)

/* ---------- the tower, the dome and the ferry, as turned shapes ---------- */
const mesh=[],index=[] // position, normal, part, along
function turned(cx,cz,P,seg,part,form=(a,y,r)=>r){
  for(let k=0;k<P.length-1;k++){const [y0,r0]=P[k],[y1,r1]=P[k+1],b=mesh.length/8
    for(let j=0;j<=seg;j++){const a=j/seg*2*PI,at=(a,y,r)=>{const q=form(a,y,r);return[Math.cos(a)*q,y,Math.sin(a)*q]}
      const p=at(a,y0,r0),q=at(a,y1,r1),e=at(a+.01,(y0+y1)/2,(r0+r1)/2),f=at(a-.01,(y0+y1)/2,(r0+r1)/2),u=[e[0]-f[0],0,e[2]-f[2]],w=[q[0]-p[0],q[1]-p[1],q[2]-p[2]]
      let n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];const l=-Math.hypot(...n)||1;n=n.map(v=>v/l)
      if(n[0]*Math.cos(a)+n[2]*Math.sin(a)<0&&Math.abs(y1-y0)>1e-4)n=n.map(v=>-v)
      mesh.push(cx+p[0],p[1],cz+p[2],...n,part,a,cx+q[0],q[1],cz+q[2],...n,part,a)
      if(j<seg)index.push(b+j*2,b+j*2+1,b+j*2+2,b+j*2+2,b+j*2+1,b+j*2+3)}}}
{const legs=[];for(let i=0;i<=26;i++){const t=i/26;legs.push([3.36*t,0])}
 turned(0,-3,legs,small?48:72,1,(a,y)=>{const t=y/3.36,out=lerp(.31,.072,Math.pow(t,.56)),core=lerp(.082,.052,t);return core+(out-core)*Math.pow(Math.abs(Math.cos(1.5*(a+.35))),lerp(9,4,t))})
 turned(0,-3,[[3.32,.055],[3.355,.13],[3.4,.186],[3.445,.196],[3.478,.182],[3.484,.214],[3.53,.224],[3.565,.224],[3.59,.206],[3.6,.17],[3.66,.16],[3.68,.12],[3.7,.066]],40,2)
 turned(0,-3,[[3.7,.058],[4.42,.04],[4.436,.074],[4.47,.086],[4.503,.076],[4.52,.044]],24,3)
 turned(0,-3,[[4.52,.03],[4.9,.022],[4.901,.016],[5.25,.011],[5.251,.007],[5.533,.002]],8,3)
 turned(-1.75,-2,[[0,.93],[.26,.93],[.261,.96],[.3,.96]],72,5);const dome=[];for(let i=0;i<=14;i++){const a=i/14*PI/2;dome.push([.3+.5*Math.sin(a),.92*Math.cos(a)+.001])}turned(-1.75,-2,dome,72,4)}
const solidV=layout([buffer(new Float32Array(mesh)),8,[[0,3],[1,3],[2,2]]]);gl.bindVertexArray(solidV);buffer(new Uint16Array(index),gl.ELEMENT_ARRAY_BUFFER);gl.bindVertexArray(null)
const SOLID=make(SHARED+`layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec2 k;out vec3 vP,vN;out vec2 vK;void main(){vP=p;vN=n;vK=k;gl_Position=gVP*vec4(p,1.);}`,
SHARED+`in vec3 vP,vN;in vec2 vK;out vec4 o;
void main(){vec3 V=gEye.xyz-vP;float D=length(V);V/=D;vec3 N=normalize(vN);if(dot(N,V)<0.)N=-N;float y=vP.y,on=gPx.z,k=vK.x,t=gEye.w;
  vec3 amb=gMid.rgb*(.45+.3*N.y)+gTop.rgb*.3+gHor.rgb*.16,side=gWarm.rgb*gWarm.w*max(0.,dot(N,normalize(vec3(gSun.x,.05,gSun.z)))+.3)*.6,c,L=vec3(0.);
  if(k<1.5){
    /* concrete, washed with coloured light that travels up the shaft */
    c=vec3(.42,.43,.46)*(amb*.8+side);float u=y/3.36,w=.5+.5*sin(t*.3-u*2.4);
    vec3 led=mix(vec3(.05,.16,1.7),vec3(.55,.12,1.5),smoothstep(.2,.95,u*.7+w*.45));
    float lobe=abs(cos(1.5*(vK.y+.35)));
    L=led*(.06+.34*pow(1.-lobe,2.)+.16*pow(max(0.,dot(N,V)),2.))*(.6+.6*exp(-u*2.6));
    L+=led*1.9*exp(-lobe*lobe*160.);L*=on;
  }else if(k<2.5){
    c=vec3(.3,.32,.37)*(amb+side);float row=fract((y-3.484)/.0265),a=fract(vK.y*17.);float g=step(3.484,y)*step(y,3.592);
    L=g*vec3(1.25,.8,.42)*(.35+.65*step(.3,row))*(.55+.45*step(.18,a))*.95*on;
    L+=step(y,3.48)*step(3.36,y)*mix(vec3(.1,.22,1.6),vec3(.7,.2,1.4),.5+.5*sin(t*.3))*.42*on;L+=vec3(1.6,.12,.05)*exp(-sq((y-3.603)*170.))*on;
  }else if(k<3.5){
    c=vec3(.4,.42,.46)*(amb+side);vec3 led=mix(vec3(.12,.2,1.7),vec3(.8,.2,1.3),.5+.5*sin(t*.3+1.));L=led*(y<4.42?.4:.2)*on;L+=step(4.44,y)*step(y,4.5)*vec3(1.2,.9,.6)*.8*on;
    L+=vec3(5.,.25,.12)*step(5.5,y)*pow(.5+.5*sin(t*2.),6.);
  }else if(k<4.5){
    /* the dome's panels */
    float a=atan(vP.z+2.,vP.x+1.75),h=(y-.3)/.5;float rib=smoothstep(.93,1.,abs(fract((vP.x+1.75)*3.1+.5)-.5)*2.);
    c=vec3(.5,.54,.62)*(amb*.8+side*1.3)*(1.-.3*rib)*(.55+.6*h);L=mix(vec3(.9,.55,.3),vec3(.2,.34,1.1),.6)*.07*exp(-h*4.)*on;
  }else{c=vec3(.3,.3,.33)*(amb+side*.6);float a=vK.y*30.;L=vec3(1.,.66,.34)*step(.25,fract(a))*step(.05,y)*step(y,.23)*step(.3,fract(y*13.))*.85*on;}
  o=vec4(haze(c+L,vP),1./D);
}`)

/* ---------- lamps: the shore, the traffic, the red lights on the roofs, a ferry ---------- */
const lamps=[] // position, size | colour, kind (0 still, 1 traffic, 2 blinking, 3 ferry)
for(let x=-34;x<34;x+=.1+rnd()*.07)lamps.push(x,.05+rnd()*.05,-.12-rnd()*.25,.016,...(rnd()<.72?[1,.5,.18]:rnd()<.6?[.8,.9,1.]:[.3,.6,1.4]).map(v=>v*(1.2+2.6*rnd())),0)
for(let i=0;i<(small?200:420);i++){const z=i%2;lamps.push((rnd()-.5)*60,.09+.02*z,-.52-.05*z-(i%3===0?.9:0),.011,...(z?[1.3,1.15,.9]:[1.5,.1,.05]).map(v=>v*(1.5+1.5*rnd())),1+(z?.25:-.25)*(.6+.8*rnd()))}
for(const [x,y,z] of tops)lamps.push(x,y,z,.03,4.5,.28,.12,2)
for(let i=0;i<9;i++)lamps.push((i-4)*.034,.05+.028*(i%2),0,.014,1.9,1.15,.5,3)
const lampCount=lamps.length/8,lampV=layout([buffer(new Float32Array(lamps)),8,[[0,4],[1,4]]])
const LAMPS=make(SHARED+`layout(location=0) in vec4 a;layout(location=1) in vec4 b;out vec3 vC;uniform vec3 uFerry;
void main(){vec3 p=a.xyz;float k=b.w,t=gEye.w,i=1.;
  if(k>2.5)p=vec3(p.x*sign(uFerry.y)+uFerry.x,p.y,uFerry.z);else if(k>1.5)i=pow(.5+.5*sin(t*1.7+a.x*9.),5.);else if(k>.5)p.x=mod(p.x+(k-1.)*t*1.1+30.,60.)-30.;
  gl_Position=gVP*vec4(p,1.);float d=gl_Position.w,z=a.w*gPx.y/(d*length(gRy.xyz)*2.),px=max(z,1.6*gPx.x);
  float f=exp(-d*gAir.x*.6);vC=b.rgb*i*f*gPx.z*mix(1.,4.,gPx.w)*min(1.,z*z/(px*px)*1.4+.12);gl_PointSize=px*3.2;}`,
`in vec3 vC;out vec4 o;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;o=vec4(vC*(exp(-r*9.)*1.6+exp(-r*2.6)*.16*(1.-r)),0.);}`)
const ferryAt=t=>{const k=(t*.004+.36)%1;return[lerp(-12,7,k),1,2.2]}
const hull=(()=>{const f=[],at=[];const add=(x,w,d,a,b,l)=>{at.push(x);f.push(x,0,w/2,d/2,a,b,0,950,l,.9,.95,0)};add(0,.36,.1,0,.03,5);add(0,.31,.09,.03,.058,2);add(0,.26,.08,.058,.084,2);add(.02,.06,.05,.084,.105,2);const d=new Float32Array(f),b=buffer(d,gl.ARRAY_BUFFER,gl.DYNAMIC_DRAW);return{d,b,at,v:layout([b,12,[[0,4],[1,4],[2,4]],true])}})()

function drawCity(tell,time,right){
  const P=use(CITY);set(P,{uNum:right?numT2:numT,uTell:tell});gl.bindVertexArray(cityV);gl.drawArraysInstanced(gl.TRIANGLES,0,30,boxCount)
  const f=ferryAt(time);hull.at.forEach((x,i)=>{hull.d[i*12]=f[0]+x;hull.d[i*12+1]=f[2]});gl.bindBuffer(gl.ARRAY_BUFFER,hull.b);gl.bufferSubData(gl.ARRAY_BUFFER,0,hull.d);gl.bindVertexArray(hull.v);gl.drawArraysInstanced(gl.TRIANGLES,0,30,hull.at.length)
  use(SOLID);gl.bindVertexArray(solidV);gl.drawElements(gl.TRIANGLES,index.length,gl.UNSIGNED_SHORT,0)}
function drawLamps(time){const f=ferryAt(time);set(use(LAMPS),{uFerry:f});gl.bindVertexArray(lampV);gl.drawArrays(gl.POINTS,0,lampCount)}
later=true

/* ---------- records: porcelain tiles, moved by real physics ----------
   Four pipes, one from each system, pour them on to a slide; they tumble down it in a heap and ride away on a belt.
   At the first gate each tile jumps, turns its clean side up and lands in its place in the rows; at the second the repeats are
   thrown out; at the third the gaps are filled. The fall was worked out by a physics engine (blender/tiles.py) and is kept in
   home/records.bin; from the first gate on, the page works it out itself.
   The belt has its own frame: across (0 in the middle), up (0 on the belt), along (z). It bends gently on its way */
const ZF=9.82,GATES=[11.1,11.72,12.32],RAW=.055,SPEED=.08,PITCH=.023,LANE=.03075,BROAD=.12333,THICK=.22/60,FALLS=1.0133
const PIPES=[[-.14,.62],[-.04833,.4],[.04833,-.4],[.14,-.62]],TOPS=[],TRAY=[.262,-.075,11.79] // where each pipe ends, and how far it leans inwards; the middle of the tray for repeats
const axis=z=>[-1.3+.12*Math.sin((z-9.6)*1.1),.2-.062*soft(z,12.55,13.2),z]
const slide=z=>.12*Math.pow(clamp((ZF-z)*2.307692),1.85),wide=z=>lerp(BROAD,.2,span(z,ZF-.08333,ZF-.31667))
const bend=(r,h,z)=>{const a=axis(z),d=(axis(z+.01)[0]-axis(z-.01)[0])*50,l=Math.hypot(1,d);return[a[0]+r/l,a[1]+h,z-r*d/l]}
const BELT=`const float ZF=${ZF},PITCH=${PITCH};const vec3 GZ=vec3(${GATES.map(v=>v.toFixed(2))});
vec3 axis(float z){return vec3(-1.3+.12*sin((z-9.6)*1.1),.2-.062*smoothstep(12.55,13.2,z),z);}
mat3 along(float z){vec3 T=normalize(axis(z+.01)-axis(z-.01)),R=normalize(cross(vec3(0.,1.,0.),T));return mat3(R,cross(T,R),T);}
float slide(float z){return .12*pow(clamp((ZF-z)*2.307692,0.,1.),1.85)+.0017*step(z,ZF+.0067);}
float wide(float z){return mix(.12333,.2,clamp((ZF-.08333-z)*4.285714,0.,1.));}
vec3 spin(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
vec3 hueOf(float k){return k<.5?vec3(.1,.34,1.9):k<1.5?vec3(.03,1.,1.2):k<2.5?vec3(.62,.24,1.8):vec3(1.75,.27,.2);}
`

/* ---------- what is printed on them ----------
   every system writes its records its own way; the clean ones all look alike: number, city, and a tick. The sheet is printed
   in six pieces, so that it can be spread over several frames */
const CITIES=['Halifax','Winnipeg','Boston','Calgary','Chicago','Ottawa','Vancouver','New York','Montréal','Toronto','Regina','Denver','Victoria','Hamilton','London','Québec City']
const printT=gl.createTexture()
const print=function*(){
  const W=small?1024:2048,c=document.createElement('canvas'),x=c.getContext('2d',{willReadFrequently:true}),font=(s,w)=>x.font=w+' '+s+'px Manrope,"Helvetica Neue",Arial,sans-serif';c.width=W;c.height=W/2;x.scale(W/2048,W/2048)
  x.fillStyle='#000';x.fillRect(0,0,2048,1024);x.fillStyle=x.strokeStyle='#fff';x.textBaseline='middle'
  let s=77;const r=n=>(s=(s*16807)%2147483647)%n,text=(t,X,Y,S,w=600,a=1)=>{font(S,w);x.globalAlpha=a;x.fillText(t,X,Y,214);x.globalAlpha=1}
  const no=()=>48200+r(180),odd=c=>[c.toUpperCase(),c.toLowerCase(),c.slice(0,-1),c+' ??',c.slice(0,3)+'.'][r(5)],day=()=>['Dec 21','21/12','12-21-26','yesterday','2026.12.21'][r(5)]
  for(let k=0;k<4;k++)for(let i=0;i<8;i++){const X=i*256+22,Y=k*162,c=CITIES[r(15)];x.save();x.beginPath();x.rect(X-22,Y,256,162);x.clip()
    if(k===0){text('#'+no(),X,Y+46,50,800);text(odd(c),X,Y+93,29);text(day()+(r(3)?'':'  null'),X,Y+130,24,500,.75)}
    else if(k===1){let q=X;while(q<X+206){const w=2+r(4)*2;x.fillRect(q,Y+24,w,78);q+=w+3+r(3)*2}text('00'+no(),X,Y+128,31,700)}
    else if(k===2){text('Van '+(3+r(28)),X,Y+44,44,800);text('stop '+(1+r(9))+' of '+(10+r(30)),X,Y+90,28);text(['signed: no','left at door','try again','signed: ?'][r(4)],X,Y+127,25,500,.75)}
    else{x.globalAlpha=.55;x.lineWidth=3;for(const h of [22,61,100,139])x.strokeRect(X,Y+h,212,0);for(const v of [0,106,212])x.strokeRect(X+v,Y+22,0,117);x.globalAlpha=1;const t=[no(),day(),odd(c),['#REF!','0','late?','#N/A'][r(4)],c,no()];for(let j=0;j<6;j++){font(23,j%2?500:700);x.fillText(t[j],X+8+j%2*106,Y+42+(j>>1)*39,92)}}
    x.restore();if(i===7)yield}
  font(47,700);CITIES.forEach((c,i)=>x.fillText(c,i%8*256+3,648+(i>>3)*56+29,250))
  x.lineWidth=9;x.lineCap=x.lineJoin='round';x.beginPath();x.moveTo(20,790);x.lineTo(33,803);x.lineTo(58,773);x.stroke();font(45,800);x.fillText('Late',164,789)
  font(134,800);x.textAlign='center';for(let i=0;i<10;i++)x.fillText(i,i*96+48,886)
  yield
  gl.bindTexture(gl.TEXTURE_2D,printT);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,gl.RED,gl.UNSIGNED_BYTE,c);gl.generateMipmap(gl.TEXTURE_2D);FILTER(gl.LINEAR_MIPMAP_LINEAR)
  const an=gl.getExtension('EXT_texture_filter_anisotropic');if(an)gl.texParameterf(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))}

/* ---------- light on the belt ----------
   A map of heights seen from above, drawn anew for each frame, tells how much sky and how much of the main light each spot gets */
const MAP=[9.2,4.2,.23,0],mapT=target(true)
const LIGHTS=`uniform sampler2D uH;uniform vec4 uMap;uniform vec3 uLamp; // the lamps; how far the two belts have moved
const vec3 KEY=vec3(-.46,.66,-.594),KEYC=vec3(1.,.84,.78)*.66,LAMPC=vec3(.95,.98,1.05);
float topAt(vec2 q,float l){return textureLod(uH,vec2((q.y-uMap.x)/uMap.y,q.x/uMap.z*.5+.5),l).r;}
vec2 open(vec3 Q,vec3 L){
  float o=max(topAt(Q.xz,1.5)-Q.y,0.)*70.+max(topAt(Q.xz,3.)-Q.y,0.)*55.+max(topAt(Q.xz,4.5)-Q.y,0.)*22.,s=0.,t=.0022;
  for(int i=0;i<8;i++){vec3 q=Q+L*t;s=max(s,(topAt(q.xz,log2(1.+t*120.))-q.y)/(t*.3+.0008));t*=1.6;}
  return vec2(exp(-o),1.-clamp(s,0.,1.));}
/* the sky from all around: deep blue above, the bright horizon behind the city */
vec3 dome(vec3 N){float a=N.y*.5+.5,b=.5-N.z*.5;return mix(gTop.rgb*.9+gMid.rgb*.05,gMid.rgb*.45+gHor.rgb*.12,a)+gWarm.rgb*.14*b*b;}
/* between the glass floors of the warehouse */
vec3 floors(vec3 N){return vec3(.3,.36,.5)*(.62+.38*N.y)+vec3(.05,.16,.5)*(.5-.5*N.y);}
/* a bar of light over each gate, one where the pipes end, and a strip along each rail */
vec3 lamps(vec3 Q,vec3 M){float e=0.;
  for(int i=0;i<3;i++){vec2 d=vec2(.0765-Q.y,GZ[i]-Q.z);float l=length(d);e+=max(dot(M.yz,d)/l,0.)*max(d.x/l,0.)/(l*(1.+l*9.))*.1;}
  {vec2 d=vec2(.302-Q.y,ZF-.46-Q.z);float l=length(d);e+=max(dot(M.yz,d)/l*.8+.2,0.)*max(d.x/l,0.)/(l*(1.+l*2.))*.2;}
  float w=wide(Q.z)+.001,y=slide(Q.z)+.0102-Q.y;for(int i=0;i<2;i++){vec2 d=vec2((float(i)*2.-1.)*w-Q.x,y);float l=length(d);e+=max(dot(M.xy,d)/l,0.)/(l+.012)*.022*smoothstep(13.27,13.17,Q.z);}
  return e*LAMPC*uLamp.x+floors(M)*smoothstep(13.17,13.27,Q.z);}
/* the thin line of light a gate draws across whatever passes under it */
vec3 scan(vec3 Q,vec3 M){float e=0.;for(int i=0;i<3;i++)e+=exp(-sq((Q.z-GZ[i])/.0013));return vec3(.45,.8,1.7)*e*max(M.y,.12)*step(abs(Q.x),.13)*uLamp.x;}
/* what something glossy mirrors: the sky, the slide that stands before it, the lamps. B is the direction in the belt's frame */
vec3 around(vec3 R,vec3 B,vec3 Q){
  vec3 c=R.y<0.?mix(skyBase(vec3(R.x,-R.y,R.z)),gTop.rgb,.6)*.35:sky(R);
  if(B.z<0.&&Q.z>ZF){float t=(Q.z-ZF+.25)/-B.z;c=mix(c,vec3(.1,.12,.24),smoothstep(.18,.08,Q.y+B.y*t)*smoothstep(.23,.17,abs(Q.x+B.x*t))*.8);}
  for(int i=0;i<3;i++){float t=(GZ[i]-Q.z)/B.z;if(t>0.)c+=LAMPC*uLamp.x*4.*smoothstep(.004+t*.02,0.,abs(Q.y+B.y*t-.0765))*smoothstep(.132,.12,abs(Q.x+B.x*t))/(1.+t*8.);}
  return c;}
`
const GROUND=make(FULL,BELT+`in vec2 v;out vec4 o;uniform vec4 uMap;void main(){float z=uMap.x+(v.x*.5+.5)*uMap.y,r=abs(v.y*uMap.z),w=wide(z);o=vec4(r<w+.0015?slide(z):r<w+.0058?slide(z)+.014:-.2);}`)
const HEIGHT=make(BELT+`layout(location=0) in vec3 a;layout(location=2) in vec4 b;layout(location=3) in vec4 c;out vec2 vH;uniform vec4 uMap;
void main(){vec3 p=spin(c,a)+b.xyz;vH=p.yz;gl_Position=vec4((p.z-uMap.x)/uMap.y*2.-1.,p.x/uMap.z,0.,1.);}`,
BELT+`in vec2 vH;out vec4 o;void main(){float s=slide(vH.y),k=vH.x-s;o=vec4(s+k*(1.-smoothstep(.02,.06,k)));}`) // a tile still in the air casts no shadow yet

/* ---------- one tile: rounded corners, softened edges ---------- */
const plate=(n,b)=>{const X=.78/60,Y=THICK/2,Z=.495/60,r=n?.0021:0,v=[],ix=[],m=4*(n+1)
  for(const [y,k,ny] of n?[[-Y,b,-1],[-Y+b,0,0],[Y-b,0,0],[Y,b,1]]:[[-Y,0,-1],[-Y,0,0],[Y,0,0],[Y,0,1]])for(let c=0;c<4;c++)for(let i=0;i<=n;i++){const a=(c+(n?i/n:.5))*PI/2,dx=Math.cos(a),dz=Math.sin(a),sx=c===0||c===3?1:-1,sz=c<2?1:-1;v.push(sx*(X-r)+dx*(r-k)*(n?1:0),y,sz*(Z-r)+dz*(r-k)*(n?1:0),ny?0:dx,ny,ny?0:dz)}
  for(let i=1;i<m-1;i++)ix.push(0,i,i+1,3*m,3*m+i+1,3*m+i)
  for(let j=n?0:1;j<(n?3:2);j++)for(let i=0;i<m;i++){const a=j*m+i,b=j*m+(i+1)%m;ix.push(a,a+m,b,b,a+m,b+m)}
  return{v:buffer(new Float32Array(v)),i:buffer(new Uint16Array(ix),gl.ELEMENT_ARRAY_BUFFER),n:ix.length}}
gl.bindVertexArray(none);const fine=plate(2,.0005),plain_=plate(0,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,null)
/* what is known of each tile: place, print (whole part) and how hidden it lies (fraction) | turn | which side is clean (1 or -1, 0 none, 2 both), number, city, how amber */
const tileLayout=(m,b)=>{const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,m.v);for(const i of [0,1]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,i*12)}
  gl.bindBuffer(gl.ARRAY_BUFFER,b);for(const i of [0,1,2]){gl.enableVertexAttribArray(i+2);gl.vertexAttribPointer(i+2,4,gl.FLOAT,false,48,i*16);gl.vertexAttribDivisor(i+2,1)}
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.i);gl.bindVertexArray(null);return v}
const PLATE=make(SHARED+BELT+`layout(location=0) in vec3 a;layout(location=1) in vec3 n;layout(location=2) in vec4 b;layout(location=3) in vec4 c;layout(location=4) in vec4 d;
out vec3 vP,vQ,vN;out vec4 vA;flat out vec4 vK;flat out vec2 vI;uniform float uFlat;
void main(){vec3 e=spin(c,a),m=spin(c,n);vQ=b.xyz+e;
  if(uFlat>.5){vP=vQ;vN=m;}else{mat3 F=along(b.z);vP=axis(b.z)+F[0]*b.x+vec3(0.,b.y,0.)+F*e;vN=F*m;}
  float s=a.y<0.?-1.:1.;vA=vec4(-s*a.x*76.923,a.z*121.21,abs(n.y),s);vK=d;vI=vec2(floor(b.w),fract(b.w));gl_Position=gVP*vec4(vP,1.);}`,
SHARED+BELT+CLOUDY+LIGHTS+`in vec3 vP,vQ,vN;in vec4 vA;flat in vec4 vK;flat in vec2 vI;out vec4 o;uniform sampler2D uT;uniform float uLit,uFlat;
vec3 glaze(float k){return k<.5?vec3(.02,.13,.86):k<1.5?vec3(0.,.42,.45):k<2.5?vec3(.25,.07,.74):vec3(.92,.12,.06);}
/* a piece of the printed sheet: where on the tile (left, bottom, width, height), where on the sheet (left, top, width, height) */
float bit(vec2 f,vec2 dx,vec2 dy,vec4 at,vec4 of){vec2 q=(f-at.xy)/at.zw;if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)return 0.;vec2 s=of.zw/vec2(2048.,1024.)/at.zw*vec2(1.,-1.);return textureGrad(uT,(of.xy+vec2(q.x,1.-q.y)*of.zw)/vec2(2048.,1024.),dx*s,dy*s).r;}
float inkAt(vec2 f,float clean){vec2 dx=dFdx(f),dy=dFdy(f);
  if(clean<.5)return bit(f,dx,dy,vec4(0.,0.,1.,1.),vec4(mod(vI.x,8.)*256.,floor(vI.x/8.)*162.,256.,162.));
  float i=floor((f.x-.085)/.108),p=i<.5?1e4:i<1.5?1e3:i<2.5?100.:i<3.5?10.:1.,k=i<0.||i>4.?0.:bit(f,dx,dy,vec4(.085+i*.108,.47,.108,.41),vec4(mod(floor(vK.y/p+.3/p),10.)*96.+6.,824.,84.,124.));
  k+=bit(f,dx,dy,vec4(.095,.13,.8,.28),vec4(mod(vK.z,8.)*256.,648.+floor(vK.z/8.)*56.,250.,56.));
  return k+(vK.w>.5?bit(f,dx,dy,vec4(.7,.52,.23,.26),vec4(160.,762.,104.,54.)):bit(f,dx,dy,vec4(.8,.53,.13,.27),vec4(8.,760.,62.,56.)));}
void main(){vec3 V=gEye.xyz-vP;float D=length(V);V/=D;vec3 N=normalize(vN),R=reflect(-V,N);bool still=uFlat>.5;mat3 F=still?mat3(1.):along(vQ.z);vec3 M=N*F;
  vec2 op=still?vec2(1.-vI.y,1.-vI.y*1.2):open(vQ+M*.0003,KEY*F);
  float cap=smoothstep(.5,.8,vA.z),clean=vA.w<0.?step(.5,vK.x):step(vK.x,-.5)+step(1.5,vK.x),k=inkAt(vA.xy*.5+.5,clean)*cap;
  vec3 body=vec3(.76,.78,.83),col=mix(body,mix(glaze(floor(vI.x/8.)),body,clean),cap);
  col=mix(col,mix(vec3(.88),vec3(.015,.07,.44),clean),k*.93);
  col=mix(col,mix(vec3(1.,.43,.035),vec3(.05,.02,.05),k),vK.w);
  vec3 e=dome(N)*op.x+KEYC*max(dot(N,KEY),0.)*op.y;e+=still&&uLamp.x<=0.?floors(N)*op.x:lamps(vQ,M)*mix(op.x,1.,.25)+(still?vec3(0.):scan(vQ,M));
  float nv=max(dot(N,V),0.);vec3 c=col*e+(still?sky(vec3(R.x,abs(R.y),R.z)):around(R,R*F,vQ))*(.035+.4*pow(1.-nv,5.))*mix(.25,1.,op.x);
  c+=KEYC*op.y*pow(max(dot(N,normalize(KEY+V)),0.),240.)*1.3+col*vK.w*.55;
  o=vec4(haze(c*uLit,vP),1./D);}`)

/* ---------- everything that stands still ---------- 
   made of simple shapes in the belt's frame: place, direction, what it is made of, one more number */
const hard=[],corner3=(p,n,m,e)=>hard.push(p[0],p[1],p[2],n[0],n[1],n[2],m,e)
const cross3=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit3=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l)},less=(a,b)=>a.map((v,i)=>v-b[i]),steps=(a,b,n)=>Array.from({length:n+1},(_,i)=>lerp(a,b,i/n))
const four=(p,m,e=0,n)=>{const f=n||Array(4).fill(unit3(cross3(less(p[1],p[0]),less(p[3],p[0]))));for(const i of [0,1,2,0,2,3])corner3(p[i],f[i],m,e)}
/* an outline drawn along the belt */
const drawn=(zs,outline,m,e)=>{for(let i=1;i<zs.length;i++){const a=outline(zs[i-1]),b=outline(zs[i]);for(let j=1;j<a.length;j++)four([[...a[j-1],zs[i-1]],[...b[j-1],zs[i]],[...b[j],zs[i]],[...a[j],zs[i-1]]],m,e)}}
const block=([x0,x1],[y0,y1],[z0,z1],m,e)=>{drawn([z0,z1],()=>[[x0,y0],[x0,y1],[x1,y1],[x1,y0],[x0,y0]],m,e);for(const z of [z0,z1])four([[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]],m,e)}
/* a round pipe along a path; B is roughly square to it */
const tube=(path,B,r,m,e=0,k=12)=>{const rings=path.map((p,i)=>{const T=unit3(less(path[Math.min(path.length-1,i+1)],path[Math.max(0,i-1)])),q=T[0]*B[0]+T[1]*B[1]+T[2]*B[2],E=unit3(B.map((v,j)=>v-T[j]*q)),C=cross3(T,E);return Array.from({length:k+1},(_,j)=>{const a=j/k*2*PI,n=E.map((b,q)=>b*Math.cos(a)+C[q]*Math.sin(a));return[p.map((v,q)=>v+n[q]*r),n]})})
  for(let i=1;i<rings.length;i++)for(let j=1;j<=k;j++){const q=[rings[i-1][j-1],rings[i-1][j],rings[i][j],rings[i][j-1]];four(q.map(v=>v[0]),m,e,q.map(v=>v[1]))}}
{
  const steel=0,slats=1,sheet=2,lampOn=3,glazed=4,X=[1,0,0],Z=[0,0,1]
  /* the belt, its rails with a strip of light, its legs */
  const b=BROAD;drawn(steps(ZF-.004,13.24,90),()=>[[-b-.002,0],[b+.002,0]],slats)
  for(const s of [-1,1]){drawn(steps(ZF-.08,13.23,90),z=>{const y=slide(z);return[[s*(b+.0017),y-.02],[s*(b+.0017),y+.0126],[s*(b+.0026),y+.0138],[s*(b+.0049),y+.0138],[s*(b+.0058),y+.0126],[s*(b+.0058),y-.02],[s*(b+.0017),y-.02]]},steel)
    drawn(steps(ZF-.478,13.23,120),z=>[[s*(wide(z)+(z<ZF-.08?-.0002:.0015)),slide(z)+.0088],[s*(wide(z)+(z<ZF-.08?-.0002:.0015)),slide(z)+.0114]],lampOn,.45)
    for(let z=ZF+.18;z<13;z+=.4)if(GATES.every(g=>Math.abs(z-g)>.03))tube([[s*(b-.01),-.012,z],[s*(b-.01),-.27,z]],X,.0032,steel,0,10)}
  for(let z=ZF+.18;z<13;z+=.4)block([-b-.001,b+.001],[-.02,-.013],[z-.004,z+.004],steel)
  drawn(steps(ZF-.004,13.23,60),()=>[[b,-.006],[-b,-.006]],steel,.5)
  block([-b-.002,b+.002],[-.004,.0004],[GATES[0]-.0035,GATES[0]+.0035],steel) // where the slow belt meets the fast one
  /* the slide: a sheet of brushed metal with raised sides, on four legs */
  const zs=steps(ZF-.4833,ZF+.0067,64);for(let i=1;i<zs.length;i++){const P=[zs[i-1],zs[i]],n=P.map(z=>unit3([0,1,-(slide(z+.002)-slide(z-.002))/.004])),y=P.map(z=>slide(z)+.0017),w=P.map(wide);four([[-w[0],y[0],P[0]],[-w[1],y[1],P[1]],[w[1],y[1],P[1]],[w[0],y[0],P[0]]],sheet,0,[n[0],n[1],n[1],n[0]])
    four([[w[0]+.004,y[0]-.006,P[0]],[w[1]+.004,y[1]-.006,P[1]],[-w[1]-.004,y[1]-.006,P[1]],[-w[0]-.004,y[0]-.006,P[0]]],sheet,.5,[n[0],n[1],n[1],n[0]].map(v=>v.map(q=>-q)))}
  for(const s of [-1,1])drawn(steps(ZF-.4833,ZF-.07,60),z=>{const w=wide(z),y=slide(z),t=y+lerp(.0138,.034,soft(z,ZF-.08,ZF-.26));return[[s*w,y],[s*w,t-.001],[s*(w+.001),t],[s*(w+.0035),t],[s*(w+.0045),t-.001],[s*(w+.0045),y-.0043]]},steel)
  for(const s of [-1,1])for(const d of [.44,.22]){const z=ZF-d;tube([[s*(wide(z)-.03),slide(z)-.004,z],[s*(wide(z)-.03),-.27,z]],X,.0042,steel,0,12)}
  /* four pipes come up out of the lake and bend over the slide; a beam holds them, with a light under it */
  PIPES.forEach(([x,lean],k)=>{const d=unit3([-lean,1,-.3]),M=[x,.27,ZF-.42],p=[0,.016,.032,.048].map(u=>M.map((v,i)=>v+d[i]*u)),t0=Math.atan(.3);let e=p[3];const side=d[0]/Math.hypot(d[1],d[2])
    for(let i=0;i<24;i++){const t=lerp(t0,PI,(i+.5)/24),D=unit3([side*(1-soft(i/24,.1,.75)),Math.cos(t),-Math.sin(t)]),l=.062*(PI-t0)/24;e=e.map((v,q)=>v+D[q]*l);p.push(e)}
    TOPS.push(p.reduce((a,b)=>b[1]>a[1]?b:a));for(const y of [.2,0,-.27])p.push([e[0]*(1+(.2-y)*.1),y,e[2]]);tube(p,X,.019,steel,0,22)
    const ring=(a,b,r,m,e)=>tube([a,b].map(u=>M.map((v,i)=>v+d[i]*u)),X,r,m,e,24);ring(-.001,.005,.0209,steel);ring(.014,.036,.0201,glazed,k)
    tube([e[1]-.05,e[1]-.057].map(y=>[e[0],y,e[2]]),X,.0218,steel,0,22)})
  block([-.2,.2],[.308,.316],[ZF-.4685,ZF-.4585],steel);block([-.194,.194],[.3048,.3074],[ZF-.4655,ZF-.4615],lampOn,1)
  /* the gates: slim steel frames standing in the lake, a bar of light under each */
  for(const z of GATES){const w=b+.03,p=[[-w,-.27,z],[-w,.06,z]];for(let i=1;i<=8;i++){const a=PI-i/8*PI/2;p.push([-w+.022+.022*Math.cos(a),.06+.022*Math.sin(a),z])}p.push(...p.map(([x,y])=>[-x,y,z]).reverse());tube(p,Z,.0046,steel,0,12);block([-b-.004,b+.004],[.0748,.0776],[z-.0024,z+.0024],lampOn,1)}
  /* a tray beside the second gate catches the repeats */
  {const [x,y,z]=TRAY,a=.0845,b=.0512,t=.0022,h=.046;block([x-a-t,x+a+t],[y-.003,y],[z-b-t,z+b+t],steel);for(const s of [-1,1]){block([x+s*a-t/2,x+s*a+t/2],[y,y+h],[z-b-t,z+b+t],steel);block([x-a,x+a],[y,y+h],[z+s*b-t/2,z+s*b+t/2],steel)}
    tube([[b+.03,y+.02,GATES[1]],[x-a,y+.02,GATES[1]+.03]],[0,1,0],.0036,steel,0,10);for(const s of [-1,1])tube([[x+s*.05,y,z],[x+s*.05,-.27,z]],X,.0034,steel,0,10)}
}
const hardCount=hard.length/8,hardV=layout([buffer(new Float32Array(hard)),8,[[0,3],[1,3],[2,2]]]);hard.length=0
const HARD=make(SHARED+BELT+`layout(location=0) in vec3 a;layout(location=1) in vec3 n;layout(location=2) in vec2 m;out vec3 vP,vQ,vN;flat out vec2 vK;
void main(){mat3 F=along(a.z);vQ=a;vP=axis(a.z)+vec3(F[0].x*a.x,a.y,F[0].z*a.x);vN=F*n;vK=m;gl_Position=gVP*vec4(vP,1.);}`,
SHARED+BELT+CLOUDY+LIGHTS+`in vec3 vP,vQ,vN;flat in vec2 vK;out vec4 o;uniform float uLit;
void main(){vec3 V=gEye.xyz-vP;float D=length(V);V/=D;
  if(vK.x>2.5&&vK.x<3.5){o=vec4(haze(vec3(1.75,1.85,2.05)*vK.y*uLamp.x*uLit*mix(.14,1.,smoothstep(.7,.12,V.y)),vP),1./D);return;}
  vec3 N=normalize(vN);bool in_=dot(N,V)<0.;if(in_)N=-N;mat3 F=along(vQ.z);
  if(vK.x>.5&&vK.x<1.5){float w=(vQ.z-GZ.x-(vQ.z<GZ.x?uLamp.y:uLamp.z))/PITCH,f=abs(fract(w)-.5)*2.,e=fwidth(w)*2.;N=normalize(N+F[2]*sign(fract(w)-.5)*.35*smoothstep(.9-e,.98,f)*max(0.,1.-e*3.));}
  vec3 M=N*F,R=reflect(-V,N);vec2 op=open(vQ+M*.0004,KEY*F);vec3 e=dome(N)*op.x+KEYC*max(dot(N,KEY),0.)*op.y+lamps(vQ,M)*mix(op.x,1.,.2)+scan(vQ,M);float nv=max(dot(N,V),0.),f5=pow(1.-nv,5.);vec3 c;
  if(vK.x<.5){ // satin steel
    vec3 m=vec3(.52,.55,.62)+vec3(.45)*f5;float g=n2(vec2(dot(vQ,vec3(900.,900.,60.)),vQ.y*40.));c=m*(around(R,R*F,vQ)*.5+e*.55)*(.9+.2*g)*(1.-vK.y);c+=KEYC*op.y*pow(max(dot(N,normalize(KEY+V)),0.),40.)*.7;if(in_)c*=.25;}
  else if(vK.x<1.5){ // the belt: slats of dark glass
    float w=(vQ.z-GZ.x-(vQ.z<GZ.x?uLamp.y:uLamp.z))/PITCH,f=abs(fract(w)-.5)*2.,e2=fwidth(w)*2.,seam=smoothstep(.93-e2,.965,f);c=vec3(.012,.022,.07)*(1.-.8*seam)*e*3.+around(R,R*F,vQ)*(.05+.95*f5)*op.x*(1.-.85*seam);}
  else if(vK.x<2.5){ // the slide: brushed metal, which spreads what it mirrors across the direction of the brush
    float g=n2(vec2(vQ.x*1400.,vQ.z*18.))*.6+n2(vec2(vQ.x*460.,vQ.z*7.))*.4;vec3 r=vec3(0.);for(int i=0;i<5;i++){vec3 q=normalize(R+vec3((float(i)-2.)*.22+(g-.5)*.25,.06,0.));r+=q.y<0.?gTop.rgb*.4:sky(q);}
    c=(r/5.*(.42+.4*f5)*mix(.3,1.,op.x)+e*vec3(.2,.23,.3))*(.84+.32*g)*(1.-vK.y);c+=KEYC*op.y*pow(max(1.-sq(dot(normalize(KEY+V),F[0])),0.),24.)*sq(max(dot(N,normalize(KEY+V)),0.))*.12;}
  else{vec3 h=vK.y<.5?vec3(.03,.13,.78):vK.y<1.5?vec3(.01,.4,.46):vK.y<2.5?vec3(.25,.1,.7):vec3(.86,.13,.09);c=h*(e+.12)+around(R,R*F,vQ)*(.04+.96*f5)+KEYC*pow(max(dot(N,normalize(KEY+V)),0.),160.)*1.5;}
  o=vec4(haze(c*uLit,vP),1./D);}`)

/* ---------- where every tile is at a given moment ---------- */
let film=null
const most=2200,inst=new Float32Array(most*12),instB=buffer(inst,gl.ARRAY_BUFFER,gl.DYNAMIC_DRAW),fineV=tileLayout(fine,instB),plainV=tileLayout(plain_,instB);let laid=0
const UPA=[1,0,0,0],UPB=[0,1,0,0] // the turns that show side A or side B, the right way up for us
const read=d=>{
  const [n,keys,frames,rows,lanes,inHeaps,inTray,phase]=d,f={n,frames,rows,lanes,period:frames/60,phase:phase/8/60,first:[],count:[],pipe:[],row:[],lane:[],rep:[],start:[],end:[],hop:[],up:[],slot:Array(rows*lanes).fill(null)}
  const K=f.keys=new Float32Array(keys*9);let o=8+n*5
  for(let i=0;i<keys;i++,o+=8){const t=d[o]&65535;K.set([(t>>1)/8,t&1,d[o+1]/24000,d[o+2]/24000,ZF+d[o+3]/24000,d[o+4]/32767,d[o+5]/32767,d[o+6]/32767,d[o+7]/32767],i*9)}
  for(let i=0;i<n;i++){const [a,c,p,r,l]=d.subarray(8+i*5,13+i*5),e=(a+c-1)*9;f.first.push(a);f.count.push(c);f.pipe.push(3-p);f.row.push(r);f.lane.push(l&7);f.rep.push(l>7);f.start.push(K[a*9]);f.end.push(K[e]);f.hop.push((.52+.12*rnd())*(l>7?1.16:1))
    /* the side that lies underneath will be the clean one */
    const [x,y,z,w]=K.subarray(e+5,e+9);f.up.push(1-2*(x*x+z*z)>0?UPA:UPB);if(l<8)f.slot[(r%rows+rows)%rows*lanes+l]={i,by:Math.floor(r/rows)}}
  f.rest=[];for(let i=0;i<inHeaps+inTray;i++,o+=8)f.rest.push({heap:i<inHeaps?Math.floor(i*4/inHeaps):4,p:[d[o]/24000,d[o+1]/24000,d[o+2]/24000],q:[...d.subarray(o+3,o+7)].map(v=>v/32767),open:d[o+7]/255})
  /* each repeat ends up as one particular tile in the tray, on top */
  const tray=f.rest.filter(t=>t.heap===4).sort((a,b)=>b.p[1]-a.p[1]);f.bin=tray;let k=0;f.lands=f.rep.map((r,i)=>{if(!r)return null;const t=tray[k++];t.of=i;return t});tray.forEach((t,j)=>{if(t.of===undefined)t.of=(j*37)%n});f.back=Math.ceil((Math.max(...f.end)/60+(GATES[1]-GATES[0])/SPEED+2)/f.period)
  return f}
const P7=new Float32Array(7),Q4=new Float32Array(4)
const slerp=(a,ai,b,bi,t)=>{let d=0;for(let i=0;i<4;i++)d+=a[ai+i]*b[bi+i];const s=d<0?-1:1;d=Math.min(1,Math.abs(d));const th=Math.acos(d),u=th<1e-3?1-t:Math.sin((1-t)*th)/Math.sin(th),v=(th<1e-3?t:Math.sin(t*th)/Math.sin(th))*s;for(let i=0;i<4;i++)Q4[i]=a[ai+i]*u+b[bi+i]*v;return Q4}
/* tile i at frame f of its film */
function pose(i,f){const K=film.keys;let a=film.first[i],b=a+film.count[i]-1;while(b-a>1){const m=a+b>>1;K[m*9]<=f?a=m:b=m}
  a*=9;b*=9;const t0=K[a],t1=K[b],t=clamp((f-t0)/(t1-t0||1));for(let j=0;j<3;j++)P7[j]=lerp(K[a+2+j],K[b+2+j],t);if(K[a+1])P7[1]+=.5*FALLS*(f-t0)*(t1-f)/3600
  slerp(K,a+5,K,b+5,t);P7.set(Q4,3)}
function lay(r,h,z,k,q,side,num,city,am){if(laid>=most)return;const o=laid++*12;inst[o]=r;inst[o+1]=h;inst[o+2]=z;inst[o+3]=k;inst[o+4]=q[0];inst[o+5]=q[1];inst[o+6]=q[2];inst[o+7]=q[3];inst[o+8]=side;inst[o+9]=num;inst[o+10]=city;inst[o+11]=am}
/* the one that is somebody's: which place in which row, since when, where it is now. The one before it stays amber too */
let amb=null,ambOld=null,ambPos=null,base=48000
const passes=n=>film.phase+n*film.period/film.rows // when row n goes under the first gate
const rowAt=(n,T)=>GATES[0]+(T-passes(n))*SPEED
const isAmb=(n,l)=>amb&&amb.n===n&&amb.l===l,wasAmb=(n,l)=>ambOld&&ambOld.n===n&&ambOld.l===l,amber=(n,l,T)=>isAmb(n,l)?ease(clamp((T-amb.at)/.6)):+!!wasAmb(n,l)
const numOf=(n,l)=>isAmb(n,l)||wasAmb(n,l)?48291:base+n*film.lanes+l // the order the phone tells about
const cityOf=(n,l)=>isAmb(n,l)||wasAmb(n,l)?15:(Math.imul(n*film.lanes+l,2654435761)>>>12)%15
function layTiles(T,back){
  laid=0;ambPos=null;if(!film)return
  const f=film,g1=Math.floor(T/f.period),L=f.lanes,R=f.rows,note=(n,l,r,h,z)=>{if(isAmb(n,l))ambPos=[r,h,z]}
  for(let g=g1-f.back;g<=g1;g++)for(let i=0;i<f.n;i++){const u=T-g*f.period,F=u*60;if(F<f.start[i])continue
    const c=f.end[i]/60,cell=f.pipe[i]*8+i%8;const rep=f.rep[i],n=g*R+f.row[i],l=f.lane[i];if(u<c){pose(i,F);if(!rep)note(n,l,P7[0],P7[1],P7[2]);if(P7[2]<back)lay(P7[0],P7[1],P7[2],cell,P7.subarray(3),0,0,0,rep?0:amber(n,l,T));continue}
    if(!rep&&u>=c+f.hop[i])continue
    const z=rowAt(n,T);if(z>back&&!rep)continue
    const e=(f.first[i]+f.count[i]-1)*9,K=f.keys,up=f.up[i],side=up===UPA?1:-1,num=numOf(n,l),city=cityOf(n,l),r1=(l-(L-1)/2)*LANE+(rep?.0035*Math.sin(i*7.1):0),h1=rep?THICK*1.5+.0002:THICK/2,z1=z+(rep?.0022*Math.sin(i*3.7):0)
    if(u<c+f.hop[i]){const t=(u-c)/f.hop[i],k=t*t*(3-2*t)*.6+t*.4,H=FALLS*f.hop[i]**2/8,x=lerp(K[e+2],r1,k),y=lerp(K[e+3],h1,t)+4*H*t*(1-t),zz=lerp(GATES[0]+(u-c)*RAW,z1,k);if(!rep)note(n,l,x,y,zz);lay(x,y,zz,cell,slerp(K,e+5,up,0,t),side,num,city,rep?0:amber(n,l,T));continue}
    /* a repeat lies on the tile it repeats until the second gate, then goes over the side */
    const w=.16*Math.sin(i*5.3),q=up===UPA?[Math.cos(w/2),0,Math.sin(w/2),0]:[0,Math.cos(w/2),0,Math.sin(w/2)],y=T-(passes(n)+(GATES[1]-GATES[0])/SPEED)
    if(y<0){if(z1<back)lay(r1,h1,z1,cell,q,side,num,city,0);continue}
    const to=f.lands[i],v0=Math.sqrt(2*FALLS*.045),hT=TRAY[1]+to.p[1],all=v0/FALLS+Math.sqrt(2*(.045+h1-hT)/FALLS);if(y>=all)continue
    const k=y/all,zT=TRAY[2]+to.p[2];if(zT<back)lay(lerp(r1,TRAY[0]+to.p[0],k),h1+v0*y-.5*FALLS*y*y,lerp(GATES[1]+(z1-z),zT,k),cell,slerp(q,0,to.q,0,k),side,num,city,0)}
  /* the rows */
  const newest=Math.floor((T-f.phase)/f.period*R)+2,oldest=newest-Math.ceil((13.6-GATES[0])/PITCH)-2
  for(let n=newest;n>=oldest;n--){const z=rowAt(n,T);if(z>back||z>13.6)break;const m=(n%R+R)%R,g=Math.floor(n/R)
    for(let l=0;l<L;l++){const s=f.slot[m*L+l],r=(l-(L-1)/2)*LANE,num=numOf(n,l);let h=THICK/2,q=UPA,side=2,cell=0
      if(s){const t=T-(g-s.by)*f.period-f.end[s.i]/60-f.hop[s.i];if(t<0)continue;cell=f.pipe[s.i]*8+s.i%8;q=f.up[s.i];side=q===UPA?1:-1;if(t<.11)h+=4*.0016*(t/.11)*(1-t/.11)}
      else{const t=(z-GATES[2]-.003)/SPEED;if(t<-.36)continue;if(t<0)h+=.0665-.5*FALLS*(t+.36)**2;else if(t<.1)h+=4*.0013*(t/.1)*(1-t/.1)} // a gap: filled at the third gate
      note(n,l,r,h,z);lay(r,h,z,cell,q,side,num,cityOf(n,l),amber(n,l,T))}}
}
/* Follow one record as long as it is in the picture, then another: while the slide is near, the next to fall out of a pipe,
   later one in the rows. Its number is the one the page tells about */
function follow(T,z){
  const f=film;if(!f)return
  if(amb&&(ambPos?ambPos[2]<z-.2&&ambPos[2]>Math.min(z-2.3,12):Math.abs(T-amb.at)<2))return
  const R=f.rows,L=f.lanes,want=Math.min(z-1.1,13);let n,l=2
  if(want<GATES[0]+.06){let t=1e9;const g0=Math.floor(T/f.period);for(let g=g0-1;g<=g0+1;g++)for(let i=0;i<f.n;i++){const s=g*f.period+f.start[i]/60-T;if(!f.rep[i]&&s>(shot?-1.15:0)&&s<t){t=s;n=g*R+f.row[i];l=f.lane[i]}}}
  else{n=Math.round((T-f.phase-(want-GATES[0])/SPEED)*R/f.period);const free=()=>f.slot[(n%R+R)%R*L+l]&&!f.rep.some((r,i)=>r&&f.lane[i]===l&&((f.row[i]-n)%R+R)%R===0);while(!free()){l=l%(L-2)+1;if(l===2)n--}}
  if(!amb)base=48291-n*L-l;ambOld=amb;ambPos=null;amb={n,l,at:shot?T-9:T}}
const ambWorld=()=>ambPos?bend(...ambPos):bend(0,.29,ZF-.43),ambShows=T=>amb&&ambPos?ease(clamp((T-amb.at)/.6)):0

function chart(){ // the map of heights
  fit(mapT,small?2048:4096,small?128:256);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.colorMask(true,true,true,true);into(mapT);set(use(GROUND),{uMap:MAP});full()
  if(laid){gl.enable(gl.BLEND);gl.blendEquation(gl.MAX);gl.blendFunc(gl.ONE,gl.ONE);set(use(HEIGHT),{uMap:MAP});gl.bindVertexArray(plainV);gl.drawElementsInstanced(gl.TRIANGLES,plain_.n,gl.UNSIGNED_SHORT,0,laid);gl.blendEquation(gl.FUNC_ADD);gl.disable(gl.BLEND)}
  gl.bindTexture(gl.TEXTURE_2D,mapT.t);gl.generateMipmap(gl.TEXTURE_2D)}
let moved=[0,0],printed=false,sheet=null
const press=all=>{if(printed)return;sheet=sheet||print();do printed=sheet.next().done;while(all&&!printed);if(printed&&document.fonts&&!document.fonts.check('700 40px Manrope'))document.fonts.load('700 40px Manrope').then(()=>[...print()])}
function layRecords(T,z,near){ // once per frame, before anything is drawn; `near`: they will be in the picture
  follow(T,z);layTiles(T,z+.06);if(!near)return
  press(true);moved=[T*RAW%PITCH,T*SPEED%PITCH];if(laid){gl.bindBuffer(gl.ARRAY_BUFFER,instB);gl.bufferSubData(gl.ARRAY_BUFFER,0,inst,0,laid*12)}chart()}
function drawRecords(lit,mir,bright=1){
  gl.disable(gl.CULL_FACE);const all={uH:mapT.t,uMap:MAP,uLamp:[lit,...moved],uLit:bright,uFlat:0}
  set(use(HARD),all);gl.bindVertexArray(hardV);gl.drawArrays(gl.TRIANGLES,0,hardCount)
  if(laid){set(use(PLATE),{...all,uT:printT});gl.bindVertexArray(mir?plainV:fineV);gl.drawElementsInstanced(gl.TRIANGLES,mir?plain_.n:fine.n,gl.UNSIGNED_SHORT,0,laid)}
  if(film){if(!film.trayV)trayTiles();set(use(PLATE),{...all,uT:printT});gl.bindVertexArray(film.trayV);gl.drawElementsInstanced(gl.TRIANGLES,plain_.n,gl.UNSIGNED_SHORT,0,film.bin.length)}}
const restful=(list,m)=>{const d=[];for(const t of list)d.push(...t.at,t.cell+(1-t.open)*.95,...t.q,t.side,t.num||0,t.city||0,0);return tileLayout(m,buffer(new Float32Array(d)))}
function trayTiles(){film.trayV=restful(film.bin.map(t=>({at:t.p.map((v,i)=>v+TRAY[i]),cell:film.pipe[t.of]*8+t.of%8,open:1,q:t.q,side:film.up[t.of]===UPA?1:-1,num:48100+t.of,city:t.of%15})),plain_)}
const load=again=>fetch('home/records.bin?v=5',{priority:'low'}).then(r=>r.ok?r.arrayBuffer():Promise.reject(r.status)).then(b=>{film=read(new Int16Array(b))}).catch(e=>again?setTimeout(load,3000,again-1):console.warn('No film of the records: '+e));load(2)

/* ---------- the warehouse: three floors of glass standing on the lake ----------
   raw records in heaps, checked ones in rows, and 187 bars of light on the roof, ready to use */
const HOME={x:axis(13.45)[0],z:13.45,w:.88,d:.46,y:[.022,.132,.25],t:.006}
const TEN={1:GLYPH[1],8:['..#####..','.#######.','###...###','###...###','###...###','.#######.','..#####..','.#######.','###...###','###...###','###...###','###...###','.#######.','..#####..'],
 7:['#########','#########','......###','......###','.....###.','.....###.','....###..','....###..','....###..','...###...','...###...','...###...','...###...','...###...']}
/* where the 187 stand: x, z, two random numbers */
const GAP=.0128,crowd=[];{let col=0;for(const ch of '187'){const g=TEN[ch];g.forEach((r,j)=>[...r].forEach((c,i)=>{if(c==='#')crowd.push([col+i,j])}));col+=g[0].length+2}
  const w=col-2;crowd.forEach((c,i)=>{crowd[i]=[HOME.x+(c[0]-(w-1)/2)*GAP+(rnd()-.5)*GAP*.34,HOME.z+(c[1]-6.5)*GAP+(rnd()-.5)*GAP*.34,rnd(),rnd()]})}
/* the one this is about: in the 7, near the front, with room around */
const ONE=(()=>{let b=0,d=9;crowd.forEach((c,i)=>{const e=Math.hypot(c[0]-HOME.x-.109,c[1]-HOME.z-.086);if(e<d){d=e;b=i}});return b})()
const BOXES=`layout(location=0) in vec4 a;layout(location=1) in vec4 b;out vec3 vP,vN,vL;flat out vec4 vB;uniform vec4 uGrow;
void main(){int f=gl_VertexID/6,k=gl_VertexID%6;vec2 q=vec2(k==1||k==2||k==4,k==2||k==4||k==5)*2.-1.;vec3 n=f==0?vec3(0.,0.,1.):f==1?vec3(1.,0.,0.):f==2?vec3(0.,0.,-1.):f==3?vec3(-1.,0.,0.):f==4?vec3(0.,1.,0.):vec3(0.,-1.,0.);
  vec3 u=f<4?vec3(n.z,0.,-n.x):vec3(1.,0.,0.),v=f<4?vec3(0.,1.,0.):vec3(0.,0.,-n.y),l=n+u*q.x+v*q.y;`
/* bars of light: x, z, height, bottom | half width, seed, is it the one, colour */
const bars=[];crowd.forEach((c,i)=>{const h=i===ONE?.11:.014+.085*Math.pow(c[2],1.8)*(.5+.5*Math.sin(c[0]*31.)**2);bars.push(c[0],c[1],h,HOME.y[2]+HOME.t,.0036,c[3],i===ONE?1:0,0)})
const barV=layout([buffer(new Float32Array(bars)),8,[[0,4],[1,4]],true])
const BAR=make(SHARED+BOXES+`float g=smoothstep(b.y*.5,b.y*.5+.5,uGrow.x)*(1.+.06*sin(gEye.w*.9+b.y*30.))*uGrow.y,h=max(a.z*g,.0004);vec3 p=vec3(a.x+l.x*b.x,a.w+(l.y*.5+.5)*h,a.y+l.z*b.x);vP=p;vN=n;vL=vec3(l.x,(l.y*.5+.5)*h,h);vB=b;gl_Position=gVP*vec4(p,1.);if(g<=0.)gl_Position=vec4(2.,2.,2.,1.);}`,
SHARED+CLOUDY+`in vec3 vP,vN,vL;flat in vec4 vB;out vec4 o;uniform float uLit;
void main(){vec3 V=gEye.xyz-vP;float D=length(V);V/=D;vec3 R=reflect(-V,vN);R.y=abs(R.y);float F=.05+.95*pow(1.-max(dot(vN,V),0.),5.),k=vL.y/vL.z;
  vec3 hue=mix(mix(vec3(.08,.3,1.6),vec3(.16,.75,1.5),vB.y),vec3(1.7,.7,.09),vB.z);
  vec3 c=hue*(.16+.5*k*k+.9*smoothstep(.0035,.0,vL.z-vL.y))+vec3(.4,.55,.9)*.25*smoothstep(.0012,.0,vL.z-vL.y);if(vN.y>.5)c=hue*1.25+.22;c=c*uLit+sky(R)*F*.5;
  o=vec4(haze(c,vP),1./D);}`)
/* slabs and posts of glass: centre x, y, z, kind (0 floor, 1 post, 2 stair rail) | half sizes, floor number */
const slabs=[];HOME.y.forEach((y,i)=>slabs.push(HOME.x,y+HOME.t/2,HOME.z,0,HOME.w/2,HOME.t/2,HOME.d/2,i))
const posts=[];for(const x of [-1,-.5,0,.5,1])for(const z of [-1,1])posts.push(HOME.x+x*(HOME.w/2-.02),HOME.y[2]/2,HOME.z+z*(HOME.d/2-.02),1,.0022,HOME.y[2]/2,.0022,0)
const slabV=layout([buffer(new Float32Array(slabs)),8,[[0,4],[1,4]],true]),postV=layout([buffer(new Float32Array(posts)),8,[[0,4],[1,4]],true])
const SLAB=make(SHARED+BOXES+`vec3 p=a.xyz+l*b.xyz;vP=p;vN=n;vL=l*b.xyz;vB=vec4(b.xyz,b.w+a.w*10.);gl_Position=gVP*vec4(p,1.);}`,
SHARED+CLOUDY+`in vec3 vP,vN,vL;flat in vec4 vB;out vec4 o;uniform float uLit,uSolid;
void main(){vec3 V=gEye.xyz-vP;float D=length(V);V/=D;vec3 R=reflect(-V,vN);R.y=abs(R.y);float F=.045+.955*pow(1.-max(dot(vN,V),0.),5.);
  if(vB.w>9.){vec3 c=vec3(.05,.08,.16)+sky(R)*(.15+F)+vec3(.2,.45,1.4)*.25*uLit;o=vec4(haze(c,vP),1./D);return;}
  vec3 c=sky(R)*F;float al=F;
  if(vN.y>.5){vec2 e=vB.xz-abs(vL.xz);float d=min(e.x,e.y),w=fwidth(d);vec2 g=abs(fract(vL.xz/vec2(.0975,.092)+.5)-.5)*vec2(.0975,.092);float seam=smoothstep(.0009+w,.0002,min(g.x,g.y));
    float in_=exp(-d*9.);c+=vec3(.03,.1,.4)*(.12+.55*in_+.5*seam)*uLit;al+=.1+.12*in_+.16*seam;c+=vec3(.3,.62,1.8)*smoothstep(.004+w,.0,d)*1.1*uLit;}
  else if(vN.y<-.5){c+=vec3(.02,.07,.3)*uLit;al+=.14;}
  else{c+=vec3(.32,.66,1.9)*1.35*uLit;al=1.;}
  o=vec4(haze(c,vP),min(al,1.));}`)
/* the records kept on the two lower floors: raw ones in the heaps they fell in, checked ones in rows on both sides of those still coming in */
let kept=null
function storeTiles(){const l=[];for(const t of film.rest)if(t.heap<4&&t.open>.16)l.push({at:[HOME.x+(t.heap-1.5)*.205+t.p[0],HOME.y[0]+HOME.t+t.p[1],HOME.z-.01+t.p[2]],q:t.q,cell:t.heap*8+l.length%8,open:t.open*.9,side:0})
  for(const s of [-1,1])for(let i=0;i<10;i++)for(let j=0;j<16;j++)l.push({at:[HOME.x+s*(.1275+i*LANE),HOME.y[1]+HOME.t+THICK/2,HOME.z-.215+j*PITCH],q:UPA,cell:0,open:.8,side:2,num:47000+i*16+j,city:(i*7+j*5)%15})
  kept={v:restful(l,small?plain_:fine),n:l.length}}
/* threads of light from a figure on the roof down to the records it came from */
const threads=[];for(let i=0;i<(small?26:46);i++){const c=crowd[Math.floor(rnd()*crowd.length)],k=Math.floor(rnd()*4);threads.push(c[0],HOME.y[2],c[1],rnd(),HOME.x+(k-1.5)*.205+(rnd()-.5)*.1,HOME.y[0]+.02,HOME.z+(rnd()-.5)*.24,k)}
const threadV=layout([buffer(new Float32Array(threads)),8,[[0,4],[1,4]],true])
const THREAD=make(SHARED+BELT+`layout(location=0) in vec4 a;layout(location=1) in vec4 b;out vec3 vC;out float vX,vT;flat out float vS;
void main(){float t=float(gl_VertexID/2)/24.,s=float(gl_VertexID%2)*2.-1.;vec3 m=mix(a.xyz,b.xyz,t);float e=smoothstep(0.,1.,t);m.xz=mix(a.xz,b.xz,e);
  vec4 c=gVP*vec4(m,1.);float w=max(.0007*gPx.y/(c.w*length(gRy.xyz)*2.),1.1*gPx.x);c.x+=s*w*2./gPx.y*c.w/gFw.w;vC=mix(vec3(.3,.6,1.8),hueOf(b.w),t);vX=s;vT=t;vS=a.w;gl_Position=c;}`,
`in vec3 vC;in float vX,vT;flat in float vS;out vec4 o;uniform vec2 uLit;void main(){float p=fract(vT*.8+uLit.y*(.1+.12*vS)+vS);o=vec4(vC*uLit.x*(1.-vX*vX)*(.07+.8*pow(p,14.))*smoothstep(0.,.06,vT),0.);}`)
/* solid parts, then the glass from the bottom up (we always look from above the roof) */
function drawStore(lit,bar,solid,flat=1){
  if(lit<=0)return;set(use(SLAB),{uLit:lit,uSolid:solid});gl.bindVertexArray(postV);gl.drawArraysInstanced(gl.TRIANGLES,0,36,posts.length/8)
  if(film){if(!kept)storeTiles();const m=small?plain_:fine;set(use(PLATE),{uT:printT,uH:mapT.t,uMap:MAP,uLamp:[0,0,0],uLit:1,uFlat:1});gl.bindVertexArray(kept.v);gl.drawElementsInstanced(gl.TRIANGLES,m.n,gl.UNSIGNED_SHORT,0,kept.n)}
  if(bar>0){set(use(BAR),{uGrow:[bar*1.5,flat,0,0],uLit:lit});gl.bindVertexArray(barV);gl.drawArraysInstanced(gl.TRIANGLES,0,36,crowd.length)}}
function drawGlass(lit,time,thread=1){
  if(lit<=0)return;gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.colorMask(true,true,true,false)
  set(use(SLAB),{uLit:lit,uSolid:0});gl.bindVertexArray(slabV);gl.drawArraysInstanced(gl.TRIANGLES,0,36,3)
  light();if(thread>0){set(use(THREAD),{uLit:[lit*thread,time]});gl.bindVertexArray(threadV);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,50,threads.length/8)}}

/* ---------- the people: 187 of them, on the warehouse roof ----------
   Figures are shaped from simple solids and turned into meshes in a worker while the first chapters play.
   A figure is 1 tall, faces -z, feet at 0. Parts: 0 coat, 1 trousers, 2 skin, 3 hair, 4 extras */
const figureWork=()=>{
  const hyp=Math.hypot,cl=(v,a,b)=>v<a?a:v>b?b:v
  const cone=(a,b,r0,r1,sx=1,sz=1)=>{const dx=(b[0]-a[0])/sx,dy=b[1]-a[1],dz=(b[2]-a[2])/sz,l=dx*dx+dy*dy+dz*dz,m=Math.min(sx,sz,1);return(x,y,z)=>{const px=(x-a[0])/sx,py=y-a[1],pz=(z-a[2])/sz,t=cl((px*dx+py*dy+pz*dz)/l,0,1);return(hyp(px-dx*t,py-dy*t,pz-dz*t)-(r0+(r1-r0)*t))*m}}
  const ball=(c,r)=>{const m=Math.min(...r);return(x,y,z)=>{const a=(x-c[0])/r[0],b=(y-c[1])/r[1],d=(z-c[2])/r[2],k=hyp(a,b,d);return k<1e-4?-m:(k-1)*(k*m)/Math.max(hyp(a/r[0],b/r[1],d/r[2])*m,1e-4)*1.}}
  const box=(c,h,r)=>(x,y,z)=>{const a=Math.abs(x-c[0])-h[0]+r,b=Math.abs(y-c[1])-h[1]+r,d=Math.abs(z-c[2])-h[2]+r;return hyp(Math.max(a,0),Math.max(b,0),Math.max(d,0))+Math.min(Math.max(a,b,d),0)-r}
  const sm=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25}
  /* one person: hips shifted by h, feet, arms as elbow and hand for each side, and what they wear */
  function person(o){
    const g=[[],[],[],[],[]],h=o.h||0,S=o.s||1,add=(i,f,k=.02)=>g[i].push([f,k]),L=(o.len??.44),W=o.w||1,hd=o.head||1
    const sh=.812*S,hx=h*.5
    add(0,cone([hx*.6,.775*S,0],[h,.63*S,.002],.075*W,.066*W,1.28,.84),.03);add(0,cone([h,.63*S,.002],[h*.9,.53*S,0],.066*W,.074*W,1.24,.92),.03)
    add(0,cone([hx-.078*W,sh-.006,0],[hx+.078*W,sh-.006,0],.037,.037),.03);add(0,cone([hx*.7,sh+.004,0],[hx*.5+(o.tilt||0)*.2,sh+.05*S,-.004],.045,.029),.03)
    if(L<.5)add(0,cone([h*.95,.56*S,0],[h*.9,L*S,.004],.07*W,(o.flare||.088)*W,1.2,.95),.03)
    o.arms.forEach((a,i)=>{const q=i?1:-1,s=[hx+q*.094*W,sh-.012,0];add(0,cone(s,a[0],.0335,.0275),.022);add(0,cone(a[0],a[1],.0275,.0205),.012);const d=[a[1][0]-a[0][0],a[1][1]-a[0][1],a[1][2]-a[0][2]],l=hyp(...d);if(!a[2])add(2,cone(a[1],a[1].map((v,k)=>v+d[k]/l*.036),.0165,.013,1),.008)})
    o.feet.forEach((f,i)=>{const q=i?1:-1,k=[(h+q*.045+f[0])/2+q*.004,.285*S,(f[1]-.022)/2-(f[2]||0)];add(1,cone([h*.9+q*.041,.53*S,0],k,.0565*W,.041*W),.02);add(1,cone(k,[f[0],.055,f[1]],.0405,o.boot?.034:.0275),.015);add(4,cone([f[0],.021,f[1]+.012],[f[0]*1.12,.018,f[1]-.052],.0245,.021),.012)})
    const t=[hx*.4+(o.tilt||0),.928*S,-.012+(o.nod||0)*.02];add(2,cone([hx*.5,.84*S,0],[t[0],t[1]-.03,t[2]+.012],.0265,.0275),.01);add(2,ball(t,[.0445*hd,.0605*hd,.052*hd]),.012);add(2,ball([t[0],t[1]-.012,t[2]-.052*hd],[.008,.013,.012]),.01)
    if(o.hair==='hat'){add(4,ball([t[0],t[1]+.026*hd,t[2]+.006],[.0515*hd,.05*hd,.058*hd]),.01);add(4,ball([t[0],t[1]+.083*hd,t[2]+.006],[.0165,.0165,.0165]),.006)}
    else{add(3,ball([t[0],t[1]+.016*hd,t[2]+.011*hd],[.0495*hd,.0575*hd,.0555*hd]),.01)
      if(o.hair==='long')add(3,cone([t[0],t[1]+.004,t[2]+.026],[t[0]*.8,.79*S,.043],.045,.05,1.15,.62),.03)
      if(o.hair==='bob')add(3,cone([t[0],t[1]+.01,t[2]+.02],[t[0],t[1]-.045,t[2]+.02],.0505,.052,1.05,.85),.02)
      if(o.hair==='bun')add(3,ball([t[0],t[1]+.062*hd,t[2]+.04],[.026,.025,.026]),.01)
      if(o.hair==='tail'){add(3,cone([t[0],t[1]+.03,t[2]+.055],[t[0]+.006,t[1]-.075,t[2]+.075],.018,.013),.012)}
      if(o.hair==='brim'){add(4,cone([t[0],t[1]+.032,t[2]],[t[0],t[1]+.036,t[2]],.079,.079,1,1),.004);g[4].pop();add(4,ball([t[0],t[1]+.034,t[2]+.004],[.088,.0075,.092]),.006);add(4,ball([t[0],t[1]+.055,t[2]+.004],[.05,.036,.056]),.012)}}
    if(o.scarf)add(4,cone([hx*.4-.012,.862*S,-.002],[hx*.4+.012,.862*S,-.002],.0385,.0385,1.1,1.05),.01)
    if(o.bag==='back'){add(4,box([hx*.8,.71*S,.098],[.074,.105,.044],.034),.012);add(4,cone([-.055+hx,.83*S,-.012],[-.06+hx,.68*S,-.055],.0125,.0125),.01);add(4,cone([.055+hx,.83*S,-.012],[.06+hx,.68*S,-.055],.0125,.0125),.01)}
    if(o.bag==='tote'){add(4,box([.158+hx,.505*S,.008],[.024,.076,.064],.012),.01);add(4,cone([.094+hx,.835*S,.012],[.156+hx,.58*S,.016],.0065,.0065),.004)}
    if(o.cane)add(4,cone([o.arms[1][1][0]+.004,o.arms[1][1][1]-.02,o.arms[1][1][2]-.01],[o.arms[1][1][0]+.018,.012,o.arms[1][1][2]-.026],.0072,.0072),.004)
    if(o.box)add(4,box([0,.585,-.15],[.082,.06,.062],.006),.004)
    return g}
  const pocket=(q,z=-.03)=>[[q*.152,.665,.022],[q*.098,.545,z],1]
  const down=(q)=>[[q*.128,.655,.012],[q*.13,.505,-.012]]
  const KINDS=[
    {h:.016,feet:[[-.062,.006],[.058,-.006,.01]],arms:[pocket(-1),pocket(1)],len:.41,hair:'short',tilt:.004},
    {h:-.014,feet:[[-.046,-.004],[.05,.012,.012]],arms:[[[-.122,.65,-.01],[-.085,.555,-.09]],[[.128,.66,.01],[.112,.7,-.062]]],len:.3,flare:.103,w:.92,hair:'long',bag:'tote',boot:1},
    {h:.006,feet:[[-.066,.012],[.064,-.012]],arms:[[[-.128,.66,.0],[-.05,.7,-.115]],down(1)],len:.47,hair:'hat',bag:'back',nod:-.6,tilt:-.004},
    {h:-.018,feet:[[-.05,0],[.07,-.02,.016]],arms:[[[-.128,.665,-.03],[.045,.672,-.098],1],[[.128,.658,-.03],[-.05,.684,-.09],1]],len:.48,w:.9,hair:'bun',scarf:1},
    {h:.012,feet:[[-.07,.01],[.062,0]],arms:[pocket(-1),[[.176,.792,-.07],[.052,.925,-.085]]],len:.45,w:1.03,hair:'short'},
    {h:0,feet:[[-.05,.006],[.052,-.004]],arms:[down(-1),[[.136,.66,-.012],[.142,.53,-.078]]],len:.33,flare:.1,s:.965,hair:'brim',cane:1,scarf:1},
    {h:.014,feet:[[-.044,.004],[.05,-.01,.012]],arms:[[[-.12,.65,-.03],[-.028,.72,-.105]],[[.12,.65,-.03],[.03,.715,-.105]]],len:.36,flare:.098,w:.9,s:.98,hair:'bob',scarf:1,boot:1},
    {h:-.01,feet:[[-.06,.008],[.06,-.008,.012]],arms:[[[-.135,.655,-.004],[-.168,.505,-.02]],pocket(1)],len:.4,hair:'hat',w:1.02,tilt:-.012},
    /* a child, one arm up, holding the string of a balloon */
    {h:.006,feet:[[-.052,.004],[.056,-.004]],arms:[[[-.165,.86,-.03],[-.15,1.02,-.052]],[[.136,.67,.0],[.176,.79,-.0]]],len:.47,flare:.105,w:1.12,head:1.42,s:.93,hair:'tail',scarf:1}]
  const RADII=.6
  function build(o,n){
    const g=person(o),hem=o.len??.44,B=[-.23,-.012,-.175,.23,1.09,.175],s=1/n,X=Math.ceil((B[3]-B[0])/s),Y=Math.ceil((B[4]-B[1])/s),Z=Math.ceil((B[5]-B[2])/s),F=new Float32Array((X+1)*(Y+1)*(Z+1)),at=(i,j,k)=>i+(X+1)*(j+(Y+1)*k)
    const parts=(x,y,z,out)=>{let d=9;for(let i=0;i<5;i++){let e=9;for(const [f,k] of g[i])e=e===9?f(x,y,z):sm(e,f(x,y,z),k);if(i===0)e=-sm(-e,y-hem-.012*Math.sin(x*26+z*31),.012);out[i]=e;d=d===9?e:sm(d,e,.006)}return d},tmp=[0,0,0,0,0]
    /* a coarse pass first: only the cells near the skin are worked out in full */
    const C=4;for(let k=0;k<=Z;k+=C)for(let j=0;j<=Y;j+=C)for(let i=0;i<=X;i+=C){const cx=B[0]+(i+C/2)*s,cy=B[1]+(j+C/2)*s,cz=B[2]+(k+C/2)*s,d=parts(cx,cy,cz,tmp),far=Math.abs(d)>s*C*1.9+.02
      for(let c=k;c<Math.min(Z+1,k+C);c++)for(let b=j;b<Math.min(Y+1,j+C);b++)for(let a=i;a<Math.min(X+1,i+C);a++)F[at(a,b,c)]=far?d:parts(B[0]+a*s,B[1]+b*s,B[2]+c*s,tmp)}
    const V=[],I=[],id=new Int32Array((X+1)*(Y+1)*(Z+1)).fill(-1)
    for(let k=0;k<Z;k++)for(let j=0;j<Y;j++)for(let i=0;i<X;i++){
      let m=0,sx=0,sy=0,sz=0,n=0;const v=[];for(let c=0;c<8;c++){const q=F[at(i+(c&1),j+(c>>1&1),k+(c>>2))];v.push(q);if(q<0)m|=1<<c}
      if(m===0||m===255)continue
      for(let a=0;a<8;a++)for(const b of [1,2,4]){if(a&b)continue;const e=a|b,p=v[a],q=v[e];if(p<0===q<0)continue;const t=p/(p-q);sx+=(a&1)+(b===1?t:0);sy+=(a>>1&1)+(b===2?t:0);sz+=(a>>2)+(b===4?t:0);n++}
      const x=B[0]+(i+sx/n)*s,y=B[1]+(j+sy/n)*s,z=B[2]+(k+sz/n)*s,e=.0085,q=[0,0,0,0,0],r=[0,0,0,0,0]
      parts(x,y,z,q);let nx=parts(x+e,y,z,r)-parts(x-e,y,z,r),ny=parts(x,y+e,z,r)-parts(x,y-e,z,r),nz=parts(x,y,z+e,r)-parts(x,y,z-e,r);const l=hyp(nx,ny,nz)||1
      let part=0;for(let a=1;a<5;a++)if(q[a]<q[part])part=a
      id[at(i,j,k)]=V.length/7;V.push(x,Math.max(y,0),z,nx/l,ny/l,nz/l,part)}
    const quad=(a,b,c,d,f)=>{if(a<0||b<0||c<0||d<0)return;f?I.push(a,b,c,a,c,d):I.push(a,c,b,a,d,c)}
    for(let k=1;k<Z;k++)for(let j=1;j<Y;j++)for(let i=1;i<X;i++){const p=F[at(i,j,k)]<0
      if(p!==F[at(i+1,j,k)]<0)quad(id[at(i,j-1,k-1)],id[at(i,j,k-1)],id[at(i,j,k)],id[at(i,j-1,k)],p)
      if(p!==F[at(i,j+1,k)]<0)quad(id[at(i-1,j,k-1)],id[at(i-1,j,k)],id[at(i,j,k)],id[at(i,j,k-1)],p)
      if(p!==F[at(i,j,k+1)]<0)quad(id[at(i-1,j-1,k)],id[at(i,j-1,k)],id[at(i,j,k)],id[at(i-1,j,k)],p)}
    return[new Float32Array(V),new Uint16Array(I)]}
  onmessage=e=>{const [fine,rough]=e.data;for(const [lod,n] of [[1,rough],[0,fine]])KINDS.forEach((o,k)=>{const [v,i]=build(o,n);postMessage([k,lod,v,i],[v.buffer,i.buffer])})}
}
const KIND=9,meshes={};let figuresReady=0
/* who stands where: x, z, turn, height | kind, three random numbers. The one with the balloon has a parent next to them */
const people=crowd.map((c,i)=>({x:c[0],z:c[1],yaw:(rnd()-.5)*1.3,tall:.0163+.0022*rnd(),kind:Math.floor(rnd()*7),r:[rnd(),rnd(),rnd()]}))
{const o=people[ONE];Object.assign(o,{kind:8,yaw:.12,tall:.0108,r:[.32,.4,.5]});let b=-1,d=9;people.forEach((p,i)=>{const e=Math.hypot(p.x-o.x-GAP,p.z-o.z);if(i!==ONE&&e<d){d=e;b=i}});Object.assign(people[b],{x:o.x+.0053,z:o.z-.0004,yaw:-.1,tall:.0176,kind:7,r:[.93,.2,.1]})
 people.forEach((p,i)=>{if(p.kind===2&&Math.hypot(p.x-o.x,p.z-o.z)<.034)p.kind=i%2?6:0})}
const NEAR=small?9:20,rank=people.map((p,i)=>[Math.hypot(p.x-people[ONE].x,(p.z-people[ONE].z-.03)*1.2),i]).sort((a,b)=>a[0]-b[0]).map(v=>v[1])
const groups=[] // kind, level of detail, instance layout
function gather(){for(const lod of [0,1,2])for(let k=0;k<KIND;k++){const m=meshes[k+'-'+Math.min(lod,1)],list=people.filter((p,i)=>p.kind===k&&(lod===2||(rank.indexOf(i)<NEAR)===(lod===0)));if(!m||!list.length)continue
  groups.push({lod,n:list.length,count:m.count,v:(()=>{const v=layout([m.b,7,[[0,3],[1,3],[2,1]]],[buffer(new Float32Array(list.flatMap(p=>[p.x,p.z,p.yaw,p.tall,p.kind,...p.r]))),8,[[3,4],[4,4]],true]);gl.bindVertexArray(v);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.i);gl.bindVertexArray(null);return v})()})}}
{const w=new Worker(URL.createObjectURL(new Blob(['('+figureWork+')()'],{type:'text/javascript'})));w.onmessage=e=>{const [k,lod,v,i]=e.data;meshes[k+'-'+lod]={b:buffer(v),i:(gl.bindVertexArray(null),buffer(i,gl.ELEMENT_ARRAY_BUFFER)),count:i.length};if(++figuresReady===KIND*2){gather();w.terminate()}};w.postMessage(small?[64,34]:[104,44])}
const ROOF=HOME.y[2]+HOME.t
const FIGVS=`layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in float k;layout(location=3) in vec4 a;layout(location=4) in vec4 b;uniform vec4 uUp; // how far they have appeared, floor height, shadow length, -
vec3 stand(out vec3 N){float t=gEye.w,g=smoothstep(b.y*.6,b.y*.6+.4,uUp.x),s=a.w*g;vec3 q=p;float w=q.y*q.y*.012;q.x+=w*sin(t*.8+b.z*30.);q.z+=w*sin(t*.63+b.w*30.);
  float c=cos(a.z),e=sin(a.z);N=vec3(n.x*c+n.z*e,n.y,n.z*c-n.x*e);return vec3((q.x*c+q.z*e)*s+a.x,q.y*s+uUp.y,(q.z*c-q.x*e)*s+a.y);}
`
const FIGURE=make(SHARED+FIGVS+`out vec3 vP,vN,vC;flat out float vK;
void main(){vec3 N,P=stand(N);vP=P;vN=N;vK=k;
  float r=b.y,q=b.z;vec3 coat=r<.16?vec3(.018,.03,.085):r<.3?vec3(.03,.032,.04):r<.42?vec3(.26,.14,.055):r<.54?vec3(.16,.018,.03):r<.64?vec3(.05,.065,.035):r<.75?vec3(.42,.37,.3):r<.88?vec3(.02,.075,.32):vec3(.13,.14,.16);
  vec3 leg=q<.5?vec3(.018,.024,.05):q<.75?vec3(.012,.012,.016):vec3(.06,.055,.05),skin=mix(vec3(.55,.32,.21),vec3(.11,.05,.03),smoothstep(.1,.95,b.w)),hair=mix(vec3(.012,.008,.007),q>.8?vec3(.3,.29,.28):vec3(.12,.05,.02),step(.45,fract(q*7.))),more=fract(r*9.)<.4?vec3(.36,.05,.04):fract(r*9.)<.7?vec3(.03,.05,.12):vec3(.2,.17,.13);
  if(b.x>7.5){coat=vec3(.5,.12,.06);hair=vec3(.05,.02,.01);more=vec3(.6,.55,.5);}
  vC=k<.5?coat:k<1.5?leg:k<2.5?skin:k<3.5?hair:more;if(k>3.5&&p.y<.06)vC=vec3(.02);
  gl_Position=gVP*vec4(P,1.);}`,
SHARED+`in vec3 vP,vN,vC;flat in float vK;out vec4 o;
void main(){vec3 V=gEye.xyz-vP;float D=length(V);V/=D;vec3 N=normalize(vN),L=normalize(vec3(gSun.x,.16,gSun.z));float nv=max(dot(N,V),0.),nl=dot(N,L);
  vec3 amb=(gMid.rgb*.42+gHor.rgb*.16)*(.6+.4*N.y)+gWarm.rgb*.05,sun=gSunc.rgb*vec3(1.,1.16,1.1);float skin=step(1.5,vK)*step(vK,2.5);amb*=mix(vec3(1.),vec3(1.55,1.,.66),skin);
  /* light from behind: it catches the edges of coats and hair */
  float back=pow(max(dot(-V,L),0.),2.),rim=pow(1.-nv,mix(5.2,2.8,step(2.5,vK)*step(vK,3.5)))*smoothstep(-.35,.45,nl+.2)*(.25+1.5*back);
  vec3 c=vC*(amb+sun*(max(nl,0.)*1.6+skin*.16))+sun*rim*(.95+vC*2.)+gHor.rgb*.03*pow(1.-nv,4.);
  o=vec4(haze(c,vP),1./D);}`)
/* long shadows on the floor: the same figures, laid flat away from the sun */
const SHADOW=make(SHARED+FIGVS+`out float vA;void main(){vec3 N,P=stand(N);float h=P.y-uUp.y;vA=h/a.w;P.xz-=gSun.xz/length(gSun.xz)*h*uUp.z;P.y=uUp.y+.00006;gl_Position=gVP*vec4(P,1.);}`,
`in float vA;out vec4 o;uniform vec4 uInk;void main(){float a=uInk.a*mix(1.,.12,smoothstep(0.,1.05,vA));o=vec4(uInk.rgb*a,a);}`)
/* the roof while people stand on it: pale, a little wet, and it mirrors them */
const FLOOR=make(SHARED+`out vec3 vP;uniform vec4 uBox;void main(){int k=gl_VertexID;vec2 q=vec2(k==1||k==2||k==4,k==2||k==4||k==5)*2.-1.;vP=vec3(uBox.x+q.x*uBox.z,${(HOME.y[2]+HOME.t+.00003).toFixed(5)},uBox.y+q.y*uBox.w);gl_Position=gVP*vec4(vP,1.);}`,
SHARED+NOISE+`in vec3 vP;out vec4 o;uniform sampler2D uMir;uniform vec2 uSize;uniform vec4 uBox;uniform float uShow,uDawn;
void main(){vec3 V=gEye.xyz-vP;float D=length(V);V/=D;vec2 u=gl_FragCoord.xy/uSize,p=vP.xz-uBox.xy;
  float wet=smoothstep(.3,.75,n2(vP.xz*23.+3.)*.62+n2(vP.xz*71.)*.38),n=n2(vP.xz*2600.)-.5,F=mix(mix(.35,.41,wet),.97,pow(1.-max(V.y,0.),3.))*mix(.85,1.,wet);
  vec3 r=textureLod(uMir,u+vec2(n*.0012,(n2(vP.xz*900.+7.)-.5)*.004)*(1.2-wet),mix(2.2,.3,wet)).rgb;
  vec2 g=abs(fract(p/vec2(.026,.0185)+.5)-.5)*vec2(.026,.0185);float w=fwidth(p.y)+fwidth(p.x),seam=smoothstep(.00016+w*.7,.00002,min(g.x,g.y))*clamp(.0006/w,0.,1.);
  vec3 L=normalize(vec3(gSun.x,.16,gSun.z)),stone=vec3(.36,.43,.6)*(.96+.08*n2(floor(p/vec2(.026,.0185)+.5)*7.7+3.));
  float edge=smoothstep(-.12,.12,uBox.w*(uDawn*2.6-1.3)-p.y+.04*(n2(vP.xz*9.)-.5));
  vec3 c=stone*(1.-.4*seam)*((gMid.rgb*.3+gTop.rgb*.3+gHor.rgb*.06)*mix(1.,.8,uDawn)+vec3(0.))*mix(1.,.95,wet)+vec3(.4,.25,.37)*(1.-.35*seam)*edge*mix(1.,.95,wet);c=mix(c,r,clamp(F*(1.-.45*seam),0.,1.));
  vec2 e=uBox.zw-abs(p);float d=min(e.x,e.y);c+=vec3(.3,.62,1.8)*smoothstep(.0035,.0,d);o=vec4(haze(c,vP),uShow);}`)
/* a tile of light under each of them: what is left of their bar in the chart */
const TILE=make(SHARED+`layout(location=0) in vec4 a;layout(location=1) in vec4 b;out vec2 vU;out float vO;uniform vec2 uLit;void main(){int k=gl_VertexID;vU=vec2(k==1||k==2||k==4,k==2||k==4||k==5)*2.-1.;vO=b.z;vec3 p=vec3(a.x+vU.x*.0145,${(HOME.y[2]+HOME.t+.0001).toFixed(5)},a.y+vU.y*.0145);gl_Position=gVP*vec4(p,1.);}`,
`in vec2 vU;in float vO;out vec4 o;uniform vec2 uLit;void main(){vec2 q=abs(vU*4.03)-.62;float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.38;vec3 c=mix(vec3(.16,.5,1.8),vec3(2.,.8,.1),vO);o=vec4(c*uLit.x*(smoothstep(.12,-.12,d)*(.9+.4*vO)+exp(-max(d,0.)*2.3)*.2*max(0.,1.-length(vU))),0.);}`)
/* the balloon, lit through by the sun, and its string */
const BALLOON=make(SHARED+`uniform vec4 uAt;out vec3 vP,vN;void main(){int k=gl_VertexID%6,c=gl_VertexID/6;vec2 q=vec2(c%36,c/36)+vec2(k==1||k==2||k==4,k==2||k==4||k==5);float a=q.x/36.*6.2831853,b=q.y/22.*3.14159265;vec3 n=vec3(sin(b)*cos(a),cos(b),sin(b)*sin(a));vec3 p=n;p.y*=1.14;p.xz*=1.-.2*smoothstep(.1,-1.1,n.y)*smoothstep(1.2,-.6,n.y);p.y-=.07*smoothstep(-.93,-1.,n.y);vP=uAt.xyz+p*uAt.w;vN=n;gl_Position=gVP*vec4(vP,1.);}`,
SHARED+CLOUDY+`in vec3 vP,vN;out vec4 o;void main(){vec3 V=gEye.xyz-vP;float D=length(V);V/=D;vec3 N=normalize(vN),R=reflect(-V,N);R.y=abs(R.y);float nv=max(dot(N,V),0.),F=.04+.96*pow(1.-nv,5.);vec3 L=normalize(vec3(gSun.x,.16,gSun.z));
  vec3 am=vec3(1.,.42,.045);vec3 c=am*(.5+.75*pow(max(dot(-V,L),0.),3.)*(.35+.65*nv)+.35*max(dot(N,L),0.)+.16*N.y)+am*am*.35*pow(1.-nv,1.5)+sky(R)*F*.6+vec3(1.)*pow(max(dot(N,normalize(V+vec3(-.45,.75,.1))),0.),220.)*.9;o=vec4(haze(c,vP),1./D);}`)
const STRING=make(SHARED+`uniform vec4 uAt;uniform vec3 uHand;out float vD;void main(){float t=float(gl_VertexID/2)/20.,s=float(gl_VertexID%2)*2.-1.;vec3 a=uHand,b=uAt.xyz-vec3(0.,uAt.w*1.2,0.),p=mix(a,b,t);p.x+=sin(t*3.1416)*(b.x-a.x)*.25;vD=1./distance(gEye.xyz,p);vec4 c=gVP*vec4(p,1.);c.x+=s*max(.00006*gPx.y/(c.w*length(gRy.xyz)*2.),.7*gPx.x)*2./gPx.y*c.w/gFw.w;gl_Position=c;}`,`in float vD;out vec4 o;void main(){o=vec4(vec3(.52,.4,.33),vD);}`)
const one=people[ONE],balloonAt=t=>[one.x-.0034+.0005*Math.sin(t*.7),ROOF+one.tall*2.02+.0003*Math.sin(t*1.1),one.z-.0012+.0004*Math.sin(t*.5+1),.0025]
const handOf=()=>{const c=Math.cos(one.yaw),s=Math.sin(one.yaw),x=-.15,z=-.052;return[one.x+(x*c+z*s)*one.tall,ROOF+1.03*one.tall,one.z+(z*c-x*s)*one.tall]}
/* up: 0-1 as they appear; close: use the finer figures near the one we visit */
function drawPeople(up,close,time){
  if(up<=0||!groups.length)return;gl.disable(gl.CULL_FACE);set(use(FIGURE),{uUp:[up,ROOF,0,0]})
  for(const g of groups)if(close?g.lod<2:g.lod===2){gl.bindVertexArray(g.v);gl.drawElementsInstanced(gl.TRIANGLES,g.count,gl.UNSIGNED_SHORT,0,g.n)}
  const at=balloonAt(time);at[3]*=soft(up,.5,1);if(at[3]>0){set(use(BALLOON),{uAt:at});gl.bindVertexArray(none);gl.drawArrays(gl.TRIANGLES,0,36*22*6);set(use(STRING),{uAt:at,uHand:handOf()});gl.drawArrays(gl.TRIANGLE_STRIP,0,42)}}
function drawFloor(show,up,close,dawn){
  const box=[HOME.x,HOME.z,HOME.w/2-.001,HOME.d/2-.001];gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.depthMask(show>.99)
  set(use(FLOOR),{uMir:mirT.t,uSize:[canvas.width,canvas.height],uBox:box,uShow:show,uDawn:dawn});gl.bindVertexArray(none);gl.drawArrays(gl.TRIANGLES,0,6)
  if(up>0&&groups.length){gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.depthMask(false);gl.enable(gl.STENCIL_TEST);gl.stencilFunc(gl.EQUAL,0,255);gl.stencilOp(gl.KEEP,gl.KEEP,gl.INCR);set(use(SHADOW),{uUp:[up,ROOF,3.4,0],uInk:[.02,.05,.2,.8*show*up*dawn]})
    for(const g of groups)if(close?g.lod<2:g.lod===2){gl.bindVertexArray(g.v);gl.drawElementsInstanced(gl.TRIANGLES,g.count,gl.UNSIGNED_SHORT,0,g.n)}
    gl.disable(gl.STENCIL_TEST)}}
function drawTiles(lit){if(lit<=0)return;set(use(TILE),{uLit:[lit,0]});gl.bindVertexArray(barV);gl.drawArraysInstanced(gl.TRIANGLES,0,6,crowd.length)}

/* ---------- the end: a sea of fog over the lake and the lower city, and the loop in glass above it ---------- */
fixNumber()
const FOG=make(FULL,SHARED+NOISE+`in vec2 v;out vec4 o;uniform sampler2D uX;uniform vec4 uFog; // how much, top, steps
float top(vec2 p){vec2 q=p*.34+vec2(gEye.w*.012,gEye.w*.004);return uFog.y+(n2(q)-.5)*.62+(n2(q*2.3+7.)-.5)*.34;}
float dens(vec3 p,float fine){float h=top(p.xz)-p.y;if(h<-.3)return 0.;float e=n3(p*vec3(1.7,2.6,1.7)+vec3(gEye.w*.03,0.,0.));if(fine>0.)e=e*.62+.38*n3(p*vec3(5.1,7.,5.1)-gEye.w*.02);return clamp((h+.16-e*.62)*3.4,0.,1.);}
void main(){vec3 d=normalize(gRx.xyz*(v.x-gRx.w)+gRy.xyz*(v.y-gRy.w)+gFw.xyz),E=gEye.xyz;float D=1./max(texture(uX,v*.5+.5).a,.0001),hi=uFog.y+.62,t0=E.y>hi?(d.y<0.?(hi-E.y)/d.y:1e4):0.,t1=min(D,d.y<0.?E.y/-d.y:(E.y<hi?(hi-E.y)/max(d.y,1e-3):0.));t1=min(t1,70.);
  if(t1<=t0||uFog.x<=0.){o=vec4(0.);return;}
  vec3 L=normalize(vec3(gSun.x,max(gSun.y,.1),gSun.z)),sum=vec3(0.);float T=1.,n=uFog.z,j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),m=max(dot(d,L),0.);
  vec3 warm=mix(vec3(1.,.72,.62),gSunc.rgb*1.5,pow(m,5.))*(.75+1.5*pow(m,14.)),cool=mix(gMid.rgb,gHor.rgb,.55);
  for(float i=0.;i<n;i++){float a=(i+j)/n,s=t0+(t1-t0)*a*a,ds=(t1-t0)*(2.*a+1./n)/n;vec3 p=E+d*s;float e=dens(p,step(s,16.));
    if(e>.003){float od=dens(p+L*.16,0.)*.3+dens(p+L*.48,0.)*.5+dens(p+L*1.1,0.)*.7,q=1.-exp(-e*ds*3.4*uFog.x);float far=1.-exp(-s*s*.0011);
      vec3 c=warm*(exp(-od*2.3)*.95+exp(-od*.5)*.16)+cool*(.36+.42*clamp((p.y-uFog.y+.5),0.,1.));c=mix(c,skyBase(vec3(d.x,.02,d.z))+sunGlow(vec3(d.x,.02,d.z))*.6,far);sum+=T*q*c;T*=1.-q;if(T<.01)break;}}
  o=vec4(sum,1.-T);}`)
/* laid over the picture; where a building stands in front, only the fog in front of it counts */
const VEIL=make(FULL,`in vec2 v;out vec4 o;uniform sampler2D uX,uB;uniform vec2 uE;void main(){vec2 u=v*.5+.5;vec4 c=texture(uX,u),f=vec4(0.);float k=0.;
  for(int i=0;i<16;i++){vec2 q=u+(vec2(i&3,i>>2)-1.5)*uE;float w=1./(.004+abs(log(max(c.a,.00001)/max(textureLod(uX,q,0.).a,.00001))));f+=textureLod(uB,q,0.)*w;k+=w;}f/=k;o=vec4(c.rgb*(1.-f.a)+f.rgb,c.a);}`)
const fogT=target(),loopT=target()
function drawFog(cur,much,height){if(much<=0)return cur;solid();gl.disable(gl.DEPTH_TEST);fit(fogT,canvas.width*(small?.4:.5),canvas.height*(small?.4:.5));into(fogT);set(use(FOG),{uX:cur.t,uFog:[much,height,small?26:44,0]});full()
  const out=cur===extraT?sceneT:extraT;into(out);set(use(VEIL),{uX:cur.t,uB:fogT.t,uE:[1/fogT.w,1/fogT.h]});full();return out}

/* the loop: a twisted band of sapphire glass that bends the sky behind it */
const LR=small?220:360,LS=small?28:36,loopV=gl.createVertexArray();{const d=[],ix=[];for(let i=0;i<=LR;i++)for(let j=0;j<=LS;j++)d.push(i/LR,j/LS);for(let i=0;i<LR;i++)for(let j=0;j<LS;j++){const a=i*(LS+1)+j,b=a+LS+1;ix.push(a,b,a+1,a+1,b,b+1)}
  gl.bindVertexArray(loopV);gl.bindBuffer(gl.ARRAY_BUFFER,buffer(new Float32Array(d)));gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);buffer(new Uint16Array(ix),gl.ELEMENT_ARRAY_BUFFER);gl.bindVertexArray(null)}
const GLASS=make(SHARED+`layout(location=0) in vec2 p;uniform vec4 uAt;uniform vec2 uTurn;out vec3 vN,vP;out vec2 vU;
vec3 at(float u){float n=1.+sin(u)*sin(u);return vec3(1.3*cos(u)/n,1.42*sin(u)*cos(u)/n,.32*sin(u));}
vec3 rot(vec3 c){float cy=cos(uTurn.x),sy=sin(uTurn.x),cx=cos(uTurn.y),sx=sin(uTurn.y);c=vec3(c.x*cy+c.z*sy,c.y,-c.x*sy+c.z*cy);c=vec3(c.x,c.y*cx-c.z*sx,c.y*sx+c.z*cx);return vec3(c.x*.94-c.y*.34,c.x*.34+c.y*.94,c.z);}
void main(){float u=p.x*2.*PI,v=p.y*2.*PI,cs=cos(v),sn=sin(v);vec3 c=at(u),tg=normalize(at(u+.012)-at(u-.012)),nn=normalize(vec3(-tg.y,tg.x,0.)),bb=cross(tg,nn);
  float ph=u+.9;vec3 ax=nn*cos(ph)+bb*sin(ph),nr=cross(tg,ax);c+=ax*.262*sign(cs)*pow(abs(cs),.62)+nr*.05*sign(sn)*pow(abs(sn),.8);
  vN=rot(normalize(ax*sign(cs)*pow(abs(cs),1.38)/.262+nr*sign(sn)*pow(abs(sn),1.2)/.05));vP=uAt.xyz+rot(c)*uAt.w;vU=vec2(p.x,cs);gl_Position=gVP*vec4(vP,1.);}`,
SHARED+CLOUDY+`in vec3 vN,vP;in vec2 vU;out vec4 o;uniform sampler2D uX;uniform vec2 uSize;uniform float uFade;
vec3 env(vec3 r){vec3 low=mix(gHor.rgb,gWarm.rgb,.4)*mix(.5,1.25,smoothstep(-.7,.6,-r.z)),c=mix(low,sky(vec3(r.x,max(r.y,.01),r.z)),smoothstep(-.16,.05,r.y));
  vec3 s=normalize(vec3(gSun.x,gSun.y+.06,gSun.z));float d=max(dot(r,s),0.);c+=vec3(2.6,1.7,.85)*pow(d,60.)+vec3(.5,.3,.14)*pow(d,7.);
  c+=vec3(1.3,1.4,1.6)*smoothstep(.1,.02,abs(r.y-.66+.12*r.x))*smoothstep(-.2,.3,r.z);c+=vec3(1.1,.7,.42)*smoothstep(.09,.0,abs(r.x-.86))*smoothstep(-.5,.1,r.z);return c;}
void main(){vec3 n=normalize(vN),v=normalize(gEye.xyz-vP);if(dot(n,v)<0.)n=-n;float k=dot(n,v);vec3 r=reflect(-v,n),t=refract(-v,n,.66);float f=.055+.945*pow(1.-k,5.);
  vec2 q=vec2(dot(t,normalize(gRx.xyz)),dot(t,normalize(gRy.xyz)));vec3 bg=texture(uX,clamp(gl_FragCoord.xy/uSize+q*vec2(1./gFw.w,1.)*.17,.002,.998)).rgb;
  float mid=sqrt(max(0.,1.-vU.y*vU.y)),path=mix(.3,1.5,pow(1.-k,1.3))*(.35+.65*mid);vec3 body=bg*exp(-vec3(3.1,1.45,.2)*path)*1.06+vec3(.0,.028,.17)*path;
  float run=fract(vU.x-gEye.w*.045);run=min(run,1.-run);float glow=exp(-run*run*2600.);body=mix(body,vec3(1.32,.6,.13),clamp(exp(-run*run*300.)*.42*mid+glow*mid*.8,0.,1.));
  vec3 c=mix(body,env(r),clamp(f*1.25+.07,0.,1.));c+=vec3(1.,.93,.86)*smoothstep(.965,1.,abs(vU.y))*.16;o=vec4(c*uFade,uFade);}`)
const OVER=make(FULL,`in vec2 v;out vec4 o;uniform sampler2D uX,uB;void main(){vec2 u=v*.5+.5;vec4 c=texture(uX,u),b=texture(uB,u);o=vec4(c.rgb*(1.-b.a)+b.rgb,c.a);}`)
/* drawn twice: the far side of the band first, then the near side, which bends what is behind it */
function drawLoop(cur,fade,at,tilt){
  if(fade<=0)return cur;fit(loopT,canvas.width,canvas.height)
  for(const near of [false,true]){solid();gl.bindFramebuffer(gl.FRAMEBUFFER,msF);gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.clearDepth(near?1:0);gl.depthFunc(near?gl.LESS:gl.GREATER);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    set(use(GLASS),{uX:cur.t,uSize:[canvas.width,canvas.height],uAt:at,uTurn:tilt,uFade:fade});gl.bindVertexArray(loopV);gl.drawElements(gl.TRIANGLES,LR*LS*6,gl.UNSIGNED_SHORT,0)
    toTarget(loopT);solid();gl.disable(gl.DEPTH_TEST);const out=cur===extraT?sceneT:extraT;into(out);set(use(OVER),{uX:cur.t,uB:loopT.t});full();cur=out}
  gl.clearDepth(1);return cur}
later=false

/* ---------- glow and the finished picture ---------- */
const DOWN=make(FULL,`in vec2 v;out vec4 o;uniform sampler2D uX;uniform vec2 uE;uniform float uCut;
vec3 s(vec2 q){vec3 c=min(texture(uX,v*.5+.5+q*uE).rgb,vec3(12.));float l=max(c.r,max(c.g,c.b));return uCut>0.?c*smoothstep(uCut,uCut+.9,l):c;}
void main(){vec3 c=s(vec2(0.))*4.+s(vec2(1.,1.))+s(vec2(-1.,1.))+s(vec2(1.,-1.))+s(vec2(-1.,-1.));o=vec4(c/8.,1.);}`)
const UP=make(FULL,`in vec2 v;out vec4 o;uniform sampler2D uX;uniform vec2 uE;uniform float uK;
vec3 s(vec2 q){return texture(uX,v*.5+.5+q*uE).rgb;}
void main(){vec3 c=s(vec2(0.))*4.+(s(vec2(1.,0.))+s(vec2(-1.,0.))+s(vec2(0.,1.))+s(vec2(0.,-1.)))*2.+s(vec2(1.,1.))+s(vec2(-1.,1.))+s(vec2(1.,-1.))+s(vec2(-1.,-1.));o=vec4(c/16.*uK,1.);}`)
const FINAL=make(FULL,`in vec2 v;out vec4 o;uniform sampler2D uX,uB;uniform float uGlow,uWhite,uLow,uVig,uT,uExp;uniform vec4 uShade; // a gentle shade behind the words: how much, from, to, across or down
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
/* true colours up to the highlights, which roll off towards white */
vec3 tone(vec3 c){float m=max(c.r,max(c.g,c.b));const float s=.7;if(m<s)return c;const float d=1.-s;float n=1.-d*d/(m+d-s);c*=n/m;return mix(c,vec3(n),1.-1./(.18*(m-n)+1.));}
void main(){vec2 u=v*.5+.5;vec3 c=texture(uX,u).rgb+texture(uB,u).rgb*uGlow;
  c*=uExp*(1.-uVig*smoothstep(.5,1.7,length(v*vec2(1.,.85))));
  {float k=clamp(((uShade.w>.5?-v.y:v.x)-uShade.z)/(uShade.y-uShade.z),0.,1.);c*=1.-uShade.x*k*k*(3.-2.*k);}
  c=pow(tone(max(c,0.)),vec3(1./2.2));
  float l=dot(c,vec3(.3,.59,.11));c*=mix(1.,mix(l,smoothstep(0.,1.,l),.55)/max(l,.001),1.-uWhite);
  c+=(h(gl_FragCoord.xy+fract(uT)*61.)-.5)*.014*(1.-uWhite);
  /* the foot of the picture turns white first, so it has no edge where the white page begins */
  o=vec4(mix(c,vec3(1.),max(uWhite,uLow*(1.-smoothstep(.02,.4,u.y)))),1.);}`)

later=2 // needed first
/* lens blur: near and far things melt into soft discs. The picture carries one over each point's distance in its alpha:
   averaged at an edge, that still tells how much of the pixel belongs to the nearer thing */
const HALF=make(FULL,`in vec2 v;out vec4 o;uniform sampler2D uX;uniform vec2 uE;void main(){vec2 u=v*.5+.5;vec4 a=texture(uX,u+uE*vec2(.25,.25)),b=texture(uX,u+uE*vec2(-.25,.25)),c=texture(uX,u+uE*vec2(.25,-.25)),d=texture(uX,u+uE*vec2(-.25,-.25));
  float n=max(max(a.a,b.a),max(c.a,d.a));vec4 w=step(vec4(n*.92),vec4(a.a,b.a,c.a,d.a))+.001;vec3 k=vec3(6.);o=vec4((min(a.rgb,k)*w.x+min(b.rgb,k)*w.y+min(c.rgb,k)*w.z+min(d.rgb,k)*w.w)/(w.x+w.y+w.z+w.w),n);}`)
const BLUR=make(FULL,`in vec2 v;out vec4 o;uniform sampler2D uX;uniform vec2 uE;uniform vec4 uF; // focus, strength, largest blur, step
float size(float i){return clamp(uF.y*abs(1.-uF.x*i),0.,uF.z);}
void main(){vec2 u=v*.5+.5;vec4 c=textureLod(uX,u,0.);float i0=c.a,s0=size(i0),tot=1.,near=0.;vec3 sum=min(c.rgb,vec3(7.));
  float a=6.2831853*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),r=uF.w;
  for(int i=0;i<64;i++){if(r>=uF.z)break;a+=2.39996323;vec4 q=textureLod(uX,u+vec2(cos(a),sin(a))*uE*r,0.);float s=size(q.a);
    if(q.a<i0*.98)s=min(s,s0*2.);else if(q.a>i0*1.04)near=max(near,smoothstep(r-.7,r+.7,s)*min(1.,s*.3));
    sum+=mix(sum/tot,min(q.rgb,vec3(7.)),smoothstep(r-.7,r+.7,s));tot+=1.;r+=uF.w/r;}
  float own=smoothstep(.35,1.3,s0);o=vec4(sum/tot,near>own?1.+near:own);}`)
/* above 1 in the soft picture's alpha: something nearer spills over this point */
const FOCUS=make(FULL,`in vec2 v;out vec4 o;uniform sampler2D uX,uB;uniform vec4 uF;
float soft(float i){return smoothstep(.35,1.3,clamp(uF.y*abs(1.-uF.x*i),0.,uF.z));}
void main(){vec2 u=v*.5+.5,e=1.1/vec2(textureSize(uB,0)),p=1./vec2(textureSize(uX,0));vec4 c=texture(uX,u),b=vec4(0.),n=vec4(textureLod(uX,u+vec2(p.x,0.),0.).a,textureLod(uX,u-vec2(p.x,0.),0.).a,textureLod(uX,u+vec2(0.,p.y),0.).a,textureLod(uX,u-vec2(0.,p.y),0.).a);float k=0.;
  /* a point on the outline of something sharp keeps its own colour */
  float hi=max(c.a,max(max(n.x,n.y),max(n.z,n.w))),lo=min(c.a,min(min(n.x,n.y),min(n.z,n.w))),own=hi>lo*1.12?mix(soft(lo),soft(hi),smoothstep(.15,.6,(c.a-lo)/(hi-lo))):soft(c.a);
  for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec4 q=textureLod(uB,u+vec2(i,j)*e,0.);float a=max(clamp(q.a-1.,0.,1.),min(q.a,1.)*own),g=(i==0?2.:1.)*(j==0?2.:1.);b+=vec4(q.rgb,1.)*g*(.02+min(q.a,1.));k+=g*a;}
  o=vec4(mix(c.rgb,b.rgb/b.a,clamp(k/16.,0.,1.)),c.a);}`)
later=false
const halfT=target(),nearT=target()
function lens(cur,focus,strength){
  if(strength<.05)return cur;solid();gl.disable(gl.DEPTH_TEST);const k=canvas.height/1800
  into(nearT);set(use(HALF),{uX:cur.t,uE:[1/halfT.w,1/halfT.h]});full()
  const most=(small?12:19)*k,F=[focus,strength*k,most,Math.max(.9,most*most/(small?72:96))];into(halfT);set(use(BLUR),{uX:nearT.t,uE:[1/halfT.w,1/halfT.h],uF:F});full()
  const out=cur===extraT?sceneT:extraT;into(out);set(use(FOCUS),{uX:cur.t,uB:halfT.t,uF:F});full();return out}

/* ---------- the view: camera with a shift lens, so uprights stay upright ---------- */
const G=new Float32Array(16+13*4),ubo=buffer(G,gl.UNIFORM_BUFFER,gl.DYNAMIC_DRAW);gl.bindBufferBase(gl.UNIFORM_BUFFER,0,ubo)
const dot3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
let W,H,A,dpr,cam,axes
const facing=c=>{const cy=Math.cos(c.yaw),sy=Math.sin(c.yaw),cp=Math.cos(c.pitch),sp=Math.sin(c.pitch);return{r:[cy,0,sy],u:[-sy*sp,cp,cy*sp],f:[sy*cp,sp,-cy*cp]}}
/* `mirror` is the height of the surface we look into, or nothing for the plain view */
function view(c,air,time,mirror){
  const {r,u,f}=facing(c),n=c.near||.03,F=600,X=r.map((v,i)=>v/(c.t*A)+c.sx*f[i]),Y=u.map((v,i)=>v/c.t+c.sy*f[i]),k=(F+n)/(F-n),flip=mirror!==undefined,m=flip?-1:1,up=flip?2*mirror:0
  for(let i=0;i<3;i++){const g=i===1?m:1;G[i*4]=X[i]*g;G[i*4+1]=Y[i]*g;G[i*4+2]=f[i]*k*g;G[i*4+3]=f[i]*g}
  G[12]=up*X[1]-dot3(X,c.p);G[13]=up*Y[1]-dot3(Y,c.p);G[14]=(up*f[1]-dot3(f,c.p))*k-2*F*n/(F-n);G[15]=up*f[1]-dot3(f,c.p)
  let o=16;const put=(...v)=>{G.set(v,o);o+=4}
  put(c.p[0],up+c.p[1]*m,c.p[2],time);put(...r.map((v,i)=>v*c.t*A*(i===1?m:1)),c.sx);put(...u.map((v,i)=>v*c.t*(i===1?m:1)),c.sy);put(f[0],f[1]*m,f[2],A)
  put(...air.top,air.cloud);put(...air.mid,air.midK);put(...air.hor,air.horK);put(...air.warm,air.warmK)
  const el=air.sunY;put(Math.sin(AZ)*Math.cos(el),Math.sin(el),-Math.cos(AZ)*Math.cos(el),air.disc);put(...air.sun,air.glow);put(air.haze,air.low,air.town,air.cloudSun)
  put(dpr,flip?mirT.h:canvas.height,air.on*(mirror===0?uplift:1),mirror===0?1:0);put(...pick,touch)
  gl.bindBuffer(gl.UNIFORM_BUFFER,ubo);gl.bufferSubData(gl.UNIFORM_BUFFER,0,G)}
/* where a point of the world lands on the screen, in page pixels; the last number is its distance */
const project=(c,q)=>{const {r,u,f}=facing(c),d=q.map((v,i)=>v-c.p[i]),w=dot3(d,f);return[((dot3(d,r)/(c.t*A)/w+c.sx)+1)/2*W,(1-(dot3(d,u)/c.t/w+c.sy))/2*H,w]}
let pick=[0,-99,0],touch=0,uplift=3.4

/* ---------- colours by hour ---------- */
const hex=h=>[1,3,5].map(i=>Math.pow(parseInt(h.substr(i,2),16)/255,2.2))
const HOURS=[
 {top:'#071b66',mid:'#1f52d6',midK:3.4,hor:'#9cc3fb',horK:15,warm:'#ffc793',warmK:1,sunY:-.012,disc:0,sun:'#ff9150',glow:1,cloud:.95,cloudSun:1,haze:.0082,low:.35,town:.004,exp:1.12,bloom:.34,vig:.2,deep:'#04143f'}
 ,{top:'#0a2473',mid:'#2860dc',midK:3.2,hor:'#abcdfb',horK:13,warm:'#ffcd97',warmK:1,sunY:-.004,disc:0,sun:'#ff9a52',glow:1.3,cloud:.95,cloudSun:1.15,haze:.012,low:.35,town:.004,exp:1.12,bloom:.36,vig:.2,deep:'#061a50'}
 ,{top:'#0d2c86',mid:'#326fe6',midK:3,hor:'#bcd8ff',horK:12,warm:'#ffd3a0',warmK:1,sunY:.004,disc:0,sun:'#ffa65c',glow:1.7,cloud:.95,cloudSun:1.3,haze:.015,low:.3,town:.002,exp:1.1,bloom:.4,vig:.18,deep:'#08205e'}
 ,{top:'#1240a0',mid:'#3f7fee',midK:3,hor:'#c3dcff',horK:11,warm:'#ffd9a6',warmK:1,sunY:.045,disc:1,sun:'#ffb066',glow:2.3,cloud:.95,cloudSun:1.35,haze:.017,low:.3,town:0,exp:1.06,bloom:.42,vig:.16,deep:'#0c2f78'}
 ,{top:'#4c8cf5',mid:'#a4c9ff',midK:2.6,hor:'#fbe9e2',horK:8,warm:'#ffe3c2',warmK:.75,sunY:.13,disc:1,sun:'#ffcf96',glow:1.5,cloud:.8,cloudSun:1.45,haze:.02,low:.25,town:0,exp:1,bloom:.4,vig:.05,deep:'#1a4a9c'}
].map(k=>Object.fromEntries(Object.entries(k).map(([n,v])=>[n,typeof v==='string'?hex(v):v])))
const hour=h=>{const i=Math.min(HOURS.length-1,Math.floor(h)),j=Math.min(HOURS.length-1,i+1),t=ease(h-Math.floor(h)),a=HOURS[i],b=HOURS[j],o={};for(const k in a)o[k]=typeof a[k]==='number'?lerp(a[k],b[k],t):mixv(a[k],b[k],t);return o}

function sizeTargets(quality){
  const w=Math.round(W*dpr),h=Math.round(H*dpr);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  fit(sceneT,w,h);fit(extraT,w,h);fit(halfT,w/2,h/2);fit(nearT,w/2,h/2);const k=small?.6:.62;fit(mirT,w*k,h*k,true);mips.forEach((m,i)=>fit(m,w/2**(i+1),h/2**(i+1)))
  const store=(b,f,at)=>{gl.bindRenderbuffer(gl.RENDERBUFFER,b);samples?gl.renderbufferStorageMultisample(gl.RENDERBUFFER,samples,f,w,h):gl.renderbufferStorage(gl.RENDERBUFFER,f,w,h);gl.bindFramebuffer(gl.FRAMEBUFFER,msF);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,at,gl.RENDERBUFFER,b)}
  store(msC,gl.RGBA16F,gl.COLOR_ATTACHMENT0);store(msD,gl.DEPTH24_STENCIL8,gl.DEPTH_STENCIL_ATTACHMENT)}
const toTarget=o=>{gl.bindFramebuffer(gl.READ_FRAMEBUFFER,msF);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,o.f);gl.blitFramebuffer(0,0,o.w,o.h,0,0,o.w,o.h,gl.COLOR_BUFFER_BIT,gl.NEAREST)}
const solid=()=>{gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.colorMask(true,true,true,true)}
const light=()=>{gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.enable(gl.DEPTH_TEST);gl.depthMask(false);gl.colorMask(true,true,true,false)}
function finish(cur,air,time,white=0,shade=[0,0,1,0],low=0){
  solid();gl.disable(gl.DEPTH_TEST)
  let src=cur;mips.forEach((m,i)=>{into(m);set(use(DOWN),{uX:src.t,uE:[.75/m.w,.75/m.h],uCut:i?0:1});full();src=m})
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE)
  for(let i=mips.length-1;i>0;i--){into(mips[i-1]);set(use(UP),{uX:mips[i].t,uE:[1/mips[i].w,1/mips[i].h],uK:.9});full()}
  gl.disable(gl.BLEND);into(null);set(use(FINAL),{uX:cur.t,uB:mips[0].t,uGlow:air.bloom,uWhite:white,uLow:low,uVig:air.vig,uT:time,uExp:air.exp,uShade:shade});full()}

/* ---------- size, scroll, pointer ---------- */
const chapters=[...document.querySelectorAll('.ch')],copies=chapters.map(c=>c.querySelector('.copy')),header=$('header'),someone=$('#someone'),who=$('#who'),tags=[...document.querySelectorAll('#tags span')],hint=$('.hint'),phone=$('#phone'),pause=$('#pause')
let tagW=[],topsAt=[],end=0,quality=1,roof=1,rest0=0,leave=[],see=1,tight=0,shore=-.5,ends=[],beside=.4,map=[]
const words=[...chapters[0].querySelectorAll('h1,p:not(.hint),.actions')]
/* a height within the part of the screen that always shows, as a height in the whole picture */
const seen=y=>1-(1-y)*see
function size(){
  const r=canvas.getBoundingClientRect();W=r.width;H=r.height;A=W/H;dpr=Math.min(devicePixelRatio||1,small?2:1.75)*quality;sizeTargets()
  /* on phones the picture is as tall as the screen without the browser's bars; `see` is the part that always shows */
  see=A<1?Math.min(1,copies[1].offsetHeight/H):1;tight=W<600&&A<1?clamp((1.95-H*see/W)/.32,0,1.5):0;shore=A<1?-.42-.2*Math.min(1,tight):-.5
  /* how far down the screen each chapter's words reach; on a phone the picture takes what is left */
  ends=copies.map((c,i)=>{const e=i===5?c.firstElementChild:c.lastElementChild;return(e.offsetTop+e.offsetHeight)/(H*see)})
  /* the child with the balloon stands just to the right of the phone, not behind it */
  const at=phone.getBoundingClientRect();beside=A<1?W>820?clamp((at.left-r.left)/W*2-1-.3,-.6,.12):.12:clamp((at.right-r.left)/W*2-1+.2,.4,.94)
  const top=story.getBoundingClientRect().top+scrollY,cr=chapters[0].getBoundingClientRect().top,tx=(A<1?.84:.755)*W
  /* the tower's tip stays below any words it stands behind */
  let low=0;const line=document.createRange();for(const w of words){line.selectNodeContents(w);for(const b of line.getClientRects())if(b.right>tx&&b.width>4)low=Math.max(low,b.bottom-cr)}
  roof=clamp(1-(low+20)/(H*see)*2-shore,.4,A<1?.86:1.15)
  rest0=copies[0].getBoundingClientRect().top-cr
  leave=copies.map((c,i)=>Math.max(64,c.querySelector('h1,h2').getBoundingClientRect().top-c.getBoundingClientRect().top+(i?0:rest0)-52))
  tagW=tags.map(t=>t.offsetWidth);topsAt=chapters.map(c=>c.getBoundingClientRect().top+scrollY-top);end=story.offsetHeight
  /* scroll position to place in the story: each chapter arrives at its number and starts to leave at a half */
  const v=innerHeight;map=[[0,0]];for(let i=1;i<topsAt.length;i++)map.push([topsAt[i]-v*.8,i-.5],[topsAt[i]-v*.08,i]);map.push([end-v*1.12,6.5],[end-v*.6,7]);ways=path()}
function wanted(){const y=scrollY;let i=0;while(i<map.length-2&&y>map[i+1][0])i++;const [a,p]=map[i],[b,q]=map[i+1];return lerp(p,q,span(y,a,b))}
/* and the other way round: where to scroll to for a place in the story */
function scrollFor(q){let i=0;while(i<map.length-2&&q>map[i+1][1])i++;const [a,p]=map[i],[b,r]=map[i+1];return lerp(a,b,span(q,p,r))}
let mx=0,my=0,px=0,py=0,yaw=0,spin=0,drag=null,held=false,hand=0,over=false,lamp=0
const point=e=>{mx=e.clientX/innerWidth*2-1;my=e.clientY/innerHeight*2-1}
addEventListener('pointermove',e=>{point(e);over=!e.target.closest?.('a,button,header,h1');if(drag!==null){const m=e.clientX-drag;drag=e.clientX;held?hand=clamp(hand+m*.0022,-1,1):spin+=m*.006}},{passive:true})
addEventListener('pointerdown',e=>{point(e);over=!e.target.closest?.('a,button,header')},{passive:true})
document.documentElement.addEventListener('pointerleave',()=>over=false)
for(const i of [4,6])chapters[i].addEventListener('pointerdown',e=>{if(e.target.closest('a,button')||e.pointerType==='mouse'&&e.target.closest('h2,p'))return;drag=e.clientX;held=i===4;if(e.pointerType==='mouse')e.preventDefault()})
for(const e of ['pointerup','pointercancel','blur'])addEventListener(e,()=>{drag=null;held=false})

/* ---------- the camera: one move, from the first word to the last ----------
   x, y, z, turn, tilt, how wide, where the straight-ahead point sits (across, up), what is sharp, how soft the rest is */
let ways
const LEAN=1.05
function path(){
  const n=A<1,T=n?.36:.27,w=v=>v*(1+.12*tight),dist=n?29.4:27.3,t0=5.11/(dist*Math.min(roof,n?.86:1.15)),
    /* on a phone both the number and the CN Tower stay in the picture */
    across=t0/see*A,hx=n?Math.max(Math.min(.5,.86-1.5/(29.4*across)),-.96+4.3/(27.5*across)):.36,hy=shore,wide=n?1:clamp(1.6/A,.8,1.35)
  /* on a phone the number fills the width; on a wide screen it stands beside the words */
  const nd=n?.565/(.36*A/see):0
  const num=n?1-2*(ends[1]+(1-ends[1])*.47):0,flow=-.24-Math.max(0,ends[2]-.44)*1.1,home=Math.max(0,ends[3]-.46)*1.2
  const K=n?[
   [0,-1.5,.42,26.4,0,0,t0,hx,hy,26,0],[.5,-1.7,.4,24.6,0,0,t0,hx,hy,24,0],[1,-5.2,1.16,nd-1.1+.4,0,0,.36,0,num,nd+.4,13],[1.3,-5.2,1.16,nd-1.1,0,0,.36,0,num,nd,11],[1.5,-5.16,1.16,nd-1.4,0,0,.36,0,num,nd-.3,10],[1.75,-3.9,1.2,5.6,.16,0,.38,0,-.3,3,6],
   [2,-1.24,.41,11.03,.0,0,.42,0,flow,1.05,5],[2.5,-1.29,.42,13.0,0,0,.42,0,flow+.02,.85,6],[3,HOME.x-.04,.86,16.05,0,0,.43,0,.16-home,2.6,7],[3.5,HOME.x+.12,.92,15.75,-.05,0,.43,0,.18-home,2.3,7],[4,HOME.x,ROOF+1.3*Math.sin(LEAN),HOME.z+1.3*Math.cos(LEAN),0,-LEAN,.42,0,-.34,1.3,0]
  ]:[
   [0,-1.6,.42,24.3,0,0,t0,hx,hy,24,0],[.5,-1.95,.4,22.3,0,0,t0,hx,hy,22,0],[1,-5.86,1.18,2.35*wide-1.1*(1-wide),.13,0,T,.4,-.02,3.5,15],[1.3,-5.42,1.17,1.62*wide-1.1*(1-wide),.06,0,T,.45,0,2.72,12],[1.5,-5.28,1.16,1.42*wide-1.1*(1-wide),.03,0,T,.46,0,2.52,11],[1.75,-4.1,1.22,5,.2,0,T,.36,.05,3,8],
   [2,-1.27,.37,10.86,.0,0,.27,.43,.1,.95,6],[2.5,-1.31,.4,13,0,0,.25,.28,.08,.8,6.5],[3,HOME.x-.14,.6,15.78*wide+13.7*(1-wide),.07,0,.27,.47,.44,2.1,9],[3.5,HOME.x+.26,.68,15.46*wide+13.7*(1-wide),-.13,0,.27,.47,.5,1.9,9],[4,HOME.x,ROOF+1.1,HOME.z,0,-PI/2,.182*wide,.34,0,1.1,0]]
  /* through all of them without stopping, and without swinging past any */
  const X=K.map(k=>k[0]),m=K[0].slice(1).map((_,c)=>{const y=K.map(k=>k[c+1]),d=y.slice(1).map((v,i)=>(v-y[i])/(X[i+1]-X[i]));return y.map((_,i)=>i===0||i===y.length-1||d[i-1]*d[i]<=0?0:2*d[i-1]*d[i]/(d[i-1]+d[i]))})
  return q=>{let i=0;while(i<X.length-2&&q>X[i+1])i++;const h=X[i+1]-X[i],t=clamp((q-X[i])/h),a=t*t*(3-2*t),b=t*(1-t)*(1-t)*h,c=t*t*(t-1)*h;return m.map((s,j)=>lerp(K[i][j+1],K[i+1][j+1],a)+b*s[i]+c*s[i+1])}}
const asCam=k=>({p:k.slice(0,3),yaw:k[3],pitch:k[4],t:k[5],sx:k[6],sy:k[7],focus:k[8],blur:k[9]})
let camera=q=>{
  const n=A<1;let c
  if(q<=4)c=asCam(ways(q))
  else{
    /* down from above the 187 to stand among them, then up again through the fog */
    const top=asCam(ways(4)),k=soft(q,4.05,4.34),rise=span(q,5.32,5.94),slow=span(q,4.3,5.5),o=people[ONE],wide=n?1:clamp(1.6/A,.8,1.3),flat=n?0:clamp((A-1.8)/.4)
    const from=n?LEAN:PI/2,far=Math.exp(lerp(Math.log((top.p[1]-ROOF)/Math.sin(from)),Math.log((n?.096:.08)*wide),k)),el=lerp(from,n?.15:.172,soft(k,0,.94)),az=.5*Math.sin(PI*Math.pow(k,.8))*(1-k)+lerp(.13,-.05,slow)*k+hand*.55*k*(1-rise)
    const piv=mixv([HOME.x,ROOF,HOME.z],[o.x,ROOF,o.z],soft(k,.1,.75)),e=Math.cos(el)*far
    c={p:[piv[0]-Math.sin(az)*e,piv[1]+Math.sin(el)*far,piv[2]+Math.cos(az)*e],yaw:az*.92,pitch:-lerp(from,0,soft(k,.12,1)),t:lerp(top.t,n?.34:.2+.04*flat,k),sx:lerp(lerp(top.sx,n?.12:.4,k),beside,soft(q,4.55,4.95)*k),sy:lerp(top.sy,H<480?-.2:n?-.34-.16*Math.min(1,tight)*soft(q,4.6,4.95):-.05-.09*flat,k),focus:far,blur:lerp(0,n?7:9,soft(k,.5,1))+7*soft(q,4.6,5)*(1-rise)}
    if(rise>0){const h0=c.p[1]-ROOF,to=n?[-1.5,2.3,18.6]:[-2.1,2.3,17.6],r=ease(rise),h=Math.exp(lerp(Math.log(h0),Math.log(to[1]-ROOF),Math.pow(r,.75))),f=clamp((h-h0)/(to[1]-ROOF-h0)),up=soft(q,6,7)
      c={p:[lerp(c.p[0],to[0],f),ROOF+h+up*.25,lerp(c.p[2],to[2],f)-up*.8],yaw:lerp(c.yaw,n?.02:.0,f),pitch:0,t:lerp(c.t,n?.4:.235,ease(f)),sx:lerp(c.sx,n?.3:.3,r),sy:lerp(c.sy,n?-.42:-.4,r),focus:lerp(c.focus,12,f),blur:c.blur*(1-soft(rise,.1,.6))}}
  }
  /* the picture leans a little with the pointer */
  const reach=q<=3.6?c.focus:Math.min(c.focus,8);c.p[0]+=px*reach*.012*(n?0:1);c.p[1]=Math.max(c.p[1]-py*reach*.004,.03);c.near=q>3.9&&q<5.9?.004:q>1.6&&q<=3.9?.02:.06
  c.t/=see;c.sy=seen(c.sy);return c}

/* ---------- who is behind the window ---------- */
const NAMES=['A nurse, starting at seven','Someone wrapping a present','A baker, already up','A student with one more chapter','A dad warming a bottle','Someone closing the books','A dispatcher on the late shift','Two friends who lost track of time','Someone waiting on a result','An analyst with a nine o’clock','Someone writing home','A cleaner with three floors to go','A grandmother on a video call','Someone learning to code','A driver’s first coffee','Someone who just got the job']
let chosen=null,asked=''
/* the wall under the pointer: the nearest box the line of sight meets */
function under(c,x,y){const {r,u,f}=facing(c),d=f.map((v,i)=>v+r[i]*(x-c.sx)*c.t*A+u[i]*(y-c.sy)*c.t);let best=1e9,hit=null
  for(let i=0;i<boxes.length;i+=12){if(boxes[i+8]===5)continue;const cs=Math.cos(boxes[i+6]),sn=Math.sin(boxes[i+6]),ox=c.p[0]-boxes[i],oz=c.p[2]-boxes[i+1],lx=ox*cs-oz*sn,lz=oz*cs+ox*sn,dx=d[0]*cs-d[2]*sn,dz=d[2]*cs+d[0]*sn
    let a=0,b=best;for(const [o,v,lo,hi] of [[lx,dx,-boxes[i+2],boxes[i+2]],[c.p[1],d[1],boxes[i+4],boxes[i+5]],[lz,dz,-boxes[i+3],boxes[i+3]]]){const p=(lo-o)/v,q=(hi-o)/v;a=Math.max(a,Math.min(p,q));b=Math.min(b,Math.max(p,q))}
    if(a<b&&a>0){best=a;hit=c.p.map((v,k)=>v+d[k]*a)}}
  return hit}
function names(c,dt){
  if(over&&scene<.2&&born>2){const at=mx.toFixed(3)+my.toFixed(3);if(at!==asked){asked=at;const h=under(c,mx,1-(my+1)*innerHeight/H);if(!h||h[1]<.06)chosen=null;else if(!chosen||Math.hypot(h[0]-chosen[0],h[1]-chosen[1])>.16){chosen=h;who.dataset.name=NAMES[Math.abs(Math.round(h[0]*91+h[1]*577))%NAMES.length]}}}
  else chosen=null
  if(chosen){pick=chosen;const s=project(c,chosen);who.style.transform=`translate(${s[0].toFixed(1)}px,${s[1].toFixed(1)}px)`;who.classList.toggle('left',s[0]>W-260)}
  who.classList.toggle('on',!!chosen);touch+=((chosen?1:0)-touch)*Math.min(1,dt*7)}

/* ---------- the amber light: one person, from headline to headline ---------- */
const stops=[$('.one .stop'),null,null,null,null,$('.note .lamp'),$('.five .stop')]
const s_=(c,p)=>Math.hypot(...p.map((v,i)=>v-c.p[i]))
function place(i,c,sky){
  const w=(p,r)=>{const s=project(c,p);return s[2]<=0?[W*.7,H*.5,3]:[s[0],s[1],r/(s[2]*c.t)*H/2]}
  if(i===1){const o=windowAt(NUM.one);return w([o[0],o[1],o[2]],.0165)}
  if(i===2)return w(ambWorld(),.0056)
  if(i===3)return w([people[ONE].x,ROOF+.11*barsUp+.004,people[ONE].z],.0052)
  if(i===4)return w(balloonAt(time),.0026)
  const r=stops[i].getBoundingClientRect(),x=r.left-sky.left,y=r.top-sky.top
  if(i===0||i===6){const fs=parseFloat(getComputedStyle(stops[i]).fontSize);return[x+r.width*.5+fs*.045,y+r.height*.5+fs*(i?.262:.275),fs*.165]}
  return[x+r.width/2,y+r.height/2,r.width/2]}

/* ---------- frame ---------- */
let scene=0,time=0,born=0,last=0,running=false,paused=false,barsUp=1
function draw(dt){
  const q=scene,n=A<1,sky=canvas.getBoundingClientRect()
  px+=(mx-px)*Math.min(1,dt*3);py+=(my-py)*Math.min(1,dt*3);yaw+=(spin-yaw)*Math.min(1,dt*7);if(!held)hand+=(0-hand)*Math.min(1,dt*2.2)
  const c=cam=camera(q),on=shot?1:clamp((born-.35)/2.8)
  /* the first seconds: the camera settles as the lights come on */
  if(q<.5&&!shot){const k=Math.exp(-born*1.15);c.p[2]+=k*5*(1-q*2);c.p[1]-=k*.27*(1-q*2)}
  const grow=soft(q,1.06,1.29),turn=soft(q,4.05,4.34)
  const air=hour(q<1.5?q*.1:q<3?lerp(.15,1,span(q,1.5,2)):q<3.5?lerp(1,1.4,span(q,3,3.5)):q<5?lerp(1.4,3,span(q,3.5,4.05)):lerp(3,4,soft(q,5.36,5.86)));air.on=on*lerp(1,.45,soft(q,3.6,4.1))*(1-.75*soft(q,5.36,5.8))
  air.cloud*=shot?1:baked<STRIPS?0:(cloudIn=Math.min(1,cloudIn+dt*.8))
  const see_=(a,b,x,y)=>soft(q,a,b)*(1-soft(q,x,y))
  const store=soft(q,2.42,2.9),bar=soft(q,2.62,3.05),flat=1-soft(q,3.55,3.88),floor=soft(q,3.52,3.82),up=q>5.72?0:soft(q,3.72,4),tile=soft(q,3.55,3.85)*(1-.94*turn),fog=soft(q,5.4,5.7),loop=soft(q,5.72,6.02)
  barsUp=q<3?1:flat
  const far=q>1.55&&q<3.75,near=far&&c.p[2]>ZF-.5,roofed=q>=3.52,crowdOn=up>0&&figuresReady>=KIND*2,close=turn>.35,inFog=fog>.995
  const tell=[grow,see_(1.5,1.74,3.6,3.9),0,0],right=q>3.65
  const things=mir=>{drawCity(tell,time,right)
    if(near)drawRecords(n?lerp(1,.3,soft(q,2.38,2.62)):1,mir,1-.7*soft(q,3.5,3.68));if(store>0&&!inFog&&!(roofed&&(mir||close)))drawStore(store,bar,0,flat)
    if(crowdOn)drawPeople(up,close,time)}
  const glows=mir=>{if(roofed&&!mir&&!inFog)drawFloor(floor,crowdOn?up:0,close,soft(q,3.93,4.12));light();if(roofed&&!mir)drawTiles(tile);drawLamps(time)
    if(store>0&&!roofed)drawGlass(store,time,bar*flat);else if(store>0&&floor<1&&!mir)drawGlass(store*(1-floor),time,0)}
  if(far)layRecords(time,c.p[2],near)
  /* what the water, or the wet roof, mirrors */
  if(!inFog){view(c,air,time,roofed?ROOF:0);into(mirT);solid();gl.clear(gl.DEPTH_BUFFER_BIT);things(true);solid();use(SKY);full();glows(true);gl.bindTexture(gl.TEXTURE_2D,mirT.t);gl.generateMipmap(gl.TEXTURE_2D)}
  /* the view itself */
  view(c,air,time);solid();gl.bindFramebuffer(gl.FRAMEBUFFER,msF);gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.DEPTH_BUFFER_BIT|gl.STENCIL_BUFFER_BIT);things(false);solid()
  if(!inFog){set(use(LAKE),{uMir:mirT.t,uW:waveT,uSea:[lerp(.027,.056,soft(q,.5,1.8)),lerp(.0045,.008,soft(q,.5,1.8)),.9,1-soft(q,3.6,5.6)],uDeep:air.deep,uDawn:[HOME.z+HOME.d/2*(soft(q,3.93,4.12)*2.6-1.3)-3*(1-soft(q,3.6,3.95))+3*soft(q,4.05,4.2),soft(q,3.55,3.8)]});gl.bindVertexArray(none);gl.drawArrays(gl.TRIANGLES,0,6)}
  use(SKY);full();glows(false);toTarget(sceneT)
  let cur=lens(sceneT,c.focus,plain||!softReady()?0:c.blur);cur=drawFog(cur,fog,lerp(.35,1.02,soft(q,5.42,5.9)))
  if(loop>0){const {r,u,f}=facing(c),k=8,X=((n?.02:.48)-c.sx)*c.t*A*k,Y=(seen(n?1-2*(ends[6]+(1-ends[6])*.4):.3)-c.sy)*c.t*k,R=(n?Math.min(.6*A,.72*(1-ends[6])*see):Math.min(.5,.25*A))*c.t*k
    cur=drawLoop(cur,loop,[...c.p.map((v,i)=>v+f[i]*k+r[i]*X+u[i]*Y),R],[Math.sin(time*.12)*.3+px*.28+yaw,-.18+Math.sin(time*.09)*.08+py*.14])}
  /* on a phone the words of the third chapter come up over the bright rows: the foot of the picture dims while they pass */
  const foot=n?see_(2.42,2.55,2.8,2.94):0
  const shade=foot>0?[.58*foot,1,-.3,1]:q<5.5?(n?[.34*soft(q,1.4,2)*(1-see_(2.3,2.42,2.94,3.06))*(1-soft(q,5.4,5.7)),-.9,.25,1]:[lerp(.16,.42,soft(q,.6,1))*(1-soft(q,5.35,5.7)),-1,.35,0]):[0,-1,1,0]
  finish(cur,air,time,soft(q,6.12,6.9),shade,soft(shot?q:Math.max(q,goal),6.16,6.58));if(sham)return

  /* the amber light */
  const i=Math.min(5,Math.floor(q)),t=ease(span(q,i+.5,i+1)),from=place(i,c,sky),to=t>0?place(i+1,c,sky):from
  let lx=lerp(from[0],to[0],t),ly=lerp(from[1],to[1],t)-Math.sin(PI*t)*H*(i===0?-.05:.07),lr=Math.max(2.4,lerp(from[2],to[2],t))+Math.sin(PI*t)*2
  if(q>.55&&q<5.95){lx=clamp(lx,8,W-8);ly=clamp(ly,H*.1,H*.95)}
  const show=shot?1:ease(clamp((born-1.5)/.7)),drop=(1-show)*-H*.1,ink=q>.75&&q<4.9?1-soft(lr,9,24):1
  someone.style.transform=`translate(${lx.toFixed(1)}px,${(ly+drop).toFixed(1)}px) scale(${(lr/19.8*(1+.04*Math.sin(time*1.8))*(1+(1-show)*1.5)).toFixed(3)})`
  someone.style.opacity=(show*ink*(film&&i===2?lerp(ambShows(time),1,t):film&&i===1?lerp(1,ambShows(time),t):1)).toFixed(3)
  names(c,dt)
  /* names above the four pipes, the three gates and beside the three floors */
  const named=n||H<480?0:see_(1.88,1.97,2.1,2.22),tops=named>0?TOPS.map(p=>project(c,bend(p[0],p[1]+.032,p[2]))):[],
    lift=named>0?20*soft(Math.max(...[1,2,3].map(k=>(tagW[k]+tagW[k-1])/2-tops[k][0]+tops[k-1][0])),-14,-2):0 // where names would touch, every other one stands a line higher
  tags.forEach((el,k)=>{let a,o
    if(k<4)o=named
    else if(k<7){const z=GATES[k-4],d=c.p[2]-z;a=bend(-.085,.093,z);o=q>1.7&&q<2.8?soft(d,.3,.46)*(1-soft(d,1.25,1.6)):0}
    else{a=[HOME.x-HOME.w/2+(W<821?.014:-.012),HOME.y[k-7]+.012,HOME.z+HOME.d/2];o=see_(2.8+(k-7)*.05,2.88+(k-7)*.05,3.5,3.58)}
    if(o<=0){if(el.style.opacity!=='0')el.style.opacity='0';return}
    const s=k<4?tops[k]:project(c,a),m=tagW[k]/2+10;if(s[2]<.15)o=0;if(k<4){o*=soft(Math.min(s[0],W-s[0]),m*.6,m*1.3);s[1]-=k%2*lift}else if(k<7)s[0]=clamp(s[0],m,W-m);el.style.opacity=o.toFixed(3);el.style.transform=`translate(${s[0].toFixed(1)}px,${s[1].toFixed(1)}px)`})
  /* words fade as they leave, so they never run under the menu */
  copies.forEach((e,k)=>{const y=(k?0:rest0)-e.getBoundingClientRect().top;e.style.opacity=(1-clamp(y/leave[k])).toFixed(3)})
  hint.style.opacity=(1-clamp(q*4)).toFixed(3)
  phone.classList.toggle('in',q>4.72&&q<5.46)
  phone.style.setProperty('--ry',(px*11-7).toFixed(2)+'deg');phone.style.setProperty('--rx',(-py*7+2).toFixed(2)+'deg')
  for(const [k,v] of [[1,grow],[4,turn]])chapters[k].style.setProperty('--late',ease(clamp((v-.25)/.45)).toFixed(3))
  const past=scrollY>story.offsetTop+end-90
  header.classList.toggle('solid',past);header.classList.toggle('day',past||q>5.64);if(!shot)edge(q)}
/* the strips a phone's browser paints above and below the page follow the sky */
const theme=$('meta[name=theme-color]'),EDGE=[[0,28,46,121],[1.3,34,46,117],[1.8,22,40,100],[3.1,31,49,110],[4,61,58,109],[4.4,83,89,155],[4.8,41,67,134],[5.4,40,67,133],[5.7,119,160,242],[6.2,124,166,245],[6.5,184,206,247],[6.6,255,255,255]]
function edge(q){let i=0;while(i<EDGE.length-2&&q>EDGE[i+1][0])i++;const a=EDGE[i],b=EDGE[i+1],t=span(q,a[0],b[0]),c='rgb('+[1,2,3].map(k=>Math.min(255,Math.round(lerp(a[k],b[k],t)/6)*6))+')';if(theme.content!==c)theme.content=document.body.style.backgroundColor=story.style.backgroundColor=c}
let cloudIn=0,goal=0,was=innerWidth,open=false,beat=0,sham=false
function frame(now){
  if(!running)return
  requestAnimationFrame(frame)
  const took=(now-last)/1000||.016,dt=Math.min(.05,took);last=now
  if(!paused)time+=dt
  born+=dt;bake();if(born>.05)prepare()
  /* until the shaders of the later scenes are ready, the picture waits at the tower while the words move on */
  const at=wanted(),w=open?at:Math.min(at,softReady()?1.5:.5);if(innerWidth===was)goal=at;scene+=(w-scene)*(1-Math.exp(-dt*(paused?30:5.5)));if(Math.abs(w-scene)<.0004)scene=w
  try{if(open&&!printed&&scene>.4)press();if(open&&ahead.length&&born>3.5&&(film||born>9)&&Math.abs(at-scene)<.002&&++beat%5===0)rehearse();draw(dt)}catch(e){quit();throw e}
  if(document.hasFocus())pace(took)}
/* The first time a shader draws takes longest. While the picture is at rest, the later scenes are drawn ahead of time into a corner
   of two by two pixels, with one new shader each time, so that nothing stutters when they are needed */
const ahead=[0,2.2,3.2,3.7,4.2,5,5.7,6.05],DRAWS=['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']
function rehearse(){
  secs=-.3;count=0;if(!printed)return press()
  const q=ahead[0],s=scene;let left=q?1:1e9,fresh=false
  for(const k of DRAWS)gl[k]=(...a)=>{const f=gl.getParameter(gl.FRAMEBUFFER_BINDING),seen=inUse.seen=inUse.seen||new Set();if(!seen.has(f)){if(!left)return;left--;fresh=true;seen.add(f)}WebGL2RenderingContext.prototype[k].apply(gl,a)}
  scene=q;sham=true;gl.enable(gl.SCISSOR_TEST);gl.scissor(0,0,2,2)
  try{draw(0)}finally{for(const k of DRAWS)delete gl[k];gl.disable(gl.SCISSOR_TEST);sham=false;scene=s}
  if(!q||!fresh)ahead.shift()}
/* Draw fewer pixels if the device can't keep up. If fewer pixels change nothing, it is the browser that holds the pace
   (an iPhone in Low Power Mode draws 30 frames a second), so the picture goes back to full sharpness */
let stage=0,first=0,plain=false,secs=-.9,count=0,lates=0,stalls=0
function pace(took){
  if(took>.5){if(++stalls>4)quit();return}stalls=0;
  if(stage>4)return;secs+=took;if(secs<=0)return;count++;if(secs<1.2||count<8)return
  const ms=secs/count*1000,late=ms>21,go=(s,q)=>{stage=s;secs=-.15;if(q!==quality){quality=q;size()}},least=()=>{plain=true;go(4,.45)}
  secs=count=0
  if(stage===0){lates=late?lates+1:0;if(lates>1||ms>45){first=ms;go(1,.6)}}
  else if(stage===1)ms>first*.85?go(5,1):late?least():go(2,.8)
  else if(stage===4){if(ms>90)quit()}
  else if(late)stage===2?go(3,.6):least()}
/* back to the still pictures, at the same chapter */
let gone=false
function quit(){if(gone)return;run(false);gone=true;const at=chapters[Math.min(6,Math.floor(goal+.3))];document.documentElement.classList.remove('gl');story.classList.remove('live');story.style.backgroundColor='';pause.hidden=true;copies.forEach(c=>c.style.opacity='');header.classList.remove('day','solid');if(at!==chapters[0])at.scrollIntoView();dispatchEvent(new Event('scroll'))}
function run(on){if(gone||on===running)return;running=on;if(on){last=performance.now();requestAnimationFrame(frame)}}
/* On a slow computer the shaders take a while. The still picture of the city shows meanwhile, with everything working, and then
   gives way to the live one. If a shader fails, the still pictures stay */
const parallel=gl.getExtension('KHR_parallel_shader_compile'),ready=l=>!parallel||l.every(P=>gl.getProgramParameter(P.p,parallel.COMPLETION_STATUS_KHR))
const works=l=>{const f=l.map(fault).find(f=>f);if(f){console.warn('Live picture off: '+f.slice(0,600));quit()}return!f}
let begun=false,rest=null,softOn=false
const softReady=()=>softOn||(softOn=[HALF,BLUR,FOCUS].every(P=>P.p)&&ready([HALF,BLUR,FOCUS]))
function begin(calm){
  if(!works(opening))return
  open=opening===made;const at=calm&&scrollY>9?chapters.findLastIndex(c=>c.getBoundingClientRect().top<innerHeight*.5):0
  begun=true;story.classList.add('live');story.classList.toggle('calm',calm);pause.hidden=false;size();if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)return quit()
  if(at>0)scrollTo(0,scrollFor(at))
  /* a page opened part way down starts there instead of playing through */
  scene=wanted();time=40;if(shot||scene>.2){born=9;cloudIn=1;while(baked<STRIPS)bake()}if(!open&&!shot)scene=Math.min(scene,.5);draw(.016);watch()}
/* the shaders of later scenes: one is started each frame, those for the soft focus first; once all are done they are checked */
function prepare(){if(open||rest)return;const P=made.filter(P=>!P.p).sort((a,b)=>b.later-a.later)[0];if(P)return build(P);rest=setInterval(()=>{if(!ready(made))return;clearInterval(rest);if(!gone&&works(made))open=true},60)}
/* a page opened part way down needs them all at once */
const began=performance.now(),opening=shot||scrollY>innerHeight?made:made.filter(P=>!P.later);for(const P of opening)if(!P.p)build(P)
while(!ready(opening)&&performance.now()-began<250);
if(ready(opening))begin(false);else{const wait=()=>{if(gone)return;ready(opening)?begin(true):setTimeout(wait,60)};setTimeout(wait,60)}
if(shot)console.info('opening ready after '+Math.round(performance.now()-began)+' ms')
/* turning a phone or resizing the window stays at the same scene */
const again=()=>{if(gone||!begun)return;const at=goal,turned=innerWidth!==was;was=innerWidth;size();if(turned&&at>.02&&at<6.9)scrollTo(0,scrollFor(at));draw(0)};addEventListener('resize',again);document.fonts?.ready.then(again);addEventListener('load',again)
function watch(){new IntersectionObserver(([e])=>{if(gone)return;run(e.isIntersecting);if(!e.isIntersecting)header.classList.add('solid','day')}).observe(story)}
pause.onclick=()=>{paused=!paused;pause.setAttribute('aria-label',paused?'Play motion':'Pause motion');pause.querySelector('path').setAttribute('d',paused?'M5 3L17 10L5 17Z':'M5 3h3v14H5zm7 0h3v14h-3z')}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();quit()})
/* for checks and for remaking the still pictures: skyAt(place in the story, seconds, settings to override) */
window.skyAt=(q,t=40,o)=>{running=false;time=t;born=9;cloudIn=1;scene=q;hand=0;if(o){const k=camera;camera=x=>Object.assign(k(x),o);draw(0);camera=k}else draw(0);const e=gl.getError();return e?'gl error '+e:canvas}
window.skyInfo=()=>({ahead:ahead.length,quality,stage,plain,dpr,samples,scene,figures:figuresReady,size:[canvas.width,canvas.height],map})
}
}
