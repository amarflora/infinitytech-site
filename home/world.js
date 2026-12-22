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
/* a wall seen exactly edge-on can come out as "not a number", which the glass and the glow would spread. This makes it plain nothing */
vec4 safe(vec4 v){return clamp(v,0.,60.);}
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
  gl.useProgram(P.p);inUse=P;unit=0;if(P.u.uN)set(P,{uN:noiseT});if(P.u.uSa)set(P,skies);return P}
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

/* ---------- the pictures from Blender: one dawn over the lake at four moments, and the city in its light ----------
   They come in while the story already runs, one a frame, those of the opening first. Until then the plain colours of the hour show */
const AZ=.09 // where the sun is: just right of the way we look at the city
const came=[],next=[];let due=0
function pic(name,later){
  const p={t:gl.createTexture(),in:0},get=kind=>fetch(`home/${name}${small?'-s':''}.${kind}`).then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(b=>createImageBitmap(new Blob([b],{type:'image/'+kind})))
  gl.bindTexture(gl.TEXTURE_2D,p.t);gl.texImage2D(gl.TEXTURE_2D,0,gl.SRGB8_ALPHA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));FILTER(gl.LINEAR);due++
  const start=()=>get('avif').catch(()=>get('webp')).then(b=>came.push(()=>{gl.bindTexture(gl.TEXTURE_2D,p.t);gl.texImage2D(gl.TEXTURE_2D,0,gl.SRGB8_ALPHA8,gl.RGBA,gl.UNSIGNED_BYTE,b);gl.generateMipmap(gl.TEXTURE_2D);FILTER(gl.LINEAR_MIPMAP_LINEAR)
    const an=gl.getExtension('EXT_texture_filter_anisotropic');if(an)gl.texParameterf(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,4);b.close();p.here=true;due--}),()=>{due--})
  if(later)next.push(start);else p.done=start();return p}
const DAWN=[pic('sky-1'),pic('sky-2',1),pic('sky-3',1),pic('sky-4',1)],GAIN=[.97,1.4,2.3,1.12],LON=small?50:100
let skies={}
/* the two pictures this moment lies between; one that is not there yet is left out and fades in once it is */
function skyFor(h,dt){for(const p of DAWN)p.in=p.here?Math.min(1,p.in+dt):0
  const i=Math.min(2,Math.floor(h)),A=DAWN[i],B=DAWN[i+1],k=(h-i)*B.in,any=A.here?i:B.here?i+1:DAWN.findLastIndex(p=>p.here),a=A.here?i:Math.max(any,0)
  skies={uSa:DAWN[a].t,uSb:B.t,uSk:[GAIN[a],GAIN[i+1],A.here?k:0]};return any>=0}
skyFor(0,0)
const CLOUDY=NOISE+`uniform sampler2D uSa,uSb;uniform vec3 uSk;
vec3 sky(vec3 d){
  vec3 c=skyBase(d)+sunGlow(d);
  if(gTop.w>0.){
    /* the wind moves the clouds as one flat layer: fast overhead, hardly at all near the horizon */
    vec3 q=normalize(vec3(d.x-${small?.3:.8}*sin(gEye.w*${small?.0085:.0032})*max(d.y,0.),d.y,d.z));vec2 a=vec2(atan(q.x,-q.z),asin(clamp(q.y,-1.,1.)))*57.29578;
    /* the picture ends at 35 degrees; higher up it folds back on itself, so there are clouds overhead too */
    float up=a.y;a.y=clamp(up>33.?6.+abs(up-60.):up<3.?.9+2.1*sq(max(up+1.,0.)*.25):up,.9,34.5);a.x*=1.-.45*smoothstep(33.,80.,up);
    float k=gTop.w*smoothstep(${LON/2}.,${LON/2-7}.,abs(a.x))*mix(.3,1.,smoothstep(-.8,2.6,up)); // right at the horizon the haze of the hour takes over
    vec2 u=vec2(a.x/${LON}.+.5,(35.-a.y)/36.);
    float dull=4.*smoothstep(1.8,.2,up);c=mix(c,mix(texture(uSa,u,dull).rgb*uSk.x,texture(uSb,u,dull).rgb*uSk.y,uSk.z)*mix(1.,.8,smoothstep(33.,60.,up)),k);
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
SHARED+NOISE+`in vec3 vP;out vec4 o;uniform sampler2D uMir,uW;uniform vec4 uSea;uniform vec3 uDeep;uniform vec4 uDawn,uHome; // how far the dawn has come across, how strong, how calm the water lies, the light from the house; where that is
/* the ground the city stands on: streets and the pools of light under their lamps */
vec3 land(vec3 P){vec2 q=mat2(cos(.3),sin(.3),-sin(.3),cos(.3))*P.xz,c=vec2(1.08,.8),g=(fract(q/c+.5)-.5)*c,a=abs(g);float d=min(a.x,a.y),s=a.x<a.y?q.y:q.x;
  float road=smoothstep(.09,.07,d),pool=exp(-sq((d-.075)*22.))*pow(.5+.5*cos(s*29.),3.);
  vec3 amb=gMid.rgb*.5+gTop.rgb*.35+gHor.rgb*.16,c0=amb*mix(.05+.06*n2(P.xz*9.),.045,road);
  c0+=gPx.z*(vec3(1.,.5,.18)*(pool*.75+road*.05)+mix(vec3(1.3,.12,.05),vec3(1.2,1.05,.8),step(0.,a.x<a.y?g.x:g.y))*road*smoothstep(.93,1.,n2(vec2(s*13.+gEye.w*1.6*sign(a.x<a.y?g.x:g.y),floor(s*.3)+7.*floor((a.x<a.y?q.x:q.y)/.8))))*1.4);
  return c0;}
vec2 seen(vec3 d){float w=dot(d,gFw.xyz);vec2 q=vec2(dot(d,gRx.xyz)/dot(gRx.xyz,gRx.xyz),dot(d,gRy.xyz)/dot(gRy.xyz,gRy.xyz))/max(w,.02);return (q+vec2(gRx.w,gRy.w))*.5+.5;}
void main(){
  vec3 V=gEye.xyz-vP;float D=length(V);V/=D;float t=gEye.w;vec2 p=vP.xz,s=vec2(0.);float va=0.;
  if(vP.z<-.06-.05*step(.5,fract(vP.x*.23))-.12*step(.7,fract(vP.x*.071))){o=safe(vec4(haze(land(vP),vP),1./D));return;}
  /* the wind comes in gusts: rippled patches between calmer ones, so the waves never look like a pattern */
  float gust=.62+.76*n2(p*vec2(.17,.41)+vec2(.02,.013)*t);vec2 wide=p+.9*vec2(n2(p*.13),n2(p*.13+9.));
  vec4 a;a=texture(uW,wide*.23+vec2(.011,.006)*t);s+=a.xy*.5*(1.-.8*uDawn.z);va+=.25*(1.-uDawn.z)*max(0.,a.z-dot(a.xy,a.xy));
  a=texture(uW,mat2(.8,.6,-.6,.8)*p*.92+vec2(-.016,.021)*t);s+=a.xy*.42*(1.-.3*uDawn.z);va+=.18*max(0.,a.z-dot(a.xy,a.xy));
  a=texture(uW,mat2(.6,-.8,.8,.6)*p*4.1+vec2(.05,.04)*t);s+=a.xy*.34;va+=.12*max(0.,a.z-dot(a.xy,a.xy));
  s*=uSea.x*gust;float sig=sqrt(va)*uSea.x*gust+uSea.y;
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
    c+=uDawn.y*smoothstep(.45,-.45,vP.z-uDawn.x+.4*(n2(p*2.3)-.5))*smoothstep(.08,.45,V.y)*(vec3(.034,.04,.115)*(1.+.3*dot(w,vec2(.4,-.6)))+vec3(1.05,.5,.36)*g);}
  if(uDawn.w>0.){float d=length(max(abs(p-uHome.xy)-uHome.zw,0.));vec2 z=texture(uW,p*9.+vec2(.09,-.06)*t).xy+texture(uW,mat2(.6,-.8,.8,.6)*p*3.1+vec2(.03,.05)*t).xy;c+=vec3(1.,.48,.13)*uDawn.w*(exp(-d*34.)*.42+exp(-d*8.)*.07)*max(0.,1.+.3*z.y+.16*z.x);}
  o=safe(vec4(haze(c,vP+vec3(0.,.02,0.)),1./D));
}`)

/* ---------- Toronto, seen across the water from the south-west ----------
   Every building is a few boxes; one box is 12 numbers:
   x,z, half width, half depth | bottom, top, turn, id | look, share of lit windows, tint, lit crown
   looks: 0 office glass, 1 flats with balconies, 2 stone, 3 black steel, 4 gold glass, 5 plant room, 9 the tower with the number */
const boxes=[],GRID=.3;let bid=0
const NUM={x:-5.2,z:-1.1,cols:33,rows:45,cw:.033,ch:.036};NUM.w=NUM.cols*NUM.cw;NUM.h=NUM.rows*NUM.ch
/* places in the story: the ribbon of lights starts to run back into this tower, its edge touches it, all of it is in. From the second
   to the third the edge moves across the front and lights the windows of the number as it passes */
const REEL=[.03,.28,.86]
const tops=[] // for the red lamps on the highest roofs
function tower(x,z,w,d,h,look,o={}){
  const id=++bid,yaw=o.yaw??GRID+(rnd()<.12?(rnd()-.5)*.5:0),lit=o.lit??(look===1?.14+rnd()*.17:.18+rnd()*.25),tint=o.tint??rnd(),c=Math.cos(yaw),q=Math.sin(yaw)
  const add=(w,d,a,b,l=look,crown=0,ox=0,oz=0)=>boxes.push(x+ox*c+oz*q,z-ox*q+oz*c,w/2,d/2,a,b,yaw,id,l,lit,tint,crown)
  const crown=o.crown??(h>1.1&&rnd()<.42?1:0),plan=o.plan??(h<.5?0:Math.floor(rnd()*7))
  if(h>.45)add(w*1.35,d*1.3,0,.07+rnd()*.07,2)
  if(plan===1){add(w,d,0,h*.8);add(w*.8,d*.8,h*.8,h*.93);add(w*.55,d*.55,h*.93,h,look,crown)}
  else if(plan===2){add(w*.62,d,0,h,look,crown,-w*.19);add(w*.6,d*.86,0,h*(.82+rnd()*.1),look,0,w*.24)}
  else if(plan===3){add(w,d*.8,0,h*.92,look,crown);add(w*.72,d*1.06,0,h*.97,look,0,w*.02)}
  else if(plan>4){const n=o.soft??(rnd()<.5?2.2:4.5);add(w*1.06,d*1.06,0,h,look+20+n/10,crown)}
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
  if(z>-3.4&&Math.abs(x+.05+(z+3)*.07)<.44+w/2)continue
  const core=Math.exp(-(((x+2.4)/3.6)**2)-(((z+10)/4)**2)),shore=Math.exp(-(((z+3)/2.4)**2))*Math.exp(-(((x+1)/7)**2)),h=.1+rnd()*rnd()*.55+core*(.35+rnd()*1.25)+shore*rnd()*.75
  tower(x,z,w,d,h,h>.5?[1,1,0,0,2,3][Math.floor(rnd()*6)]:rnd()<.6?2:1)}
/* the number's tower stands square to us, right at the water */
boxes.push(NUM.x,NUM.z-.26,NUM.w/2+.02,.26,0,NUM.h+.03,0,900,9,.1,.5,0, NUM.x,NUM.z-.26,NUM.w*.3,.14,NUM.h+.03,NUM.h+.12,0,901,5,.1,.5,0)
const boxCount=boxes.length/12,cityV=layout([buffer(new Float32Array(boxes)),12,[[0,4],[1,4],[2,4]],true])
const ovals=[];for(let i=0;i<boxes.length;i+=12)if(boxes[i+8]>19)ovals.push(...boxes.slice(i,i+12))
const ovalV=layout([buffer(new Float32Array(ovals)),12,[[0,4],[1,4],[2,4]],true])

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
  for(const w of windows)d.set([w.one?255:128,w.src*60+20,w.twice?255:0,Math.round(lerp(REEL[1],REEL[2],(w.i-1.5)/29)*200)],(w.j*NUM.cols+w.i)*4)
  gl.bindTexture(gl.TEXTURE_2D,numT);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,NUM.cols,NUM.rows,0,gl.RGBA,gl.UNSIGNED_BYTE,d);FILTER(gl.NEAREST,gl.NEAREST)}
const numT2=gl.createTexture();function fixNumber(){const d=new Uint8Array(NUM.cols*NUM.rows*4);let col=2,k=0;for(const ch of '187'){TEN[ch].forEach((r,j)=>[...r].forEach((c,i)=>{if(c==='#')d.set([ch==='7'&&j===9&&i===4?255:128,20,0,255],((NUM.rows-6-j)*NUM.cols+col+i+(col>2?1:1))*4)}));col+=TEN[ch][0].length+2}
  gl.bindTexture(gl.TEXTURE_2D,numT2);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,NUM.cols,NUM.rows,0,gl.RGBA,gl.UNSIGNED_BYTE,d);FILTER(gl.NEAREST,gl.NEAREST)}
const windowAt=w=>[NUM.x+(w.i+.5-NUM.cols/2)*NUM.cw,(w.j+.5)*NUM.ch,NUM.z]

/* The city as Blender lit it, seen from out on the lake: once by the sky alone, once by its own lamps alone. The opening lays both over
   the buildings, so it can move and its windows can come on one by one; closer up the buildings are drawn live */
const EYE=[-1.6,.42,24.6],VIEW=small?[-.26,.26,-.022,.194]:[-.56,.42,-.022,.194],TOWN=[pic('city-light'),pic('city-lamps')];let town=0,dawnIn=0
Promise.all([DAWN[0].done,TOWN[0].done,TOWN[1].done]).then(()=>next.forEach(f=>f()))
const LAID=`uniform sampler2D uP0,uP1;uniform vec3 uPl,uPt;vec4 pl;
void plate(vec3 P,vec3 cell,float dull){vec3 q=P-vec3(${EYE});vec2 s=q.xy/-q.z,u=vec2((s.x-(${VIEW[0]}))/${(VIEW[1]-VIEW[0]).toFixed(4)},1.-(s.y-(${VIEW[2]}))/${(VIEW[3]-VIEW[2]).toFixed(4)}),e=min(u,1.-u);
  float k=uPl.x*smoothstep(0.,.03,min(e.x,e.y*4.));pl=vec4(0.);if(k<=0.)return;
  vec3 l=texture(uP1,u).rgb;l/=1.004-l;float h=hash(cell)*.72,on=gPx.z/(1.+2.4*gPx.w);
  float pd=distance(P,gPtr.xyz),touch=gPtr.w*smoothstep(.05,.008,pd);
  l=mix(l*uPl.z*gPx.z*smoothstep(h,h+.28,on),vec3(1.,.47,.075)*3.2,clamp(touch*1.3,0.,1.));
  pl=vec4(texture(uP0,u,dull).rgb*uPt*uPl.y+l,k);}
