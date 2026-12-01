#!/usr/bin/env python3
"""Builds hero3d.js: the home page hero's sculpture drawn live, in real 3D, by the visitor's browser.

    python3 blender/hero_build.py [out.js] [k=v ...] [--from sculpture.js]        (from the site's folder; writes hero3d.js)

It takes the shape and the mesh straight out of the site's sculpture.js (so the hero is the same object as the "One
continuous loop" sculpture, by construction) and adds:

  - the Blender scene's camera (infinity_hero.py, beside this file), so the live picture lies exactly over the Blender still;
  - the glass as optics: each ray is bent into the glass at the near surface, crosses it (tinted by the surface, and
    losing light by how far it travels), is bent out again at the far surface, and ends on the studio: the Blender
    scene's own soft sheets of light, each a rectangle at its real place in the room. Light scattered inside the glass
    makes the body glow, more where the glass is thicker. Where one strand passes behind another, the far one is seen
    bent through the near one. The colours go to the screen through the same view transform as the still (AgX);
  - the motion: a slow idle sway plus a turn that follows the pointer. One loop, one clock, one transform.

k=v changes a number in GLASS below (for look-dev). --from takes the shape from another script.
"""
import sys, re, os, math

SITE = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')) + os.sep        # this file lives in the site's blender/ folder
argv = sys.argv[1:]
src = SITE + 'sculpture.js'
if '--from' in argv: i = argv.index('--from'); src = argv[i + 1]; del argv[i:i + 2]
kv = [a for a in argv if '=' in a]; pos = [a for a in argv if '=' not in a]
out = pos[0] if pos else SITE + 'hero3d.js'
s = open(src).read()

def cut(a, b):
    i = s.index(a); j = s.index(b, i)
    return s[i:j]

helpers = '\n'.join(re.search(r'^  function %s\(.*$' % n, s, re.M).group(0) for n in ('norm', 'cross'))
shape = cut('  /* ---------- The shape ----------', '  var NODES = ')
build = cut('  function build(SUB, NR) {', '  /* ---------- The studio')

# ---------------------------------------------------------------- the glass and the studio (the Blender scene's, version b)
GLASS = dict(
    # the glass itself: the Blender scene's version a (the one the owner chose)
    ior=1.52,                   # how strongly the glass bends light
    tr=0.02, tg=0.09, tb=0.8,   # the colour the surface gives light each time it is crossed (Blender: the glass's base colour)
    ar=0.012, ag=0.07, ab=0.5, density=1.0,   # absorption inside: what is left of each colour after one unit of glass, and how dense it is
    scatter=2.2, sc=0.6, wrap=1.5,            # light scattered inside the glass (what makes it glow rather than only pass light): how much, how fast it builds with depth, how far round it wraps
    # the studio
    front=1.0, back=0.0,        # the sheets in front (reflections) and sheets behind the sculpture (none in this version)
    amb=1.5,                    # the dark of the room, seen through the glass where no sheet is
    refl=3.4,                   # reflections on the near surface (the glass and its clear coat together)
    inner=0.8,                  # the same sheets met again on the inside of the far wall
    travel=0.0,                 # the soft light that travels round the loop (0 = none)
    # the estimate of the path inside
    maxlen=1.1,                 # the longest path through the glass that is believed (the estimate fails at grazing angles)
    side=1.0, sidelen=0.8,      # a ray that reaches the side of the band instead of its far face is thrown back across it (side: 0 off, 1 on), crossing this much more glass
    tirlen=0.6,                 # light thrown back inside at the far wall crosses the glass again: about this much more of it
    # the view transform (AgX, as the Blender still's)
    expo=0.55,                  # exposure: Blender's light values into the tone curve
    contrast=1.15, pivot=0.606, # contrast about middle grey (Blender's "look")
    br=0.03, bg=0.13,           # how much of a very bright blue runs over into red and green (what turns it lighter instead of harsher)
)
for a in kv:
    k, v = a.split('=', 1); assert k in GLASS, k; GLASS[k] = float(v)
ABS = (GLASS['ar'], GLASS['ag'], GLASS['ab']); TINT = tuple(GLASS[k] ** 2 for k in ('tr', 'tg', 'tb'))   # the surface is crossed twice: in and out
AMB = (0.010, 0.030, 0.125)                                 # the room as the glass sees it (the Blender world, at its strength of 2.5)

def nrm(v): l = math.sqrt(sum(x * x for x in v)); return [x / l for x in v]
def crs(a, b): return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
def dot(a, b): return sum(x * y for x, y in zip(a, b))
AZ, EL, DIST, ROLL = math.radians(55), math.radians(18), 4.55, math.radians(-32)
C = [DIST * math.sin(AZ) * math.cos(EL), DIST * math.sin(EL), DIST * math.cos(AZ) * math.cos(EL)]      # the camera, in the sculpture's own axes (x right, y up, z to the front)
fwd = nrm([-c for c in C]); r0 = nrm(crs(fwd, [0, 1, 0])); u0 = crs(r0, fwd)
RX = [r0[i] * math.cos(ROLL) + u0[i] * math.sin(ROLL) for i in range(3)]; UY = [-r0[i] * math.sin(ROLL) + u0[i] * math.cos(ROLL) for i in range(3)]; BZ = [-x for x in fwd]
def view(v): return [dot(RX, v), dot(UY, v), dot(BZ, v)]
def fl(x): return '%.5f' % x
def v3(v): return 'vec3(%s,%s,%s)' % tuple(fl(x) for x in v)
def mesh_axes(p): return [p[0], p[2], -p[1]]                 # Blender's axes (z up) to the sculpture's (y up)

def sheet_glsl(loc, size, col, strength, soft):
    """One of the Blender scene's soft sheets as a line of shader: a rectangle in the room (where it is from the camera, which
    way it faces, how big, how it fades), met by a ray from a point of the glass. Not a patch of sky: the sculpture is big
    beside its lights, so what one end of it sees through itself is not what the other end sees."""
    m = mesh_axes(loc); f = nrm([-x for x in m]); up = [0, 1, 0] if abs(f[1]) < 0.95 else [0, 0, -1]
    r = nrm(crs(f, up)); u = crs(r, f); c = view(m); c[2] -= DIST
    return 'c+=%s*sheet(o,d,%s,%s,%s,%s,vec2(%s,%s),%s);' % (v3([x * strength for x in col]), v3(c), v3(view(f)), v3(view(r)), v3(view(u)), fl(size[0] / 2), fl(size[1] / 2), fl(soft)), nrm(view(m))

FRONT = [((-1.5, -2.6, 4.6), (7.5, 5.5), (0.62, 0.80, 1.0), 3.6, 1.4), ((2.4, -2.8, 3.0), (6.5, 1.3), (0.88, 0.94, 1.0), 31.0, 2.6), ((-3.6, -1.8, 0.6), (1.3, 5.5), (0.78, 0.88, 1.0), 22.0, 2.6),
         ((-3.2, 3.0, 1.6), (1.8, 4.2), (0.26, 0.50, 1.0), 30.0, 2.0), ((3.4, 2.6, -1.2), (1.8, 4.2), (0.18, 0.42, 1.0), 25.0, 2.0), ((0.2, -0.8, -3.4), (6.5, 4.5), (0.05, 0.2, 1.0), 7.6, 1.2)]
