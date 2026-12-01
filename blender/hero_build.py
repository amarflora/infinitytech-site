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
    ior=1.6,                    # how strongly the glass bends light (dense optical glass; real sapphire is about 1.77)
    tr=0.1, tg=0.3, tb=0.99,    # the colour the surface gives light each time it is crossed (was 0.02/0.09/0.8: almost all the blue came from here, so thin and thick glass looked alike)
    ar=0.004, ag=0.02, ab=0.6, density=18.0,   # absorption inside, by path length: thin glass stays clear, thick glass goes deep sapphire (was density 1: hardly any)
    scatter=0.4, sc=0.6, wrap=1.5,            # light scattered inside the glass (what makes it glow rather than only pass light): how much, how fast it builds with depth, how far round it wraps
    # the studio
    front=1.0, back=1.0,        # the sheets in front (reflections) and sheets behind the sculpture (none in this version)
    amb=1.5,                    # the dark of the room, seen through the glass where no sheet is
    rnorm=2.0,                  # reflections on surfaces seen face-on (real glass: faint; 3.4 made a cloudy sheen) ...
    refl=3.4,                   # reflections on the near surface (the glass and its clear coat together)
    inner=0.8,                  # the same sheets met again on the inside of the far wall
    travel=0.0,                 # the soft light that travels round the loop (0 = none)
    # the estimate of the path inside
    maxlen=1.1,                 # the longest path through the glass that is believed (the estimate fails at grazing angles)
    rim=0.55,                   # where the softbox's soft rim begins (higher = a crisper edge)
    flat=1.0, flatk=0.55,       # the big overhead light: 0 = a soft cone (smears), 1 = a softbox with a soft but defined edge; flatk scales its strength to match
    behind=1.6,                 # how clearly the further strand shows through the nearer one where they cross
    edge=0.2,                   # the last sliver of the outline (where the surface is seen this edge-on) fades out smoothly: no pixel steps along it as it moves
    side=1.0, sidelen=0.8,      # a ray that reaches the side of the band instead of its far face is thrown back across it (side: 0 off, 1 on), crossing this much more glass
    tirlen=0.6,                 # light thrown back inside at the far wall crosses the glass again: about this much more of it
    # the view transform (AgX, as the Blender still's)
    expo=0.82,                  # exposure: Blender's light values into the tone curve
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
for n_, (loc, size, col, st, soft) in enumerate(FRONT):
    g, dv = sheet_glsl(loc, size, col, st * GLASS['front'] * (GLASS['flatk'] if n_ == 0 else 1.0), soft)
    if n_ == 0 and GLASS['flat'] > 0: g = g.replace('*sheet(o,d,', '*sheetF(o,d,').replace(');', ',%s);' % fl(GLASS['flat']), 1)
    front_glsl += g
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
BACKF = ("precision highp float;uniform float uZN;varying vec3 vPos;varying vec3 vNor;varying vec3 vDat;"
         "void main(){vec3 N=normalize(vNor);float d=clamp((-vPos.z-uZN)/%(ZS)s,0.0,0.9999)*255.0;gl_FragColor=vec4(N.xy*0.5+0.5,floor(d)/255.0,fract(d));}") % P