`
const CITY=make(SHARED+`layout(location=0) in vec4 a;layout(location=1) in vec4 b;layout(location=2) in vec4 c;out vec3 vP;out vec2 vU;flat out vec3 vN;flat out vec4 vD,vS;
uniform float uRound;out vec3 vM;
void main(){int f=gl_VertexID/6,k=gl_VertexID%6;vec2 q=vec2(k==1||k==2||k==4,k==2||k==4||k==5);vec3 p,n,m=vec3(0.);float w=0.,look=c.x;
  if(uRound>0.){look-=20.;float e=2./(fract(look)*10.),l=0.,at=0.;look=floor(look);vec2 g=vec2(0.),z=vec2(a.w,0.);int s=f+int(q.x);
    for(int i=1;i<=28;i++){float an=float(i)*PI/14.;vec2 cs=vec2(sin(an),cos(an)),y=pow(abs(cs),vec2(e))*sign(cs)*a.zw;if(i==1)z=vec2(0.,a.w);l+=distance(y,z);z=y;if(i==s){at=l;g=y;}}
    if(s==0)g=vec2(0.,a.w);float an=float(s)*PI/14.;vec2 cs=vec2(sin(an),cos(an));cs=pow(abs(cs),vec2(2.-e))*sign(cs)/a.zw;m=vec3(normalize(cs+1e-5),0.).xzy;
    if(f<28){p=vec3(g.x,mix(b.x,b.y,q.y),g.y);n=m;w=l;vU=vec2(at,p.y);}else{gl_Position=vec4(2.,2.,2.,1.);return;}f=0;}
  else if(look>9.5){gl_Position=vec4(2.,2.,2.,1.);return;}
  else if(f<4){float an=float(f)*PI*.5;vec2 nn=vec2(sin(an),cos(an)),tt=vec2(nn.y,-nn.x);float hn=f%2==0?a.w:a.z,ht=f%2==0?a.z:a.w;vec2 g=nn*hn+tt*(q.x*2.-1.)*ht;p=vec3(g.x,mix(b.x,b.y,q.y),g.y);n=vec3(nn.x,0.,nn.y);w=ht*2.;vU=vec2(q.x*w,p.y);}
  else{p=vec3((q.x*2.-1.)*a.z,b.y,(1.-q.y*2.)*a.w);n=vec3(0.,1.,0.);vU=q;}
  float cs=cos(b.z),sn=sin(b.z);p.xz=vec2(p.x*cs+p.z*sn,p.z*cs-p.x*sn)+a.xy;n.xz=vec2(n.x*cs+n.z*sn,n.z*cs-n.x*sn);m.xz=vec2(m.x*cs+m.z*sn,m.z*cs-m.x*sn);
  vP=p;vN=n;vM=uRound>0.?m:n;vD=vec4(w,b.y,b.w*4.+float(f),look);vS=vec4(c.yzw,b.x);gl_Position=gVP*vec4(p,1.);}`,
SHARED+CLOUDY+LAID+`in vec3 vP,vM;in vec2 vU;flat in vec3 vN;flat in vec4 vD,vS;out vec4 o;uniform sampler2D uNum;uniform vec4 uTell;uniform vec4 uOne;
/* haze between the rows: what stands further back is paler, and the light of the streets hangs low in it */
vec3 rows(vec3 c,vec3 P){vec3 d=normalize(vec3(P.x-gEye.x,0.,P.z-gEye.z));float f=1.-exp(-max(-P.z-1.2,0.)*.052*exp(-P.y*.36)*clamp(1.4-gSun.y*4.,.6,1.4));
  return mix(c,skyBase(vec3(d.x,.075,d.z))*.5+sunGlow(vec3(d.x,.02,d.z))*.35+gPx.z*vec3(.2,.11,.075)*exp(-P.y*2.4),f);}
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
void put(vec3 c,float D){o=safe(vec4(mix(c,pl.rgb,pl.a),1./D));}
void main(){
  vec3 V=gEye.xyz-vP;float D=length(V);V/=D;float id=vD.z,ty=vD.w,y=vP.y;vec3 L=vec3(0.),c;
  plate(vP,vec3(id,floor(y*28.),floor(vU.x*22.)),ty>8.5?4.5*smoothstep(.8,2.4,uPt.x):0.);if(vN.y>.5)pl.a*=1.-smoothstep(.6,1.2,gEye.y); // from above, the roofs keep their own light
  if(ty>8.5&&uTell.z<1.5)pl.a*=1.-smoothstep(.12,.27,uTell.z); // the number needs its windows live
  if(pl.a>0.)pl.rgb=haze(rows(pl.rgb,vP),vP);if(pl.a>.998){o=safe(vec4(pl.rgb,1./D));return;}
  vec3 amb=gMid.rgb*.5+gTop.rgb*.35+gHor.rgb*.16,side=gWarm.rgb*gWarm.w*max(0.,dot(vN,normalize(vec3(gSun.x,.05,gSun.z)))+.25)*.5;
  float on=gPx.z;
  if(vN.y>.5){c=(amb*.7+.004)*(.35+.3*hash(vec3(id,1.,1.)));put(haze(rows(c,vP),vP),D);return;}
  vec3 T=vec3(vN.z,0.,-vN.x);
  if(ty>8.5){
    /* the tower with the number: glass from edge to edge, each pane hung a little differently, so each mirrors another piece of the sky */
    bool front=vN.z>.9;vec2 n=vec2(front?${NUM.cols}.:floor(vD.x/${NUM.cw}),${NUM.rows}.),g=vec2(vU.x-(front?.02:.5*(vD.x-n.x*${NUM.cw})),vU.y)/vec2(${NUM.cw},${NUM.ch}),i=floor(g),f=g-i,w=fwidth(g)*1.2;
    float in_=step(0.,g.x)*step(g.x,n.x)*step(g.y,n.y);
    float win=slit(f.x,.07,.93,w.x)*slit(f.y,.13,.9,w.y)*in_,pane=slit(f.x,.025,.975,w.x)*slit(f.y,.015,.985,w.y);
    float r=hash(vec3(i,front?31.:37.)),r2=hash(vec3(i,front?57.:59.));
    vec4 k=in_>.5&&front?texelFetch(uNum,ivec2(clamp(i,vec2(0.),n-1.)),0):vec4(0.);
    float come=uTell.z-k.a*1.275,is=step(.3,k.r)*step(0.,come),one=step(.9,k.r),src=floor(k.g*255./60.),twice=k.b;
    vec3 hue=src<.5?vec3(.16,.42,1.9):src<1.5?vec3(.06,1.05,1.25):src<2.5?vec3(.72,.34,1.8):vec3(1.7,.3,.2);
    float show=smoothstep(r*.6,r*.6+.4,uTell.x);
    vec3 lamp=mix(vec3(1.,.72,.4)*(1.+.35*r),hue*(.8+.3*r),show);
    lamp=mix(lamp,vec3(1.,.47,.075)*2.,one);
    float flick=mix(1.,.22+.78*step(.42,fract(gEye.w*(.55+r*.5)+r2*7.)),twice*show);
    float dimw=step(r2,.09)*(1.-is);
    float near=1.-smoothstep(.07,.2,max(w.x,w.y));
    vec2 hang=(vec2(r,r2)-.5)*vec2(.05,.034)+(f-.5)*vec2(.022,.016);vec3 N=normalize(vN+(T*hang.x+vec3(0.,hang.y,0.))*mix(.25,1.,near)),R=reflect(-V,N);
    float F=.34+.66*pow(1.-max(dot(N,V),0.),5.);
    /* what it mirrors: the dawn across the lake, low clouds at its foot and open sky at its top */
    vec3 re=sky(normalize(vec3(R.x+.1,.035+.105*y+.5*abs(R.y),-abs(R.z))))*F*vec3(.8,.9,1.05)*(.3+.7*smoothstep(.05,1.1,y));
    vec3 inside=vec3(.004,.008,.02);
    if(is>.5||dimw>.5){vec3 q=lamp*(is>.5?1.35:.1);inside=q*1.15;if(near>0.){vec2 fr=(f-vec2(.07,.13))/vec2(.86,.77);inside=mix(inside,room(clamp(fr,0.,1.),-V,T,q,r,step(.45,r2)*(1.-one)+one,one),near);}inside*=flick*mix(1.,on,step(r,.999))*(1.+2.6*is*exp(-come*26.));inside*=1.-uTell.y*step(r*.8,uTell.y);}
    if(uTell.y>0.&&in_>.5){vec2 b=vec2(floor((i.x+floor(hash(vec3(i.y,5.,2.))*3.))/3.),i.y);float h=hash(vec3(b,71.));inside+=smoothstep(h*2.4,h*2.4+.2,uTell.y*.98)*on*lampOf(h*3.7,step(.5,fract(h*31.)))*(.3+.5*r2);}
    /* some have their blinds half down */
    float blind=step(.72,fract(r*7.7))*step(1.-.7*fract(r2*5.3),(f.y-.13)/.77)*(1.-is);
    c=vec3(.02,.028,.05)*(.5+amb*3.)+re*(mix(.16,.78,pane)+.22*win)+(inside+amb*vec3(.3,.31,.34)*blind)*win*(1.-F*.5);
    if(y>${NUM.h.toFixed(4)})c=vec3(.05,.06,.09)*amb*2.+re*.3;
    {float e=${(NUM.h+.03).toFixed(4)}-y;c+=mix(vec3(.5,.72,1.5),vec3(1.1,.86,.6),near)*mix(1.,.55,near)*(slit(e,.011,.0165,max(fwidth(y)*1.2,.0008))*1.5+exp(-e*16.)*.06)*on;c+=vec3(1.,.52,.2)*(exp(-y*15.)*.4+exp(-y*4.)*.04)*on*(1.-near);}
    put(haze(c,vP),D);return;
  }
  vec2 cell=ty<.5?vec2(.0165,.04):ty<1.5?vec2(.036,.031):ty<2.5?vec2(.031,.035):ty<3.5?vec2(.0155,.039):vec2(.03,.038);
  float tint=vS.y,r0=hash(vec3(id,3.,9.));cell*=.9+.25*r0;
  vec2 dim=vec2(vD.x,vD.y),n=max(vec2(1.),floor(dim/cell+.5)),at=clamp(vU,vec2(0.),dim),g=at/dim*n,i=min(floor(g),n-1.),f=g-i,w=fwidth(g)*1.15;
  vec3 wall,glassT=vec3(.62,.78,1.);float f0=.2,mx=.06,my=.16;
  if(ty<.5){wall=vec3(.1,.14,.22);glassT=mix(vec3(.6,.82,1.),vec3(.85,.96,1.),tint);f0=.42;mx=.04;my=.2;}
  else if(ty<1.5){wall=mix(vec3(.42,.46,.54),vec3(.24,.28,.38),tint);mx=.035;my=.2;f0=.3;}
  else if(ty<2.5){wall=tint>.9?vec3(.66,.67,.72):mix(vec3(.32,.22,.19),vec3(.38,.37,.4),tint);mx=.25;my=.26;f0=.16;}
  else if(ty<3.5){wall=vec3(.03,.036,.055);mx=.13;my=.16;f0=.26;}
  else if(ty<4.5){wall=vec3(.2,.13,.04);glassT=vec3(1.25,.82,.42);f0=.5;mx=.05;my=.12;}
  else{/* louvres round the machines on the roof */float s=slit(fract(y*85.),.0,.5,fwidth(y)*85.);c=(amb*.8+side*.5)*mix(.12,.42,s);put(haze(rows(c,vP),vP),D);return;}
  /* homes: a solid wall every few flats */
  if(ty>.5&&ty<1.5&&mod(i.x+floor(r0*7.),4.+floor(r0*3.))<1.)mx=.36;
  float win=slit(f.x,mx,1.-mx,w.x)*slit(f.y,my*.75,1.-my*.35,w.y);
  /* who still has a light on: offices by stretches of a floor, homes one by one */
  bool work=ty<.5||ty>2.5;float zone=work?floor(i.x/(3.+floor(r0*6.))):i.x;
  float r=hash(vec3(zone,i.y,id)),q=hash(vec3(i.x,i.y,id+7.)),slow=hash(vec3(zone,i.y,id+floor(gEye.w*.045+r*13.)));
  float p=vS.x,lod=smoothstep(.6,1.2,w.x);
  float fl=work?.65+.7*hash(vec3(i.y,id,2.)):1.;p*=fl;
  float lit=step(mix(r,slow,.0),p);lit=mix(lit,step(slow,p),step(.86,q));
  lit=mix(lit,p,work?smoothstep(1.6,4.,w.x):lod);
  lit*=step(r*.72+.28*r0,on*1.02);
  float bright=(.16+2.*q*q*q*q+(work?.34*(.7+.6*hash(vec3(zone,i.y,id+5.))):0.))*mix(.8,1.2,f.y);
  vec3 lamp=lampOf(hash(vec3(zone,i.y,id+3.)),work?.5+.4*step(.7,r0):.12+.7*step(.86,q));
  /* the light somebody points at */
  /* the corners are a little round, and no two panes hang quite alike */
  float edge=min(at.x,dim.x-at.x),turn=ty<.5||ty>2.5?.5:.25;vec3 N=normalize(normalize(vM)+vec3(hash(vec3(i,id+1.))-.5,(hash(vec3(i,id+2.))-.5),0.)*.014*(1.-lod)+T*(at.x<dim.x*.5?1.:-1.)*exp(-edge*110.)*-turn*step(dot(vM-vN,vM-vN),1e-6));
  float F=f0+(1.-f0)*pow(1.-max(dot(N,V),0.),5.);
  float foot=.45+.55*smoothstep(0.,.5,y);
  vec3 body=wall*(amb*.9*foot+side*.9);
  float slab=ty>.5&&ty<1.5?slit(f.y,0.,.15,w.y):0.;body+=wall*amb*slab*1.1;
  vec3 re=mirror(N,V,y)*glassT;
  if(work)body=mix(body,re*F*.62,.7);                          // between the floors it is glass too, only darker
  /* homes: panes and curtains; offices: the ceiling's lamps above, darker desks below */
  float pane=floor(f.x*3.),ph=hash(vec3(i.x*3.+pane,i.y,id+9.)),near=1.-smoothstep(.25,.6,w.x);
  bright*=work?mix(1.,mix(.55,1.55,smoothstep(.45,.8,f.y)),1.-smoothstep(.3,.7,w.y)):mix(1.,(.45+1.1*ph)*slit(fract(f.x*3.),.06,.94,w.x*3.),near);
  if(!work&&fract(r*31.)<.3)bright*=mix(1.,.3+.7*step(f.y,.35+.4*fract(r*77.)),near);
  float plant=step(mod(i.y+floor(r0*19.),19.+floor(r0*9.)),.5)*step(1.,dim.y);lit*=1.-plant;win*=1.-.75*plant;
  L=lamp*bright*lit*(1.-.45*F);
  float pd=distance(vP,gPtr.xyz),touch=gPtr.w*smoothstep(.034,.012,pd);L=mix(L,vec3(1.,.47,.075)*3.4,clamp(touch*1.4,0.,1.));
  c=mix(body,re*F+L+vec3(.002,.004,.01),win);
  /* lit crowns, and the glow of the streets on the lower floors */
  if(vS.z>.5){float e=vD.y-y;c+=mix(vec3(.25,.5,1.5),vec3(1.1,.85,.62),step(.45,r0))*(slit(e,.012,.034,max(fwidth(y)*1.2,.001))*1.5+exp(-e*22.)*.1)*on;}
  c+=vec3(1.,.52,.2)*(exp(-y*15.)*.42+exp(-y*4.)*.035)*on;
  if(y<.045)c+=lampOf(q,.3)*step(.35,q)*.9*on*(1.-lod);
  put(haze(rows(c,vP),vP),D);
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
SHARED+LAID+`in vec3 vP,vN;in vec2 vK;out vec4 o;
void main(){vec3 V=gEye.xyz-vP;float D=length(V);V/=D;plate(vP,vec3(vK.x,floor(vP.y*20.),floor(vK.y*8.)),0.);pl.a*=smoothstep(1.6,.8,uPt.x);if(pl.a>0.)pl.rgb=haze(pl.rgb,vP);if(pl.a>.998){o=safe(vec4(pl.rgb,1./D));return;}vec3 N=normalize(vN);if(dot(N,V)<0.)N=-N;float y=vP.y,on=gPx.z,k=vK.x,t=gEye.w;
  vec3 amb=gMid.rgb*(.45+.3*N.y)+gTop.rgb*.3+gHor.rgb*.16,side=gWarm.rgb*gWarm.w*max(0.,dot(N,normalize(vec3(gSun.x,.05,gSun.z)))+.3)*.6,c,L=vec3(0.);
  if(k<1.5){
    /* concrete, washed with coloured light that travels up the shaft */
    c=vec3(.42,.43,.46)*(amb*.8+side);float u=y/3.36,w=.5+.5*sin(t*.3-u*2.4);
    vec3 led=mix(vec3(.05,.24,1.9),vec3(.66,.16,1.7),smoothstep(.15,.95,u*.72+w*.42));
    float lobe=abs(cos(1.5*(vK.y+.35))),fy=fwidth(y)*24.;
    L=led*(.035+.62*pow(1.-lobe,2.6)*(.55+.6*exp(-u*2.2))+.12*pow(1.-max(0.,dot(N,V)),3.));
    L+=(led*1.5+vec3(.3,.4,.6))*exp(-lobe*lobe*300.)*mix(.35+.95*smoothstep(.2,.3,abs(fract(y*24.)-.5)*2.),1.,smoothstep(.4,1.,fy))*1.3;
    L+=vec3(1.,.55,.24)*exp(-y*7.)*.35;L*=on;
  }else if(k<2.5){
    c=vec3(.3,.32,.37)*(amb+side);float row=fract((y-3.484)/.0265),a=fract(vK.y*17.);float g=step(3.484,y)*step(y,3.592);
    L=g*vec3(1.25,.8,.42)*(.35+.65*step(.3,row))*(.55+.45*step(.18,a))*.95*on;
    L+=step(y,3.48)*step(3.36,y)*mix(vec3(.1,.22,1.6),vec3(.7,.2,1.4),.5+.5*sin(t*.3))*.42*on;L+=vec3(1.6,.12,.05)*exp(-sq((y-3.603)*170.))*on;
  }else if(k<3.5){
    c=vec3(.4,.42,.46)*(amb+side);vec3 led=mix(vec3(.12,.2,1.7),vec3(.8,.2,1.3),.5+.5*sin(t*.3+1.));L=led*(y<4.42?.4:.2)*on;L+=step(4.44,y)*step(y,4.5)*vec3(1.2,.9,.6)*.8*on;
    L+=vec3(5.,.25,.12)*step(5.5,y)*pow(.5+.5*sin(t*2.),6.);
  }else if(k<4.5){
    /* the dome's panels */
    float h=(y-.3)/.5,x=vP.x+1.75,wx=fwidth(x),b=x/max(sqrt(max(1.-h*h,.01)),.1),wb=fwidth(b);
    /* four shells that slide over each other, each made of narrow panels */
    float e=min(min(abs(b+.36),abs(b-.3)),abs(b-.72)),rib=smoothstep(.007+wb,.0,e),seam=smoothstep(.004+wb,.0,abs(fract(b*11.+.5)-.5)/11.),shell=b<-.36?.82:b<.3?1.:b<.72?.88:.74;
    c=vec3(.62,.66,.74)*(amb*1.05+side*1.3)*shell*(1.-.45*rib-.14*seam)*(.5+.75*h);
    L=(vec3(.16,.3,1.25)*(.05+.22*exp(-h*5.))+vec3(.55,.75,1.7)*exp(-sq((y-.304)*150.))*1.1)*on;
  }else{c=vec3(.3,.3,.33)*(amb+side*.6);float a=vK.y*30.;float r=hash(vec3(floor(a),floor(y*26.),5.));L=vec3(1.,.68,.38)*mix(step(.2,fract(a)),.8,smoothstep(.3,.8,fwidth(a)))*step(.05,y)*step(y,.23)*step(.3,fract(y*26.))*(.1+.9*r*r)*on;}
  o=safe(vec4(mix(haze(c+L,vP),pl.rgb,pl.a),1./D));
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
  const lay={uP0:TOWN[0].t,uP1:TOWN[1].t,uPl:[town,1,lerp(.62,.2,dawnIn)],uPt:[.74,.84,1.04].map((v,i)=>lerp(v,[2.6,2.1,2.05][i],dawnIn))},P=use(CITY);set(P,{uNum:right?numT2:numT,uTell:tell,...lay});gl.bindVertexArray(cityV);set(P,{uRound:0});gl.drawArraysInstanced(gl.TRIANGLES,0,30,boxCount);gl.bindVertexArray(ovalV);set(P,{uRound:1});gl.drawArraysInstanced(gl.TRIANGLES,0,168,ovals.length/12);set(P,{uRound:0})
  const f=ferryAt(time);hull.at.forEach((x,i)=>{hull.d[i*12]=f[0]+x;hull.d[i*12+1]=f[2]});gl.bindBuffer(gl.ARRAY_BUFFER,hull.b);gl.bufferSubData(gl.ARRAY_BUFFER,0,hull.d);gl.bindVertexArray(hull.v);gl.drawArraysInstanced(gl.TRIANGLES,0,30,hull.at.length)
  set(use(SOLID),lay);gl.bindVertexArray(solidV);gl.drawElements(gl.TRIANGLES,index.length,gl.UNSIGNED_SHORT,0)}
function drawLamps(time){const f=ferryAt(time);set(use(LAMPS),{uFerry:f});gl.bindVertexArray(lampV);gl.drawArrays(gl.POINTS,0,lampCount)}

/* ---------- the lights: every one is someone ----------
   They leave the windows of a tower as one ribbon of thin glass, which closes to an endless loop above the lake: the same loop that
   stands there at the end of the story. On the way to the first number the ribbon runs back into the tower, and its edge writes the
   number there, window by window. It stays in one piece all the way */
const LOOP=`vec3 at(float u){float n=1.+sin(u)*sin(u);return vec3(1.3*cos(u)/n,1.42*sin(u)*cos(u)/n,.32*sin(u));}
void band(float u,out vec3 tg,out vec3 ax,out vec3 nr){tg=normalize(at(u+.012)-at(u-.012));vec3 nn=normalize(vec3(-tg.y,tg.x,0.)),bb=cross(tg,nn);float ph=u+.9;ax=nn*cos(ph)+bb*sin(ph);nr=cross(tg,ax);}
vec3 rot(vec3 c,vec2 k){float cy=cos(k.x),sy=sin(k.x),cx=cos(k.y),sx=sin(k.y);c=vec3(c.x*cy+c.z*sy,c.y,-c.x*sy+c.z*cy);c=vec3(c.x,c.y*cx-c.z*sx,c.y*sx+c.z*cx);return vec3(c.x*.94-c.y*.34,c.x*.34+c.y*.94,c.z);}
`
const LAP=1.31, // how many times as long as the way to the tower the loop is, for each unit of its size
RIBBON=LOOP+`uniform vec4 uAt,uGo;uniform vec2 uTurn,uPen; // the loop's middle and size; seconds, how much of the ribbon is out (now, a moment ago), 1 in the mirror; how it is turned; where it meets the tower (now, a moment ago)
const float JOIN=3.62;
vec3 bez(vec3 p,vec3 q,vec3 r,vec3 s,float t){float m=1.-t;return p*m*m*m+q*3.*m*m*t+r*3.*m*t*t+s*t*t*t;}
/* x counts laps: from 0 to 1 once round the loop, below 0 on down to the tower. Gives the middle of the ribbon, half its width and its face */
void ribbon(float x,float pen,out vec3 P,out vec3 X,out vec3 N,out float home){
  vec3 tg,ax,nr;float u=JOIN+2.*PI*max(x,0.);band(u,tg,ax,nr);P=uAt.xyz+rot(at(u),uTurn)*uAt.w;X=rot(ax,uTurn)*.262*uAt.w;N=rot(nr,uTurn);home=0.;
  if(x<0.){float s=max(1.+x*uAt.w*${LAP},0.);vec3 E=vec3(pen,${(33*NUM.ch).toFixed(3)},${(NUM.z+.006).toFixed(3)}),B=E+vec3(1.25,-.3,1.9),C=P-rot(tg,uTurn)*2.2,d=normalize(bez(E,B,C,P,s+.01)-bez(E,B,C,P,s-.01));
    P=bez(E,B,C,P,s);X=mix(vec3(0.,.26,0.),X,smoothstep(0.,1.,s));N=normalize(cross(d,X));home=1.-s;}}
float laps(float y,float out_){return y-(1.-out_)*(1.+1./(uAt.w*${LAP}));}
float swell(float x,float home){float u=x*2.*PI;return 1.+(.05*sin(u*3.-uGo.x*1.1)+.035*sin(u*5.+uGo.x*.7))*(1.-home);}
/* once the loop is open, both ends run out to a point */
float ends(float y,float out_){vec2 s=clamp(vec2(y/.12,(1.-y)/.18),0.,1.);s*=2.-s;return mix(1.,s.x*s.y,smoothstep(0.,.06,1.-out_));}
`
const FLOCK=small?9000:26000,LANES_=small?26:40
const flockV=(()=>{const d=new Float32Array(FLOCK*6);for(let k=0;k<FLOCK;k++){const lane=k%LANES_
    d.set([(e=>k%3?e:Math.sign(e)*(1-.16*Math.abs(e)*rnd()))((lane+.5+(rnd()-.5)*.5)/LANES_*2-1),(Math.floor(k/LANES_)+(lane*.618)%1+(rnd()-.5)*.6)/(FLOCK/LANES_),rnd(),rnd(),rnd(),rnd()],k*6)}
  return layout([buffer(d),6,[[0,4],[1,2]],true])})()
s=small?1938317930:1140381398 // the rest of the scene draws its chances from here
const LIGHTS_=make(SHARED+RIBBON+`layout(location=0) in vec4 a;layout(location=1) in vec2 b; // across the ribbon, along it, four chances
uniform vec4 uPush;uniform float uDim;out vec3 vC;out vec2 vQ;flat out float vL;
vec3 where(float y,float out_,float pen,float t,out vec3 N,out float home,out float tip){
  vec3 P,X;float v=a.x,x=laps(y,out_);ribbon(x,pen,P,X,N,home);tip=ends(y,out_);
  return P+X*v*tip*swell(x,home)+N*uAt.w*tip*(1.-home)*(.016*(a.z*2.-1.)*sqrt(max(0.,1.-v*v))+.004*sin(x*56.5+t*1.7+v*4.));}
void main(){
  /* they flow along the ribbon by themselves, a little faster in some lanes than in others */
  float t=uGo.x,pace=(.092+.02*sin(a.x*9.)+.012*a.z)/(2.*PI),y=fract(a.y+(t+60.)*pace),home,tip,h1_,t1_;vec3 face,f1;
  vec3 P=where(y,uGo.y,uPen.x,t,face,home,tip),Q=where(y-mix(.5,.06,step(.93,a.z))*pace,uGo.z,uPen.y,t-.07,f1,h1_,t1_);
  if(uGo.w>0.){float k=mix(.56,1.,home);P.y*=k;Q.y*=k;}
  vec4 A=gVP*vec4(P,1.),B=gVP*vec4(Q,1.);
  if(home>=1.||A.w<.12||B.w<.05){gl_Position=vec4(2.,2.,2.,1.);vC=vec3(0.);vQ=vec2(0.);vL=0.;return;}
  vec2 half_=vec2(gPx.y*gFw.w,gPx.y)*.5,pa=A.xy/A.w,pb=B.xy/B.w;
  /* near the pointer they shine a little brighter */
  vec2 e=(pa-uPush.xy)*vec2(gFw.w,1.);float near=exp(-dot(e,e)*34.)*uPush.w*(1.-home);
  vec2 s=(pa-pb)*half_;float len=length(s);vec2 dir=len>.01?s/len:vec2(1.,0.);len=min(len,gPx.y*.02);
  float big=smoothstep(.93,1.,a.z),px=(.0042+.0085*big*big)*gPx.y/(A.w*length(gRy.xyz)*2.),w=max(px,.62*gPx.x);
  float V=abs(dot(normalize(gEye.xyz-P),face)),sheen=.3+.95*pow(V,1.6)+1.5*pow(max(0.,1.-abs(dot(face,normalize(vec3(.35,.8,.45))))),7.);
  /* across the ribbon from ice to sapphire to violet; a slow wave of light runs along it. Close to the windows they turn warm */
  vec3 ice=vec3(.62,.86,1.35),deep=vec3(.13,.36,1.75),vio=vec3(.62,.3,1.65),warm=vec3(1.45,1.02,.62);
  vec3 hue=mix(mix(ice,deep,smoothstep(-.95,-.1,a.x)),vio,smoothstep(.1,.95,a.x));hue=mix(hue,vec3(1.1,1.25,1.5),.25+.6*big);
  float wave=.72+.55*pow(.5+.5*sin(12.566*a.y-t*.55+a.x),4.);
  vec3 col=mix(hue*sheen*wave,warm*1.15,smoothstep(.3,.9,home));
  float k=tip*smoothstep(1.,.985,home)*(.75+.25*sin(t*(1.5+3.*a.w)+b.x*60.))*mix(.5,4.2,big)*(1.+.8*near);
  k*=mix(1.,.42,smoothstep(.25,.95,home))*min(1.,px*px/(w*w)*1.7+.2)*pow(2.*w/(2.*w+len),.62)*smoothstep(.25,1.1,A.w)*exp(-A.w*gAir.x*.5);
  vC=col*k*uDim;vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;w*=1.7;vQ=vec2(q.x*(len*.5+w),q.y*w)/w;vL=len*.5/w;
  /* the thread trails behind its light, however far that came */
  vec2 at_=pa+(dir*(q.x*(len*.5+w)-len*.5)+vec2(-dir.y,dir.x)*q.y*w)/half_;gl_Position=vec4(at_*A.w,A.z,A.w);}`,
`in vec3 vC;in vec2 vQ;flat in float vL;out vec4 o;void main(){float r=dot(vec2(max(abs(vQ.x)-vL,0.),vQ.y),vec2(max(abs(vQ.x)-vL,0.),vQ.y));if(r>1.)discard;o=vec4(vC*exp(-r*4.2)*(1.-r),0.);}`)
/* the glass they run in. First only its depth, so that where the ribbon crosses itself the strand in front covers the one behind */
const FR=small?200:300,FS=small?6:10,FILM=make(SHARED+RIBBON+`uniform float uPre;out vec3 vP,vN,vX;out vec3 vU;
void main(){float y=float(gl_VertexID>>1)/${FR}.,v=float(gl_InstanceID+(gl_VertexID&1))/${FS}.*2.-1.,x=laps(y,uGo.y),home;vec3 P,X,N;ribbon(x,uPen.x,P,X,N,home);
  vP=P+X*v*ends(y,uGo.y)*swell(x,home);if(uPre>0.)vP+=normalize(vP-gEye.xyz)*.07*uAt.w;vN=N;vX=X;vU=vec3(y,v,home);gl_Position=gVP*vec4(vP,1.);}`,
SHARED+CLOUDY+`in vec3 vP,vN,vX,vU;out vec4 o;uniform float uPre,uDim;
void main(){float D=distance(gEye.xyz,vP);if(uPre>0.){o=vec4(0.,0.,0.,1./D);return;}
  float v=vU.y,w=fwidth(v);vec3 V=(gEye.xyz-vP)/D,n=normalize(vN),X=normalize(vX);n=normalize(n+X*v*v*v*.55);if(dot(n,V)<0.)n=-n;
  float k=dot(n,V),f=.05+.95*pow(1.-k,4.);vec3 R=reflect(-V,n),re=sky(normalize(vec3(R.x,.04+abs(R.y),-abs(R.z)-.02)));
  vec3 hue=mix(mix(vec3(.3,.56,1.15),vec3(.045,.15,.8),smoothstep(-1.,-.15,v)),vec3(.3,.14,.9),smoothstep(.05,1.,v));
  float cover=mix(.7,.95,pow(1.-k,1.5));vec3 c=hue*(.2+.34*(1.-k))+re*f*1.2+vec3(.8,.95,1.3)*pow(max(0.,1.-abs(dot(n,normalize(vec3(.35,.8,.45))))),14.)*.35;
  c+=vec3(.75,1.,1.6)*smoothstep(1.-w*3.,1.-w*1.2,abs(v))*.9;
  cover*=smoothstep(1.,.93,vU.z)*uDim;o=safe(vec4(c*cover,cover));}`)
let flockAt=[0,3.4,-3,1.9],flockIs,flockDim=1,wasAt=0 // where the loop belongs and how large it is; where it is now: it glides there when the window or the font changes
/* how many laps of the ribbon have run back into the tower at a place in the story, and where its edge stands there */
const reeled=(q,k)=>{const [a,b,c]=REEL,d=1/(k*LAP);return q<=a?0:q<b?d*Math.pow((q-a)/(b-a),Math.max(1,(b-a)/(c-b)/d)):d+(q-b)/(c-b)}
const pen=q=>NUM.x+(span(q,REEL[1],REEL[2])-.5)*29*NUM.cw
function drawFlock(t,q,mir){
  if(q>.95)return
  const k=flockIs[3],all=1+1/(k*LAP),out=(t,q)=>Math.min(soft(t,-.5,2.9),1-reeled(q,k)/all),go=out(t,q),come=soft(go,0,.12);if(go<=0)return
  const now={uAt:flockIs,uGo:[t,go,out(t-.07,wasAt),mir?1:0],uPen:[pen(q),pen(wasAt)],uTurn:[Math.sin(t*.11)*.32+px*.16,-.1+Math.sin(t*.087)*.07+py*.08]}
  if(!mir){const P=use(FILM),band=()=>gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,FR*2+2,FS);gl.bindVertexArray(none);set(P,{...now,uPre:1,uDim:come});solid();gl.colorMask(false,false,false,true);band()
    set(P,{uPre:0});gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.colorMask(true,true,true,false);band();light()}
  set(use(LIGHTS_),{...now,uPush:[mx,1-(my+1)*innerHeight/H,0,mir?0:lampOn],uDim:lerp(flockDim,1,soft(q,.2,.5))*(mir?1.6:1)*come});gl.bindVertexArray(flockV);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,FLOCK)}
let lampOn=0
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
/* inside the warehouse: lines of light overhead, a pale floor below */
vec3 floors(vec3 N){return vec3(1.,.66,.27)*(.78+.6*N.y);}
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
  bool home=still&&uLamp.x<=0.;vec3 e=dome(N)*op.x+KEYC*max(dot(N,KEY),0.)*op.y*(home?.15:1.);e+=home?floors(N)*op.x:lamps(vQ,M)*mix(op.x,1.,.25)+(still?vec3(0.):scan(vQ,M));
  float nv=max(dot(N,V),0.);vec3 c=col*e+(still?sky(vec3(R.x,abs(R.y),R.z)):around(R,R*F,vQ))*(.05+.7*pow(1.-nv,5.))*mix(.25,1.,op.x);
  c+=KEYC*op.y*pow(max(dot(N,normalize(KEY+V)),0.),240.)*1.3+col*vK.w*.55;
  o=safe(vec4(haze(c*uLit,vP),1./D));}`)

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
  if(vK.x>2.5&&vK.x<3.5){o=safe(vec4(haze(vec3(1.75,1.85,2.05)*vK.y*uLamp.x*uLit*mix(.14,1.,smoothstep(.7,.12,V.y)),vP),1./D));return;}
  vec3 N=normalize(vN);bool in_=dot(N,V)<0.;if(in_)N=-N;mat3 F=along(vQ.z);
  if(vK.x>.5&&vK.x<1.5){float w=(vQ.z-GZ.x-(vQ.z<GZ.x?uLamp.y:uLamp.z))/PITCH,f=abs(fract(w)-.5)*2.,e=fwidth(w)*2.;N=normalize(N+F[2]*sign(fract(w)-.5)*.35*smoothstep(.9-e,.98,f)*max(0.,1.-e*3.));}
  vec3 M=N*F,R=reflect(-V,N);vec2 op=open(vQ+M*.0004,KEY*F);vec3 e=dome(N)*op.x+KEYC*max(dot(N,KEY),0.)*op.y+lamps(vQ,M)*mix(op.x,1.,.2)+scan(vQ,M);float nv=max(dot(N,V),0.),f5=pow(1.-nv,5.);vec3 c;
  if(vK.x<.5){ // polished steel
    vec3 m=vec3(.52,.55,.62)+vec3(.45)*f5;float g=n2(vec2(dot(vQ,vec3(900.,900.,60.)),vQ.y*40.));c=m*(around(R,R*F,vQ)*(.82+.4*f5)+e*.34)*(.95+.1*g)*(1.-vK.y);c+=KEYC*op.y*(pow(max(dot(N,normalize(KEY+V)),0.),90.)*1.6+pow(max(dot(N,normalize(KEY+V)),0.),14.)*.16);if(in_)c*=.25;}
  else if(vK.x<1.5){ // the belt: slats of dark glass
    float w=(vQ.z-GZ.x-(vQ.z<GZ.x?uLamp.y:uLamp.z))/PITCH,f=abs(fract(w)-.5)*2.,e2=fwidth(w)*2.,seam=smoothstep(.93-e2,.965,f);c=vec3(.012,.022,.07)*(1.-.8*seam)*e*3.+around(R,R*F,vQ)*(.05+.95*f5)*op.x*(1.-.85*seam);}
  else if(vK.x<2.5){ // the slide: brushed metal, which spreads what it mirrors across the direction of the brush
    float g=n2(vec2(vQ.x*1400.,vQ.z*18.))*.6+n2(vec2(vQ.x*460.,vQ.z*7.))*.4;vec3 r=vec3(0.);for(int i=0;i<5;i++){vec3 q=normalize(R+vec3((float(i)-2.)*.22+(g-.5)*.25,.06,0.));r+=q.y<0.?gTop.rgb*.4:sky(q);}
    c=(r/5.*(.42+.4*f5)*mix(.3,1.,op.x)+e*vec3(.2,.23,.3))*(.84+.32*g)*(1.-vK.y);c+=KEYC*op.y*pow(max(1.-sq(dot(normalize(KEY+V),F[0])),0.),24.)*sq(max(dot(N,normalize(KEY+V)),0.))*.12;}
  else{vec3 h=vK.y<.5?vec3(.03,.13,.78):vK.y<1.5?vec3(.01,.4,.46):vK.y<2.5?vec3(.25,.1,.7):vec3(.86,.13,.09);c=h*(e+.12)+around(R,R*F,vQ)*(.04+.96*f5)+KEYC*pow(max(dot(N,normalize(KEY+V)),0.),160.)*1.5;}
  o=safe(vec4(haze(c*uLit,vP),1./D));}`)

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

/* ---------- the warehouse: a house of glass standing in the lake, lit from within ----------
   raw records in heaps on the ground floor, checked ones in rows on the next, and on the roof 187 lights on thin stems, ready to use */
const HOME={x:axis(13.45)[0],z:13.45,w:.88,d:.46,y:[.022,.132,.25],t:.006}
const TEN={1:GLYPH[1],8:['..#####..','.#######.','###...###','###...###','###...###','.#######.','..#####..','.#######.','###...###','###...###','###...###','###...###','.#######.','..#####..'],
 7:['#########','#########','......###','......###','.....###.','.....###.','....###..','....###..','....###..','...###...','...###...','...###...','...###...','...###...']}
/* where the 187 stand: x, z, two random numbers */
const GAP=.0128,OFF=small?0:-.15,crowd=[];{let col=0;for(const ch of '187'){const g=TEN[ch];g.forEach((r,j)=>[...r].forEach((c,i)=>{if(c==='#')crowd.push([col+i,j])}));col+=g[0].length+2}
  const w=col-2;crowd.forEach((c,i)=>{crowd[i]=[HOME.x+OFF+(c[0]-(w-1)/2)*GAP+(rnd()-.5)*GAP*.34,HOME.z+(c[1]-6.5)*GAP+(rnd()-.5)*GAP*.34,rnd(),rnd()]})}
/* the one this is about: in the 7, near the front, with room around */
const ONE=(()=>{let b=0,d=9;crowd.forEach((c,i)=>{const e=Math.hypot(c[0]-HOME.x-OFF-.109,c[1]-HOME.z-.086);if(e<d){d=e;b=i}});return b})()
const BOXES=`layout(location=0) in vec4 a;layout(location=1) in vec4 b;out vec3 vP,vN,vL;flat out vec4 vB;uniform vec4 uGrow;
void main(){int f=gl_VertexID/6,k=gl_VertexID%6;vec2 q=vec2(k==1||k==2||k==4,k==2||k==4||k==5)*2.-1.;vec3 n=f==0?vec3(0.,0.,1.):f==1?vec3(1.,0.,0.):f==2?vec3(0.,0.,-1.):f==3?vec3(-1.,0.,0.):f==4?vec3(0.,1.,0.):vec3(0.,-1.,0.);
  vec3 u=f<4?vec3(n.z,0.,-n.x):vec3(1.,0.,0.),v=f<4?vec3(0.,1.,0.):vec3(0.,0.,-n.y),l=n+u*q.x+v*q.y;`
/* the stems: x, z, height, bottom | half width, seed, is it the one, colour */
const bars=[];crowd.forEach((c,i)=>{const h=i===ONE?.11:.014+.085*Math.pow(c[2],1.8)*(.5+.5*Math.sin(c[0]*31.)**2);bars.push(c[0],c[1],h,HOME.y[2]+HOME.t,.0006,c[3],i===ONE?1:0,0)})
const barV=layout([buffer(new Float32Array(bars)),8,[[0,4],[1,4]],true])
const GROWN=`float g=smoothstep(b.y*.5,b.y*.5+.5,uGrow.x)*(1.+.05*sin(gEye.w*.9+b.y*30.))*uGrow.y,h=max(a.z*g,.0004);`
const BAR=make(SHARED+BOXES+GROWN+`vec3 p=vec3(a.x+l.x*b.x,a.w+(l.y*.5+.5)*h,a.y+l.z*b.x);vP=p;vN=n;vL=vec3(l.x,(l.y*.5+.5)*h,h);vB=b;gl_Position=gVP*vec4(p,1.);if(g<=0.)gl_Position=vec4(2.,2.,2.,1.);}`,
SHARED+`in vec3 vP,vN,vL;flat in vec4 vB;out vec4 o;uniform float uLit;
void main(){float k=vL.y/vL.z;vec3 hue=mix(mix(vec3(.12,.34,1.5),vec3(.2,.6,1.5),vB.y),vec3(1.7,.7,.09),vB.z);o=safe(vec4(haze((gMid.rgb*.12+hue*(.03+.75*k*k*k*k))*uLit,vP),1./distance(gEye.xyz,vP)));}`)
/* the light on top of each stem, and its image in the polished roof */
const TIP=make(SHARED+`layout(location=0) in vec4 a;layout(location=1) in vec4 b;uniform vec4 uGrow;uniform float uLit;out vec2 vU;out vec3 vC;
void main(){`+GROWN+`int k=gl_VertexID;vU=vec2(k==1||k==2||k==4,k==2||k==4||k==5)*2.-1.;vec3 p=vec3(a.x,a.w+h+.0012,a.y);float dim=smoothstep(0.,.15,g);
  if(uGrow.w>0.){vec3 m=vec3(p.x,2.*a.w-p.y,p.z);float s=(gEye.y-a.w)/(gEye.y-m.y);vec2 at=abs(mix(gEye.xz,m.xz,s)-vec2(${HOME.x.toFixed(5)},${HOME.z.toFixed(5)}))-vec2(${HOME.w/2-.004},${HOME.d/2-.004});dim*=.3*step(max(at.x,at.y),0.)*step(a.w,gEye.y);p=m;}
  vec4 c=gVP*vec4(p,1.);float r=(b.z>.5?.016:.0062+.003*b.y),px=r*gPx.y/(c.w*length(gRy.xyz)*2.);r*=max(1.,5.*gPx.x/px);vec2 e=vU*vec2(1.,uGrow.w>0.?1.7:1.)*r/vec2(length(gRx.xyz),length(gRy.xyz));
  c.xy+=e;c.z-=.0004*c.w;vC=mix(mix(vec3(.3,.55,1.7),vec3(.35,.85,1.6),b.y),vec3(2.,.85,.13),b.z)*dim*uLit*(.8+.35*b.y);gl_Position=c;}`,
`in vec2 vU;in vec3 vC;out vec4 o;void main(){float r=dot(vU,vU);if(r>1.)discard;o=vec4(vC*(exp(-r*9.)*.26+exp(-r*2.4)*.03*(1.-r))+(vC+.7*dot(vC,vec3(.33)))*exp(-r*44.)*5.,0.);}`)
/* ---- the house. Its ceilings are lines of light, its floors are polished ---- */
const ROOM=HOME.y[1]-HOME.y[0]-HOME.t,HOUSE=`const vec2 HM=vec2(${HOME.x.toFixed(5)},${HOME.z.toFixed(5)}),HH=vec2(${HOME.w/2},${HOME.d/2});const float ROOM=${ROOM.toFixed(5)};const vec3 WARM=vec3(1.,.62,.21)*1.7;
float ln(float x,float s,float hw,float w){w=max(w,1e-5);float d=abs(fract(x/s+.5)-.5)*s;return max(0.,min(d+w*.5,hw)-max(d-w*.5,-hw))/w;}
vec3 ceiling(vec2 p,float w){vec2 e=HH-.012-abs(p);float in_=smoothstep(-w-.0006,w+.0006,min(e.x,e.y));return mix(WARM,vec3(1.5,1.2,.8),.1)*(.13+4.6*ln(p.x,.055,.0036,w+.0006)*smoothstep(-w,w+.004,min(e.y,e.x)-.012))*in_;}
/* how much of the ceiling a spot on the floor sees */
vec3 under(vec2 p){vec2 a=max(HH-p,0.)/ROOM,b=max(HH+p,0.)/ROOM,s=.5*(a/sqrt(1.+a*a)+b/sqrt(1.+b*b));return WARM*s.x*s.y;}
vec3 outside(vec3 R){return R.y<0.?mix(skyBase(vec3(R.x,-R.y,R.z)),gTop.rgb,.6)*.3:sky(R);}
`
/* slabs and columns: centre x, y, z, kind (0 slab, 1 column) | half sizes, floor number */
const slabs=[];HOME.y.forEach((y,i)=>slabs.push(HOME.x,y+HOME.t/2-(i===2?.0004:0),HOME.z,0,HOME.w/2,HOME.t/2-(i===2?.0002:0),HOME.d/2,i))
for(let i=0;i<2;i++)for(const x of [-1,-.5,0,.5,1])for(const z of [-1,1])slabs.push(HOME.x+x*(HOME.w/2-.03),HOME.y[i]+HOME.t+ROOM/2,HOME.z+z*(HOME.d/2-.03),1,.0026,ROOM/2,.0026,i)
for(const x of [-1,-.5,0,.5,1])for(const z of [-1,1])slabs.push(HOME.x+x*(HOME.w/2-.06),HOME.y[0]/2-.03,HOME.z+z*(HOME.d/2-.06),1,.006,HOME.y[0]/2+.03,.006,9)
for(const [x,w,i] of [[0,HOME.w/2-.05,0],[-.2825,.1275,1],[.2825,.1275,1]])slabs.push(HOME.x+x,HOME.y[i]+HOME.t+.043,HOME.z-HOME.d/2+.022,3,w,.043,.007,i)
const slabV=layout([buffer(new Float32Array(slabs)),8,[[0,4],[1,4]],true])
const SLAB=make(SHARED+BOXES+`vec3 p=a.xyz+l*b.xyz;vP=p;vN=n;vL=l*b.xyz;vB=vec4(b.xyz,b.w+a.w*10.);gl_Position=gVP*vec4(p,1.);}`,
SHARED+CLOUDY+BELT+HOUSE+`in vec3 vP,vN,vL;flat in vec4 vB;out vec4 o;uniform vec2 uLit;
void main(){vec3 V=gEye.xyz-vP,N=vN;float D=length(V);V/=D;vec3 R=reflect(-V,N),amb=gMid.rgb*.4+gTop.rgb*.3+gHor.rgb*.13,c;float k=vB.w,F=.045+.955*pow(1.-max(dot(N,V),0.),5.);vec2 p=vP.xz-HM;
  if(k>29.5){
    /* racks with a light for every record they hold, or a wall of oak */
    float u=vL.y/vB.y*.5+.5;vec3 l=(WARM*(.24+.85*u*u)*uLit.x+amb*.15);
    if(k<30.5){vec2 g=vec2(vL.x/.0245,(vL.y+vB.y)/.0072),i=floor(g),f=g-i,w=fwidth(g);float r=hash(vec3(i,3.)),gap=ln(g.x,1.,.045,w.x),s=hash(vec3(floor(g.x*7.),i.y,9.)),on=step(.42,s)*step(.25,fract(s*7.+gEye.w*(.12+.5*fract(s*31.))));
      c=vec3(.05,.058,.08)*l*(1.-.5*ln(g.y,1.,.06,w.y))+vec3(.03,.036,.05)*uLit.x*(.4+.6*u);
      c+=mix(vec3(.2,.55,1.9),vec3(.1,1.2,1.1),step(.8,fract(s*5.)))*on*uLit.x*1.5*mix(ln(g.x*7.-.5,1.,.2,w.x*7.)*ln(g.y-.5,1.,.16,w.y),.12,smoothstep(.5,1.6,w.x*7.));c*=1.-.9*gap;}
    else c=vec3(.56,.37,.22)*(1.-.45*ln(vL.x,.0092,.0011,fwidth(vL.x)))*l*1.35;
    if(N.y>.5)c=vec3(.1)*l;}
  else if(k>9.5){float u=(vL.y+vB.y)/(2.*vB.y);c=k>18.?vec3(.05,.06,.09)*amb:vec3(.7,.72,.76)*(amb*.35+under(p)*uLit.x*(.35+.5*u))+outside(R)*F*.4;}
  else if(N.y>.5&&k<1.5){
    float t=ROOM/max(R.y,.03),w=.0012+t*.016;vec2 q=p+R.xz*t;vec3 re=ceiling(q,w)*uLit.x;vec2 e=HH-abs(q);re+=outside(R)*.6*smoothstep(.004,-.004,min(e.x,e.y));
    /* further back it mirrors the wall there */
    float tb=(p.y+HH.y-.029)/max(-R.z,.02),hb=R.y*tb,xb=p.x+R.x*tb,ub=hb/.086;if(tb<t&&tb>0.&&abs(xb)<HH.x-.05&&(k<.5||abs(xb)>.155)){vec3 l=WARM*(.24+.85*ub*ub)*uLit.x,m=k<.5?vec3(.05,.055,.075)*l+vec3(.03,.1,.17)*uLit.x:vec3(.56,.37,.22)*1.2*l;re=mix(re,m,smoothstep(1.05,.95,ub));}
    vec3 al=vec3(.5,.46,.44)*(1.-.35*ln(vL.x,.11,.0004,fwidth(vL.x))-.35*ln(vL.z,.092,.0004,fwidth(vL.z))),l=under(p)*uLit.x*1.5+amb*.2;
    /* the heaps keep the light off the floor under them and lend it their colour */
    if(k<.5)for(float i=0.;i<4.;i++){float d=length((p-vec2((i-1.5)*.205,-.01))/vec2(.078,.062));l*=1.-.62*exp(-d*d*1.4);l+=hueOf(i)*.09*exp(-d*d*.8)*uLit.x;}
    c=al*l*(1.-F)+re*F;}
  else if(N.y>.5){
    /* the roof: dark stone, a little wet, with the glow of the lights that stand on it */
    float g=exp(-sq(length(max(abs(p)-vec2(.15,.075),0.))*11.));vec2 e=HH-abs(p);float d=min(e.x,e.y);
    c=vec3(.05,.065,.12)*amb*3.*(1.-.3*ln(vL.x,.0367,.0002,fwidth(vL.x))-.3*ln(vL.z,.0307,.0002,fwidth(vL.z)))+sky(vec3(R.x,abs(R.y),R.z))*F*.8+vec3(.05,.13,.42)*g*uLit.y+WARM*ln(d-.004,9.,.0011,fwidth(d)+.0003)*.9*uLit.x;}
  else if(N.y<-.5)c=k<.5?vec3(.16,.3,.9)*uLit.x:ceiling(p,.0006)*uLit.x;
  else c=vec3(.6,.64,.72)*(amb*.8+WARM*.1*uLit.x)+outside(R)*F*.6+WARM*(.12+.5*smoothstep(-.2,-1.,vL.y/vB.y))*uLit.x;
  o=safe(vec4(haze(c,vP),1./D));}`)
/* walls of glass between slim mullions: middle x, z, bottom, top | direction x, z, half length */
const walls=[];for(let i=0;i<2;i++)for(const [x,z,u,v,l] of [[0,-1,1,0,HOME.w/2],[-1,0,0,1,HOME.d/2],[1,0,0,1,HOME.d/2],[0,1,1,0,HOME.w/2]])walls.push(HOME.x+x*(HOME.w/2-.004),HOME.z+z*(HOME.d/2-.004),HOME.y[i]+HOME.t,HOME.y[i+1],u,v,l-.004,z<0&&i===1?1:0)
const wallV=layout([buffer(new Float32Array(walls)),8,[[0,4],[1,4]],true])
const WALL=make(SHARED+`layout(location=0) in vec4 a;layout(location=1) in vec4 b;out vec3 vP;out vec2 vU;flat out vec4 vD;void main(){int k=gl_VertexID;vec2 q=vec2(k==1||k==2||k==4,k==2||k==4||k==5);float u=(q.x*2.-1.)*b.z;vU=vec2(u,q.y*(a.w-a.z));vP=vec3(a.x+b.x*u,mix(a.z,a.w,q.y),a.y+b.y*u);vD=vec4(b.xyw,a.w-a.z);gl_Position=gVP*vec4(vP,1.);}`,
SHARED+CLOUDY+HOUSE+`in vec3 vP;in vec2 vU;flat in vec4 vD;out vec4 o;uniform float uLit;
void main(){if(vD.z>.5&&abs(vU.x)<.135)discard;vec3 V=normalize(gEye.xyz-vP),N=vec3(-vD.y,0.,vD.x);if(dot(N,V)<0.)N=-N;vec2 w=fwidth(vU);
  float m=max(max(ln(vU.x,.044,.00075,w.x),ln(vU.x,.022,.0003,w.x)*.8),max(ln(vU.y-.026,1.,.0004,w.y)*.8,1.-smoothstep(.0012,.0012+w.y,min(vU.y,vD.w-vU.y)))),F=.04+.96*pow(1.-max(dot(N,V),0.),5.);
  vec3 c=outside(reflect(-V,N))*F;o=safe(vec4(mix(c,vec3(.03,.036,.055)+WARM*.035*uLit,m),mix(F,1.,m)*uLit));o.rgb*=uLit;}`)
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
/* what is solid, then the glass, the lights on their stems and the threads */
function drawStore(lit,bar,mir,flat=1){
  if(lit<=0)return;if(mir)lit*=1.35;set(use(SLAB),{uLit:[lit,bar*flat]});gl.bindVertexArray(slabV);gl.drawArraysInstanced(gl.TRIANGLES,0,36,slabs.length/8);drawStaff(lit)
  if(film){if(!kept)storeTiles();const m=small?plain_:fine;set(use(PLATE),{uT:printT,uH:mapT.t,uMap:MAP,uLamp:[0,0,0],uLit:lit,uFlat:1});gl.bindVertexArray(kept.v);gl.drawElementsInstanced(gl.TRIANGLES,m.n,gl.UNSIGNED_SHORT,0,kept.n)}
  if(bar>0){set(use(BAR),{uGrow:[bar*1.5,flat,0,0],uLit:lit});gl.bindVertexArray(barV);gl.drawArraysInstanced(gl.TRIANGLES,0,36,crowd.length)}}
function drawGlass(lit,time,bar=1,flat=1,mir=false){
  if(lit<=0)return;gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.colorMask(true,true,true,false)
  set(use(WALL),{uLit:lit});gl.bindVertexArray(wallV);gl.drawArraysInstanced(gl.TRIANGLES,0,6,walls.length/8);light()
  if(bar*flat>0){set(use(THREAD),{uLit:[lit*bar*flat,time]});gl.bindVertexArray(threadV);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,50,threads.length/8)
    const P=use(TIP);gl.bindVertexArray(barV);set(P,{uLit:lit*flat});if(!mir){gl.disable(gl.DEPTH_TEST);set(P,{uGrow:[bar*1.5,flat,0,1]});gl.drawArraysInstanced(gl.TRIANGLES,0,6,crowd.length);gl.enable(gl.DEPTH_TEST)}
    set(P,{uGrow:[bar*1.5,flat,0,0]});gl.drawArraysInstanced(gl.TRIANGLES,0,6,crowd.length)}}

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
      let dim=0;for(const [h,w] of [[.022,5],[.055,3.4],[.11,1.9]])dim+=(h-Math.max(parts(x+nx/l*h,y+ny/l*h,z+nz/l*h,r),0))*w
      id[at(i,j,k)]=V.length/7;V.push(x,Math.max(y,0),z,nx/l,ny/l,nz/l,part+.98*cl(1-dim,0,1))}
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
const MIST=`uniform float uMist;vec3 mist(vec3 c,vec3 P){vec3 d=P-gEye.xyz;float D=length(d);d/=D;vec3 h=normalize(vec3(d.x,.035,d.z));float m=max(dot(d,normalize(vec3(gSun.x,.03,gSun.z))),0.);return mix(c,mix(gMid.rgb*.8,(skyBase(h)+sunGlow(h)*.6)*.72,m*m),uMist*(1.-exp(-max(D-.1,0.)*3.6)));}
`
const FIGURE=make(SHARED+FIGVS+`out vec3 vP,vN,vC,vM;out float vA;flat out float vK;
void main(){vec3 N,P=stand(N);float part=floor(k);vP=P;vN=N;vK=part;vA=(k-part)/.98;vM=vec3((P.x-a.x)/a.w,p.y,(P.z-a.y)/a.w)+b.yzw*9.;
  float r=b.y,q=b.z;vec3 coat=r<.16?vec3(.018,.03,.085):r<.3?vec3(.03,.032,.04):r<.42?vec3(.26,.14,.055):r<.54?vec3(.16,.018,.03):r<.64?vec3(.05,.065,.035):r<.75?vec3(.42,.37,.3):r<.88?vec3(.02,.075,.32):vec3(.13,.14,.16);
  vec3 leg=q<.5?vec3(.018,.024,.05):q<.75?vec3(.012,.012,.016):vec3(.06,.055,.05),skin=mix(vec3(.55,.32,.21),vec3(.11,.05,.03),smoothstep(.1,.95,b.w)),hair=mix(vec3(.012,.008,.007),q>.8?vec3(.3,.29,.28):vec3(.12,.05,.02),step(.45,fract(q*7.))),more=fract(r*9.)<.4?vec3(.36,.05,.04):fract(r*9.)<.7?vec3(.03,.05,.12):vec3(.2,.17,.13);
  if(b.x>7.5){coat=vec3(.5,.12,.06);hair=vec3(.05,.02,.01);more=vec3(.6,.55,.5);}
  vC=part<.5?coat:part<1.5?leg:part<2.5?skin:part<3.5?hair:more;if(part>3.5&&p.y<.06)vC=vec3(.02);
  gl_Position=gVP*vec4(P,1.);}`,
SHARED+NOISE+MIST+`in vec3 vP,vN,vC,vM;in float vA;flat in float vK;out vec4 o;uniform float uIn;
/* cloth hangs in folds, hair falls in strands */
vec3 folds(vec3 n){vec3 s=vK<.5?vec3(15.,4.6,15.):vK<1.5?vec3(13.,9.,13.):vK<2.5?vec3(6.):vK<3.5?vec3(44.,6.,44.):vec3(24.,18.,24.);float m=vK<.5?1.5:vK<1.5?1.3:vK<2.5?.15:vK<3.5?1.1:.8,c=n3(vM*s);const vec2 e=vec2(.012,0.);
  vec3 g=vec3(n3((vM+e.xyy)*s),n3((vM+e.yxy)*s),n3((vM+e.yyx)*s))-c;return normalize(n-(g-n*dot(g,n))*m);}
