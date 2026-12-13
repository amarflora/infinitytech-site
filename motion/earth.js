;(()=>{
const film=$('.film'),sky=$('#space'),canvas=$('#earth'),ink=$('#routes'),c=ink.getContext('2d'),orbit=$('#orbit')
// Sample the same banked spline and camera as the glass sculpture.
function createSignal(surface) {
   function norm(v) { var l = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }

  /* ---------- The shape ----------
     The path of the band, as the control points of a closed smooth curve: x, y, and how far the strand
     sits in front (+) or behind (-) where the two cross. The two loops are close to the same size. */
  var CP = [[0.45, 0.04, 0.5], [0.0, -0.02, 1], [-0.47, -0.11, 0.5], [-0.79, -0.17, 0], [-0.99, -0.11, 0], [-1.06, 0.09, 0], [-1.01, 0.35, 0], [-0.83, 0.59, 0],
    [-0.51, 0.71, 0], [-0.21, 0.7, 0], [-0.03, 0.57, 0], [0.03, 0.35, -0.5], [0.0, 0.0, -1], [-0.04, -0.3, -0.5], [-0.07, -0.59, 0], [0.01, -0.83, 0],
    [0.21, -0.96, 0], [0.49, -0.91, 0], [0.77, -0.67, 0], [0.94, -0.37, 0], [0.97, -0.16, 0], [0.79, -0.02, 0]]
    .map(function (c, i) { var s = (i >= 2 && i <= 11) ? 1.07 : (i >= 13 || i === 0) ? 0.94 : 1; return [c[0] * s, c[1] * s, c[2]]; });
  var NC = CP.length, RT = 0.105, WIDE = 1.56, THIN = 0.64, SQ = 3.2, H = RT * 1.05, BANK = 0.74, CX = 0, CY = 0;   // band: half-width RT*WIDE, half-thickness RT*THIN, SQ how square its section is; how far it leans into each loop
  function at(s) {                                                                // point and direction at s (0..NC), uniform cubic B-spline
    var k = Math.floor(s), u = s - k, u2 = u * u, u3 = u2 * u;
    var b = [(1 - 3 * u + 3 * u2 - u3) / 6, (3 * u3 - 6 * u2 + 4) / 6, (-3 * u3 + 3 * u2 + 3 * u + 1) / 6, u3 / 6];
    var d = [(-3 + 6 * u - 3 * u2) / 6, (9 * u2 - 12 * u) / 6, (-9 * u2 + 6 * u + 3) / 6, (3 * u2) / 6];
    var p = [0, 0, 0], t = [0, 0, 0];
    for (var j = 0; j < 4; j++) {
      var c = CP[(k + j - 1 + NC * 4) % NC];
      p[0] += b[j] * c[0]; p[1] += b[j] * c[1]; p[2] += b[j] * c[2] * H;
      t[0] += d[j] * c[0]; t[1] += d[j] * c[1]; t[2] += d[j] * c[2] * H;
    }
    return { p: [p[0] - CX, p[1] - CY, p[2]], t: norm(t) };
  }
  function frame(s) {                                                             // the band's own directions at s: across it (W) and out of its face (F)
    var c = at(s), T = c.t, zt = T[2];
    var U = norm([-zt * T[0], -zt * T[1], 1 - zt * T[2]]), S = cross(T, U);
    var sn = Math.sin((s - 1) / NC * Math.PI * 2), b = BANK * sn / Math.sqrt(0.3 + 0.7 * sn * sn), cb = Math.cos(b), sb = Math.sin(b);    // leans one way round one loop, the other way round the other, flat where they cross
    return { p: c.p, T: T, W: [S[0] * cb + U[0] * sb, S[1] * cb + U[1] * sb, S[2] * cb + U[2] * sb], F: [-S[0] * sb + U[0] * cb, -S[1] * sb + U[1] * cb, -S[2] * sb + U[2] * cb] };
  }
  (function () {                                                                  // centre the figure on its own outline
    var x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (var s = 0; s < NC; s += 0.1) { var p = at(s).p; x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    CX = (x0 + x1) / 2; CY = (y0 + y1) / 2;
  })();

  var D2R = Math.PI / 180, TAN = 18 / 38, AZ = 55 * D2R, EL = 18 * D2R, ROLL = -32 * D2R;   // TAN: half the sensor over the lens, along the picture's longer side
  var CAMS = { wide: { dist: 4.55, sx: -0.205, sy: 0.02 }, upright: { dist: 3.25, sx: 0.04, sy: -0.06 } }, cam = CAMS.wide;
  var dir = [Math.sin(AZ) * Math.cos(EL), Math.sin(EL), Math.cos(AZ) * Math.cos(EL)];          // from the sculpture towards the camera, in its own axes (x right, y up, z to the front)
  var fw = [-dir[0], -dir[1], -dir[2]], r0 = norm(cross(fw, [0, 1, 0])), u0 = cross(r0, fw), cr = Math.cos(ROLL), sr = Math.sin(ROLL);
  var RX = [r0[0] * cr + u0[0] * sr, r0[1] * cr + u0[1] * sr, r0[2] * cr + u0[2] * sr], UY = [-r0[0] * sr + u0[0] * cr, -r0[1] * sr + u0[1] * cr, -r0[2] * sr + u0[2] * cr];
 const g=surface.getContext('webgl',{alpha:true,premultipliedAlpha:true,depth:false,antialias:false})
 if(!g)return null
 const program=g.createProgram()
 function shader(type,source){
  const s=g.createShader(type);g.shaderSource(s,source);g.compileShader(s)
  if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s))
  g.attachShader(program,s)
 }
 shader(g.VERTEX_SHADER,`precision highp float;
 attribute vec3 pos, info, device;
 uniform float phase;
 uniform vec4 view;
 uniform vec3 pose;
 varying vec3 col;
 void main(){
  float t=pose.z,seed=info.z;
  vec3 p=pos;
  float a=pose.x,b=pose.y;
  // Three streams converge, pass through the same narrow channel, then split.
  float u=info.x, band=mod(floor(seed*24.),3.)-1.;
  float lane=fract(seed*69.);
  float d=u*2.-1., bend=smoothstep(.06,.85,abs(d));
  float ripple=t*1.4+u*8.+band*2.;
  vec3 flow=vec3(2.0*d,
    band*bend*.62+.22*sin(5.*u+t*.48)+info.y*.105+sin(ripple)*.08,
    .56*cos(ripple)+.26*lane);
  flow.y+=.18*flow.x;
  float into=smoothstep(0.,1.,phase), product=smoothstep(1.,2.,phase);
  vec3 target=mix(flow,device*.84,product);
  target+=step(1.0,info.y)*.36*vec3(sin(seed*974.+t*.35),cos(seed*887.-t*.26),sin(seed*236.));
  p=mix(p,target,into);
  float scatter=sin(phase*3.14159);
  p+=.22*scatter*vec3(sin(seed*974.),cos(seed*887.),sin(seed*236.));
  p.xy+=vec2(.145,.055)*into;
  a-=.35*product;b+=.12*product;
  p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;
  p.yz=mat2(cos(b),sin(b),-sin(b),cos(b))*p.yz;
  float loose=step(1.0,info.y);
  float gather=pow(max(0.,1.-t*.65),3.);
  p.xy+=(gather*seed+loose*.038)*vec2(sin(t*.7+seed*238.),cos(t*.61+seed*442.));
  float z=4.55/(4.55-p.z);
  gl_Position=vec4((p.xy*z+vec2(-.145,-.055))*view.xy,0.,1.);
  float v=info.x*2.-t*.29+info.y*.04;
  float wave=pow(.5+.5*cos(6.283185*v),32.);
  float edge=pow(abs(info.y),5.);
  float shine=.5+.5*sin(t*1.35+info.x*25.+info.y*2.);
  vec3 base=mix(vec3(.065,.32,1.),vec3(.04,.85,1.),shine);
  base=mix(base,vec3(.53,.29,1.),smoothstep(.08,.85,-p.y));
  base=mix(base,vec3(.02,.98,.86),.5*into*(1.-product)*step(.1,band));
  col=mix(base,vec3(.78,.98,1.),wave*.85+edge*.14);
  col*=clamp(.85+.33*p.z,.36,1.1)*(.68+.32*seed+edge*.25+wave*.55);
  col*=mix(1.,.18+.44*seed*shine,loose);
  col*=1.-into*(1.-product)*smoothstep(.58,1.,abs(d));  gl_PointSize=max(1.,view.z*z*(1.65+.58*seed+.8*wave+.32*edge+loose*seed));
 }`)
 shader(g.FRAGMENT_SHADER,`precision mediump float;
 varying vec3 col;
 void main(){
  float d=length(gl_PointCoord-.5)*2.;
  float a=1.-smoothstep(.36,1.,d);
  gl_FragColor=vec4(col*a,a);
 }`)
 g.linkProgram(program)
 if(!g.getProgramParameter(program,g.LINK_STATUS))throw Error(g.getProgramInfoLog(program))
 g.useProgram(program)
 let seed=14
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 const data=[],dot=(v,p)=>v[0]*p[0]+v[1]*p[1]+v[2]*p[2]
 // Equal spacing along the spline prevents bunching around the bends.
 const arc=[0]
 let last=at(0).p
 for(let i=1;i<=2200;i++){
  const p=at(i/100).p
  arc.push(arc[i-1]+Math.hypot(...p.map((x,k)=>x-last[k])))
  last=p
 }
 function add(u,v,d,loose){
  let lo=0,hi=2200,l=u*arc[2200]
  while(hi-lo>1){let m=(lo+hi)>>1;if(arc[m]<l)lo=m;else hi=m}
  const f=frame((lo+(l-arc[lo])/(arc[hi]-arc[lo]))/100)
  let p=f.p.map((x,k)=>x+f.W[k]*v*.181+f.F[k]*d)
  if(loose)p=p.map(x=>x+(rand()-.5)*loose)
  data.push(dot(RX,p),dot(UY,p),dot(dir,p),u,loose?1.01:v,rand())
 }
 for(let i=0;i<520;i++){
  for(let j=0;j<25;j++)add((i+(j%2)*.48)/520,j/12-1,.042*Math.cos((j/12-1)*1.56),0)
  for(let j=0;j<6;j++)add(i/520,j<3?-.999:.999,-.02*(1+j%3),0)
 }
 for(let i=0;i<2600;i++)add(rand(),rand()*2-1,0,.12+2.8*rand()**3)
 g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array(data),g.STATIC_DRAW)
 for(const [i,name] of ['pos','info'].entries()){
  const n=g.getAttribLocation(program,name);g.enableVertexAttribArray(n);g.vertexAttribPointer(n,3,g.FLOAT,false,24,i*12)
 }
 // Extruded rounded chassis, camera island, speaker, gesture bar and app grid.
 const model=[]
 function rounded(i,w,h,r,ox,oy,z) {
   const q=i*4,k=Math.floor(q),angle=(k+(q-k))*Math.PI/2
   const cx=[1,-1,-1,1][k]*(w-r),cy=[1,1,-1,-1][k]*(h-r)
   const sx=[1,-1,-1,1][k],sy=[1,1,-1,-1][k]
   const v=(q-k)*3,ang=(k+Math.min(v,1))*Math.PI/2
   let x=cx+r*Math.cos(ang),y=cy+r*Math.sin(ang)
   if(v>1){if(k%2===0)x-=sx*(w-r)*(v-1);else y-=sy*(h-r)*(v-1)}
   model.push(x+ox,y+oy,z)
 }
 for(let i=0;i<data.length/6;i++){
   const u=rand()
   if(i<5700)rounded(u,.528,1.082,.147,0,0,rand()*.105-.052)
   else if(i<7800)rounded(u,.493,1.046,.116,0,0,.056)
   else if(i<8460)rounded(u,.15,.041,.04,0,.956,.061)
   else if(i<8800)model.push((u-.5)*.4,-.98,.062)
   else if(i<14400){
     const cell=i%20
     rounded(u,.078,.078,.037,(cell%4-1.5)*.23,.731-Math.floor(cell/4)*.25,.059)
   }else if(i<15700)rounded(u,.442,.122,.084,0,-.754,.06)
   else model.push(rand()*2.7-1.35,rand()*2.4-1.2,rand()-.5)
 }
 g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array(model),g.STATIC_DRAW)
 const dev=g.getAttribLocation(program,'device')
 g.enableVertexAttribArray(dev);g.vertexAttribPointer(dev,3,g.FLOAT,false,0,0)
 const phase=g.getUniformLocation(program,'phase')
 g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE)
 const view=g.getUniformLocation(program,'view'),pose=g.getUniformLocation(program,'pose')
 return (x,y,t,amount)=>{
  let w=surface.clientWidth,h=surface.clientHeight
  if(!w||!h)return
  const ratio=Math.min(devicePixelRatio||1,window.innerWidth<761?1.6:2,Math.sqrt(1700000/(w*h))),s=Math.min(w*.45,h*.385)
  if(surface.width!==Math.round(w*ratio)||surface.height!==Math.round(h*ratio)){
   surface.width=Math.round(w*ratio);surface.height=Math.round(h*ratio);g.viewport(0,0,surface.width,surface.height)
  }
  g.clear(g.COLOR_BUFFER_BIT)
  g.uniform1f(phase,amount)
  g.uniform4f(view,s*2/w,s*2/h,ratio*Math.max(.52,s/245),0)
  g.uniform3f(pose,x+.18*Math.sin(t*.56),y+.105*Math.sin(t*.74),t)
  g.drawArrays(g.POINTS,0,data.length/6)
 }
}