cam_w = [math.sin(AZ) * math.cos(EL), -math.cos(AZ) * math.cos(EL), math.sin(EL)]                      # Blender's axes: from the sculpture towards the camera
side = nrm(crs(cam_w, [0, 0, 1])); upv = nrm(crs(side, cam_w))
BK = 1.0                                                                                               # the Blender scene's --back for this glass
BACK = [((0.0, 0.25), (6.0, 4.6), 5.5 * BK, (0.42, 0.62, 1.0)), ((0.9, -1.5), (4.2, 2.0), 9.0 * BK, (0.55, 0.74, 1.0)), ((-1.8, 1.7), (2.6, 2.2), 6.0 * BK, (0.34, 0.56, 1.0))]
front_glsl = ''; glow_glsl = ''; UNDER = None
for loc, size, col, st, soft in FRONT:
    g, dv = sheet_glsl(loc, size, col, st * GLASS['front'], soft); front_glsl += g
    UNDER = dv
    d2 = dot(loc, loc); glow_glsl += 'e+=%s*pow(max(dot(N,%s)*0.5+0.5,0.0),%s);' % (v3([c * st * size[0] * size[1] / d2 * 0.05 for c in col]), v3(dv), fl(GLASS['wrap']))
back_glsl = ''
for off, size, st, col in BACK:
    loc = [-cam_w[i] * 5.0 + side[i] * off[0] + upv[i] * off[1] for i in range(3)]
    if GLASS['back'] > 0: back_glsl += sheet_glsl(loc, size, col, st * GLASS['back'], 1.6)[0]      # none in the site's glass (version a): nothing is spent on them

P = dict((k, fl(v)) for k, v in GLASS.items()); P.update(m00=fl(1 - 0.0784336 - GLASS['br']), m11=fl(1 - 0.0423282 - GLASS['bg']))
P.update(front=front_glsl, back=back_glsl, glow=glow_glsl, UNDER=v3(UNDER), SIGMA=v3([GLASS['density'] * (1 - a) for a in ABS]), TINT=v3(TINT), AMB=v3([a * GLASS['amb'] for a in AMB]),
         ZN=fl(DIST - 1.9), ZS=fl(3.8), F0=fl(((GLASS['ior'] - 1) / (GLASS['ior'] + 1)) ** 2))
VERT = ("attribute vec3 aPos;attribute vec3 aNor;attribute vec3 aDat;uniform mat4 uVP;uniform mat3 uRot;uniform vec3 uOff;"
        "varying vec3 vPos;varying vec3 vNor;varying vec3 vDat;"
        "void main(){vec3 p=uRot*aPos+uOff;vPos=p;vNor=uRot*aNor;vDat=aDat;gl_Position=uVP*vec4(p,1.0);}")
# the far surface of a strand: which way it faces and how far away it is, kept for the near surface to use
BACKF = ("precision highp float;varying vec3 vPos;varying vec3 vNor;varying vec3 vDat;"
         "void main(){vec3 N=normalize(vNor);float d=clamp((-vPos.z-%(ZN)s)/%(ZS)s,0.0,0.9999)*255.0;gl_FragColor=vec4(N.xy*0.5+0.5,floor(d)/255.0,fract(d));}") % P
FRONTF = ("precision highp float;uniform float uTime;uniform float uLife;uniform vec2 uAct;uniform vec2 uRes;uniform float uBehind;uniform float uLin;uniform vec4 uWin;uniform mat4 uVP;uniform sampler2D tBack;uniform sampler2D tScene;"
 "varying vec3 vPos;varying vec3 vNor;varying vec3 vDat;"
 "const vec3 SIGMA=%(SIGMA)s;const vec3 TINT=%(TINT)s;"
 "float sheet(vec3 o,vec3 d,vec3 c,vec3 n,vec3 ax,vec3 ay,vec2 h,float pw){float dn=dot(d,n);dn=abs(dn)<0.0001?0.0001:dn;float t=dot(c-o,n)/dn;vec3 q=o+d*t-c;vec2 p=vec2(dot(q,ax),dot(q,ay))/h;return pow(max(1.0-length(p),0.0),pw)*step(0.0,t);}"
 "vec3 envR(vec3 o,vec3 d){vec3 c=%(AMB)s;%(front)sreturn c;}"                                                                  # what a reflection sees: the dark room and the sheets in front
 "vec3 envT(vec3 o,vec3 d){vec3 c=envR(o,d);%(back)sreturn c;}"                                                                   # what a ray through the glass ends on: those, and the sheets behind
  # the view transform: AgX (as the Blender still's), so a very bright blue runs towards a lighter blue instead of staying electric
 "vec3 tone(vec3 x){x=mat3(%(m00)s,0.0423282,0.0423757,0.0784336,%(m11)s,0.0784336,%(br)s,%(bg)s,0.879143)*x;"
 "x=clamp((log2(max(x,vec3(1e-10)))+12.47393)/16.5,0.0,1.0);x=clamp((x-%(pivot)s)*%(contrast)s+%(pivot)s,0.0,1.0);vec3 x2=x*x;vec3 x4=x2*x2;"
 "x=15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+0.4298*x2+0.1191*x-0.00232;"
 "x=mat3(1.19687900512017,-0.0528968517574562,-0.0529716355144438,-0.0980208811401368,1.15190312990417,-0.0980434501171241,-0.0990297440797205,-0.0989611768448433,1.15107367264116)*x;return clamp(x,0.0,1.0);}"
 "void main(){vec3 N=normalize(vNor);vec3 I=normalize(vPos);float ndv=max(dot(N,-I),0.0);vec2 uv=gl_FragCoord.xy/uRes;"
 "vec4 b0=texture2D(tBack,uv);float has0=step(b0.b+b0.a,1.99);float tz=mix(0.13,max(%(ZN)s+(b0.b*255.0+b0.a)/255.0*%(ZS)s+vPos.z,0.0),has0);"    # glass along the line of sight: from this surface to the far one
 "vec3 T=refract(I,N,1.0/%(ior)s);float len=clamp(tz/max(-T.z,0.3),0.015,%(maxlen)s);"                                    # bent into the glass, and how far it travels inside
 "vec3 P2=vPos+T*len;vec4 q=uVP*vec4(P2,1.0);vec2 uv2=q.xy/q.w*0.5+0.5;vec4 b2=texture2D(tBack,uv2);float has2=step(b2.b+b2.a,1.99);"   # where it meets the far surface, on screen
 "vec2 nb=mix(mix(-N.xy,b0.rg*2.0-1.0,has0),b2.rg*2.0-1.0,has2);vec3 Nb=vec3(nb,-sqrt(max(1.0-dot(nb,nb),0.0)));"         # which way the far surface faces there
 "float sd=has0*(1.0-has2)*%(side)s;vec3 Ts=mix(T,vec3(-T.xy,T.z),sd);"                                                              # it left through the side of the band: thrown back across (glass always does this at such an angle)
 "vec3 To=refract(Ts,-Nb,%(ior)s);float tir=step(dot(To,To),0.0001);vec3 D=mix(To,reflect(Ts,-Nb),tir);"                    # bent out again (or, past the critical angle, thrown back inside)
 "vec3 behind=envT(P2,D);"
 "if(uBehind>0.5){vec4 sc=texture2D(tScene,uv2);float bw=smoothstep(0.0,0.02,vDat.x-uWin.z)*smoothstep(0.0,0.02,uWin.w-vDat.x)*(1.0-smoothstep(uWin.y*0.6,uWin.y,abs(vDat.x-uWin.x)));behind=mix(behind,sc.rgb*sc.rgb*4.0,sc.a*(1.0-tir)*bw);}"       # another strand behind this one is seen through it, bent
 "vec3 tr=exp(-SIGMA*len*(1.0+sd*%(sidelen)s))*TINT;"                                                                                          # what the sapphire lets through over that distance
 "float px=fract(vDat.x-uTime*0.028)-0.5;float trav=exp(-px*px*55.0)*uLife*%(travel)s;"
  "vec3 e=vec3(0.0);%(glow)svec3 scat=e*TINT*(1.0-exp(-len*%(sc)s))*(1.0+trav*3.0)*%(scatter)s;"                                   # light scattered inside the glass: every sheet lights the body a little, wrapped round it
 "float F=%(F0)s+(1.0-%(F0)s)*pow(1.0-ndv,5.0);vec3 refl=envR(vPos,reflect(I,N))*%(refl)s;"
 "float fb=%(F0)s+(1.0-%(F0)s)*pow(1.0-max(dot(T,-Nb),0.0),5.0);vec3 inner=envR(vPos,reflect(T,-Nb)*vec3(1.0,1.0,-1.0))*fb*tr*tr*%(inner)s;"   # the sheets in front met again on the inside of the far wall
 "vec3 c=refl*F+(behind*tr*mix(vec3(1.0),exp(-SIGMA*%(tirlen)s),tir)+scat+inner)*(1.0-F);"
 "gl_FragColor=vec4(uLin>0.5?sqrt(clamp(c*0.25,0.0,1.0)):tone(c*%(expo)s),1.0);}") % P