void main(){vec3 V=gEye.xyz-vP;float D=length(V);V/=D;vec3 N=normalize(vN),L=normalize(vec3(gSun.x,.16,gSun.z));if(D<.3&&uIn<=0.)N=folds(N);float nv=max(dot(N,V),0.),nl=dot(N,L);
  /* the bright half of the sky wraps round them, the dim half faces us, and the wet floor sends a little back up */
  float back=pow(max(dot(-V,L),0.),2.),skin=step(1.5,vK)*step(vK,2.5),hair=step(2.5,vK)*step(vK,3.5),f=1.-nv,ao=vA;vec3 sun=gSunc.rgb*vec3(1.,1.12,1.05);
  vec3 E=(gMid.rgb*.32+gTop.rgb*.3)*(.55+.45*N.y)+gHor.rgb*.09*(.7+.3*N.y)+sun*(1.5*pow(.5+.5*nl,2.4)+1.1*max(nl,0.))+vec3(.3,.18,.16)*max(-N.y,0.)*.5+sun*skin*.12;
  vec3 c=vC*E*mix(.2,1.,ao);
  /* light from behind catches the edges of coats and hair */
  float edge=smoothstep(-.75,.35,nl);c+=sun*edge*ao*(pow(f,3.)*(.1+.5*back)*(.3+vC*2.)+pow(f,mix(7.,4.,hair))*back*(.55+.5*hair));
  if(uIn>0.)c=(vC*1.2+.008)*vec3(1.,.64,.33)*(.5+.5*N.y)*uIn;
  o=safe(vec4(haze(uIn>0.?c:mist(c,vP),vP),1./D));}`)
/* long shadows on the floor: the same figures, laid flat away from the sun */
const SHADOW=make(SHARED+FIGVS+`out float vA;void main(){vec3 N,P=stand(N);float h=P.y-uUp.y;vA=h/a.w;P.xz-=gSun.xz/length(gSun.xz)*h*uUp.z;P.y=uUp.y+.00006;gl_Position=gVP*vec4(P,1.);}`,
`in float vA;out vec4 o;uniform vec4 uInk;uniform float uEnd;void main(){float a=uInk.a*mix(1.,uEnd,smoothstep(0.,1.05,vA));o=vec4(uInk.rgb*a,a);}`)
/* the roof while people stand on it: pale, a little wet, and it mirrors them */
const FLOOR=make(SHARED+`out vec3 vP;uniform vec4 uBox;void main(){int k=gl_VertexID;vec2 q=vec2(k==1||k==2||k==4,k==2||k==4||k==5)*2.-1.;vP=vec3(uBox.x+q.x*uBox.z,${(HOME.y[2]+HOME.t+.00003).toFixed(5)},uBox.y+q.y*uBox.w);gl_Position=gVP*vec4(vP,1.);}`,
SHARED+NOISE+MIST+`in vec3 vP;out vec4 o;uniform sampler2D uMir;uniform vec2 uSize;uniform vec4 uBox;uniform float uShow,uDawn;
float sunny(float x){x-=${OFF.toFixed(2)};return .16+.84*max(smoothstep(-.37,-.21,x)*smoothstep(.36,.22,x),.8*smoothstep(.42,.5,x)*smoothstep(.62,.54,x));}
void main(){vec3 V=gEye.xyz-vP;float D=length(V);V/=D;vec2 u=gl_FragCoord.xy/uSize,p=vP.xz-uBox.xy,S=vec2(.026,.0185),id=floor(p/S+.5);
  float n=n2(vP.xz*2600.)-.5,high=smoothstep(.25,.7,V.y),wet=smoothstep(mix(.3,.1,high),mix(.75,.95,high),n2(vP.xz*mix(23.,9.,high)+3.)*.62+n2(vP.xz*mix(71.,31.,high))*.28+n2(vP.xz*mix(190.,97.,high))*.1),F=mix(mix(mix(.35,.41,wet),mix(.4,.74,wet),high),.97,pow(1.-max(V.y,0.),3.))*mix(.85,1.,wet);
  vec3 r=textureLod(uMir,u+vec2(n*.0012,(n2(vP.xz*900.+7.)-.5)*.004)*(1.2-wet),mix(2.2,.3,wet)).rgb;
  vec2 g=abs(fract(p/S+.5)-.5)*S;float w=fwidth(p.y)+fwidth(p.x),seam=smoothstep(.00016+w*.7,.00002,min(g.x,g.y))*clamp(.0006/w,0.,1.);
  vec3 L=normalize(vec3(gSun.x,.16,gSun.z)),stone=vec3(.36,.43,.6)*mix(1.,.6,high)*(1.+high*(.12*hash(vec3(id,5.))-.06+.1*(n2(vP.xz*vec2(260.,700.))-.5)));
  float edge=smoothstep(-.12,.12,uBox.w*(uDawn*2.6-1.3)-p.y+.04*(n2(vP.xz*9.)-.5));
  vec3 c=stone*(1.-.4*seam)*((gMid.rgb*.3+gTop.rgb*.3+gHor.rgb*.06)*mix(1.,.8,uDawn)+vec3(0.))*mix(1.,.95,wet)+mix(vec3(.26,.15,.1),vec3(.42,.21,.07)*(stone.b/.6)*sunny(p.x+.35*p.y),high)*(1.-.35*seam)*edge*mix(1.,.95,wet);c=mix(c,r,clamp(F*(1.-.45*seam),0.,1.));c+=gSunc.rgb*vec3(1.,1.15,1.1)*(1.-high)*pow(max(dot(-V,L),0.),14.)*.5*edge*(1.-.5*seam)*(.7+.6*wet);
  vec2 e=uBox.zw-abs(p);float d=min(e.x,e.y);c+=vec3(1.7,1.05,.36)*(smoothstep(.0007+w,.0007,abs(d-.004))*.8+exp(-d*220.)*.05)*(1.-.6*uDawn);o=safe(vec4(haze(mist(c,vP),vP),uShow));}`)
/* a tile of light under each of them: what is left of their bar in the chart */
const TILE=make(SHARED+`layout(location=0) in vec4 a;layout(location=1) in vec4 b;out vec2 vU;out float vO;uniform vec2 uLit;void main(){int k=gl_VertexID;vU=vec2(k==1||k==2||k==4,k==2||k==4||k==5)*2.-1.;vO=b.z;vec3 p=vec3(a.x+vU.x*.0145,${(HOME.y[2]+HOME.t+.0001).toFixed(5)},a.y+vU.y*.0145);gl_Position=gVP*vec4(p,1.);}`,
`in vec2 vU;in float vO;out vec4 o;uniform vec2 uLit;void main(){float r=dot(vU,vU);if(r>1.)discard;vec3 c=mix(vec3(.2,.55,1.7),vec3(2.,.8,.1),vO);o=vec4((c*(exp(-r*7.)*.55+exp(-r*2.2)*.12*(1.-r))+(c*.4+.35)*exp(-r*30.)*1.1)*uLit.x,0.);}`)
/* the balloon, lit through by the sun, and its string */
const BALLOON=make(SHARED+`uniform vec4 uAt;out vec3 vP,vN;void main(){int k=gl_VertexID%6,c=gl_VertexID/6;vec2 q=vec2(c%36,c/36)+vec2(k==1||k==2||k==4,k==2||k==4||k==5);float a=q.x/36.*6.2831853,b=q.y/22.*3.14159265;vec3 n=vec3(sin(b)*cos(a),cos(b),sin(b)*sin(a));vec3 p=n;p.y*=1.14;p.xz*=1.-.2*smoothstep(.1,-1.1,n.y)*smoothstep(1.2,-.6,n.y);p.y-=.07*smoothstep(-.93,-1.,n.y);vP=uAt.xyz+p*uAt.w;vN=n;gl_Position=gVP*vec4(vP,1.);}`,
SHARED+CLOUDY+`in vec3 vP,vN;out vec4 o;void main(){vec3 V=gEye.xyz-vP;float D=length(V);V/=D;vec3 N=normalize(vN),R=reflect(-V,N);R.y=abs(R.y);float nv=max(dot(N,V),0.),F=.04+.96*pow(1.-nv,5.);vec3 L=normalize(vec3(gSun.x,.16,gSun.z));
  vec3 am=pow(vec3(1.,.4,.04),vec3(.8+.5*pow(1.-nv,1.6)));vec3 c=am*(.6+.5*pow(max(dot(-V,L),0.),3.)+.3*max(dot(N,L),0.)+.2*N.y+.12*dot(N,vec3(1.,0.,0.)))+gSunc.rgb*vec3(1.,1.2,.9)*pow(1.-nv,4.)*.7*smoothstep(-.8,.3,dot(N,L))+sky(R)*F*.6+vec3(1.)*pow(max(dot(N,normalize(V+vec3(-.45,.75,.1))),0.),220.)*.9;o=safe(vec4(haze(c,vP),1./D));}`)
const STRING=make(SHARED+`uniform vec4 uAt;uniform vec3 uHand;out float vD;void main(){float t=float(gl_VertexID/2)/20.,s=float(gl_VertexID%2)*2.-1.;vec3 a=uHand,b=uAt.xyz-vec3(0.,uAt.w*1.2,0.),p=mix(a,b,t);p.x+=sin(t*3.1416)*(b.x-a.x)*.25;vD=1./distance(gEye.xyz,p);vec4 c=gVP*vec4(p,1.);c.x+=s*max(.000032*gPx.y/(c.w*length(gRy.xyz)*2.),.55*gPx.x)*2./gPx.y*c.w/gFw.w;gl_Position=c;}`,`in float vD;out vec4 o;void main(){o=vec4(vec3(.62,.36,.18),vD);}`)
const one=people[ONE],balloonAt=t=>[one.x-.0034+.0005*Math.sin(t*.7),ROOF+one.tall*2.02+.0003*Math.sin(t*1.1),one.z-.0012+.0004*Math.sin(t*.5+1),.0025]
const handOf=()=>{const c=Math.cos(one.yaw),s=Math.sin(one.yaw),x=-.15,z=-.052;return[one.x+(x*c+z*s)*one.tall,ROOF+1.03*one.tall,one.z+(z*c-x*s)*one.tall]}
/* a few people at work in the warehouse: floor, x, z, which way they look */
const crew=[[0,-.36,.135,.4],[0,-.205,.125,-.2],[0,-.187,.133,1.3],[0,.03,.15,.1],[0,.3,.12,-.5],[0,.4,.02,1.8],[0,-.41,-.12,-1.2],[1,-.31,.178,.2],[1,-.075,.185,-.9],[1,-.058,.183,2.1],[1,.2,.172,.1],[1,.36,.19,-.4],[1,.425,.03,1.5],[1,-.425,-.06,-1.6]],crews=[[],[]]
function drawStaff(lit){
  if(figuresReady<KIND*2)return;if(!crews[0].length)crew.forEach(([f,x,z,yaw],i)=>{const k=[0,6,3,1,7,0,4,3,0,6,1,4,7,0][i],m=meshes[k+'-1'],v=layout([m.b,7,[[0,3],[1,3],[2,1]]],[buffer(new Float32Array([HOME.x+x,HOME.z+z,yaw,.0172,k,(i*.37)%1,(i*.61)%1,(i*.23)%1])),8,[[3,4],[4,4]],true]);gl.bindVertexArray(v);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.i);gl.bindVertexArray(null);crews[f].push([v,m.count])})
  crews.forEach((c,f)=>{set(use(FIGURE),{uUp:[1,HOME.y[f]+HOME.t,0,0],uIn:lit,uMist:0});for(const [v,n] of c){gl.bindVertexArray(v);gl.drawElementsInstanced(gl.TRIANGLES,n,gl.UNSIGNED_SHORT,0,1)}})}
/* up: 0-1 as they appear; close: use the finer figures near the one we visit */
function drawPeople(up,close,time,fog){
  if(up<=0||!groups.length)return;gl.disable(gl.CULL_FACE);set(use(FIGURE),{uUp:[up,ROOF,0,0],uIn:0,uMist:fog})
  for(const g of groups)if(close?g.lod<2:g.lod===2){gl.bindVertexArray(g.v);gl.drawElementsInstanced(gl.TRIANGLES,g.count,gl.UNSIGNED_SHORT,0,g.n)}
  const at=balloonAt(time);at[3]*=soft(up,.5,1);if(at[3]>0){set(use(BALLOON),{uAt:at});gl.bindVertexArray(none);gl.drawArrays(gl.TRIANGLES,0,36*22*6);set(use(STRING),{uAt:at,uHand:handOf()});gl.drawArrays(gl.TRIANGLE_STRIP,0,42)}}
function drawFloor(show,up,close,dawn,long,fog){
  const box=[HOME.x,HOME.z,HOME.w/2-.001,HOME.d/2-.001];gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.depthMask(show>.99)
  set(use(FLOOR),{uMir:mirT.t,uSize:[canvas.width,canvas.height],uBox:box,uShow:show,uDawn:dawn,uMist:fog});gl.bindVertexArray(none);gl.drawArrays(gl.TRIANGLES,0,6)
  if(up>0&&groups.length){gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.depthMask(false);gl.enable(gl.STENCIL_TEST);gl.stencilFunc(gl.EQUAL,0,255);gl.stencilOp(gl.KEEP,gl.KEEP,gl.INCR);set(use(SHADOW),{uUp:[up,ROOF,long,0],uInk:[.022,.054,.19,lerp(.6,.9,(long-1.35)/2.05)*(1-.35*fog)*show*up*dawn],uEnd:lerp(.62,.12,(long-1.35)/2.05)})
    for(const g of groups)if(close?g.lod<2:g.lod===2){gl.bindVertexArray(g.v);gl.drawElementsInstanced(gl.TRIANGLES,g.count,gl.UNSIGNED_SHORT,0,g.n)}
    gl.disable(gl.STENCIL_TEST)}}
function drawTiles(lit){if(lit<=0)return;set(use(TILE),{uLit:[lit,0]});gl.bindVertexArray(barV);gl.drawArraysInstanced(gl.TRIANGLES,0,6,crowd.length)}

/* ---------- the end: a sea of fog over the lake and the lower city, and the loop in glass above it ---------- */
fixNumber()
const FOG=make(FULL,SHARED+NOISE+`in vec2 v;out vec4 o;uniform sampler2D uX;uniform vec4 uFog; // how much, top, steps
float top(vec2 p){vec2 q=p*.34+vec2(gEye.w*.012,gEye.w*.004);return uFog.y+(n2(q)-.5)*.78+(n2(q*2.3+7.)-.5)*.44+.45*smoothstep(-5.7,-8.,p.x)+.26*exp(-1.1*dot(p-vec2(-1.75,-1.8),p-vec2(-1.75,-1.8)));}
float dens(vec3 p,float fine){float h=top(p.xz)-p.y;if(h<-.3)return 0.;float e=n3(p*vec3(1.7,2.6,1.7)+vec3(gEye.w*.03,0.,0.));if(fine>0.)e=e*.58+.42*n3(p*vec3(5.1,7.,5.1)-gEye.w*.02);return clamp((h+.2-e*.74)*3.7,0.,1.);}
void main(){vec3 d=normalize(gRx.xyz*(v.x-gRx.w)+gRy.xyz*(v.y-gRy.w)+gFw.xyz),E=gEye.xyz;float D=1./max(texture(uX,v*.5+.5).a,.0001),hi=uFog.y+.62,t0=E.y>hi?(d.y<0.?(hi-E.y)/d.y:1e4):0.,t1=min(D,d.y<0.?E.y/-d.y:(E.y<hi?(hi-E.y)/max(d.y,1e-3):0.));t1=min(t1,70.);
  if(t1<=t0||uFog.x<=0.){o=vec4(0.);return;}
  vec3 L=normalize(vec3(gSun.x,max(gSun.y,.1),gSun.z)),sum=vec3(0.);float T=1.,n=uFog.z,j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),m=max(dot(d,L),0.);
  vec3 warm=mix(vec3(1.,.66,.5),gSunc.rgb*1.6,pow(m,4.))*(.95+1.9*pow(m,12.)),cool=mix(gMid.rgb,gHor.rgb,.3);
  for(float i=0.;i<n;i++){float a=(i+j)/n,s=t0+(t1-t0)*a*a,ds=(t1-t0)*(2.*a+1./n)/n;vec3 p=E+d*s;float e=dens(p,step(s,16.));
    if(e>.003){float od=dens(p+L*.16,0.)*.3+dens(p+L*.48,0.)*.5+dens(p+L*1.1,0.)*.7,q=1.-exp(-e*ds*3.4*uFog.x);float far=1.-exp(-s*s*.0011);
      vec3 c=warm*(exp(-od*3.)*1.05+exp(-od*.6)*.13)+cool*(.3+.5*clamp((p.y-uFog.y+.5),0.,1.));c=mix(c,skyBase(vec3(d.x,.02,d.z))+sunGlow(vec3(d.x,.02,d.z))*.6,far);sum+=T*q*c;T*=1.-q;if(T<.01)break;}}
  o=vec4(sum,1.-T);}`)
/* laid over the picture; where a building stands in front, only the fog in front of it counts */
const VEIL=make(FULL,`in vec2 v;out vec4 o;uniform sampler2D uX,uB;uniform vec2 uE;void main(){vec2 u=v*.5+.5;vec4 c=safe(texture(uX,u)),f=vec4(0.);float k=0.;
  for(int i=0;i<16;i++){vec2 q=u+(vec2(i&3,i>>2)-1.5)*uE;float w=1./(.004+abs(log(max(c.a,.00001)/max(textureLod(uX,q,0.).a,.00001))));f+=textureLod(uB,q,0.)*w;k+=w;}f/=k;o=vec4(c.rgb*(1.-f.a)+f.rgb,c.a);}`)
const fogT=target(),loopT=target()
function drawFog(cur,much,height){if(much<=0)return cur;solid();gl.disable(gl.DEPTH_TEST);fit(fogT,canvas.width*(small?.4:.5),canvas.height*(small?.4:.5));into(fogT);set(use(FOG),{uX:cur.t,uFog:[much,height,small?28:54,0]});full()
  const out=cur===extraT?sceneT:extraT;into(out);set(use(VEIL),{uX:cur.t,uB:fogT.t,uE:[1/fogT.w,1/fogT.h]});full();return out}

/* the loop: a twisted band of sapphire glass that bends the sky behind it */
const LR=small?220:360,LS=small?28:36,loopV=gl.createVertexArray();{const d=[],ix=[];for(let i=0;i<=LR;i++)for(let j=0;j<=LS;j++)d.push(i/LR,j/LS);for(let i=0;i<LR;i++)for(let j=0;j<LS;j++){const a=i*(LS+1)+j,b=a+LS+1;ix.push(a,b,a+1,a+1,b,b+1)}
  gl.bindVertexArray(loopV);gl.bindBuffer(gl.ARRAY_BUFFER,buffer(new Float32Array(d)));gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);buffer(new Uint16Array(ix),gl.ELEMENT_ARRAY_BUFFER);gl.bindVertexArray(null)}
const GLASS=make(SHARED+LOOP+`layout(location=0) in vec2 p;uniform vec4 uAt;uniform vec2 uTurn;out vec3 vP;out vec2 vU;
void main(){float v=p.y*2.*PI,cs=cos(v),sn=sin(v);vec3 tg,ax,nr,c=at(p.x*2.*PI);band(p.x*2.*PI,tg,ax,nr);
  c+=ax*.262*sign(cs)*pow(abs(cs),.62)+nr*.05*sign(sn)*pow(abs(sn),.8);vP=uAt.xyz+rot(c,uTurn)*uAt.w;vU=p;gl_Position=gVP*vec4(vP,1.);}`,
SHARED+CLOUDY+LOOP+`in vec3 vP;in vec2 vU;out vec4 o;uniform sampler2D uX;uniform vec2 uSize,uTurn;uniform float uFade;
/* what each colour of light loses in the glass: azure, sapphire, navy and violet, as in the logo */
vec3 dyeOn(float u){float a=smoothstep(.75,1.25,u)*smoothstep(2.6,1.9,u),v=smoothstep(3.3,3.8,u)*smoothstep(5.2,4.5,u),d=smoothstep(5.2,5.9,u)+smoothstep(.75,.2,u);return mix(mix(mix(vec3(3.1,1.35,.18),vec3(3.6,.72,.1),a),vec3(1.5,2.3,.3),v),vec3(3.2,1.9,.34),d);}
vec3 env(vec3 r,float sharp){vec3 low=mix(gHor.rgb,gWarm.rgb,.4)*mix(.5,1.25,smoothstep(-.7,.6,-r.z)),c=mix(low,sky(vec3(r.x,max(r.y,.01),r.z)),smoothstep(-.16,.05,r.y));
  vec3 s=normalize(vec3(gSun.x,gSun.y+.06,gSun.z));float d=max(dot(r,s),0.);c+=vec3(2.6,1.7,.85)*pow(d,60.)+vec3(22.,16.,9.)*(sharp/900.)*pow(d,sharp)+vec3(.5,.3,.14)*pow(d,7.);
  c+=vec3(1.3,1.4,1.6)*smoothstep(.1,.02,abs(r.y-.66+.12*r.x))*smoothstep(-.2,.3,r.z);c+=vec3(1.1,.7,.42)*smoothstep(.09,.0,abs(r.x-.86))*smoothstep(-.5,.1,r.z);return c;}