let signal,signalTime=paused?3:0
try{signal=createSignal($('#signal'))}catch(e){console.warn(e)}
surfaceFallback()
function surfaceFallback(){
 $('#signal').addEventListener('webglcontextlost',()=>{signal=null;film.classList.add('use-still')})
}
if(!signal)film.classList.add('use-still')
const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,powerPreference:'low-power'})
const pi=Math.PI,rad=pi/180,{sin,cos,sqrt,acos,abs}=Math
let w,h,r,X,Y,scale,small,active=false,ready=false,frame,samples=0,slow=0,limit=2200000,last=0,t=0,drag=null,rest=0
let yaw=-64*rad,pitch=25*rad,lon=yaw,lat=pitch,tilt=-.16,wind=0
const vs='attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'
const fs=`precision highp float;
uniform vec4 view;
uniform vec4 pose;
uniform sampler2D land,city,cloud;
const float PI=3.14159265359;
float hash(vec2 p){return fract(sin(dot(p,vec2(37.37,76.91)))*43758.54);}
vec2 coords(vec3 n){
 float a=pose.y;
 vec3 p=vec3(n.x,cos(a)*n.y+sin(a)*n.z,cos(a)*n.z-sin(a)*n.y);
 return vec2(.5+(atan(p.x,p.z)+pose.x)/(2.*PI),.5-asin(clamp(p.y,-1.,1.))/PI);
}
void main(){
 vec2 v=(gl_FragCoord.xy-view.xy)/view.z;
 float d=length(v);
 vec2 sun=vec2(-.72,.695);
 float light=clamp(dot(v/max(.001,d),sun),0.,1.);
 float gap=max(0.,d-1.);
 float flare=length(v-sun);
 vec3 col=vec3(.008,.021,.062)+vec3(.012,.039,.117)*exp(-gap*2.);
 if(d>1.){
   col+=vec3(.03,.24,.74)*exp(-gap*12.)*(.18+.82*light);
   col+=vec3(.09,.55,1.)*exp(-gap*87.)*(.26+light);
   col+=vec3(.18,.38,.88)*exp(-flare*3.8);
   vec2 sky=gl_FragCoord.xy/view.w;
   vec2 tile=floor(sky/16.);
   float val=hash(tile);
   vec2 pixel=mod(sky,16.)-2.-12.*vec2(hash(tile+13.),hash(tile+7.));
   if(val>.68)col+=vec3(.6,.79,1.)*exp(-dot(pixel,pixel)*1.52)*(.19+.87*pow(val,11.))*(.8+.2*sin(2500.*pose.w+val*180.));
   col+=vec3(.024,.047,.135)*exp(-abs(v.y-.27*v.x-.97)*5.)*(.4+.6*val);
 }else{
   float z=sqrt(max(0.,1.-d*d));
   float a=pose.z;
   vec3 n=vec3(cos(a)*v.x+sin(a)*v.y,-sin(a)*v.x+cos(a)*v.y,z);
   vec2 uv=coords(n);
   vec3 map=texture2D(land,uv).rgb;
   vec3 lights=texture2D(city,uv).rgb;
   float clouds=texture2D(cloud,uv+vec2(pose.w,0.)).r;
   float relief=length(map)*.58;
   float terrain=smoothstep(.012,.08,map.r-.38*map.b);
   float day=smoothstep(-.45,.78,dot(vec3(v,z),vec3(-.72,.7,-.49)));
   vec3 sea=vec3(.009,.043,.121)+vec3(.008,.135,.37)*day;
   col=sea+vec3(.055,.19,.34)*terrain*(.29+relief)*(day+.33);
   col+=vec3(.24,.49,.83)*clouds*(.145+.76*day);
   float electric=max(0.,lights.r-.046);
   col+=vec3(1.,.69,.33)*electric*2.05*(1.-day*.6);
   col+=vec3(.057,.28,.75)*pow(1.-z,2.)*(.32+light);
   col+=vec3(.24,.72,1.)*pow(1.-z,5.)*(.35+light);
   col+=vec3(.42,.72,1.)*exp(-flare*5.);
 }
 col+=vec3(.48,.73,1.)*exp(-flare*18.)+vec3(1.,.88,.67)*exp(-flare*55.)*1.7;
 col+=vec3(.24,.55,1.)*exp(-abs(v.y-sun.y)*370.-abs(v.x-sun.x)*4.);
 gl_FragColor=vec4(col,1.);
}`
let program,view,pose
function compile(type,source){
 const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader)
 if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
 return shader
}
async function setup(){
 if(!gl)throw Error('WebGL unavailable')
 program=gl.createProgram()
 gl.attachShader(program,compile(gl.VERTEX_SHADER,vs));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,fs))
 gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program)
 const pos=gl.getAttribLocation(program,'a')
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
 gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0)
 view=gl.getUniformLocation(program,'view');pose=gl.getUniformLocation(program,'pose')
 await Promise.all(['motion/daymap.webp','motion/nightmap.webp','motion/clouds.webp'].map(async(src,i)=>{
  let img=new Image();img.src=src;await img.decode()
  gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,img)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  gl.generateMipmap(gl.TEXTURE_2D);gl.uniform1i(gl.getUniformLocation(program,['land','city','cloud'][i]),i)
 }))
 ready=true;resize();film.classList.add('ready');wake()
}
function resize(){
 w=sky.clientWidth;h=sky.clientHeight;if(!w||!h)return
 small=w<=760
 r=small?Math.min(w*.438,h*.386):Math.min(w*.326,h*.442)
 X=small?w*.5:w*.794;Y=small?h*.554:h*.54
 scale=Math.min(devicePixelRatio||1,1.75,sqrt(limit/(w*h)))
 for(const el of [canvas,ink]){el.width=Math.round(w*scale);el.height=Math.round(h*scale)}
 if(ready)gl.viewport(0,0,canvas.width,canvas.height)
 c.setTransform(scale,0,0,scale,0,0)
 wake()
}
const cities=[[-79.38,43.65],[-9.14,38.72],[-123,49],[-118.24,34],[-99,19],[-74,40.7],[-80,25.7],[-46,-23.5],[-58,-34],[-.12,51.5],[2.35,48.86],[13.4,52.5],[31,30],[-21.9,64],[-17,14],[55,25],[77,28],[103,1],[139,35],[151,-34],[-157,21],[-87,42],[-74,4],[18,-33],[37,55],[116,40],[29,41],[114,22],[-122.4,37.7],[-95,30]].map(([a,b])=>[sin(a*rad)*cos(b*rad),sin(b*rad),cos(a*rad)*cos(b*rad)])
const pairs=[[0,1],[0,2],[0,3],[0,6],[0,9],[0,7],[0,13],[0,14],[1,10],[1,7],[1,12],[1,15],[2,18],[3,4],[3,20],[3,5],[4,6],[4,22],[5,9],[5,7],[5,11],[6,14],[7,8],[7,23],[8,22],[9,13],[9,16],[9,11],[10,12],[11,24],[12,15],[12,23],[14,23],[15,17],[16,18],[17,19],[17,27],[18,19],[18,25],[19,20],[21,29],[22,7],[24,25],[25,27],[28,2],[28,21],[29,6],[10,26],[23,15]]
const arcs=pairs.map(([a,b],i)=>{
 const A=cities[a],B=cities[b],angle=acos(A.reduce((sum,n,j)=>sum+n*B[j],0))
 return Array.from({length:81},(_,k)=>{
  let f=k/80,elev=i===0?.235:Math.min(.265,angle*.159)
  let s=(1+sin(pi*f)*elev)/sin(angle)
  return A.map((n,j)=>(sin(angle*(1-f))*n+sin(angle*f)*B[j])*s)
 })
})
function point([x,y,z]){
 const xx=x*cy-z*sy,zz=x*sy+z*cy,yy=y*cp-zz*sp,depth=y*sp+zz*cp
 if(depth<0&&xx*xx+yy*yy<1)return null
 return [X+r*(xx*ct-yy*st),Y-r*(xx*st+yy*ct),depth]
}
let cy,sy,cp,sp,ct,st
const glows=['64,192,255','255,170,70','204,243,255'].map(rgb=>{
 const s=document.createElement('canvas');s.width=s.height=64;const g=s.getContext('2d'),b=g.createRadialGradient(32,32,0,32,32,32)
 for(const [k,v] of [[0,1],[.13,.82],[.36,.29],[1,0]])b.addColorStop(k,'rgba('+rgb+','+v+')')
 g.fillStyle=b;g.fillRect(0,0,64,64);return s
})
function glow(x,y,size,i=0){c.drawImage(glows[i],x-size,y-size,2*size,2*size)}
function line(points,start,end,color,width){
 c.beginPath();let connected=false
 for(let k=start;k<=end;k++){
  const p=points[k]
  if(!p){connected=false;continue}
  if(connected)c.lineTo(p[0],p[1]);else c.moveTo(p[0],p[1])
  connected=true
 }
 c.strokeStyle=color;c.lineWidth=width;c.stroke()
}
const jet=new Path2D('M-16 -2L-20 -8H-16L-10 -3L-4 -3L-11 -19H-6L6 -3Q20 -4 20 0Q20 4 6 3L-6 19H-11L-4 3L-10 3L-16 8H-20L-16 2Z')
function draw(){
 if(!ready||!w||!h)return
 gl.uniform4f(view,X*scale,(h-Y)*scale,r*scale,scale)
 gl.uniform4f(pose,yaw,pitch,tilt,(t*.0008)%1)
 gl.drawArrays(gl.TRIANGLES,0,3)
 c.clearRect(0,0,w,h);c.globalCompositeOperation='lighter'
 cy=cos(yaw);sy=sin(yaw);cp=cos(pitch);sp=sin(pitch);ct=cos(tilt);st=sin(tilt)
 for(let i=0;i<arcs.length;i++){
  const pts=arcs[i].map(point),focus=i===0
  if(!pts[0]&&!pts[80])continue
  line(pts,0,80,focus?'#ffbe78':'rgba(93,191,255,.48)',focus?1.7:.78)
  const progress=((t/(focus?9:3.5+i%5)+i*.388+0.24)%1)*80
  const k=Math.floor(progress),p=pts[k],q=pts[k+1]
  if(!p||!q)continue
  let a=p[0]+(q[0]-p[0])*(progress-k),b=p[1]+(q[1]-p[1])*(progress-k)
  line(pts,Math.max(k-10,0),k,focus?'#ffc280':'#77d7ff',focus?2:1.22)
  glow(a,b,focus?18:6,focus?1:0);glow(a,b,focus?6:2.6,2)
  if(focus && progress>2 && progress<78){
   c.save();c.translate(a,b);c.rotate(Math.atan2(q[1]-p[1],q[0]-p[0]))
   const sc=small?.345:.5
   c.scale(sc,sc);c.fillStyle='#fff7e7';c.fill(jet);c.restore()
  }
 }
 cities.forEach((v,i)=>{
  const p=point(v);if(!p||p[2]<.07)return
  const [x,y]=p
  glow(x,y,i<2?16:6,i<2?1:0);glow(x,y,i<2?6:3,2)
  if(i<2){
   const f=(t*.6+i*.45)%1
   c.beginPath();c.arc(x,y,6+f*20,0,pi*2);c.strokeStyle='rgba(255,198,132,'+(1-f)+')';c.lineWidth=1.2;c.stroke()
  }
 })
 c.globalCompositeOperation='source-over'
 const mark=point(cities[chapter===2?1:0])
 if(mark&&mark[2]>.26){
  const label=chapter===2?'LISBON':'TORONTO'
  c.font='600 11px Inter, sans-serif';c.letterSpacing='1.3px';c.textAlign='center'
  const x=Math.min(w-47,Math.max(47,mark[0])),y=mark[1]-39
  c.fillStyle='#04132cd9';c.beginPath();c.roundRect(x-42,y-14,84,26,13);c.fill();c.strokeStyle='#c2dfff80';c.stroke()
  c.fillStyle='white';c.fillText(label,x,y+3)
 }
}
let loading=false,progress=0
function focus(){
 if(mapOpen&&!loading){loading=true;setup().catch(e=>{console.warn(e.message);fallback()})}

 film.classList.toggle('tech',!mapOpen)
 orbit.setAttribute('aria-label',mapOpen?'Interactive Earth. Drag or use arrow keys to rotate.':'Interactive 3D particles. Drag or use arrow keys to rotate. Press Home to reset.')
 $('#center').setAttribute('aria-label',mapOpen?'Recenter Earth':'Reset view')
 if(!mapOpen){yaw=lon=-64*rad;pitch=lat=25*rad}

 if(mapOpen){lon=-39*rad;lat=32*rad}
 lon+=Math.round((yaw-lon)/(pi*2))*pi*2
 wind=0;rest=t+1
 if(paused){yaw=lon;pitch=lat}
 wake()
}
function wake(){if(!frame&&active&&!document.hidden)frame=requestAnimationFrame(tick)}
function tick(now){
 frame=0;if(!active||document.hidden||theater.open)return
 const gap=now-last,dt=Math.min(.08,gap/1000||.016);last=now
 if(ready&&!paused&&gap<150&&gap>0&&limit>690000){
  slow+=gap>35?1:0
  if(++samples===75){
   if(slow>42){limit=Math.max(660000,limit*.58);resize()}
   samples=slow=0
  }
 }
 if(!paused&&!drag){
  t+=dt;elapsed+=ready?dt:Math.min(.2,gap/1000)
  if(!mapOpen)signalTime+=dt
  if(mapOpen&&t>rest)lon+=dt*.021
  lon+=wind*dt;wind*=Math.exp(-dt*3.65)
  yaw+=(lon-yaw)*(1-Math.exp(-dt*2.35))
  pitch+=(lat-pitch)*(1-Math.exp(-dt*2.35))
  tilt=-.16+.036*sin(t*.4)
 }

 if(!mapOpen){
  const delta=chapter-progress
  progress=paused||Math.abs(delta)<.001?chapter:progress+Math.sign(delta)*Math.min(Math.abs(delta),dt*1.25)
  if(signal)signal(yaw+64*rad,pitch-25*rad,signalTime,progress)
  if(!paused&&signal)wake()
  return
 }
 const x0=X,y0=Y,r0=r,yaw0=yaw
 if(!paused&&!drag&&ready&&t<2.85){
  const rise=(1-t/2.85)**3
  X+=r*rise*.22;Y+=r*rise*.21;r*=1+.38*rise;yaw-=rise*.49
 }
 draw()
 X=x0;Y=y0;r=r0;yaw=yaw0
 if(!paused&&ready)wake()
}
function stopDrag(){if(drag&&performance.now()-drag.time>120)wind=0;drag=null;orbit.classList.remove('turning')}
orbit.onpointerdown=e=>{
 if(e.button!==0)return
 drag={x:e.clientX,y:e.clientY,time:e.timeStamp};orbit.setPointerCapture(e.pointerId);orbit.classList.add('turning');wind=0
}
orbit.onpointermove=e=>{
 if(!drag)return
 let dx=(e.clientX-drag.x)/r,dy=(e.clientY-drag.y)/r
 lon=yaw=yaw-dx;lat=pitch=Math.max(-1.25,Math.min(1.25,pitch+dy))
 wind=Math.max(-2.4,Math.min(2.4,-dx*1000/Math.max(8,e.timeStamp-drag.time)))
 drag={x:e.clientX,y:e.clientY,time:e.timeStamp};rest=t+4;wake()
}
orbit.onpointercancel=orbit.onlostpointercapture=orbit.onpointerup=stopDrag
orbit.ondblclick=$('#center').onclick=focus
orbit.onkeydown=e=>{
 if(e.key==='Home'||e.key==='Escape'){e.preventDefault();focus();return}
 if(!e.key.startsWith('Arrow'))return
 e.preventDefault()
 lon=yaw+=e.key==='ArrowRight'?.16:e.key==='ArrowLeft'?-.16:0
 lat=pitch=Math.max(-1.25,Math.min(1.25,pitch+(e.key==='ArrowUp'?.12:e.key==='ArrowDown'?-.12:0)))
 wake()
}
document.addEventListener('focusEarth',focus)
document.addEventListener('wakeEarth',wake)
document.addEventListener('visibilitychange',wake)
new IntersectionObserver(([e])=>{active=e.isIntersecting;last=performance.now();wake()}).observe(film)
new ResizeObserver(resize).observe(sky)
function fallback(){film.classList.add('still');ready=false;wake()}
canvas.addEventListener('webglcontextlost',fallback)
focus()
})()