HEAD = '''/* Infinity Tech Inc. — the hero's sculpture, live (home page)

   GENERATED by blender/hero_build.py from sculpture.js: change that script, not this file.

   The first screen shows a Blender render of the sculpture. On a capable screen this script takes over from that
   still: it draws the same object in real 3D (WebGL, the same shape as the "One continuous loop" sculpture) from the
   Blender scene's own camera, so the two lie exactly over each other, and then lets it move.

   The glass is drawn as optics, not painted. For every point of the near surface a ray is bent into the glass, followed
   to the far surface (which was drawn first, into a buffer, so its position and facing are known), tinted and dimmed by
   the glass it crossed, bent out again, and ends on the studio: the Blender scene's soft sheets of light, each at its
   real place in the room. Light scattered inside the glass makes the body glow, more where it is thicker. Where a strand
   passes behind another, the far one is seen bent through the near one. Reflections on the surface follow Fresnel's
   rule. The colours reach the screen through the same view transform as the still (AgX), so a bright blue turns lighter
   instead of harsher. Lights are fixed and the object turns, so everything shifts with it.

   Motion:   final turn = idle turn + turn that follows the pointer
   Idle: a slow continuous sway, about 4 degrees side to side and 2 up and down, each a plain sine of the clock, so
   there is no start, end or loop point. Pointer: up to about 6 degrees side to side and 3 up and down, towards the
   pointer, followed with a critically damped spring (it lags, glides and settles; it cannot overshoot or shake), and
   let go smoothly when the pointer leaves. Both are angles about the screen's own axes, added together and applied
   once per frame, by one requestAnimationFrame loop on one clock. Nothing else moves the sculpture: no CSS animation,
   no scroll-linked transform, no second loop. The sculpture turns about its own centre and never changes size.

   The clock only runs while the hero is on screen and the tab is visible, and a long gap between frames counts as a
   short one, so nothing jumps after a pause. The still stays for: reduced motion, data saver, phones and upright
   screens, no WebGL, and any device that cannot keep the frame rate up (the script notices and hands back to the still). */
(function () {
  'use strict';
  var media = document.querySelector('.hero-media'), stage = document.querySelector('.hero-stage'), hero = document.querySelector('.hero');
  var canvas = media && media.querySelector('.hero-canvas');
  if (!canvas || !stage || !hero) return;
  var root = document.documentElement, mq = window.matchMedia ? function (q) { return window.matchMedia(q).matches; } : function () { return false; };
  var LIVE = '(min-width: 961px) and (min-aspect-ratio: 1001/1000)';

'''