void main(){
  /* the curve worked out for every pixel: with the corners' values in between, the glass showed small ripples */
  float a=vU.y*6.2831853,cs=cos(a),sn=sin(a);vec3 tg,ax,nr;band(vU.x*6.2831853,tg,ax,nr);vec3 n=rot(normalize(ax*sign(cs)*pow(abs(cs),1.38)/.262+nr*sign(sn)*pow(abs(sn),1.2)/.05),uTurn),v=normalize(gEye.xyz-vP);if(dot(n,v)<0.)n=-n;float k=dot(n,v);vec3 r=reflect(-v,n),t=refract(-v,n,.66);float f=.055+.945*pow(1.-k,5.);
  vec2 q=vec2(dot(t,normalize(gRx.xyz)),dot(t,normalize(gRy.xyz)))*vec2(1./gFw.w,1.),s=gl_FragCoord.xy/uSize;vec3 bg=vec3(0.),all=vec3(0.);float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  /* red bends least and blue most, and what is behind blurs a little on the way */
  for(float i=0.;i<${small?7:13}.;i++){float x=(i+j)/${small?7:13}.;vec3 w=vec3(1.-x,1.-abs(2.*x-1.),x)+.15;bg+=w*safe(texture(uX,clamp(s+q*mix(.135,.215,x),.002,.998))).rgb;all+=w;}bg/=all;
  float mid=abs(sn),path=mix(.3,1.5,pow(1.-k,1.3))*(.35+.65*mid);vec3 dye=dyeOn(vU.x*6.2831853),body=bg*exp(-dye*path*1.25)*1.06+vec3(.0,.02,.15)*path*(1.-.4*dye.b);
  float run=fract(vU.x-gEye.w*.045);run=min(run,1.-run);float glow=exp(-run*run*2600.);body=mix(body,vec3(1.32,.6,.13),clamp(exp(-run*run*300.)*.42*mid+glow*mid*.8,0.,1.));
  float turn=length(fwidth(n));vec3 c=mix(body,env(r,clamp(.6/(turn*turn+1e-5),40.,900.)),clamp(f*1.25+.07,0.,1.));c+=vec3(1.,.93,.86)*smoothstep(.955,1.,abs(cs))*(.12+.5*pow(max(dot(n,normalize(vec3(gSun.x,.5,gSun.z))),0.),2.));o=safe(vec4(c*uFade,uFade));}`)
/* small tiles of sapphire glass rise out of the fog and lock into the loop, piece by piece. A few stay loose, as in the logo */
const LANES=10,ROWS=142,LOOSE=17,PIECE=make(SHARED+LOOP+`uniform vec4 uAt;uniform vec3 uGo;uniform vec2 uTurn;uniform float uFrom;out vec3 vN,vX,vY,vP,vC;out vec2 vU;flat out float vF;
void main(){float id=float(gl_InstanceID)+uFrom,n=float(${LANES*ROWS}),r1=h1(id+.5),r2=h1(id*1.7+3.),r3=h1(id*2.3+7.),t=gEye.w;vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;bool loose=id>=n;
  float u=(floor(id/${LANES}.)+.5)/${ROWS}.*2.*PI,v=(mod(id,${LANES}.)+.5)/${LANES}.*2.-1.;if(loose){u=.98+(r1-.5)*.5;v=0.;}
  vec3 tg,ax,nr,l=at(u);band(u,tg,ax,nr);vec2 size=vec2(distance(at(u+PI/${ROWS}.),at(u-PI/${ROWS}.))*.45,.0236);l+=ax*.262*v;
  /* they come one after the other, round the loop, and end where the loose ones float */
  float turn=fract((.98-u)/(2.*PI)),d=clamp((uGo.y*1.5-turn*.62-.3*r1)/.52,0.,1.);if(loose)d=clamp((uGo.y*1.5-.55-.3*r1)/.6,0.,1.);float e=1.-pow(1.-d,3.);
  if(loose){float i=id-n,k=i/${LOOSE}.;u=.98;l=at(u)+(i<.5?vec3(-.36,.24,.1):i<1.5?vec3(-.66,.45,.06):i<2.5?vec3(-.34,.5,.0):vec3(-.7,.44,.1)*(.35+.85*k+.2*(r2-.5))+vec3(.66,.42,.0)*(r3-.5)*.9*(.35+k))+vec3(0.,.02*sin(t*.7+id*2.),.03*sin(t*.5+id));size=vec2(i<.5?.082:i<1.5?.078:i<2.5?.056:mix(.04,.013,k));}
  vec3 H=vec3((r1-.5)*5.6-l.x*.2,-3.6-1.6*r2,(r3-.5)*2.6),B=H+vec3((r3-.5)*1.5,2.1+1.4*r1,.9),C=l-tg*(.9+.7*r2)+nr*(.5+.5*r3),p=H*pow(1.-e,3.)+B*3.*e*sq(1.-e)+C*3.*e*e*(1.-e)+l*e*e*e;
  float f=1.-d;p+=f*d*.5*vec3(sin(t*.6+r1*40.),sin(t*.5+r2*40.),sin(t*.7+r3*40.));
  if(loose){tg=vec3(.94,-.34,0.);ax=vec3(.34,.94,0.);nr=vec3(0.,0.,1.);}
  /* tumbling on the way, flat in the end */
  float a=f*(5.+9.*r1)+(loose?.22*sin(t*.4+id):0.)+step(.001,f)*t*.35*f,b=f*(4.+8.*r2)+(loose?.3*sin(t*.33+id*3.):0.);vec3 Y=ax*cos(a)+nr*sin(a),Z=nr*cos(a)-ax*sin(a),X=tg*cos(b)+Z*sin(b);Z=Z*cos(b)-tg*sin(b);
  size*=mix(1.5,1.,smoothstep(.75,1.,d))*smoothstep(0.,.12,d);
  vX=rot(X,uTurn);vY=rot(Y,uTurn);vN=rot(Z,uTurn);vP=uAt.xyz+(rot(p,uTurn)+(vX*q.x*size.x+vY*q.y*size.y))*uAt.w;vU=q;
  float az=smoothstep(.75,1.25,u)*smoothstep(2.6,1.9,u),vi=smoothstep(3.3,3.8,u)*smoothstep(5.2,4.5,u),na=smoothstep(5.2,5.9,u)+smoothstep(.75,.2,u);
  vC=mix(mix(mix(vec3(.02,.17,.72),vec3(.02,.42,.92),az),vec3(.2,.1,.5),vi),vec3(.012,.05,.36),na)*(.8+.4*r2);vF=uGo.z;if(loose){vC=mix(vec3(.01,.36,.86),vec3(.012,.1,.5),fract((id-n)*.62));vF=2.;}if(vF<=0.)d=0.;gl_Position=d>0.?gVP*vec4(vP,1.):vec4(2.,2.,2.,1.);}`,
SHARED+`in vec3 vN,vX,vY,vP,vC;in vec2 vU;flat in float vF;out vec4 o;
void main(){vec2 q=abs(vU)-.68;float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.32,w=fwidth(d),a=clamp(.5-d/w,0.,1.)*min(vF,1.);if(a<=.01)discard;
  /* a rounded edge that catches the light */
  float e=smoothstep(-.3,-.02,d);vec2 s=sign(vU)*step(q.yx,q.xy);vec3 v=normalize(gEye.xyz-vP),n=normalize(vN);if(dot(n,v)<0.)n=-n;n=normalize(n+(vX*s.x+vY*s.y)*e*.7);
  vec3 r=reflect(-v,n),L=normalize(vec3(gSun.x,gSun.y+.06,gSun.z));float f=.05+.95*pow(1.-max(dot(n,v),0.),5.),k=max(dot(r,L),0.);
  vec3 c=vC*(.62+.5*n.y+.45*max(dot(n,normalize(vec3(-.4,.7,.6))),0.))+vC*vec3(2.5,1.2,.6)*pow(max(dot(-v,L),0.),6.)*.7*step(vF,1.)+skyBase(vec3(r.x,abs(r.y),r.z))*f+vec3(9.,6.5,3.6)*pow(k,260.)+vec3(1.,.8,.6)*pow(k,14.)*.25;o=safe(vec4(c*a,a));}`)
const OVER=make(FULL,`in vec2 v;out vec4 o;uniform sampler2D uX,uB;void main(){vec2 u=v*.5+.5;vec4 c=texture(uX,u),b=texture(uB,u);o=safe(vec4(c.rgb*(1.-b.a)+b.rgb,c.a));}`)
function pieces(go,fade,at,tilt,from,many){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);set(use(PIECE),{uAt:at,uTurn:tilt,uGo:[0,go,fade],uFrom:from});gl.bindVertexArray(none);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,many)}
function drawPieces(cur,go,fade,at,tilt,glass){
  if(go<=0||fade<=0&&glass)return cur;fit(loopT,canvas.width,canvas.height);solid();gl.bindFramebuffer(gl.FRAMEBUFFER,msF);gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);pieces(go,fade,at,tilt,0,LANES*ROWS+(glass?0:LOOSE))
  toTarget(loopT);solid();gl.disable(gl.DEPTH_TEST);const out=cur===extraT?sceneT:extraT;into(out);set(use(OVER),{uX:cur.t,uB:loopT.t});full();return out}
/* drawn twice: the far side of the band first, then the near side, which bends what is behind it. The loose pieces come
   with the near side, so that the glass doesn't show bent copies of them */
function drawLoop(cur,fade,at,tilt,go){
  if(fade<=0)return cur;fit(loopT,canvas.width,canvas.height)
  for(const near of [false,true]){solid();gl.bindFramebuffer(gl.FRAMEBUFFER,msF);gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.clearDepth(near?1:0);gl.depthFunc(near?gl.LESS:gl.GREATER);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    set(use(GLASS),{uX:cur.t,uSize:[canvas.width,canvas.height],uAt:at,uTurn:tilt,uFade:fade});gl.bindVertexArray(loopV);gl.drawElements(gl.TRIANGLES,LR*LS*6,gl.UNSIGNED_SHORT,0);if(near)pieces(go,0,at,tilt,LANES*ROWS,LOOSE)
    toTarget(loopT);solid();gl.disable(gl.DEPTH_TEST);const out=cur===extraT?sceneT:extraT;into(out);set(use(OVER),{uX:cur.t,uB:loopT.t});full();cur=out}
  gl.clearDepth(1);return cur}
later=false

/* ---------- glow and the finished picture ---------- */
const DOWN=make(FULL,`in vec2 v;out vec4 o;uniform sampler2D uX;uniform vec2 uE;uniform float uCut;
vec3 s(vec2 q){vec3 c=clamp(texture(uX,v*.5+.5+q*uE).rgb,0.,12.);float l=max(c.r,max(c.g,c.b));return uCut>0.?c*smoothstep(uCut,uCut+.9,l):c;}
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
  {float k=clamp(((uShade.w>.5?-v.y:v.x)-uShade.z)/(uShade.y-uShade.z),0.,1.);k*=k*(3.-2.*k);c*=1.-max(uShade.x,0.)*k*vec3(1.14,1.,.74);c=mix(c,vec3(1.02,.95,.91),max(-uShade.x,0.)*k);}
  c=pow(tone(max(c,0.)),vec3(1./2.2));
  float l=dot(c,vec3(.3,.59,.11));c*=mix(1.,mix(l,smoothstep(0.,1.,l),.55)/max(l,.001),1.-uWhite);
  c+=(h(gl_FragCoord.xy+fract(uT)*61.)-.5)*.014*(1.-uWhite);
  /* the foot of the picture turns white first, so it has no edge where the white page begins */
  o=vec4(mix(c,vec3(1.),max(uWhite,uLow*(1.-smoothstep(.02,.4,u.y)))),1.);}`)

later=2 // needed first
/* lens blur: near and far things melt into soft discs. The picture carries one over each point's distance in its alpha:
   averaged at an edge, that still tells how much of the pixel belongs to the nearer thing */
const HALF=make(FULL,`in vec2 v;out vec4 o;uniform sampler2D uX;uniform vec2 uE;void main(){vec2 u=v*.5+.5;vec4 a=texture(uX,u+uE*vec2(.25,.25)),b=texture(uX,u+uE*vec2(-.25,.25)),c=texture(uX,u+uE*vec2(.25,-.25)),d=texture(uX,u+uE*vec2(-.25,-.25));
  float n=max(max(a.a,b.a),max(c.a,d.a));vec4 w=step(vec4(n*.92),vec4(a.a,b.a,c.a,d.a))+.001;o=vec4((clamp(a.rgb,0.,6.)*w.x+clamp(b.rgb,0.,6.)*w.y+clamp(c.rgb,0.,6.)*w.z+clamp(d.rgb,0.,6.)*w.w)/(w.x+w.y+w.z+w.w),n);}`)
const BLUR=make(FULL,`in vec2 v;out vec4 o;uniform sampler2D uX;uniform vec2 uE;uniform vec4 uF; // focus, strength, largest blur, step
float size(float i){return clamp(uF.y*abs(1.-uF.x*i),0.,uF.z);}
void main(){vec2 u=v*.5+.5;vec4 c=textureLod(uX,u,0.);float i0=c.a,s0=size(i0),tot=1.,near=0.;vec3 sum=clamp(c.rgb,0.,7.);
  float a=6.2831853*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),r=uF.w;
  for(int i=0;i<64;i++){if(r>=uF.z)break;a+=2.39996323;vec4 q=textureLod(uX,u+vec2(cos(a),sin(a))*uE*r,0.);float s=size(q.a);
    if(q.a<i0*.98)s=min(s,s0*2.);else if(q.a>i0*1.04)near=max(near,smoothstep(r-.7,r+.7,s)*min(1.,s*.3));
    sum+=mix(sum/tot,clamp(q.rgb,0.,7.),smoothstep(r-.7,r+.7,s));tot+=1.;r+=uF.w/r;}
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
 {pic:0,top:'#172e76',mid:'#5a6cbc',midK:3.6,hor:'#8c82b8',horK:14,warm:'#c98ea4',warmK:1,sunY:-.05,disc:0,sun:'#ff7a5a',glow:.25,cloud:1,haze:.0125,low:.5,town:.006,exp:1.12,bloom:.4,vig:.2,deep:'#050f3a'}
 ,{pic:.35,top:'#2a4590',mid:'#7888cc',midK:3.6,hor:'#b09ab8',horK:14,warm:'#e6a3a0',warmK:1,sunY:-.045,disc:0,sun:'#ff8a60',glow:.3,cloud:1,haze:.012,low:.35,town:.004,exp:1.12,bloom:.38,vig:.2,deep:'#08174a'}
 ,{pic:1,top:'#3d5caa',mid:'#98a2dc',midK:3.7,hor:'#e0b0ae',horK:14,warm:'#ffb7a0',warmK:1,sunY:-.035,disc:0,sun:'#ff9a66',glow:.4,cloud:1,haze:.015,low:.3,town:.002,exp:1.1,bloom:.4,vig:.18,deep:'#0b2058'}
 ,{pic:1.3,top:'#4766b4',mid:'#a2ace4',midK:3.7,hor:'#eabcb2',horK:14,warm:'#ffc2a0',warmK:1,sunY:-.02,disc:0,sun:'#ffa56a',glow:.6,cloud:1,haze:.017,low:.3,town:0,exp:1.06,bloom:.42,vig:.16,deep:'#0e2a6c'}
 ,{pic:1.75,top:'#5472bc',mid:'#b0b8ea',midK:3.7,hor:'#f4c8b2',horK:14,warm:'#ffcc9c',warmK:1.05,sunY:.0,disc:0,sun:'#ffae68',glow:1.2,cloud:1,haze:.03,low:.35,town:0,exp:.98,bloom:.44,vig:.22,deep:'#103072'}
 ,{pic:3,top:'#5f80ca',mid:'#bcc4f0',midK:3.7,hor:'#ffd4ba',horK:14,warm:'#ffd6a0',warmK:1.05,sunY:.012,disc:1,sun:'#ffb870',glow:1.6,cloud:1,haze:.02,low:.25,town:0,exp:.96,bloom:.44,vig:.08,deep:'#1a4390'}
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
let tagW=[],topsAt=[],end=0,quality=1,roof=1,lead=.36,rest0=0,leave=[],see=1,tight=0,shore=-.5,ends=[],beside=.4,side=500,map=[]
const words=[...chapters[0].querySelectorAll('h1,p:not(.hint),.actions')]
/* a height within the part of the screen that always shows, as a height in the whole picture */
const seen=y=>1-(1-y)*see
function size(){
  const r=canvas.getBoundingClientRect();W=r.width;H=r.height;A=W/H;dpr=Math.min(devicePixelRatio||1,small?2:1.75)*quality;sizeTargets()
  /* on phones the picture is as tall as the screen without the browser's bars; `see` is the part that always shows */
  see=A<1?Math.min(1,copies[1].offsetHeight/H):1;tight=W<600&&A<1?clamp((1.95-H*see/W)/.32,0,1.5):0;shore=A<1?W<600?-.58-.08*Math.min(1,tight):-.42:-.5
  /* how far down the screen each chapter's words reach; on a phone the picture takes what is left */
  ends=copies.map((c,i)=>{const e=i===5?c.firstElementChild:c.lastElementChild;return(e.offsetTop+e.offsetHeight)/(H*see)})
  /* the child with the balloon stands just to the right of the phone, not behind it */
  const at=phone.getBoundingClientRect();beside=A<1?W>820?clamp((at.left-r.left)/W*2-1-.3,-.6,.12):.12:clamp((at.right-r.left)/W*2-1+.2,.4,.94)
  const top=story.getBoundingClientRect().top+scrollY,cr=chapters[0].getBoundingClientRect().top,line=document.createRange(),rects=[]
  for(const w of words){line.selectNodeContents(w);for(const b of line.getClientRects())if(b.width>4)rects.push([b.left-r.left,b.top-cr,b.right-r.left,b.bottom-cr])}
  rest0=copies[0].getBoundingClientRect().top-cr
  side=0;for(const e of copies[4].querySelectorAll('h2,p')){line.selectNodeContents(e);line.setEndBefore(e.querySelector('.late'));for(const b of line.getClientRects())side=Math.max(side,b.right-r.left)}
  leave=copies.map((c,i)=>Math.max(64,c.querySelector('h1,h2').getBoundingClientRect().top-c.getBoundingClientRect().top+(i?0:rest0)-52))
  tagW=tags.map(t=>t.offsetWidth);topsAt=chapters.map(c=>c.getBoundingClientRect().top+scrollY-top);end=story.offsetHeight
  /* scroll position to place in the story: each chapter arrives at its number and starts to leave at a half */
  const v=innerHeight;map=[[0,0]];for(let i=1;i<topsAt.length;i++)map.push([topsAt[i]-v*.8,i-.5],[topsAt[i]-v*.08,i]);map.push([end-v*1.12,6.5],[end-v*.6,7])
  /* the ribbon of lights goes round the CN Tower, as large as it can be without touching the words or the edge of the screen;
     on a tall or squarish screen the tower stands where that leaves the most room. Its tip stays below any words it is behind */
  let best=0,keep;for(const l of A<1?[.14,.22,.3,.38,.46,.54,.62]:A<1.4?[.36,.28,.2,.12,.04]:[.36]){
    lead=l;let low=0,k=2.7,y=0;const tx=(1+l)/2*W+(A<1?-9:.075*W);for(const b of rects)if(b[2]>tx)low=Math.max(low,b[3]);roof=clamp(1-(low+20)/(H*see)*2-shore,.4,A<1?.86:1.15)
    const c=asCam((ways=path())(0));c.t/=see;c.sy=seen(c.sy)
    const fits=()=>{const o=project(c,[0,y,-3]),u=o[1]-project(c,[0,y+k,-3])[1],hit=(a,b,l,h)=>{const q=[o[0]+a*u,o[1]-h*u,o[0]+b*u,o[1]-l*u];return q[2]>W*.985-4||q[0]<W*.01||q[1]<74||rects.some(w=>q[0]<w[2]+14&&q[2]>w[0]&&q[1]<w[3]+10&&q[3]>w[1])};return y>k*1.03+.12&&!hit(-1.45,-.35,-1.07,.35)&&!hit(-.35,.05,-1,.72)&&!hit(.05,1.49,-.76,.9)&&u}
    find:for(k=A<1?2.7:2.1;k>.6;k-=.07)for(y=3.5;y>2.2;y-=.15){const u=fits();if(u){if(u>best){best=u;keep=[l,roof,ways,[0,y,-3,k]]}break find}}
    keep=keep||[l,roof,ways,[0,2.4,-3,1]]}
  [lead,roof,ways,flockAt]=keep;flockDim=clamp(best/70,.4,1)}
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
const LEAN=small?1.05:.98
function path(){
  const n=A<1,T=n?.36:.27,w=v=>v*(1+.12*tight),dist=n?29.4:27.3,t0=5.11/(dist*Math.min(roof,n?.86:1.15)),
    /* on a phone both the number and the CN Tower stay in the picture */
    across=t0/see*A,hx=n?Math.max(Math.min(.5,.86-1.5/(29.4*across)),-.96+4.3/(27.5*across)):lead,hy=shore,wide=n?1:clamp(1.6/A,.8,1.35)
  /* on a phone the number fills the width; on a wide screen it stands beside the words */
  const nd=n?.565/(.36*A/see):0
  /* the terrace with the 187 stands just to the right of the words, as large as fits */
  const west=.44+OFF,big=Math.min(H/.542,(W-44-side)/(west+.21)),mid=Math.min(side+28+west*big,W-16-.21*big)
  /* the number: in the middle of the room under the words, or lower, so that the tower's roof stays clear of them */
  const num=n?1-2*Math.max(ends[1]+(1-ends[1])*.47,Math.min(ends[1]+.022+.8/(nd+.11)/see,.885-.1945*A/see)):0,flow=-.24-Math.max(0,ends[2]-.44)*1.1,home=Math.max(0,ends[3]-.46)*1.2
  const K=n?[
   [0,-1.5,.42,26.4,0,0,t0,lead-1.5/(29.4*across),hy,26,0],[.22,-1.52,.418,26.1,0,0,t0,lerp(lead-1.5/(29.4*across),hx,.1),hy,25.7,0],[.5,-1.7,.4,24.6,0,0,t0,hx,hy,24,0],[1,-5.2,1.16,nd-1.1+.4,0,0,.36,0,num,nd+.4,13],[1.3,-5.2,1.16,nd-1.1,0,0,.36,0,num,nd,11],[1.5,-5.16,1.16,nd-1.4,0,0,.36,0,num,nd-.3,10],[1.75,-3.9,1.2,5.6,.16,0,.38,0,-.3,3,6],
   [2,-1.24,.41,11.03,.0,0,.42,0,flow,1.05,5],[2.5,-1.29,.42,13.0,0,0,.42,0,flow+.02,.85,6],[3,HOME.x-.26,.4,16.0,.1,0,.43,0,-.3-home*.4,2.5,6],[3.5,HOME.x+.04,.52,15.75,-.01,0,.43,0,-.22-home*.4,2.3,6],[4,HOME.x+OFF,ROOF+1.3*Math.sin(LEAN),HOME.z+1.3*Math.cos(LEAN),0,-LEAN,.42,0,-.34,1.3,9]
  ]:[
   [0,-1.6,.42,24.3,0,0,t0,hx,hy,24,0],[.5,-1.95,.4,22.3,0,0,t0,hx,hy,22,0],[1,-5.86,1.18,2.35*wide-1.1*(1-wide),.13,0,T,.4,-.02,3.5,15],[1.3,-5.42,1.17,1.62*wide-1.1*(1-wide),.06,0,T,.45,0,2.72,12],[1.5,-5.28,1.16,1.42*wide-1.1*(1-wide),.03,0,T,.46,0,2.52,11],[1.75,-4.1,1.22,5,.2,0,T,.36,.05,3,8],
   [2,-1.27,.37,10.86,.0,0,.27,.43,.1,.95,6],[2.5,-1.31,.4,13,0,0,.25,.28,.08,.8,6.5],[3,HOME.x-.5,.33,15.46*wide+13.7*(1-wide),.2,0,.27,.41,.25,1.9,5.5],[3.5,HOME.x-.12,.42,15.36*wide+13.7*(1-wide),.02,0,.27,.45,.32,1.9,5.5],[4,HOME.x+OFF,ROOF+1.26*Math.sin(LEAN),HOME.z+1.26*Math.cos(LEAN),0,-LEAN,H/(2.52*big),mid/W*2-1,.04,1.26,9]]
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
    const from=LEAN,far=Math.exp(lerp(Math.log((top.p[1]-ROOF)/Math.sin(from)),Math.log((n?.096:.08)*wide),k)),el=lerp(from,n?.15:.172,soft(k,0,.94)),az=.5*Math.sin(PI*Math.pow(k,.8))*(1-k)+lerp(.13,-.05,slow)*k+hand*.55*k*(1-rise)
    const piv=mixv([HOME.x+OFF,ROOF,HOME.z],[o.x,ROOF,o.z],soft(k,.1,.75)),e=Math.cos(el)*far
    c={p:[piv[0]-Math.sin(az)*e,piv[1]+Math.sin(el)*far,piv[2]+Math.cos(az)*e],yaw:az*.92,pitch:-lerp(from,0,soft(k,.12,1)),t:lerp(top.t,n?.34:.2+.04*flat,k),sx:lerp(lerp(top.sx,n?.12:.4,k),beside,soft(q,4.55,4.95)*k),sy:lerp(top.sy,H<480?-.2:n?-.34-.16*Math.min(1,tight)*soft(q,4.6,4.95):-.05-.09*flat,k),focus:far,blur:lerp(9,n?7:9,k)+7*soft(q,4.6,5)*(1-rise)}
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
let scene=0,time=0,born=0,flown=0,last=0,running=false,paused=false,barsUp=1
function draw(dt){
  const q=scene,n=A<1,sky=canvas.getBoundingClientRect()
  px+=(mx-px)*Math.min(1,dt*3);py+=(my-py)*Math.min(1,dt*3);yaw+=(spin-yaw)*Math.min(1,dt*7);if(!held)hand+=(0-hand)*Math.min(1,dt*2.2)
  const c=cam=camera(q),on=shot?1:clamp((born-.35)/2.8)
  /* the first seconds: the camera settles as the lights come on */
  if(q<.5&&!shot){const k=Math.exp(-born*1.15);c.p[2]+=k*5*(1-q*2);c.p[1]-=k*.27*(1-q*2)}
  const grow=soft(q,1.06,1.29),turn=soft(q,4.05,4.34)
  const air=hour(q<1.5?q*.1:q<3?lerp(.15,1,span(q,1.5,2)):q<3.5?lerp(1,1.4,span(q,3,3.5)):q<4.05?lerp(1.4,3,span(q,3.5,4.05)):q<5?lerp(3,4,span(q,4.05,4.36)):lerp(4,5,soft(q,5.36,5.86)));air.on=on*lerp(1,.45,soft(q,3.6,4.1))*(1-.75*soft(q,5.36,5.8))
  const seenSky=skyFor(air.pic,shot?1:dt*1.4),built=TOWN[0].here&&TOWN[1].here;air.cloud=shot?+seenSky:cloudIn=clamp(cloudIn+(seenSky?dt:-dt)*.9)
  townIn=shot?+built:Math.min(1,townIn+(built?dt*.9:0));town=ease(townIn)*(1-soft(q,.45,.72)+soft(q,5.3,5.4));dawnIn=soft(q,5.3,5.8)
  /* the lights keep their own clock; how far the page moved lately draws them out into streaks */
  if(!paused)flown+=dt;const ft=shot?time:flown-1.1;if(dt>0)wasAt+=(q-wasAt)*Math.min(1,dt*16);else if(!sham)wasAt=q;if(!flockIs||shot||ft<-.4)flockIs=flockAt;else if(dt>0)flockIs=flockIs.map((v,i)=>v+(flockAt[i]-v)*Math.min(1,dt*3));lampOn+=((over&&q<.6&&!shot?1:0)-lampOn)*Math.min(1,dt*4)
  const see_=(a,b,x,y)=>soft(q,a,b)*(1-soft(q,x,y))
  const store=soft(q,2.42,2.9),bar=soft(q,2.62,3.05),flat=1-soft(q,3.55,3.88),floor=soft(q,3.52,3.82),up=q>5.72?0:soft(q,3.72,4),dawn=soft(q,3.76,4.02),tile=soft(q,3.55,3.85)*(1-.8*dawn)*(1-.94*turn),fog=soft(q,5.4,5.7),late=n?.09:0,loop=soft(q,5.96+late,6.08+late),build=span(q,5.58+late*1.3,6+late)
  barsUp=q<3?1:flat;const lamps=store*(1-.72*dawn)*(1-.35*soft(q,3.5,3.75)),mist=.85*soft(q,4.1,4.36)*(1-soft(q,5.36,5.7))
  const far=q>1.55&&q<(n?4.2:4.12),near=far&&c.p[2]>ZF-.5,roofed=q>=3.52,crowdOn=up>0&&figuresReady>=KIND*2,close=turn>.35,inFog=fog>.995
  const tell=[grow,see_(1.5,1.74,3.6,3.9),q<1?q:2,0],right=q>3.65
  const things=mir=>{drawCity(tell,time,right)
    if(near&&!(roofed&&mir))drawRecords(n?lerp(1,.3,soft(q,2.38,2.62)):1,mir,1-.7*soft(q,3.5,3.68));if(store>0&&!inFog&&!(roofed&&(mir||close)))drawStore(lamps,bar,mir,flat)
    if(crowdOn)drawPeople(up,close,time,mist)}
  const glows=mir=>{if(roofed&&!mir&&!inFog)drawFloor(floor,crowdOn?up:0,close,dawn,lerp(1.35,3.4,turn),mist);light();if(roofed&&!mir)drawTiles(tile);drawLamps(time);drawFlock(ft,q,mir)
    if(store>0&&!inFog&&!(roofed&&mir)&&flat*(1-floor)>0)drawGlass(store*(1-floor),time,bar,flat,mir)}
  if(far)layRecords(time,c.p[2],near)
  /* what the water, or the wet roof, mirrors */
  if(!inFog){view(c,air,time,roofed?ROOF:0);into(mirT);solid();gl.clear(gl.DEPTH_BUFFER_BIT);things(true);solid();use(SKY);full();glows(true);gl.bindTexture(gl.TEXTURE_2D,mirT.t);gl.generateMipmap(gl.TEXTURE_2D)}
  /* the view itself */
  view(c,air,time);solid();gl.bindFramebuffer(gl.FRAMEBUFFER,msF);gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.DEPTH_BUFFER_BIT|gl.STENCIL_BUFFER_BIT);things(false);solid()
  if(!inFog){set(use(LAKE),{uMir:mirT.t,uW:waveT,uSea:[lerp(lerp(.027,.056,soft(q,.5,1.8)),.036,see_(2.45,2.85,3.6,3.9)),lerp(lerp(.0045,.008,soft(q,.5,1.8)),.011,see_(2.45,2.85,3.6,3.9)),lerp(.9,1.15,see_(2.45,2.85,3.6,3.9)),(1-soft(q,3.6,5.6))*(1-.6*see_(2.45,2.85,3.6,3.9))],uDeep:air.deep,uDawn:[HOME.z+HOME.d/2*(dawn*2.6-1.3)-3*(1-soft(q,3.6,3.86))+3*soft(q,3.96,4.1),soft(q,3.55,3.8),see_(2.45,2.85,3.6,3.9),lamps*(1-turn)],uHome:[HOME.x,HOME.z,HOME.w/2,HOME.d/2]});gl.bindVertexArray(none);gl.drawArrays(gl.TRIANGLES,0,6)}
  use(SKY);full();glows(false);toTarget(sceneT)
  let cur=lens(sceneT,c.focus,plain||!softReady()?0:c.blur);cur=drawFog(cur,fog,lerp(.35,1.02,soft(q,5.42,5.9)))
  if(build>0){const {r,u,f}=facing(c),k=8,X=((n?.02:.48)-c.sx)*c.t*A*k,Y=(seen(n?1-2*(ends[6]+(1-ends[6])*.4):.3)-c.sy)*c.t*k,R=(n?Math.min(.6*A,.72*(1-ends[6])*see):Math.min(.5,.25*A))*c.t*k
    const at=[...c.p.map((v,i)=>v+f[i]*k+r[i]*X+u[i]*Y),R],tilt=[Math.sin(time*.12)*.3+px*.28+yaw,-.18+Math.sin(time*.09)*.08+py*.14];cur=drawLoop(drawPieces(cur,build,1-soft(q,6.02+late,6.12+late),at,tilt,loop>0),loop,at,tilt,build)}
  /* on a phone the words of the third chapter come up over the bright rows: the foot of the picture dims while they pass */
  const foot=n?see_(2.42,2.55,2.8,2.94)+see_(4.52,4.62,4.84,4.97):0
  const shade=foot>0?[.58*foot,1,-.3,1]:q<5.5?(n?[lerp(.34,.58,see_(4.1,4.2,5.3,5.5))*soft(q,1.4,2)*(1-see_(2.3,2.42,2.94,3.06))*(1-soft(q,5.4,5.7)),lerp(-.9,-.34,see_(4.1,4.18,4.34,4.46)),lerp(.25,.05,see_(4.2,4.4,5.3,5.5)),1]:[lerp(.34+.08*soft(q,.6,1)+.2*see_(.95,1.1,1.5,1.8),.6,see_(4.08,4.2,5.3,5.5))*(1-soft(q,5.35,5.7)),-1,.35,0]):[n?0:-.3*soft(q,5.75,6),-1,.12,0]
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
    else{a=[HOME.x-HOME.w/2+(W<821?.014:-.034),HOME.y[k-7]+.012,HOME.z+HOME.d/2];o=see_(2.8+(k-7)*.05,2.88+(k-7)*.05,3.5,3.58)}
    if(o<=0){if(el.style.opacity!=='0')el.style.opacity='0';return}
    const s=k<4?tops[k]:project(c,a),m=tagW[k]/2+10;if(s[2]<.15)o=0;if(k<4){o*=soft(Math.min(s[0],W-s[0]),m*.6,m*1.3);s[1]-=k%2*lift}else if(k<7)s[0]=clamp(s[0],m,W-m);else if(W<821)s[0]=Math.max(s[0],14);el.style.opacity=o.toFixed(3);el.style.transform=`translate(${s[0].toFixed(1)}px,${s[1].toFixed(1)}px)`})
  /* words fade as they leave, so they never run under the menu */
  copies.forEach((e,k)=>{const y=(k?0:rest0)-e.getBoundingClientRect().top;e.style.opacity=(1-clamp(y/leave[k])).toFixed(3)})
  hint.style.opacity=(1-clamp(q*4)).toFixed(3)
  phone.classList.toggle('in',q>4.72&&q<5.46)
  phone.style.setProperty('--ry',(px*11-7).toFixed(2)+'deg');phone.style.setProperty('--rx',(-py*7+2).toFixed(2)+'deg')
  for(const [k,v] of [[1,grow],[4,turn]])chapters[k].style.setProperty('--late',ease(clamp((v-.25)/.45)).toFixed(3))
  const past=scrollY>story.offsetTop+end-90
  header.classList.toggle('solid',past);header.classList.toggle('day',past||q>5.64);if(!shot)edge(q)}