FRONTF = ("precision highp float;uniform float uTime;uniform float uLife;uniform vec2 uAct;uniform vec2 uRes;uniform float uBehind;uniform float uLin;uniform vec4 uWin;uniform float uZN;uniform vec3 uShift;uniform mat4 uVP;uniform sampler2D tBack;uniform sampler2D tScene;"
 "varying vec3 vPos;varying vec3 vNor;varying vec3 vDat;"
 "const vec3 SIGMA=%(SIGMA)s;const vec3 TINT=%(TINT)s;"
 "float sheetF(vec3 o,vec3 d,vec3 c,vec3 n,vec3 ax,vec3 ay,vec2 h,float pw,float fl){float dn=dot(d,n);dn=abs(dn)<0.0001?0.0001:dn;float t=dot(c+uShift-o,n)/dn;vec3 q=o+d*t-c-uShift;float r=length(vec2(dot(q,ax),dot(q,ay))/h);return mix(pow(max(1.0-r,0.0),pw),1.0-smoothstep(%(rim)s,1.0,r),fl)*step(0.0,t);}"
 "float sheet(vec3 o,vec3 d,vec3 c,vec3 n,vec3 ax,vec3 ay,vec2 h,float pw){float dn=dot(d,n);dn=abs(dn)<0.0001?0.0001:dn;float t=dot(c+uShift-o,n)/dn;vec3 q=o+d*t-c-uShift;vec2 p=vec2(dot(q,ax),dot(q,ay))/h;return pow(max(1.0-length(p),0.0),pw)*step(0.0,t);}"
 "vec3 envR(vec3 o,vec3 d){vec3 c=%(AMB)s;%(front)sreturn c;}"                                                                  # what a reflection sees: the dark room and the sheets in front
 "vec3 envT(vec3 o,vec3 d){vec3 c=envR(o,d);%(back)sreturn c;}"                                                                   # what a ray through the glass ends on: those, and the sheets behind
  # the view transform: AgX (as the Blender still's), so a very bright blue runs towards a lighter blue instead of staying electric
 "vec3 tone(vec3 x){x=mat3(%(m00)s,0.0423282,0.0423757,0.0784336,%(m11)s,0.0784336,%(br)s,%(bg)s,0.879143)*x;"
 "x=clamp((log2(max(x,vec3(1e-10)))+12.47393)/16.5,0.0,1.0);x=clamp((x-%(pivot)s)*%(contrast)s+%(pivot)s,0.0,1.0);vec3 x2=x*x;vec3 x4=x2*x2;"
 "x=15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+0.4298*x2+0.1191*x-0.00232;"
 "x=mat3(1.19687900512017,-0.0528968517574562,-0.0529716355144438,-0.0980208811401368,1.15190312990417,-0.0980434501171241,-0.0990297440797205,-0.0989611768448433,1.15107367264116)*x;return clamp(x,0.0,1.0);}"
 "void main(){vec3 N=normalize(vNor);vec3 I=normalize(vPos);float ndv=max(dot(N,-I),0.0);vec2 uv=gl_FragCoord.xy/uRes;"
 "vec4 b0=texture2D(tBack,uv);float has0=step(b0.b+b0.a,1.99);float tz=mix(0.13,max(uZN+(b0.b*255.0+b0.a)/255.0*%(ZS)s+vPos.z,0.0),has0);"    # glass along the line of sight: from this surface to the far one
 "vec3 T=refract(I,N,1.0/%(ior)s);float len=clamp(tz/max(-T.z,0.3),0.015,%(maxlen)s);"                                    # bent into the glass, and how far it travels inside
 "vec3 P2=vPos+T*len;vec4 q=uVP*vec4(P2,1.0);vec2 uv2=q.xy/q.w*0.5+0.5;vec4 b2=texture2D(tBack,uv2);float has2=step(b2.b+b2.a,1.99);"   # where it meets the far surface, on screen
 "vec2 nb=mix(mix(-N.xy,b0.rg*2.0-1.0,has0),b2.rg*2.0-1.0,has2);vec3 Nb=vec3(nb,-sqrt(max(1.0-dot(nb,nb),0.0)));"         # which way the far surface faces there
 "float sd=has0*(1.0-has2)*%(side)s;vec3 Ts=mix(T,vec3(-T.xy,T.z),sd);"                                                              # it left through the side of the band: thrown back across (glass always does this at such an angle)
 "vec3 To=refract(Ts,-Nb,%(ior)s);float tir=step(dot(To,To),0.0001);vec3 D=mix(To,reflect(Ts,-Nb),tir);"                    # bent out again (or, past the critical angle, thrown back inside)
 "vec3 behind=envT(P2,D);"
 "if(uBehind>0.5){vec4 sc=texture2D(tScene,uv2);float bw=smoothstep(0.0,0.02,fract(vDat.x-uWin.z))*smoothstep(0.0,0.02,fract(uWin.w-vDat.x))*(1.0-smoothstep(uWin.y*0.6,uWin.y,0.5-abs(fract(vDat.x-uWin.x)-0.5)));behind=mix(behind,sc.rgb*sc.rgb*4.0*%(behind)s,sc.a*(1.0-tir)*bw);}"       # another strand behind this one is seen through it, bent
 "vec3 tr=exp(-SIGMA*len*(1.0+sd*%(sidelen)s))*TINT;"                                                                                          # what the sapphire lets through over that distance
 "float px=fract(vDat.x-uTime*0.028)-0.5;float trav=exp(-px*px*55.0)*uLife*%(travel)s;"
  "vec3 e=vec3(0.0);%(glow)svec3 scat=e*TINT*(1.0-exp(-len*%(sc)s))*(1.0+trav*3.0)*%(scatter)s;"                                   # light scattered inside the glass: every sheet lights the body a little, wrapped round it
 "float F=%(F0)s+(1.0-%(F0)s)*pow(1.0-ndv,5.0);vec3 refl=envR(vPos,reflect(I,N))*mix(%(rnorm)s,%(refl)s,(1.0-ndv)*(1.0-ndv));"
 "float fb=%(F0)s+(1.0-%(F0)s)*pow(1.0-max(dot(T,-Nb),0.0),5.0);vec3 inner=envR(vPos,reflect(T,-Nb)*vec3(1.0,1.0,-1.0))*fb*tr*tr*%(inner)s;"   # the sheets in front met again on the inside of the far wall
 "vec3 c=refl*F+(behind*tr*mix(vec3(1.0),exp(-SIGMA*%(tirlen)s),tir)+scat+inner)*(1.0-F);"
 "if(uLin>0.5){gl_FragColor=vec4(sqrt(clamp(c*0.25,0.0,1.0)),1.0);}else{float ea=smoothstep(0.0,%(edge)s,ndv);gl_FragColor=vec4(tone(c*%(expo)s)*ea,ea);}}") % P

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

   Motion: one loop on one clock, one orientation, built the same way every frame:
       orientation = (idle sway + pointer turn) . (the visitor's own turn) . (the hero's angle: the camera's view)
   Idle: a slow ellipse, about 5 degrees side to side and 2 up and down, once every 28 seconds (plain sines of the
   clock: no start, end or loop point). Pointer: up to about 9 and 4.5 degrees towards it, on a critically damped spring
   (it lags, glides and settles; it cannot overshoot or shake), let go smoothly when the pointer leaves. Both are kept
   softly clear of the hero's words, measured on the real text for each screen. The visitor's turn: drag on the glass
   (no button, no mode) to turn it all the way round and to tilt it (held to 35 degrees); a throw glides on a little;
   where it is left, it stays, and the sway carries on round it. "Reset view" (shown once it is turned well away),
   a double-click on the glass, Home or Esc bring it back the shortest way. The keys turn it from the keyboard target over
   the glass. The pointer turn fades out while the glass is held and back in after, so it never pulls the sculpture away.
   Nothing else moves the sculpture: no CSS animation, no scroll-linked transform, no second loop. It turns about its
   own centre and never changes size; the camera never moves.

   The clock only runs while the hero is on screen and the tab is visible, and a long gap between frames counts as a
   short one, so nothing jumps after a pause. Reduced motion: no sway, no pointer turn, no glide; the sculpture moves only
   while it is being turned, and nothing is drawn in between. The still stays for: data saver and low-power devices, no
   WebGL, and any device that cannot keep the frame rate up (the script notices and hands back to the still). */
(function () {
  'use strict';
  var media = document.querySelector('.hero-media'), stage = document.querySelector('.hero-stage'), hero = document.querySelector('.hero');
  var canvas = media && media.querySelector('.hero-canvas');
  if (!canvas || !stage || !hero) return;
  var root = document.documentElement, mq = window.matchMedia ? function (q) { return window.matchMedia(q).matches; } : function () { return false; };

'''

TAIL = r'''
  var VERT = '@VERT@';
  var BACKF = '@BACKF@';
  var FRONTF = '@FRONTF@';

  /* ---------- The camera: the Blender scene's (infinity_hero.py), so the live picture matches the still ----------
     The same direction round the sculpture for every picture; the upright picture (phones, upright tablets) is taken
     from nearer, with its own lens shift. */
  var D2R = Math.PI / 180, TAN = 18 / 38, AZ = 55 * D2R, EL = 18 * D2R, ROLL = -32 * D2R;   // TAN: half the sensor over the lens, along the picture's longer side
  var CAMS = { wide: { dist: 4.55, sx: -0.205, sy: 0.02 }, upright: { dist: 3.25, sx: 0.04, sy: -0.06 } }, cam = CAMS.wide;
  var dir = [Math.sin(AZ) * Math.cos(EL), Math.sin(EL), Math.cos(AZ) * Math.cos(EL)];          // from the sculpture towards the camera, in its own axes (x right, y up, z to the front)
  var fw = [-dir[0], -dir[1], -dir[2]], r0 = norm(cross(fw, [0, 1, 0])), u0 = cross(r0, fw), cr = Math.cos(ROLL), sr = Math.sin(ROLL);
  var RX = [r0[0] * cr + u0[0] * sr, r0[1] * cr + u0[1] * sr, r0[2] * cr + u0[2] * sr], UY = [-r0[0] * sr + u0[0] * cr, -r0[1] * sr + u0[1] * cr, -r0[2] * sr + u0[2] * cr];
  var VIEW = [RX, UY, dir], OFF = [0, 0, -cam.dist];                                         // rows: the camera's right, up and backward; the sculpture's centre is straight ahead of it

  /* What part of the Blender frame the page shows, read from the still itself: which picture (wide, 4:3 or upright), the
     box it fills (on phones only the upper part of the hero) and its object-position. The live picture is drawn into a
     box with the same rules (.hero-glass), so the two lie exactly on each other at every screen size. */
  var WIN = [-1, 1, -1, 1], BOX = null, glass = media.querySelector('.hero-glass') || canvas.parentNode;
  function pct(s, d) { return s && /%$/.test(s) ? parseFloat(s) / 100 : d; }
  function framing() {
    var img = media.querySelector('.hero-art img'), b = glass.getBoundingClientRect(), A = img && img.naturalWidth ? img.naturalWidth / img.naturalHeight : 1.6, up = A < 1;
    cam = up ? CAMS.upright : CAMS.wide; OFF[2] = -cam.dist;
    var tx = up ? TAN * A : TAN, ty = up ? TAN : TAN / A, cx = 2 * TAN * cam.sx, cy = 2 * TAN * cam.sy, op = img ? getComputedStyle(img).objectPosition.split(' ') : [];
    var px = pct(op[0], 1), py = pct(op[1], 0.5), a = b.width / Math.max(1, b.height), l = cx - tx, r = cx + tx, bo = cy - ty, t = cy + ty;
    if (a >= A) { var vis = 2 * ty * A / a; t -= (2 * ty - vis) * py; bo = t - vis; } else { var vw = 2 * tx * a / A; l += (2 * tx - vw) * px; r = l + vw; }
    WIN = [l, r, bo, t]; BOX = b;
  }
  function frustum(l, r, b, t) { var n = 1, fa = 40; return new Float32Array([2 * n / (r - l), 0, 0, 0, 0, 2 * n / (t - b), 0, 0, (r + l) / (r - l), (t + b) / (t - b), -(fa + n) / (fa - n), -1, 0, 0, -2 * fa * n / (fa - n), 0]); }

  /* ---------- Renderer ---------- */
  var HALF = 0, gl = null, mesh = null, pBack = null, pFront = null, fbBack = null, fbScene = null, VP = null;
  function program(vs, fs) {
    function sh(type, src) { var o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o) || 'shader'); return o; }
    var p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    ['aPos', 'aNor', 'aDat'].forEach(function (n, i) { gl.bindAttribLocation(p, i, n); });
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link');
    var U = {}; ['uVP', 'uRot', 'uOff', 'uTime', 'uLife', 'uAct', 'uRes', 'uBehind', 'uLin', 'uWin', 'uZN', 'uShift', 'tBack', 'tScene'].forEach(function (n) { U[n] = gl.getUniformLocation(p, n); });
    return { p: p, U: U };
  }
  function target(fine, smooth) {                                       // a picture to draw into and read back from, with its own depth (fine: half-float, where the device can draw into one)
    var t = { fb: gl.createFramebuffer(), tex: gl.createTexture(), rb: gl.createRenderbuffer(), w: 0, h: 0, type: fine && HALF ? HALF : gl.UNSIGNED_BYTE };
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    var f = smooth ? gl.LINEAR : gl.NEAREST; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);   // the picture of the further strand is read smoothly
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
    /* Where the band is cut into the two parts that are drawn one after the other (see crossing()). The hero is turned
       all the way round, so both cuts must lie well away from where the band passes itself (about 4.5% and 55% of the
       way round): halfway between, at the far end of each loop, 6.5 and 17.5 control points round. sculpture.js cuts at
       6.5 and at the loop's own start, which suits the lower sculpture's narrow range of angles; here that second cut lay
       right beside the crossing, and seen from behind the further strand read a far wall that jumped at the cut, so a
       strip of it showed false total internal reflection: a grey seam across the band (and a hard pale band from the
       front). The second part now runs on past the loop's start, so it is drawn in two pieces (part()). */
    mesh.ns = mesh.order[0][0] + mesh.order[0][1];
    var CUT1 = Math.round(6.5 * mesh.ns / NC), CUT2 = Math.round(17.5 * mesh.ns / NC);
    mesh.order = [[CUT1, CUT2 - CUT1], [CUT2, mesh.ns - CUT2 + CUT1]];
    var vb = gl.createBuffer(), ib = gl.createBuffer(), bytes = mesh.stride * 4;
    gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, mesh.data, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.idx, gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 3], [2, 3, 6]].forEach(function (a) { gl.enableVertexAttribArray(a[0]); gl.vertexAttribPointer(a[0], a[1], gl.FLOAT, false, bytes, a[2] * 4); });
    var hf = gl.getExtension('OES_texture_half_float'), hc = hf && (gl.getExtension('EXT_color_buffer_half_float') || gl.getExtension('WEBGL_color_buffer_float'));
    HALF = hf && hc ? hf.HALF_FLOAT_OES : 0;                       // the far wall's facing kept finer than 8 bits: with 8, the light bent out through it falls into visible steps
    fbBack = target(true); fbScene = target(false, true);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    return true;
  }
  /* The canvas covers only the part of the box the sculpture can reach (its outline under every turn it can be given,
     plus a little for the soft edge), and is drawn finer than the screen: lines of light thinner than a pixel otherwise
     break into steps as they move. Until the visitor turns it by hand, only the reach of the sway and the pointer. */
  var over = mq('(pointer: coarse)') || mq('(max-width: 960px)') ? 1 : 2, box = null, wide = false, OUT = null, CL = null, MAXPX = mq('(max-width: 960px)') ? 2.5e6 : 6e6, RAD = RT * WIDE * 1.05;
  function outline() {                                          // points round the sculpture's outline, and along its middle, in its own axes
    OUT = []; CL = []; var i, k;
    for (i = 0; i < NC * 4; i++) {
      var fr = frame(i / 4);
      for (k = 0; k < 4; k++) { var d = k < 2 ? fr.W : fr.F, q = (k % 2 ? -1 : 1) * (k < 2 ? RAD : RT * THIN * 1.05); OUT.push(fr.p[0] + d[0] * q, fr.p[1] + d[1] * q, fr.p[2] + d[2] * q); }
    }
    for (i = 0; i < NC * 8; i++) { var p = frame(i / 8).p; CL.push(p[0], p[1], p[2]); }
  }
  function rxy(yaw, pitch, o) { var cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch); o[0] = cy; o[1] = 0; o[2] = sy; o[3] = sp * sy; o[4] = cp; o[5] = -sp * cy; o[6] = -cp * sy; o[7] = sp; o[8] = cp * cy; return o; }   // a turn about the screen's upright, then its level
  function mul(a, b, o) { for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) o[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]; return o; }
  var MA = new Float32Array(9), MB = new Float32Array(9), MC = new Float32Array(9), TMP = new Float32Array(9), ROT = new Float32Array(9);
  function orient(dy, dp, oy, op, R) {                          // R = (sway and pointer) . (the visitor's turn) . (the camera's view): one orientation, built the same way every frame
    mul(rxy(oy, op, MA), rxy(dy, dp, MB), MC);
    for (var c = 0; c < 3; c++) { var v0 = VIEW[0][c], v1 = VIEW[1][c], v2 = VIEW[2][c]; R[c * 3] = MC[0] * v0 + MC[1] * v1 + MC[2] * v2; R[c * 3 + 1] = MC[3] * v0 + MC[4] * v1 + MC[5] * v2; R[c * 3 + 2] = MC[6] * v0 + MC[7] * v1 + MC[8] * v2; }
    return R;
  }
  function extent(yaw, pitch, e) {                              // grows e = [x0, x1, y0, y1] (the camera's own units) by the outline at that turn
    var R = orient(yaw, pitch, 0, 0, TMP), i;
    for (i = 0; i < OUT.length; i += 3) {
      var p0 = OUT[i], p1 = OUT[i + 1], p2 = OUT[i + 2], z = -(R[2] * p0 + R[5] * p1 + R[8] * p2 + OFF[2]);
      var sx = (R[0] * p0 + R[3] * p1 + R[6] * p2 + OFF[0]) / z, sy = (R[1] * p0 + R[4] * p1 + R[7] * p2 + OFF[1]) / z;
      if (sx < e[0]) e[0] = sx; if (sx > e[1]) e[1] = sx; if (sy < e[2]) e[2] = sy; if (sy > e[3]) e[3] = sy;
    }
    return e;
  }
  function reach(full) {                                        // everywhere it can be: under the sway and the pointer, or (full) turned any way by hand as well
    var e = [9, -9, 9, -9], Y = IDLE_YAW + PTR_YAW, P = IDLE_PITCH + PTR_PITCH, i, j;
    if (full) { for (i = 0; i < 72; i++) for (j = -2; j <= 2; j++) extent(i / 72 * 2 * Math.PI, j / 2 * (PMAX + P), e); }
    else for (i = -4; i <= 4; i++) for (j = -2; j <= 2; j++) extent(i / 4 * Y, j / 2 * P, e);
    return e;
  }
  function px(x) { return BOX.left + (x - WIN[0]) / (WIN[1] - WIN[0]) * BOX.width; }
  function py(y) { return BOX.top + (WIN[3] - y) / (WIN[3] - WIN[2]) * BOX.height; }
  function toPage(e) { return { left: px(e[0]), right: px(e[1]), top: py(e[3]), bottom: py(e[2]) }; }
  function project(dy, dp, oy, op) {                            // the outline at that turn, as points on the page: [x, y, x, y, ...]
    var R = orient(dy, dp, oy || 0, op || 0, TMP), o = [], i;
    for (i = 0; i < OUT.length; i += 3) { var p0 = OUT[i], p1 = OUT[i + 1], p2 = OUT[i + 2], z = -(R[2] * p0 + R[5] * p1 + R[8] * p2 + OFF[2]); o.push(px((R[0] * p0 + R[3] * p1 + R[6] * p2 + OFF[0]) / z), py((R[1] * p0 + R[4] * p1 + R[7] * p2 + OFF[1]) / z)); }
    return o;
  }
  function glassAt(x, y) {                                      // is this point of the page on the sculpture as it is drawn now?
    if (!CL || !BOX) return false;
    var k = BOX.width / (WIN[1] - WIN[0]), i;
    for (i = 0; i < CL.length; i += 3) {
      var p0 = CL[i], p1 = CL[i + 1], p2 = CL[i + 2], z = -(ROT[2] * p0 + ROT[5] * p1 + ROT[8] * p2 + OFF[2]);
      var dx = px((ROT[0] * p0 + ROT[3] * p1 + ROT[6] * p2 + OFF[0]) / z) - x, dy = py((ROT[1] * p0 + ROT[4] * p1 + ROT[7] * p2 + OFF[1]) / z) - y, r = RAD / z * k + 10;
      if (dx * dx + dy * dy < r * r) return true;
    }
    return false;
  }
  function layout(full) {
    if (full != null) wide = full;
    framing(); var b = BOX; if (!b.width || !b.height) return;
    var w = WIN, e = reach(wide), mx = (e[1] - e[0]) * 0.03, my = (e[3] - e[2]) * 0.03;
    var x0 = Math.max(w[0], e[0] - mx), x1 = Math.min(w[1], e[1] + mx), y0 = Math.max(w[2], e[2] - my), y1 = Math.min(w[3], e[3] + my);
    var L = (x0 - w[0]) / (w[1] - w[0]), R = (x1 - w[0]) / (w[1] - w[0]), T = (w[3] - y1) / (w[3] - w[2]), B = (w[3] - y0) / (w[3] - w[2]);
    canvas.style.transform = 'translate(' + (L * 100).toFixed(3) + '%,' + (T * 100).toFixed(3) + '%) scale(' + (R - L).toFixed(5) + ',' + (B - T).toFixed(5) + ')';   // placed by a transform, not by its box: growing or shrinking it is never a layout shift
    var dpr = Math.min(window.devicePixelRatio || 1, 2), sc = Math.min(dpr * over, 3), cw = (R - L) * b.width * sc, ch = (B - T) * b.height * sc;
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
    var A = mesh.order[0], B = mesh.order[1], NS = mesh.ns, SUB = NS / NC, P = [], best = 1e9, bi = 0, bj = 0, i, j;
    for (i = 0; i < NS; i++) P.push(frame(i / SUB).p);
    for (i = B[0]; i < B[0] + B[1]; i++) for (j = A[0]; j < A[0] + A[1]; j++) {   // a part may run on past the loop's start: rings are taken round the loop
      var ii = i % NS, jj = j % NS, dk = Math.abs(ii - jj) / NS; dk = Math.min(dk, 1 - dk); if (dk < 0.15) continue;
      var dx = P[ii][0] - P[jj][0], dy = P[ii][1] - P[jj][1], dz = P[ii][2] - P[jj][2], d = dx * dx + dy * dy + dz * dz;
      if (d < best) { best = d; bi = ii; bj = jj; }
    }
    CROSS = { a: P[bj], b: P[bi], winA: [bj / NS, 0.085, A[0] / NS, (A[0] + A[1]) % NS / NS], winB: [bi / NS, 0.085, B[0] / NS, (B[0] + B[1]) % NS / NS] };
  }
  function depth(p) { return ROT[2] * p[0] + ROT[5] * p[1] + ROT[8] * p[2] + OFF[2]; }
  function use(pr, time, life) {
    gl.useProgram(pr.p); gl.uniformMatrix4fv(pr.U.uVP, false, VP); gl.uniformMatrix3fv(pr.U.uRot, false, ROT); gl.uniform3f(pr.U.uOff, OFF[0], OFF[1], OFF[2]);
    if (pr.U.uZN) gl.uniform1f(pr.U.uZN, cam.dist - 1.9); if (pr.U.uShift) gl.uniform3f(pr.U.uShift, 0, 0, 4.55 - cam.dist);   // the studio stays where it is when the camera stands nearer
    if (pr.U.uTime) gl.uniform1f(pr.U.uTime, time); if (pr.U.uLife) gl.uniform1f(pr.U.uLife, life); if (pr.U.uAct) gl.uniform2f(pr.U.uAct, 0, 0); if (pr.U.uRes) gl.uniform2f(pr.U.uRes, box.w, box.h);
    if (pr.U.tBack) gl.uniform1i(pr.U.tBack, 0); if (pr.U.tScene) gl.uniform1i(pr.U.tScene, 1);
  }
  function piece(a, n) { gl.drawElements(gl.TRIANGLES, n * mesh.per, gl.UNSIGNED_SHORT, a * mesh.per * 2); }
  function part(o) { var NS = mesh.ns, a = (o[0] % NS + NS) % NS, n = Math.min(o[1], NS); if (a + n > NS) { piece(a, NS - a); piece(0, a + n - NS); } else piece(a, n); }   // a stretch of the band; one that runs on past the loop's start in two pieces
  function farSide(o) {                                         // a strand's far surface: its facing and distance, into the buffer
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbBack.fb); gl.viewport(0, 0, box.w, box.h); gl.clearColor(0.5, 0.5, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.cullFace(gl.FRONT);
    var E = 30;                                                 // with some of the band either side of each cut, so a ray that leaves near a cut still finds its far wall
    part([o[0] - E, o[1] + 2 * E]);
  }
  function draw(time, life) {                                   // draws the sculpture at the orientation in ROT
    var A = mesh.order[0], B = mesh.order[1], first = A, second = B, win = CROSS.winB;
    if (depth(CROSS.b) < depth(CROSS.a)) { first = B; second = A; win = CROSS.winA; }
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null);
    use(pBack, time, life); farSide(first);
    use(pFront, time, life); gl.uniform1f(pFront.U.uBehind, 0); gl.bindTexture(gl.TEXTURE_2D, fbBack.tex); gl.cullFace(gl.BACK);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbScene.fb); gl.viewport(0, 0, box.w, box.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniform1f(pFront.U.uLin, 1); part(first); gl.uniform1f(pFront.U.uLin, 0);   // the further part, kept as a picture to be seen through the nearer one
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, box.w, box.h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND); part(first); gl.disable(gl.BLEND);   // and drawn to the screen (blended: its outline fades)
    gl.bindTexture(gl.TEXTURE_2D, null); use(pBack, time, life); farSide(second);
    use(pFront, time, life); gl.uniform1f(pFront.U.uBehind, 1); gl.uniform4f(pFront.U.uWin, win[0], win[1], win[2], win[3]); gl.bindTexture(gl.TEXTURE_2D, fbBack.tex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, fbScene.tex); gl.activeTexture(gl.TEXTURE0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, box.w, box.h); gl.cullFace(gl.BACK); gl.enable(gl.BLEND); part(second); gl.disable(gl.BLEND);   // the nearer part over it (depth kept, so wherever the first is in front it still hides the second)
  }

  /* ---------- Motion: one loop, one clock, one orientation ----------
       orientation = (idle sway + pointer turn) . (the visitor's own turn) . (the hero's own angle, the camera's view)
     The visitor's turn is kept when they let go; the sway carries on round it. The pointer turn fades out while they
     hold the glass and back in over a second after, so it never pulls the sculpture away from where it was left.
     Reduced motion: no sway, no pointer turn and no glide; the sculpture moves only while it is being turned, and is
     not drawn at all in between. */
  var IDLE_YAW = 5 * D2R, IDLE_PITCH = 2 * D2R, T_IDLE = 28;                    // the idle sway: about 5 degrees side to side and 2 up and down, one slow ellipse every 28 seconds
  var PTR_YAW = 9 * D2R, PTR_PITCH = 4.5 * D2R, STIFF = 3.6;                     // the pointer's reach, and how briskly its spring follows (higher = quicker)
  var PMAX = 35 * D2R, DRAG = 0.4 * D2R, VMAX = 240 * D2R, GLIDE = 4.5;          // turning it by hand: the tilt allowed, the turn per pixel dragged, the fastest throw, how quickly a throw dies away
  var MOTION = !mq('(prefers-reduced-motion: reduce)');
  var running = false, visible = false, raf = 0, last = 0, clock = 0, life = 0, failed = false, awake = false, idle = [0, 0], held = [0, 0], shown = [0, 0, 0, 0], frozen = null;
  var tYaw = 0, tPitch = 0, yaw = 0, pitch = 0, vYaw = 0, vPitch = 0, follow = 1;   // pointer: where it asks the sculpture to be, where the sculpture has got to, how fast it is turning; how much it counts
  var hand = { yaw: 0, pitch: 0, vy: 0, vp: 0, ty: 0, tp: 0, iy: 0, ip: 0, stiff: 18, hold: null, moved: 0 };   // the visitor's turn: where it is, its speed, where it is headed, the glide after a throw
  var slowT = 0, slowN = -40, stats = { frames: 0, slow: 0, worst: 0 };
  function step(dt) {                                                                // the whole of the motion: advance the clock and the springs by dt, then draw
    clock += dt; life = Math.min(1, life + dt * 0.35);                              // the sway eases in over the first seconds, so the first frames lie on the still
    var ease = life * life * (3 - 2 * life), n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, S = hand.stiff, i;
    if (!hand.hold) { hand.ty += hand.iy * dt; hand.tp += hand.ip * dt; var g = Math.exp(-GLIDE * dt); hand.iy *= g; hand.ip *= g; }   // a throw glides on and dies away
    if (hand.tp > PMAX) { hand.tp = PMAX; hand.ip = 0; } else if (hand.tp < -PMAX) { hand.tp = -PMAX; hand.ip = 0; }
    for (i = 0; i < n; i++) {                                                       // critically damped springs, stepped finely so they behave the same at any frame rate
      vYaw += (-2 * STIFF * vYaw - STIFF * STIFF * (yaw - tYaw)) * h; yaw += vYaw * h;
      vPitch += (-2 * STIFF * vPitch - STIFF * STIFF * (pitch - tPitch)) * h; pitch += vPitch * h;
      hand.vy += (-2 * S * hand.vy - S * S * (hand.yaw - hand.ty)) * h; hand.yaw += hand.vy * h;
      hand.vp += (-2 * S * hand.vp - S * S * (hand.pitch - hand.tp)) * h; hand.pitch += hand.vp * h;
    }
    follow = hand.hold ? Math.max(0, follow - dt / 0.25) : Math.min(1, follow + dt / 1.2);
    var f = follow * follow * (3 - 2 * follow), ph = clock * 2 * Math.PI / T_IDLE, m = MOTION ? ease : 0;
    /* the sway's ellipse, fitted inside the room that is clear of the words: centred on the hero's angle where there is
       room both ways, moved over (and if need be made smaller) where there is not, so it never stops against a limit */
    var ay = Math.min(IDLE_YAW, (LIM[1] - LIM[0]) / 2), ap = Math.min(IDLE_PITCH, (LIM[3] - LIM[2]) / 2);
    var cy = Math.max(LIM[0] + ay, Math.min(LIM[1] - ay, 0)), cp = Math.max(LIM[2] + ap, Math.min(LIM[3] - ap, 0));
    idle[0] = (cy + ay * Math.sin(ph)) * m; idle[1] = (cp + ap * Math.cos(ph)) * m;
    held[0] = soft(idle[0] + yaw * f, LIM[0], LIM[1]); held[1] = soft(idle[1] + pitch * f, LIM[2], LIM[3]);
    shown[0] = hand.yaw / D2R; shown[1] = hand.pitch / D2R; shown[2] = held[0] / D2R; shown[3] = held[1] / D2R;
    orient(hand.yaw, hand.pitch, held[0], held[1], ROT); draw(clock, ease);
    status();
  }
  function settled() { return !hand.hold && Math.abs(hand.yaw - hand.ty) + Math.abs(hand.pitch - hand.tp) < 2e-4 && Math.abs(hand.vy) + Math.abs(hand.vp) + Math.abs(hand.iy) + Math.abs(hand.ip) < 2e-3; }
  function tick(now) {
    raf = 0; if (!running) return;
    var raw = (now - last) / 1000; last = now;
    step(raw > 0 && raw < 0.1 ? raw : 1 / 60);                                      // a long gap (another tab, a stall) counts as one ordinary frame: nothing lurches
    stats.frames++; if (raw > stats.worst && stats.frames > 5) stats.worst = raw; if (raw > 0.034) stats.slow++;
    if (!MOTION && settled()) { awake = false; running = false; return; }        // reduced motion: nothing more to draw until the next touch
    /* Keeping up? Judged on ordinary frames only: a gap over 0.1 s is the browser pausing or throttling the page, not the
       drawing being slow. Under about 38 frames a second on average, draw at the screen's own size; under about 21 even
       then, hand back to the still. A steady 30 (Safari's Low Power Mode, some power-saving displays) is fine for a slow sway. */
    if (raw > 0 && raw < 0.1) { if (slowN >= 0) slowT += raw; slowN++; }
    if (slowN === 60) {
      var avg = slowT / 60;
      if (avg > 0.026 && over > 1) { over = 1; layout(); } else if (avg > 0.048 && MOTION) { fail(); return; }
      slowT = 0; slowN = 0;
    }
    raf = requestAnimationFrame(tick);
  }
  function setRunning(on) {
    on = on && visible && !document.hidden && !failed && !frozen && !media.classList.contains('resting') && (MOTION || awake);
    if (on === running) return;
    running = on;
    if (on) { last = performance.now(); slowN = -20; slowT = 0; if (!raf) raf = requestAnimationFrame(tick); }
  }
  function wake() { awake = true; setRunning(true); }
  function fail() {
    failed = true; running = false; media.classList.remove('live'); stage.classList.remove('has-3d', 'grab', 'dragging');
    [ui, orbit, help].forEach(function (el) { if (el && el.parentNode) el.parentNode.removeChild(el); }); ui = orbit = help = resetBtn = null;
  }
  var SR = null;
  function point(e) {
    if (e.pointerType === 'touch') return;
    var b = SR || (SR = stage.getBoundingClientRect()), nx = (e.clientX - b.left) / b.width * 2 - 1, ny = (e.clientY - b.top) / b.height * 2 - 1;   // where the pointer is in the hero: -1..1 across, -1..1 down
    if (MOTION) { tYaw = PTR_YAW * Math.max(-1, Math.min(1, nx)); tPitch = PTR_PITCH * Math.max(-1, Math.min(1, ny)); }
    if (!hand.hold) grab(glassAt(e.clientX, e.clientY) && !onCopy(e.clientX, e.clientY, COPY));
  }
  function release() { tYaw = 0; tPitch = 0; grab(false); }                          // pointer gone: the spring lets go; the idle sway carries on untouched
  var grabbing = false;
  function grab(on) { if (on !== grabbing) { grabbing = on; stage.classList.toggle('grab', on); } }

  /* ---------- Keeping clear of the words ----------
     On some screens the sculpture sits close to the headline. The sway and the pointer turn are held, softly, to the
     turns that come no closer to any word than 12 px (or than it already is at rest), measured on the actual text for
     this screen. The turn slows into that limit; it never stops dead. (Turned by hand, it goes where the visitor puts it.) */
  function lift(el, top) {                                      // how far an element (and its parents, up to the hero's text column) is moved by its entrance animation right now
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
  function onCopy(x, y, rs) { for (var i = 0; rs && i < rs.length; i++) { var q = rs[i]; if (x > q.left - 4 && x < q.right + 4 && y > q.top - 4 && y < q.bottom + 4) return true; } return false; }
  function gapTo(rs, yaw, pitch) {                              // the closest the outline (at that sway and pointer turn, from the front) comes to any of them, in pixels
    var pt = project(0, 0, yaw, pitch), b = 1e9, k, m;
    for (k = 0; k < pt.length; k += 2) for (m = 0; m < rs.length; m++) { var q = rs[m], dx = Math.max(q.left - pt[k], 0, pt[k] - q.right), dy = Math.max(q.top - pt[k + 1], 0, pt[k + 1] - q.bottom); if (dx * dx + dy * dy < b) b = dx * dx + dy * dy; }
    return Math.sqrt(b);
  }
  var LIM = [-9, 9, -9, 9], limStale = true, COPY = null;
  function limits() {
    if (!OUT || window.pageYOffset > 5) { limStale = true; return; }
    limStale = false;
    var rs = COPY = copyRects(), Y = IDLE_YAW + PTR_YAW, P = IDLE_PITCH + PTR_PITCH, T = Math.min(12, gapTo(rs, 0, 0) - 1), i;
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

  /* ---------- Turning it by hand: always on, no mode ----------
     Press on the glass and drag: across turns it round its upright, all the way round as often as you like; up and
     down tilts it (held to PMAX either way). Let go while moving and it glides on a little, then stays where it was
     left. Words and buttons keep working: a press on them, or anywhere off the glass, is left to the page. On touch
     screens a sideways drag turns it and an upward one still scrolls the page (touch-action: pan-y). The keys turn it
     when the sculpture has keyboard focus (it is in the tab order after the hero's buttons). "Reset view" appears once
     it has been turned well away from the hero's angle and brings it back the shortest way round. The camera never moves. */
  var ui = null, resetBtn = null, orbit = null, help = null, away = false, explored = false;
  var ICON_TURN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="12" rx="9" ry="3.6"/><path d="M12 3.2c2.2 0 4 3.9 4 8.8"/><path d="M14.2 9.9 16 12.2l1.9-2.2"/></svg>';
  var ICON_RESET = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4.5v4h4"/></svg>';
  function buildUI() {                                                               // made here, only where the live sculpture runs: the page itself carries none of it
    var at = stage.querySelector('.net-caption');
    orbit = document.createElement('div'); orbit.className = 'hero-orbit'; orbit.tabIndex = 0; orbit.setAttribute('role', 'group');
    orbit.setAttribute('aria-roledescription', '3D sculpture'); orbit.setAttribute('aria-label', 'The Infinity Tech sculpture'); orbit.setAttribute('aria-describedby', 'orbit-help');
    help = document.createElement('p'); help.className = 'sr-only'; help.id = 'orbit-help'; help.textContent = 'Drag it, or use the arrow keys, to turn it in 3D. Home or Escape brings it back to the front.';
    ui = document.createElement('div'); ui.className = 'hero-turn'; ui.innerHTML = '<p class="hero-turn-hint" aria-hidden="true">' + ICON_TURN + 'Drag to explore in 3D</p>';
    stage.insertBefore(orbit, at); stage.insertBefore(help, at); stage.insertBefore(ui, at);
    orbit.addEventListener('keydown', keys);
  }
  function showReset(on) {                                                           // "Reset view" exists only while the sculpture is turned well away
    if (on && !resetBtn) { resetBtn = document.createElement('button'); resetBtn.type = 'button'; resetBtn.className = 'hero-turn-reset'; resetBtn.innerHTML = ICON_RESET + 'Reset view'; resetBtn.addEventListener('click', home); ui.appendChild(resetBtn); }
    else if (!on && resetBtn) { var had = document.activeElement === resetBtn; ui.removeChild(resetBtn); resetBtn = null; if (had && orbit) orbit.focus(); }
  }
  try { explored = localStorage.getItem('it-hero-turned') === '1'; } catch (err) {}
  function home() {                                                                  // back to the hero's own angle, the shortest way round
    var k = Math.round(hand.yaw / (2 * Math.PI)); hand.yaw -= k * 2 * Math.PI; hand.ty = 0; hand.tp = 0; hand.iy = hand.ip = 0; hand.hold = null; hand.stiff = 3.8;
    stage.classList.remove('dragging'); wake();
  }
  function status() {                                                                // the hint and the reset button, and the canvas's reach, follow the turn (touched only when something changes)
    var y = hand.ty - Math.round(hand.ty / (2 * Math.PI)) * 2 * Math.PI, isAway = Math.abs(y) > 12 * D2R || Math.abs(hand.tp) > 8 * D2R;
    if (isAway !== away && ui) { away = isAway; showReset(away); ui.classList.toggle('away', away); }
    if (!explored && hand.moved > 20 * D2R) { explored = true; ui && ui.classList.add('explored'); try { localStorage.setItem('it-hero-turned', '1'); } catch (err) {} }
    if (wide && !away && settled() && Math.abs(hand.yaw) + Math.abs(hand.pitch) < 2e-4) { hand.yaw = hand.ty = hand.pitch = hand.tp = hand.vy = hand.vp = 0; layout(false); place(); }   // home again: the canvas goes back to the usual reach
  }
  function place() {                                                                 // the keyboard target over the sculpture, and (on upright screens) the hint just under it
    if (!OUT || !BOX) return;
    var s = SR = stage.getBoundingClientRect(), r = toPage(extent(0, 0, [9, -9, 9, -9]));
    if (orbit) { orbit.style.left = Math.round(r.left - s.left - 8) + 'px'; orbit.style.top = Math.round(r.top - s.top - 8) + 'px'; orbit.style.width = Math.round(r.right - r.left + 16) + 'px'; orbit.style.height = Math.round(r.bottom - r.top + 16) + 'px'; }
    if (ui) {
      if (cam === CAMS.upright) {                                                   // upright screens: just above the words, at their left edge, under the glass
        var c = COPY || copyRects(), t = 1e9, l = 1e9, i;
        for (i = 0; i < c.length; i++) { t = Math.min(t, c[i].top); l = Math.min(l, c[i].left); }
        if (t < 1e9) { ui.classList.add('left'); ui.style.left = Math.round(l - s.left) + 'px'; ui.style.right = 'auto'; ui.style.top = Math.round(t - s.top - 44) + 'px'; ui.style.bottom = 'auto'; }
      } else { ui.classList.remove('left'); ui.style.left = ui.style.top = ui.style.right = ui.style.bottom = ''; }
    }
  }
  function down(e) {
    if (hand.hold || failed || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (e.target.closest && e.target.closest('a, button, input, select, textarea, label, .hero-turn')) return;
    if (!glassAt(e.clientX, e.clientY) || onCopy(e.clientX, e.clientY, copyRects())) return;   // off the glass, or on the words: the page's own
    hand.hold = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, vx: 0, vy: 0, dist: 0 };
    hand.ty = hand.yaw; hand.tp = hand.pitch; hand.iy = hand.ip = 0; hand.stiff = 18;   // caught where it is
    if (!wide) { layout(true); place(); }
    try { stage.setPointerCapture(e.pointerId); } catch (err) {}
    stage.classList.add('dragging'); wake();
    if (e.pointerType === 'mouse') e.preventDefault();                              // no text selection starting from the glass
  }
  function move(e) {
    var d = hand.hold; if (!d || e.pointerId !== d.id) return;
    var dx = e.clientX - d.x, dy = e.clientY - d.y, dt = (e.timeStamp - d.t) / 1000;
    d.x = e.clientX; d.y = e.clientY; d.t = e.timeStamp; d.dist += Math.abs(dx) + Math.abs(dy);
    hand.ty += dx * DRAG; hand.tp = Math.max(-PMAX, Math.min(PMAX, hand.tp + dy * DRAG)); hand.moved += Math.abs(dx * DRAG) + Math.abs(dy * DRAG);
    if (dt > 0) { var a = Math.min(1, dt / 0.05); d.vx += (dx * DRAG / dt - d.vx) * a; d.vy += (dy * DRAG / dt - d.vy) * a; }   // how fast it is being turned, over about the last twentieth of a second
  }
  var noClick = false;
  function end(e) {
    var d = hand.hold; if (!d || (e && e.pointerId !== d.id)) return;
    hand.hold = null; stage.classList.remove('dragging');
    var moving = MOTION && e && e.type === 'pointerup' && e.timeStamp - d.t < 80;  // let go while still moving: it glides on a little
    hand.iy = moving ? Math.max(-VMAX, Math.min(VMAX, d.vx)) : 0; hand.ip = moving ? Math.max(-VMAX / 2, Math.min(VMAX / 2, d.vy)) : 0;
    if (d.dist > 6) { noClick = true; setTimeout(function () { noClick = false; }, 60); }   // a drag is not a click on whatever it ended over
    try { stage.releasePointerCapture(d.id); } catch (err) {}
  }
  function keys(e) {
    var k = e.key, s = (e.shiftKey ? 45 : 20) * D2R;
    if (k === 'ArrowLeft' || k === 'ArrowRight') { hand.ty += k === 'ArrowLeft' ? -s : s; hand.moved += s; }
    else if (k === 'ArrowUp' || k === 'ArrowDown') { hand.tp = Math.max(-PMAX, Math.min(PMAX, hand.tp + (k === 'ArrowUp' ? -10 : 10) * D2R)); hand.moved += 10 * D2R; }
    else if (k === 'Home' || (k === 'Escape' && (away || hand.hold))) { home(); e.preventDefault(); return; }
    else return;
    hand.iy = hand.ip = 0; hand.stiff = 6; if (!wide) { layout(true); place(); }
    wake(); e.preventDefault();
  }

  function start() {
    try { if (!setup()) return; outline(); crossing(); layout(false); orient(0, 0, 0, 0, ROT); draw(0, 0); if (gl.getError()) throw new Error('draw'); } catch (err) { if (window.console) console.warn('hero3d:', err.message); return; }
    media.classList.add('live'); stage.classList.add('has-3d');                     // style.css fades the canvas in and the still out
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); fail(); });
    function again() { if (!gl || failed) return; SR = null; layout(); place(); limits(); if (frozen && frozen.length) { orient(frozen[0], frozen[1], 0, 0, ROT); draw(0, 0); } else if (!running) step(0); }
    if (window.ResizeObserver) new ResizeObserver(again).observe(media); else window.addEventListener('resize', again);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { limits(); place(); });
    stage.addEventListener('pointermove', point, { passive: true }); stage.addEventListener('pointerleave', release, { passive: true });
    root.addEventListener('mouseleave', release); window.addEventListener('blur', function () { release(); end(null); });
    stage.addEventListener('pointerdown', down); stage.addEventListener('pointermove', move, { passive: true });
    stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end); stage.addEventListener('lostpointercapture', end);
    stage.addEventListener('click', function (e) { if (noClick) { e.preventDefault(); e.stopPropagation(); noClick = false; } }, true);
    stage.addEventListener('dblclick', function (e) { if (glassAt(e.clientX, e.clientY) && !onCopy(e.clientX, e.clientY, COPY)) home(); });   // a double-click on the glass also brings it home
    buildUI(); if (explored) ui.classList.add('explored'); requestAnimationFrame(function () { if (ui) ui.classList.add('ready'); });
    window.addEventListener('scroll', function () { var y = window.pageYOffset; SR = null; if (ui) ui.classList.toggle('gone', y > 40); if (limStale && y <= 5) limits(); }, { passive: true });
    document.addEventListener('visibilitychange', function () { setRunning(true); });
    if (window.MutationObserver) new MutationObserver(function () { setRunning(true); }).observe(media, { attributes: true, attributeFilter: ['class'] });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; setRunning(visible); }).observe(hero); else visible = true;
    limits(); place(); awake = true;                                                // one first round of frames, so the canvas takes over from the still
    setRunning(true);
  }
  /* For checking and recording only (nothing on the page calls these): the state, one still at a given turn, the motion
     advanced by hand one exact step at a time with the pointer at a given place in the hero, and where the sculpture is
     on the page. */
  media.hero3d = { stats: stats,
    state: function () { return { running: running, failed: failed, motion: MOTION, over: over, clock: clock, pointer: [yaw / D2R, pitch / D2R], target: [tYaw, tPitch], pixels: box && box.px, canvas: [canvas.width, canvas.height], half: !!HALF,
      shown: shown.slice(), hand: { yaw: hand.yaw / D2R, pitch: hand.pitch / D2R, holding: !!hand.hold, moved: hand.moved / D2R }, away: away, explored: explored, wide: wide, limits: LIM.map(function (v) { return v / D2R; }), camera: cam === CAMS.upright ? 'upright' : 'wide', follow: follow }; },
    still: function (y, p, full) { if (gl) { running = false; frozen = [y || 0, p || 0]; if (full != null) layout(!!full); orient(frozen[0], frozen[1], 0, 0, ROT); draw(0, 0); } }, cross: function () { return CROSS; },
    advance: function (dt, nx, ny) { if (!gl) return; running = false; frozen = true; if (nx === null) release(); else if (nx !== undefined) { tYaw = PTR_YAW * nx; tPitch = PTR_PITCH * ny; } step(dt); },
    at: function (y, p) { return OUT && toPage(extent(y || 0, p || 0, [9, -9, 9, -9])); },
    reach: function (full) { return OUT && toPage(reach(!!full)); }, points: function (y, p) { return OUT && project(y || 0, p || 0, 0, 0); }, copy: function () { return copyRects(); },
    soft: function (y, p) { return [soft(y, LIM[0], LIM[1]), soft(p, LIM[2], LIM[3])]; }, glassAt: function (x, y) { return glassAt(x, y); } };

  if (root.classList.contains('lite') || !window.WebGLRenderingContext) return;     // the still stays: data saver, low-power devices, no WebGL
  if (document.readyState === 'complete') setTimeout(start, 300); else window.addEventListener('load', function () { setTimeout(start, 300); });
})();
'''
TAIL = TAIL.replace('@VERT@', VERT).replace('@BACKF@', BACKF).replace('@FRONTF@', FRONTF.replace("'", "\\'"))
js = HEAD + helpers + '\n\n' + shape + '\n' + build + TAIL
open(out, 'w').write(js)
print('wrote %s (%d bytes) from %s' % (out, len(js), os.path.basename(src)))