TAIL = r'''
  var VERT = '@VERT@';
  var BACKF = '@BACKF@';
  var FRONTF = '@FRONTF@';

  /* ---------- The camera: the Blender scene's (infinity_hero.py), so the live picture matches the still ---------- */
  var D2R = Math.PI / 180;
  var CAM = { az: 55 * D2R, el: 18 * D2R, dist: 4.55, roll: -32 * D2R, tan: 18 / 38, sx: -0.205, sy: 0.02 };   // tan: half the sensor over the lens; sx, sy: lens shift
  var Cpos = [CAM.dist * Math.sin(CAM.az) * Math.cos(CAM.el), CAM.dist * Math.sin(CAM.el), CAM.dist * Math.cos(CAM.az) * Math.cos(CAM.el)];   // in the sculpture's own axes: x right, y up, z towards the front
  var fw = norm([-Cpos[0], -Cpos[1], -Cpos[2]]), r0 = norm(cross(fw, [0, 1, 0])), u0 = cross(r0, fw), cr = Math.cos(CAM.roll), sr = Math.sin(CAM.roll);
  var RX = [r0[0] * cr + u0[0] * sr, r0[1] * cr + u0[1] * sr, r0[2] * cr + u0[2] * sr], UY = [-r0[0] * sr + u0[0] * cr, -r0[1] * sr + u0[1] * cr, -r0[2] * sr + u0[2] * cr], BZ = [-fw[0], -fw[1], -fw[2]];
  var VIEW = [RX, UY, BZ];                                     // rows: the camera's right, up and backward directions
  var OFF = [-(RX[0] * Cpos[0] + RX[1] * Cpos[1] + RX[2] * Cpos[2]), -(UY[0] * Cpos[0] + UY[1] * Cpos[1] + UY[2] * Cpos[2]), -(BZ[0] * Cpos[0] + BZ[1] * Cpos[1] + BZ[2] * Cpos[2])];   // where the sculpture's centre is, seen from the camera

  /* What part of the Blender frame the page is showing: the still is laid over the hero with object-fit: cover, held to
     the right. The frame is 16:10, or 4:3 on screens narrower than 3:2 (the same camera, a taller picture). */
  function windowOf(vw, vh) {
    var A = (vw / vh <= 1.5) ? 4 / 3 : 1.6, a = vw / vh, tx = CAM.tan, ty = tx / A, cx = 2 * tx * CAM.sx, cy = 2 * tx * CAM.sy;
    var l = cx - tx, r = cx + tx, b = cy - ty, t = cy + ty;
    if (a >= A) { var k = A / a; b = cy - ty * k; t = cy + ty * k; } else l = r - 2 * tx * (a / A);
    return [l, r, b, t];
  }
  function frustum(l, r, b, t) { var n = 1, fa = 40; return new Float32Array([2 * n / (r - l), 0, 0, 0, 0, 2 * n / (t - b), 0, 0, (r + l) / (r - l), (t + b) / (t - b), -(fa + n) / (fa - n), -1, 0, 0, -2 * fa * n / (fa - n), 0]); }

  /* ---------- Renderer ---------- */
  var HALF = 0, gl = null, mesh = null, pBack = null, pFront = null, fbBack = null, fbScene = null, VP = null;
  function program(vs, fs) {
    function sh(type, src) { var o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o) || 'shader'); return o; }
    var p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    ['aPos', 'aNor', 'aDat'].forEach(function (n, i) { gl.bindAttribLocation(p, i, n); });
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link');
    var U = {}; ['uVP', 'uRot', 'uOff', 'uTime', 'uLife', 'uAct', 'uRes', 'uBehind', 'uLin', 'uWin', 'tBack', 'tScene'].forEach(function (n) { U[n] = gl.getUniformLocation(p, n); });
    return { p: p, U: U };
  }
  function target(fine) {                                       // a picture to draw into and read back from, with its own depth (fine: half-float, where the device can draw into one)
    var t = { fb: gl.createFramebuffer(), tex: gl.createTexture(), rb: gl.createRenderbuffer(), w: 0, h: 0, type: fine && HALF ? HALF : gl.UNSIGNED_BYTE };
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  function sizeTarget(t, w, h) {
    if (t.w === w && t.h === h) return;
    t.w = w; t.h = h;
    gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, t.type, null);
    gl.bindRenderbuffer(gl.RENDERBUFFER, t.rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, t.rb);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      if (t.type !== gl.UNSIGNED_BYTE) { t.type = gl.UNSIGNED_BYTE; t.w = 0; gl.bindFramebuffer(gl.FRAMEBUFFER, null); return sizeTarget(t, w, h); }   // no half-float drawing here: 8 bits a channel
      throw new Error('framebuffer');
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  function setup() {
    gl = canvas.getContext('webgl', { alpha: true, antialias: true, depth: true, premultipliedAlpha: true, powerPreference: 'default' });
    if (!gl) return false;
    pBack = program(VERT, BACKF); pFront = program(VERT, FRONTF);
    mesh = build(20, 48);
    var vb = gl.createBuffer(), ib = gl.createBuffer(), bytes = mesh.stride * 4;
    gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, mesh.data, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.idx, gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 3], [2, 3, 6]].forEach(function (a) { gl.enableVertexAttribArray(a[0]); gl.vertexAttribPointer(a[0], a[1], gl.FLOAT, false, bytes, a[2] * 4); });
    var hf = gl.getExtension('OES_texture_half_float'), hc = hf && (gl.getExtension('EXT_color_buffer_half_float') || gl.getExtension('WEBGL_color_buffer_float'));
    HALF = hf && hc ? hf.HALF_FLOAT_OES : 0;                       // the far wall's facing kept finer than 8 bits: with 8, the light bent out through it falls into visible steps
    fbBack = target(true); fbScene = target();
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND);
    return true;
  }
  /* The canvas covers only the part of the hero the sculpture can reach in the current mode (its outline under every turn
     the motion can give it, plus a little for the soft edge), and is drawn finer than the screen: lines of light thinner
     than a pixel otherwise break into steps as they move. */
  var over = 2, box = null, wide = false, WIN = null, MRECT = null, OUT = null, MAXPX = 6e6;
  function outline() {                                          // points round the sculpture's outline, in its own axes
    OUT = []; var rad = RT * WIDE * 1.05, i, k;
    for (i = 0; i < NC * 4; i++) {
      var fr = frame(i / 4);
      for (k = 0; k < 4; k++) { var d = k < 2 ? fr.W : fr.F, q = (k % 2 ? -1 : 1) * (k < 2 ? rad : RT * THIN * 1.05); OUT.push(fr.p[0] + d[0] * q, fr.p[1] + d[1] * q, fr.p[2] + d[2] * q); }
    }
  }
  function orient(yaw, pitch, R) {                              // the turn is about the screen's own axes (yaw about its upright, then pitch about its level), after the camera's view
    var cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), c;
    for (c = 0; c < 3; c++) {
      var a0 = VIEW[0][c], a1 = VIEW[1][c], a2 = VIEW[2][c], x = a0 * cy + a2 * sy, z = -a0 * sy + a2 * cy;
      R[c * 3] = x; R[c * 3 + 1] = a1 * cp - z * sp; R[c * 3 + 2] = a1 * sp + z * cp;
    }
    return R;
  }
  var TMP = new Float32Array(9);
  function extent(yaw, pitch, e) {                              // grows e = [x0, x1, y0, y1] (the camera's own units) by the outline at that turn
    var R = orient(yaw, pitch, TMP), i;
    for (i = 0; i < OUT.length; i += 3) {
      var p0 = OUT[i], p1 = OUT[i + 1], p2 = OUT[i + 2], z = -(R[2] * p0 + R[5] * p1 + R[8] * p2 + OFF[2]);
      var sx = (R[0] * p0 + R[3] * p1 + R[6] * p2 + OFF[0]) / z, sy = (R[1] * p0 + R[4] * p1 + R[7] * p2 + OFF[1]) / z;
      if (sx < e[0]) e[0] = sx; if (sx > e[1]) e[1] = sx; if (sy < e[2]) e[2] = sy; if (sy > e[3]) e[3] = sy;
    }
    return e;
  }
  function reach(full) {                                        // everywhere the sculpture can be: under the sway and the pointer, or (full) turned all the way round by hand
    var e = [9, -9, 9, -9], Y = IDLE_YAW + PTR_YAW, P = IDLE_PITCH + PTR_PITCH, i, j;
    if (full) { P = PMAX; for (i = 0; i < 72; i++) for (j = -2; j <= 2; j++) extent(i / 72 * 2 * Math.PI, j / 2 * P, e); }
    else for (i = -4; i <= 4; i++) for (j = -2; j <= 2; j++) extent(i / 4 * Y, j / 2 * P, e);
    return e;
  }
  function project(yaw, pitch) {                                // the outline at that turn, as points on the page: [x, y, x, y, ...]
    var R = orient(yaw, pitch, TMP), w = WIN, m = MRECT, o = [], i;
    for (i = 0; i < OUT.length; i += 3) {
      var p0 = OUT[i], p1 = OUT[i + 1], p2 = OUT[i + 2], z = -(R[2] * p0 + R[5] * p1 + R[8] * p2 + OFF[2]);
      o.push(m.left + ((R[0] * p0 + R[3] * p1 + R[6] * p2 + OFF[0]) / z - w[0]) / (w[1] - w[0]) * m.width, m.top + (w[3] - (R[1] * p0 + R[4] * p1 + R[7] * p2 + OFF[1]) / z) / (w[3] - w[2]) * m.height);
    }
    return o;
  }
  function toPage(e) {                                          // the same, in the page's own pixels
    var w = WIN, m = MRECT;
    return { left: m.left + (e[0] - w[0]) / (w[1] - w[0]) * m.width, right: m.left + (e[1] - w[0]) / (w[1] - w[0]) * m.width,
             top: m.top + (w[3] - e[3]) / (w[3] - w[2]) * m.height, bottom: m.top + (w[3] - e[2]) / (w[3] - w[2]) * m.height };
  }
  function layout(full) {
    if (full != null) wide = full;
    var b = media.getBoundingClientRect(), vw = b.width, vh = b.height; if (!vw || !vh) return;
    MRECT = b; WIN = windowOf(vw, vh);
    var w = WIN, e = reach(wide), mx = (e[1] - e[0]) * 0.03, my = (e[3] - e[2]) * 0.03;
    var x0 = Math.max(w[0], e[0] - mx), x1 = Math.min(w[1], e[1] + mx), y0 = Math.max(w[2], e[2] - my), y1 = Math.min(w[3], e[3] + my);
    var L = (x0 - w[0]) / (w[1] - w[0]), R = (x1 - w[0]) / (w[1] - w[0]), T = (w[3] - y1) / (w[3] - w[2]), B = (w[3] - y0) / (w[3] - w[2]);
    canvas.style.left = (L * 100).toFixed(3) + '%'; canvas.style.top = (T * 100).toFixed(3) + '%'; canvas.style.width = ((R - L) * 100).toFixed(3) + '%'; canvas.style.height = ((B - T) * 100).toFixed(3) + '%';
    var dpr = Math.min(window.devicePixelRatio || 1, 2), sc = Math.min(dpr * over, 3), cw = (R - L) * vw * sc, ch = (B - T) * vh * sc;
    if (cw * ch > MAXPX) { var k = Math.sqrt(MAXPX / (cw * ch)); cw *= k; ch *= k; }             // a ceiling on the pixels drawn, for very large and very dense screens
    cw = Math.max(2, Math.round(cw)); ch = Math.max(2, Math.round(ch));
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    sizeTarget(fbBack, cw, ch); sizeTarget(fbScene, cw, ch);
    VP = frustum(x0, x1, y0, y1);
    box = { px: cw * ch, w: cw, h: ch };
  }
  /* Where the band passes itself: a point on each of its two drawn parts, and the stretch of each part (round that point,
     away from the joins) through which the other part may be seen. Whichever part is further away there is laid down
     first and seen, bent, through the other: from the front that is the same part as always, from behind it is the other. */
  var CROSS = null;
  function crossing() {
    var A = mesh.order[0], B = mesh.order[1], NS = A[0] + A[1], SUB = NS / NC, P = [], best = 1e9, bi = 0, bj = 0, i, j;
    for (i = 0; i < NS; i++) P.push(frame(i / SUB).p);
    for (i = B[0]; i < B[0] + B[1]; i++) for (j = A[0]; j < A[0] + A[1]; j++) {
      var dk = Math.abs(i - j) / NS; dk = Math.min(dk, 1 - dk); if (dk < 0.15) continue;
      var dx = P[i][0] - P[j][0], dy = P[i][1] - P[j][1], dz = P[i][2] - P[j][2], d = dx * dx + dy * dy + dz * dz;
      if (d < best) { best = d; bi = i; bj = j; }
    }
    CROSS = { a: P[bj], b: P[bi], winA: [bj / NS, 0.085, A[0] / NS, (A[0] + A[1]) / NS], winB: [bi / NS, 0.085, B[0] / NS, (B[0] + B[1]) / NS] };
  }
  function depth(p) { return ROT[2] * p[0] + ROT[5] * p[1] + ROT[8] * p[2] + OFF[2]; }
  var ROT = new Float32Array(9);
  function use(pr, time, life) {
    gl.useProgram(pr.p); gl.uniformMatrix4fv(pr.U.uVP, false, VP); gl.uniformMatrix3fv(pr.U.uRot, false, ROT); gl.uniform3f(pr.U.uOff, OFF[0], OFF[1], OFF[2]);
    if (pr.U.uTime) gl.uniform1f(pr.U.uTime, time); if (pr.U.uLife) gl.uniform1f(pr.U.uLife, life); if (pr.U.uAct) gl.uniform2f(pr.U.uAct, 0, 0); if (pr.U.uRes) gl.uniform2f(pr.U.uRes, box.w, box.h);
    if (pr.U.tBack) gl.uniform1i(pr.U.tBack, 0); if (pr.U.tScene) gl.uniform1i(pr.U.tScene, 1);
  }
  function part(o) { gl.drawElements(gl.TRIANGLES, o[1] * mesh.per, gl.UNSIGNED_SHORT, o[0] * mesh.per * 2); }
  function farSide(o) {                                         // a strand's far surface: its facing and distance, into the buffer
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbBack.fb); gl.viewport(0, 0, box.w, box.h); gl.clearColor(0.5, 0.5, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.cullFace(gl.FRONT);
    var NS = mesh.order[0][0] + mesh.order[0][1], E = 30, a = o[0] - E, n = o[1] + 2 * E;   // with some of the band either side of the join, so a ray that leaves near a join still finds its far wall
    if (n >= NS) part([0, NS]); else if (a < 0) { part([NS + a, -a]); part([0, n + a]); } else if (a + n > NS) { part([a, NS - a]); part([0, a + n - NS]); } else part([a, n]);
  }
  function draw(yaw, pitch, time, life) {
    orient(yaw, pitch, ROT);
    var A = mesh.order[0], B = mesh.order[1], first = A, second = B, win = CROSS.winB;
    if (depth(CROSS.b) < depth(CROSS.a)) { first = B; second = A; win = CROSS.winA; }
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null);
    use(pBack, time, life); farSide(first);
    use(pFront, time, life); gl.uniform1f(pFront.U.uBehind, 0); gl.bindTexture(gl.TEXTURE_2D, fbBack.tex); gl.cullFace(gl.BACK);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbScene.fb); gl.viewport(0, 0, box.w, box.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniform1f(pFront.U.uLin, 1); part(first); gl.uniform1f(pFront.U.uLin, 0);   // the further part, kept as a picture to be seen through the nearer one
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, box.w, box.h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); part(first);                                  // and drawn to the screen
    gl.bindTexture(gl.TEXTURE_2D, null); use(pBack, time, life); farSide(second);
    use(pFront, time, life); gl.uniform1f(pFront.U.uBehind, 1); gl.uniform4f(pFront.U.uWin, win[0], win[1], win[2], win[3]); gl.bindTexture(gl.TEXTURE_2D, fbBack.tex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, fbScene.tex); gl.activeTexture(gl.TEXTURE0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, box.w, box.h); gl.cullFace(gl.BACK); part(second);   // the nearer part over it (depth kept, so wherever the first is in front it still hides the second)
  }

  /* ---------- Motion: one loop, one clock ----------
     final turn = (idle sway + pointer turn) x how much the visitor has NOT taken hold of it + the visitor's own turn */
  var IDLE_YAW = 5 * D2R, IDLE_PITCH = 2 * D2R, T_IDLE = 30;                    // the idle sway: about 5 degrees side to side and 2 up and down, one slow ellipse every 30 seconds
  var PTR_YAW = 11 * D2R, PTR_PITCH = 5 * D2R, STIFF = 3.6;                       // the pointer's reach, and how briskly its spring follows (higher = quicker)
  var PMAX = 20 * D2R, DRAG = 0.4 * D2R, VMAX = 240 * D2R, GLIDE = 4.5;           // turning it by hand: the tilt allowed, the turn per pixel dragged, the fastest throw, how quickly a throw dies away
  var running = false, visible = false, raf = 0, last = 0, clock = 0, life = 0, failed = false, idle = [0, 0], held = [0, 0], shown = [0, 0], frozen = null;   // frozen: held by the checking hooks below (never by the page itself)
  var tYaw = 0, tPitch = 0, yaw = 0, pitch = 0, vYaw = 0, vPitch = 0;             // pointer: where it asks the sculpture to be, where the sculpture has got to, how fast it is turning
  var ex = { on: false, k: 0, yaw: 0, pitch: 0, vy: 0, vp: 0, ty: 0, tp: 0, iy: 0, ip: 0, stiff: 18, drag: null, y0: 0 };   // turning by hand: on, how far in (k), the turn, its speed, where it is headed, the glide after a throw
  var slowT = 0, slowN = -40, stats = { frames: 0, slow: 0, worst: 0 };
  function step(dt) {                                                                // the whole of the motion: advance the clock and the springs by dt, then draw
    clock += dt; life = Math.min(1, life + dt * 0.35);                              // the sway eases in over the first seconds, so the first frames lie on the still
    var ease = life * life * (3 - 2 * life), n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, S = ex.stiff, i;
    if (!ex.drag) { ex.ty += ex.iy * dt; ex.tp += ex.ip * dt; var g = Math.exp(-GLIDE * dt); ex.iy *= g; ex.ip *= g; }   // a throw glides on and dies away
    if (ex.tp > PMAX) { ex.tp = PMAX; ex.ip = 0; } else if (ex.tp < -PMAX) { ex.tp = -PMAX; ex.ip = 0; }
    for (i = 0; i < n; i++) {                                                       // critically damped springs, stepped finely so they behave the same at any frame rate
      vYaw += (-2 * STIFF * vYaw - STIFF * STIFF * (yaw - tYaw)) * h; yaw += vYaw * h;
      vPitch += (-2 * STIFF * vPitch - STIFF * STIFF * (pitch - tPitch)) * h; pitch += vPitch * h;
      ex.vy += (-2 * S * ex.vy - S * S * (ex.yaw - ex.ty)) * h; ex.yaw += ex.vy * h;
      ex.vp += (-2 * S * ex.vp - S * S * (ex.pitch - ex.tp)) * h; ex.pitch += ex.vp * h;
    }
    if (!ex.on && ex.k > 0) ex.k = Math.max(0, ex.k - dt / 1.2);                  // letting go: the sway and the pointer come back in over a second or so
    if (wide && !ex.on && ex.k === 0 && Math.abs(ex.yaw) + Math.abs(ex.pitch) < 2e-4 && Math.abs(ex.vy) + Math.abs(ex.vp) < 2e-3) { ex.yaw = ex.pitch = ex.vy = ex.vp = ex.ty = ex.tp = 0; layout(false); }   // home again: the canvas goes back to the usual reach
    var keep = 1 - ex.k * ex.k * (3 - 2 * ex.k), ph = clock * 2 * Math.PI / T_IDLE;
    idle[0] = IDLE_YAW * Math.sin(ph) * ease; idle[1] = IDLE_PITCH * Math.cos(ph) * ease;
    held[0] = soft((idle[0] + yaw) * keep, LIM[0], LIM[1]); held[1] = soft((idle[1] + pitch) * keep, LIM[2], LIM[3]);
    shown[0] = held[0] + ex.yaw; shown[1] = held[1] + ex.pitch;
    draw(shown[0], shown[1], clock, ease);
  }
  function tick(now) {
    raf = 0; if (!running) return;
    var raw = (now - last) / 1000; last = now;
    step(raw > 0 && raw < 0.1 ? raw : 1 / 60);                                      // a long gap (another tab, a stall) counts as one ordinary frame: nothing lurches
    stats.frames++; if (raw > stats.worst && stats.frames > 5) stats.worst = raw; if (raw > 0.034) stats.slow++;
    /* Keeping up? Judged on ordinary frames only: a gap over 0.1 s is the browser pausing or throttling the page, not the
       drawing being slow. Under about 38 frames a second on average, draw at the screen's own size; under about 21 even
       then, hand back to the still. A steady 30 (Safari's Low Power Mode, some power-saving displays) is fine for a slow sway. */
    if (raw > 0 && raw < 0.1) { if (slowN >= 0) slowT += raw; slowN++; }
    if (slowN === 60) {
      var avg = slowT / 60;
      if (avg > 0.026 && over > 1) { over = 1; layout(); } else if (avg > 0.048) { fail(); return; }
      slowT = 0; slowN = 0;
    }
    raf = requestAnimationFrame(tick);
  }
  function setRunning(on) {
    on = on && visible && !document.hidden && !failed && !frozen && !media.classList.contains('resting');
    if (!on && (ex.on || ex.k > 0)) { leave(); ex.k = 0; ex.yaw = ex.pitch = ex.vy = ex.vp = ex.ty = ex.tp = ex.iy = ex.ip = 0; if (gl && !failed) layout(false); }   // out of sight: put it back at once
    if (on === running) return;
    running = on;
    if (on) { last = performance.now(); slowN = -20; slowT = 0; if (!raf) raf = requestAnimationFrame(tick); }
  }
  function fail() { failed = true; running = false; leave(); media.classList.remove('live'); if (turn) turn.hidden = true; }
  function point(e) {
    if (e.pointerType === 'touch') return;
    var b = stage.getBoundingClientRect(), nx = (e.clientX - b.left) / b.width * 2 - 1, ny = (e.clientY - b.top) / b.height * 2 - 1;   // where the pointer is in the hero: -1..1 across, -1..1 down
    tYaw = PTR_YAW * Math.max(-1, Math.min(1, nx)); tPitch = PTR_PITCH * Math.max(-1, Math.min(1, ny));
  }
  function release() { tYaw = 0; tPitch = 0; }                                       // pointer gone: the spring lets go; the idle sway carries on untouched

  /* ---------- Turning it by hand (optional: the visitor switches it on with the button by the hero) ----------
     Drag anywhere in the hero away from the words and buttons: across turns it round its upright (all the way round, as
     often as you like), up and down tilts it (held to PMAX either way). Let go while moving and it glides on a little,
     then stops. Arrow keys turn it from the button; Esc, the button again, or scrolling on put it back. The distance
     from the camera never changes. Where a full turn would cross the words, they step back while it is turned. */
  var turn = stage.querySelector('.hero-turn'), turnBtn = turn && turn.querySelector('.hero-turn-btn'), turnReset = turn && turn.querySelector('.hero-turn-reset');
  function lift(el, top) {                                      // how far an element (and its parents, up to the hero's text column) is moved down by its entrance animation right now
    var d = 0;
    for (; el && el !== top.parentNode; el = el.parentNode) { var m = getComputedStyle(el).transform, v = m && m !== 'none' && m.match(/-?[\d.]+(e-?\d+)?/g); if (v) d += +(v.length > 6 ? v[13] : v[5]); }
    return d;
  }
  function copyRects() {                                        // the words and buttons of the hero where they rest (each line of text, not its whole block)
    var top = stage.querySelector('.hero-inner'), out = [], r = document.createRange(), i, j, q, d;
    function add(b, dy) { if (b.width && b.height) out.push({ left: b.left, right: b.right, top: b.top - dy, bottom: b.bottom - dy }); }
    q = top.querySelectorAll('h1 .w'); for (i = 0; i < q.length; i++) add(q[i].getBoundingClientRect(), lift(q[i], top));   // each word's own box (the word slides up inside it)
    q = top.querySelectorAll('.kicker, .lead, .hero-caps li');
    for (i = 0; i < q.length; i++) { d = lift(q[i], top); r.selectNodeContents(q[i]); var rs = r.getClientRects(); for (j = 0; j < rs.length; j++) add(rs[j], d); }
    q = top.querySelectorAll('.btn'); for (i = 0; i < q.length; i++) add(q[i].getBoundingClientRect(), lift(q[i], top));
    return out;
  }
  function gapTo(rs, yaw, pitch) {                              // the closest the outline comes to any of them, in pixels
    var pt = project(yaw, pitch), b = 1e9, k, m;
    for (k = 0; k < pt.length; k += 2) for (m = 0; m < rs.length; m++) { var q = rs[m], dx = Math.max(q.left - pt[k], 0, pt[k] - q.right), dy = Math.max(q.top - pt[k + 1], 0, pt[k + 1] - q.bottom); if (dx * dx + dy * dy < b) b = dx * dx + dy * dy; }
    return Math.sqrt(b);
  }
  /* Keeping clear of the words: on some screens the sculpture sits close to the headline (on 16:9 screens it rests 45 px
     from "business"; at 1024 x 768 a few pixels from the line above the headline). The sway and the pointer turn are
     held, softly, to the turns that come no closer to any word than 12 px (or than it already is at rest): measured
     here on the actual text, for this screen. The turn slows into that limit; it never stops dead. */
  var LIM = [-9, 9, -9, 9], limStale = true;
  function limits() {
    if (!OUT || window.pageYOffset > 5) { limStale = true; return; }
    limStale = false;
    var rs = copyRects(), Y = IDLE_YAW + PTR_YAW, P = IDLE_PITCH + PTR_PITCH, T = Math.min(12, gapTo(rs, 0, 0) - 1), i, j;
    function clear(ys, ps) { for (var a = 0; a < ys.length; a++) for (var b = 0; b < ps.length; b++) if (gapTo(rs, ys[a], ps[b]) < T) return false; return true; }
    var hi = 0, lo = 0, phi = 0, plo = 0;
    for (i = 1; i <= 14 && clear([0], [P * i / 14]); i++) phi = P * i / 14;            // each way on its own first: tilt, upright ...
    for (i = 1; i <= 14 && clear([0], [-P * i / 14]); i++) plo = -P * i / 14;
    var ps = [plo, plo / 2, 0, phi / 2, phi];
    for (i = 1; i <= 16 && clear([Y * i / 16], ps); i++) hi = Y * i / 16;             // ... then the turn, with the tilt it may have
    for (i = 1; i <= 16 && clear([-Y * i / 16], ps); i++) lo = -Y * i / 16;
    var ys = [lo, lo / 2, hi / 2, hi];
    while (phi > 0 && !clear(ys, [phi])) phi = Math.max(0, phi - P / 14);               // and the corners, where both meet
    while (plo < 0 && !clear(ys, [plo])) plo = Math.min(0, plo + P / 14);
    LIM = [lo, hi, plo, phi];
  }
  function soft(x, lo, hi) {                                    // x, eased into [lo, hi]: unchanged up to 60% of the way, then slowing smoothly towards the limit
    var a;
    if (x > 0.6 * hi) { a = Math.max(0.4 * hi, 1e-4); return 0.6 * hi + a * (1 - Math.exp(-(x - 0.6 * hi) / a)); }
    if (x < 0.6 * lo) { a = Math.max(-0.4 * lo, 1e-4); return 0.6 * lo - a * (1 - Math.exp((x - 0.6 * lo) / a)); }
    return x;
  }
  function copyHit() {                                          // would the glass, turned any way it can be by hand, cross them?
    var rs = copyRects(), i, j;
    for (i = 0; i < 72; i++) for (j = -2; j <= 2; j++) if (gapTo(rs, i / 72 * 2 * Math.PI, j / 2 * PMAX) < 16) return true;
    return false;
  }
  function enter() {
    if (ex.on || !running || failed) return;
    ex.yaw += held[0]; ex.pitch += held[1];                                       // take it over exactly where it is: nothing moves on its own from here
    ex.ty = ex.yaw; ex.tp = ex.pitch; ex.iy = ex.ip = 0; ex.on = true; ex.k = 1; ex.stiff = 18; ex.y0 = window.pageYOffset;
    layout(true);
    stage.classList.remove('turn-back'); stage.classList.add('turning'); stage.classList.toggle('turn-solo', copyHit());
    turn.classList.add('on'); turnBtn.setAttribute('aria-pressed', 'true');
  }
  function home() {                                                                  // back to the hero's own angle, the shortest way round
    var k = Math.round(ex.yaw / (2 * Math.PI)); ex.yaw -= k * 2 * Math.PI; ex.ty = 0; ex.tp = 0; ex.iy = ex.ip = 0; ex.stiff = 3.8;
  }
  function leave() {
    if (!ex.on) return;
    endDrag(null); home(); ex.on = false;
    stage.classList.remove('turning', 'dragging');
    if (stage.classList.contains('turn-solo')) { stage.classList.remove('turn-solo'); stage.classList.add('turn-back'); setTimeout(function () { stage.classList.remove('turn-back'); }, 700); }
    turn.classList.remove('on'); turnBtn.setAttribute('aria-pressed', 'false');
  }
  function down(e) {
    if (!ex.on || ex.drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (e.target.closest && e.target.closest('a, button, input, select, textarea, .hero-turn, .hero-inner > *')) return;
    ex.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, vx: 0, vy: 0 };
    ex.ty = ex.yaw; ex.tp = ex.pitch; ex.iy = ex.ip = 0; ex.stiff = 18;            // caught where it is
    try { stage.setPointerCapture(e.pointerId); } catch (err) {}
    stage.classList.add('dragging'); if (e.pointerType === 'mouse') e.preventDefault();
  }
  function move(e) {
    var d = ex.drag; if (!d || e.pointerId !== d.id) return;
    var dx = e.clientX - d.x, dy = e.clientY - d.y, dt = (e.timeStamp - d.t) / 1000;
    d.x = e.clientX; d.y = e.clientY; d.t = e.timeStamp;
    ex.ty += dx * DRAG; ex.tp = Math.max(-PMAX, Math.min(PMAX, ex.tp + dy * DRAG));
    if (dt > 0) { var a = Math.min(1, dt / 0.05); d.vx += (dx * DRAG / dt - d.vx) * a; d.vy += (dy * DRAG / dt - d.vy) * a; }   // how fast it is being turned, over about the last twentieth of a second
  }
  function endDrag(e) {
    var d = ex.drag; if (!d || (e && e.pointerId !== d.id)) return;
    ex.drag = null; stage.classList.remove('dragging');
    var moving = e && e.type === 'pointerup' && e.timeStamp - d.t < 80;           // let go while still moving: it glides on a little
    ex.iy = moving ? Math.max(-VMAX, Math.min(VMAX, d.vx)) : 0; ex.ip = moving ? Math.max(-VMAX / 2, Math.min(VMAX / 2, d.vy)) : 0;
    try { stage.releasePointerCapture(d.id); } catch (err) {}
  }
  function keys(e) {
    if (!ex.on) return;
    var k = e.key, s = (e.shiftKey ? 45 : 20) * D2R;
    if (k === 'ArrowLeft' || k === 'ArrowRight') { ex.ty += k === 'ArrowLeft' ? -s : s; ex.stiff = 6; e.preventDefault(); }
    else if (k === 'ArrowUp' || k === 'ArrowDown') { ex.tp = Math.max(-PMAX, Math.min(PMAX, ex.tp + (k === 'ArrowUp' ? -10 : 10) * D2R)); ex.stiff = 6; e.preventDefault(); }
  }

  function start() {
    try { if (!setup()) return; outline(); crossing(); layout(false); draw(0, 0, 0, 0); if (gl.getError()) throw new Error('draw'); } catch (err) { if (window.console) console.warn('hero3d:', err.message); return; }
    media.classList.add('live');                                                     // style.css fades the canvas in and the still out
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); fail(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(limits); limits();
    if (window.ResizeObserver) new ResizeObserver(function () { if (gl && !failed) { layout(); limits(); if (ex.on) stage.classList.toggle('turn-solo', copyHit()); if (frozen && frozen.length) draw(frozen[0], frozen[1], 0, 0); else if (!running) step(0); } }).observe(media); else window.addEventListener('resize', function () { layout(); });
    stage.addEventListener('pointermove', point, { passive: true }); stage.addEventListener('pointerleave', release, { passive: true });
    root.addEventListener('mouseleave', release); window.addEventListener('blur', function () { release(); endDrag(null); });
    document.addEventListener('visibilitychange', function () { setRunning(true); });
    if (window.MutationObserver) new MutationObserver(function () { setRunning(true); }).observe(media, { attributes: true, attributeFilter: ['class'] });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; setRunning(visible); }).observe(hero); else visible = true;
    if (turn && turnBtn) {
      stage.addEventListener('pointerdown', down); stage.addEventListener('pointermove', move, { passive: true });
      stage.addEventListener('pointerup', endDrag); stage.addEventListener('pointercancel', endDrag); stage.addEventListener('lostpointercapture', endDrag);
      turnBtn.addEventListener('click', function () { if (ex.on) leave(); else enter(); });
      if (turnReset) turnReset.addEventListener('click', home);
      turn.addEventListener('keydown', keys);
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && ex.on) { leave(); turnBtn.focus(); } });
      window.addEventListener('scroll', function () { var y = window.pageYOffset; if (ex.on && Math.abs(y - ex.y0) > 40) leave(); turn.classList.toggle('away', y > 40); if (limStale && y <= 5) limits(); }, { passive: true });
      turn.hidden = false; requestAnimationFrame(function () { turn.classList.add('ready'); });
    }
    setRunning(true);
  }
  /* For checking and recording only (nothing on the page calls these): the state, one still at a given turn, the motion
     advanced by hand one exact step at a time with the pointer at a given place in the hero, and where the sculpture is
     on the page (at a given turn, or everywhere it can reach). */
  media.hero3d = { stats: stats,
    state: function () { return { running: running, failed: failed, over: over, clock: clock, yaw: yaw, pitch: pitch, target: [tYaw, tPitch], pixels: box && box.px, canvas: [canvas.width, canvas.height], shown: [shown[0] / D2R, shown[1] / D2R], half: !!HALF, limits: LIM.map(function (v) { return v / D2R; }),
      turning: { on: ex.on, k: ex.k, yaw: ex.yaw, pitch: ex.pitch, solo: stage.classList.contains('turn-solo'), wide: wide } }; },
    still: function (y, p, full) { if (gl) { running = false; frozen = [y || 0, p || 0]; if (full != null) layout(!!full); draw(frozen[0], frozen[1], 0, 0); } }, cross: function () { return CROSS; },
    advance: function (dt, nx, ny) { if (!gl) return; running = false; frozen = true; if (nx === null) release(); else if (nx !== undefined) { tYaw = PTR_YAW * nx; tPitch = PTR_PITCH * ny; } step(dt); },
    at: function (y, p) { return OUT && toPage(extent(y || 0, p || 0, [9, -9, 9, -9])); },
    reach: function (full) { return OUT && toPage(reach(!!full)); }, points: function (y, p) { return OUT && project(y || 0, p || 0); }, copy: function () { return copyRects(); }, soft: function (y, p) { return [soft(y, LIM[0], LIM[1]), soft(p, LIM[2], LIM[3])]; }, crosses: function () { return OUT && copyHit(); } };

  if (mq('(prefers-reduced-motion: reduce)') || root.classList.contains('lite') || !mq(LIVE) || !window.WebGLRenderingContext) return;   // the still stays
  if (document.readyState === 'complete') setTimeout(start, 300); else window.addEventListener('load', function () { setTimeout(start, 300); });
})();
'''
TAIL = TAIL.replace('@VERT@', VERT).replace('@BACKF@', BACKF).replace('@FRONTF@', FRONTF.replace("'", "\\'"))
js = HEAD + helpers + '\n\n' + shape + '\n' + build + TAIL
open(out, 'w').write(js)
print('wrote %s (%d bytes) from %s' % (out, len(js), os.path.basename(src)))