/* the strips a phone's browser paints above and below the page follow the sky */
const theme=$('meta[name=theme-color]'),EDGE=[[0,44,50,104],[.5,36,56,119],[1.3,44,50,92],[1.8,46,46,80],[2.2,36,45,87],[3.1,32,40,76],[3.6,57,64,108],[4,96,84,132],[4.4,54,54,84],[4.8,138,120,142],[5.2,90,82,106],[5.4,90,84,112],[5.55,133,126,160],[5.7,148,163,201],[6.12,152,170,206],[6.3,165,180,212],[6.5,199,209,227],[6.6,255,255,255]]
function edge(q){let i=0;while(i<EDGE.length-2&&q>EDGE[i+1][0])i++;const a=EDGE[i],b=EDGE[i+1],t=span(q,a[0],b[0]),c='rgb('+[1,2,3].map(k=>Math.min(255,Math.round(lerp(a[k],b[k],t)/6)*6))+')';if(theme.content!==c)theme.content=document.body.style.backgroundColor=story.style.backgroundColor=c}
let cloudIn=0,townIn=0,goal=0,was=innerWidth,open=false,beat=0,sham=false
function frame(now){
  if(!running)return
  requestAnimationFrame(frame)
  const took=(now-last)/1000||.016,dt=Math.min(.05,took);last=now
  if(!paused)time+=dt
  born+=dt;came.shift()?.();if(born>.05)prepare()
  /* until the shaders of the later scenes are ready, the picture waits at the tower while the words move on */
  const at=wanted(),w=open?at:Math.min(at,softReady()?1.5:.5);if(innerWidth===was)goal=at;scene+=(w-scene)*(1-Math.exp(-dt*(paused?30:5.5)));if(Math.abs(w-scene)<.0004)scene=w
  try{if(open&&!printed&&scene>.4)press();if(open&&ahead.length&&stage!==1&&born>3.5&&(film||born>9)&&Math.abs(at-scene)<.002&&now-beat>80){beat=now;rehearse()}draw(dt)}catch(e){quit();throw e}
  if(document.hasFocus())pace(took)}
