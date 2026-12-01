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
FRONTF = ("precision highp float;uniform float uTime;uniform float uLife;uniform vec2 uAct;uniform vec2 uRes;uniform float uBehind;uniform float uLin;uniform mat4 uVP;uniform sampler2D tBack;uniform sampler2D tScene;"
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
 "if(uBehind>0.5){vec4 sc=texture2D(tScene,uv2);float bw=smoothstep(0.0,0.02,vDat.x)*(1.0-smoothstep(0.09,0.14,vDat.x));behind=mix(behind,sc.rgb*sc.rgb*4.0,sc.a*(1.0-tir)*bw);}"       # another strand behind this one is seen through it, bent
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
  var gl = null, mesh = null, pBack = null, pFront = null, fbBack = null, fbScene = null, VP = null;
  function program(vs, fs) {
    function sh(type, src) { var o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o) || 'shader'); return o; }
    var p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    ['aPos', 'aNor', 'aDat'].forEach(function (n, i) { gl.bindAttribLocation(p, i, n); });
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link');
    var U = {}; ['uVP', 'uRot', 'uOff', 'uTime', 'uLife', 'uAct', 'uRes', 'uBehind', 'uLin', 'tBack', 'tScene'].forEach(function (n) { U[n] = gl.getUniformLocation(p, n); });
    return { p: p, U: U };
  }
  function target() {                                           // a picture to draw into and read back from, with its own depth
    var t = { fb: gl.createFramebuffer(), tex: gl.createTexture(), rb: gl.createRenderbuffer(), w: 0, h: 0 };
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  function sizeTarget(t, w, h) {
    if (t.w === w && t.h === h) return;
    t.w = w; t.h = h;
    gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindRenderbuffer(gl.RENDERBUFFER, t.rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, t.rb);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('framebuffer');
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
    fbBack = target(); fbScene = target();
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND);
    return true;
  }
  /* The canvas covers only the part of the hero the sculpture can reach (its outline at rest, plus room to turn), and
     is drawn finer than the screen: lines of light thinner than a pixel otherwise break into steps as they move. */
  var over = 2, box = null;
  function layout() {
    var b = media.getBoundingClientRect(), vw = b.width, vh = b.height; if (!vw || !vh) return;
    var w = windowOf(vw, vh), x0 = 9, x1 = -9, y0 = 9, y1 = -9, rad = RT * WIDE * 1.05, i, k;
    for (i = 0; i < NC * 4; i++) {
      var fr = frame(i / 4);
      for (k = 0; k < 4; k++) {
        var d = k < 2 ? fr.W : fr.F, q = (k % 2 ? -1 : 1) * (k < 2 ? rad : RT * THIN), p = [fr.p[0] + d[0] * q, fr.p[1] + d[1] * q, fr.p[2] + d[2] * q];
        var vx = RX[0] * p[0] + RX[1] * p[1] + RX[2] * p[2] + OFF[0], vy = UY[0] * p[0] + UY[1] * p[1] + UY[2] * p[2] + OFF[1], vz = BZ[0] * p[0] + BZ[1] * p[1] + BZ[2] * p[2] + OFF[2];
        var sx = vx / -vz, sy = vy / -vz; if (sx < x0) x0 = sx; if (sx > x1) x1 = sx; if (sy < y0) y0 = sy; if (sy > y1) y1 = sy;
      }
    }
    var mx = (x1 - x0) * 0.16, my = (y1 - y0) * 0.14;           // room for the turn (about 10 degrees either way) and for the soft edge
    x0 = Math.max(w[0], x0 - mx); x1 = Math.min(w[1], x1 + mx); y0 = Math.max(w[2], y0 - my); y1 = Math.min(w[3], y1 + my);
    var L = (x0 - w[0]) / (w[1] - w[0]), R = (x1 - w[0]) / (w[1] - w[0]), T = (w[3] - y1) / (w[3] - w[2]), B = (w[3] - y0) / (w[3] - w[2]);
    canvas.style.left = (L * 100).toFixed(3) + '%'; canvas.style.top = (T * 100).toFixed(3) + '%'; canvas.style.width = ((R - L) * 100).toFixed(3) + '%'; canvas.style.height = ((B - T) * 100).toFixed(3) + '%';
    var dpr = Math.min(window.devicePixelRatio || 1, 2), sc = Math.min(dpr * over, 3), cw = Math.max(2, Math.round((R - L) * vw * sc)), ch = Math.max(2, Math.round((B - T) * vh * sc));
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    sizeTarget(fbBack, cw, ch); sizeTarget(fbScene, cw, ch);
    VP = frustum(x0, x1, y0, y1);
    box = { px: cw * ch, w: cw, h: ch };
  }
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
    /* the turn is about the screen's own axes (yaw about its upright, then pitch about its level), applied after the camera's view of the sculpture */
    var cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), c;
    for (c = 0; c < 3; c++) {
      var a0 = VIEW[0][c], a1 = VIEW[1][c], a2 = VIEW[2][c], x = a0 * cy + a2 * sy, z = -a0 * sy + a2 * cy;
      ROT[c * 3] = x; ROT[c * 3 + 1] = a1 * cp - z * sp; ROT[c * 3 + 2] = a1 * sp + z * cp;
    }
    var rear = mesh.order[0], near = mesh.order[1];             // the band in two parts: where they cross, 'near' passes in front
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null);
    use(pBack, time, life); farSide(rear);
    use(pFront, time, life); gl.uniform1f(pFront.U.uBehind, 0); gl.bindTexture(gl.TEXTURE_2D, fbBack.tex); gl.cullFace(gl.BACK);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbScene.fb); gl.viewport(0, 0, box.w, box.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniform1f(pFront.U.uLin, 1); part(rear); gl.uniform1f(pFront.U.uLin, 0);   // the rear part, kept as a picture to be seen through the near part
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, box.w, box.h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); part(rear);                                  // and drawn to the screen
    gl.bindTexture(gl.TEXTURE_2D, null); use(pBack, time, life); farSide(near);
    use(pFront, time, life); gl.uniform1f(pFront.U.uBehind, 1); gl.bindTexture(gl.TEXTURE_2D, fbBack.tex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, fbScene.tex); gl.activeTexture(gl.TEXTURE0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, box.w, box.h); gl.clear(gl.DEPTH_BUFFER_BIT); gl.cullFace(gl.BACK); part(near);                                    // the near part over it, with the rear part bent through its glass
  }

  /* ---------- Motion: one loop, one clock ---------- */
  var IDLE_YAW = 4 * D2R, IDLE_PITCH = 2 * D2R, T_YAW = 28, T_PITCH = 25;         // the idle sway: its reach and how long one sway takes, in seconds
  var PTR_YAW = 6 * D2R, PTR_PITCH = 3 * D2R, STIFF = 4.2;                        // the pointer's reach, and how briskly the spring follows (higher = quicker)
  var running = false, visible = false, raf = 0, last = 0, clock = 0, life = 0, failed = false;
  var tYaw = 0, tPitch = 0, yaw = 0, pitch = 0, vYaw = 0, vPitch = 0;             // pointer: where it asks the sculpture to be, where the sculpture has got to, how fast it is turning
  var slowT = 0, slowN = -40, stats = { frames: 0, slow: 0, worst: 0 };
  function step(dt) {                                                                // the whole of the motion: advance the clock and the spring by dt, then draw
    clock += dt; life = Math.min(1, life + dt * 0.35);                              // the sway eases in over the first seconds, so the first frames lie on the still
    var ease = life * life * (3 - 2 * life), n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, i;
    for (i = 0; i < n; i++) {                                                       // a critically damped spring, stepped finely so it behaves the same at any frame rate
      vYaw += (-2 * STIFF * vYaw - STIFF * STIFF * (yaw - tYaw)) * h; yaw += vYaw * h;
      vPitch += (-2 * STIFF * vPitch - STIFF * STIFF * (pitch - tPitch)) * h; pitch += vPitch * h;
    }
    var iy = IDLE_YAW * Math.sin(clock * 2 * Math.PI / T_YAW) * ease, ip = IDLE_PITCH * Math.sin(clock * 2 * Math.PI / T_PITCH) * ease;
    draw(iy + yaw, ip + pitch, clock, ease);
  }
  function tick(now) {
    raf = 0; if (!running) return;
    var raw = (now - last) / 1000; last = now;
    step(raw > 0 && raw < 0.1 ? raw : 1 / 60);                                      // a long gap (another tab, a stall) counts as one ordinary frame: nothing lurches
    stats.frames++; if (raw > stats.worst && stats.frames > 5) stats.worst = raw; if (raw > 0.034) stats.slow++;
    if (slowN >= 0) slowT += raw;
    if (++slowN === 60) {                                                            // keeping up? If not, draw at the screen's own size; if still not, hand back to the still
      if (slowT / 60 > 0.024) { if (over > 1) { over = 1; layout(); } else { fail(); return; } }
      slowT = 0; slowN = 0;
    }
    raf = requestAnimationFrame(tick);
  }
  function setRunning(on) {
    on = on && visible && !document.hidden && !failed && !media.classList.contains('resting');
    if (on === running) return;
    running = on;
    if (on) { last = performance.now(); slowN = -20; slowT = 0; if (!raf) raf = requestAnimationFrame(tick); }
  }
  function fail() { failed = true; running = false; media.classList.remove('live'); }
  function point(e) {
    if (e.pointerType === 'touch') return;
    var b = stage.getBoundingClientRect(), nx = (e.clientX - b.left) / b.width * 2 - 1, ny = (e.clientY - b.top) / b.height * 2 - 1;   // where the pointer is in the hero: -1..1 across, -1..1 down
    tYaw = PTR_YAW * Math.max(-1, Math.min(1, nx)); tPitch = PTR_PITCH * Math.max(-1, Math.min(1, ny));
  }
  function release() { tYaw = 0; tPitch = 0; }                                       // pointer gone: the spring lets go; the idle sway carries on untouched
  function start() {
    try { if (!setup()) return; layout(); draw(0, 0, 0, 0); if (gl.getError()) throw new Error('draw'); } catch (err) { if (window.console) console.warn('hero3d:', err.message); return; }
    media.classList.add('live');                                                     // style.css fades the canvas in and the still out
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); fail(); });
    if (window.ResizeObserver) new ResizeObserver(function () { if (gl && !failed) { layout(); if (!running) draw(yaw, pitch, clock, life); } }).observe(media); else window.addEventListener('resize', layout);
    stage.addEventListener('pointermove', point, { passive: true }); stage.addEventListener('pointerleave', release, { passive: true });
    root.addEventListener('mouseleave', release); window.addEventListener('blur', release);
    document.addEventListener('visibilitychange', function () { setRunning(true); });
    if (window.MutationObserver) new MutationObserver(function () { setRunning(true); }).observe(media, { attributes: true, attributeFilter: ['class'] });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; setRunning(visible); }).observe(hero); else visible = true;
    setRunning(true);
  }
  /* For checking and recording only (nothing on the page calls these): the state, one still at a given turn, and the motion
     advanced by hand one exact step at a time with the pointer at a given place in the hero. */
  media.hero3d = { stats: stats, state: function () { return { running: running, failed: failed, over: over, clock: clock, yaw: yaw, pitch: pitch, target: [tYaw, tPitch], pixels: box && box.px, canvas: [canvas.width, canvas.height] }; },
    still: function (y, p) { if (gl) { running = false; draw(y || 0, p || 0, 0, 0); } },
    advance: function (dt, nx, ny) { if (!gl) return; running = false; if (nx == null) release(); else { tYaw = PTR_YAW * nx; tPitch = PTR_PITCH * ny; } step(dt); } };

  if (mq('(prefers-reduced-motion: reduce)') || root.classList.contains('lite') || !mq(LIVE) || !window.WebGLRenderingContext) return;   // the still stays
  if (document.readyState === 'complete') setTimeout(start, 300); else window.addEventListener('load', function () { setTimeout(start, 300); });
})();
'''
TAIL = TAIL.replace('@VERT@', VERT).replace('@BACKF@', BACKF).replace('@FRONTF@', FRONTF.replace("'", "\\'"))
js = HEAD + helpers + '\n\n' + shape + '\n' + build + TAIL
open(out, 'w').write(js)
print('wrote %s (%d bytes) from %s' % (out, len(js), os.path.basename(src)))