/* The first time a shader draws takes longest. While the picture is at rest, the later scenes are drawn ahead of time into a corner
   of two by two pixels, with one new shader each time, so that nothing stutters when they are needed. It waits while pace() tries
   out fewer pixels (stage 1): each would upset the other, and the picture would stay less sharp for seconds */
const ahead=[0,2.2,3.2,3.7,4.2,5,5.75,6.15],DRAWS=['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']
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
function quit(){if(gone)return;run(false);gone=true;const at=chapters[Math.min(6,Math.floor(goal+.3))];document.documentElement.classList.remove('gl');story.classList.remove('live','here');story.style.backgroundColor='';pause.hidden=true;copies.forEach(c=>c.style.opacity='');header.classList.remove('day','solid');if(at!==chapters[0])at.scrollIntoView();dispatchEvent(new Event('scroll'))}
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
  scene=wanted();time=40;if(shot||scene>.2){born=9;cloudIn=townIn=1}if(!open&&!shot)scene=Math.min(scene,.5);draw(.016)
  /* a busy graphics chip can take seconds over the first picture, and its place would stay black: wait until it is really there */
  const drawn=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush()
  const show=()=>{if(gone)return;if(!shot&&gl.getSyncParameter(drawn,gl.SYNC_STATUS)!==gl.SIGNALED)return void(performance.now()-began>2e4?quit():setTimeout(show,16));gl.deleteSync(drawn);story.classList.add('here');watch()}
  show()}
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
window.skyAt=(q,t=40,o)=>{running=false;time=t;born=9;while(came.length)came.shift()();scene=q;hand=0;if(o){const k=camera;camera=x=>Object.assign(k(x),o);draw(0);camera=k}else draw(0);const e=gl.getError();return e?'gl error '+e:canvas}
window.skyInfo=()=>({ahead:ahead.length,quality,stage,plain,dpr,samples,scene,figures:figuresReady,due,size:[canvas.width,canvas.height],map})
}
}
