/* Infinity Tech Inc. — the infinity sculpture on the home page.
   A band of sapphire glass, leaning into each loop, drawn to the figure-eight of the logo.
   Light travels round it; each loop answers when it is pointed at. Plain WebGL (one mesh, no
   library). Nothing is drawn outside the glass itself, so the still picture has clean edges.
   Phones, low-power devices and "reduce motion" keep that still picture; the labels and the
   two loops still respond there.
   The glass was lifted on 30 November 2026 to sit with the hero's (a lighter royal-blue body, less darkening where it
   is thick, the bevel line kept only where it catches a light, stronger reflections of the same lights); the shape,
   the hue and the composition are unchanged. (An earlier titanium-and-chrome version is kept in ../infinitytech-brand/sculpture-titanium.) */
(function () {
  'use strict';

  var host = document.querySelector('[data-sig]');
  if (!host) return;
  var stage = host.querySelector('.sig-stage'), art = host.querySelector('.sig-art') || stage, canvas = host.querySelector('.sig-canvas');
  var tags = Array.prototype.slice.call(host.querySelectorAll('[data-sig-tag]'));
  var hits = Array.prototype.slice.call(host.querySelectorAll('[data-sig-hit]'));
  var nodes = Array.prototype.slice.call(host.querySelectorAll('[data-sig-node]'));   // the lit point on each loop
  var vizs = Array.prototype.slice.call(host.querySelectorAll('[data-sig-viz]'));     // what shows inside each loop when it is pointed at
  var floor = host.querySelector('.sig-floor');
  var root = document.documentElement, mq = window.matchMedia ? function (q) { return window.matchMedia(q).matches; } : function () { return false; };
  var reduce = mq('(prefers-reduced-motion: reduce)'), lite = root.classList.contains('lite'), phone = mq('(max-width: 700px)');

  function norm(v) { var l = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function f(n) { var s = (+n).toFixed(5); return s.indexOf('.') < 0 ? s + '.0' : s; }
  function v3(v) { return 'vec3(' + f(v[0]) + ',' + f(v[1]) + ',' + f(v[2]) + ')'; }

  /* ---------- Which loop is being pointed at (works with or without WebGL) ---------- */
  var act = -1, touchy = mq('(hover: none)'), actTimer = 0;
  function setAct(i) {
    if (i === act) return;
    act = i; host.setAttribute('data-act', i < 0 ? '' : i ? 'apps' : 'data');
    clearTimeout(actTimer);
    if (touchy && i >= 0) actTimer = setTimeout(function () { setAct(-1); }, 4200);   // on a touch screen nothing says "pointer left", so the response fades by itself
  }
  function wire(el, i, isHit) {
    el.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') setAct(i); });
    el.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'touch' && !host.querySelector('[data-sig-tag]:focus-visible')) setAct(-1); });
    if (!isHit) {
      el.addEventListener('focus', function () { setAct(i); });
      el.addEventListener('blur', function () { setAct(-1); });
    } else {
      /* On a touch screen the first tap on a loop shows what it stands for; the second follows the link. */
      el.addEventListener('click', function (e) { if (touchy && act !== i) { e.preventDefault(); setAct(i); } });
    }
  }
  tags.forEach(function (t, i) { wire(t, i, false); });
  hits.forEach(function (h, i) { wire(h, i, true); });
  document.addEventListener('pointerdown', function (e) { if (act >= 0 && e.pointerType === 'touch' && !e.target.closest('[data-sig-hit], [data-sig-tag]')) setAct(-1); }, { passive: true });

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
  var NODES = [7.4, 18.2];                                                        // where each callout meets the glass: the far side of each loop
  function middle(a, b) { var m = [0, 0, 0], n = 0; for (var s = a; s <= b; s += 0.5) { var p = at(s).p; m[0] += p[0]; m[1] += p[1]; m[2] += p[2]; n++; } return [m[0] / n, m[1] / n, m[2] / n]; }
  var ANCHORS = NODES.map(function (s) { var fr = frame(s); return [fr.p[0] + fr.F[0] * THIN * RT, fr.p[1] + fr.F[1] * THIN * RT, fr.p[2] + fr.F[2] * THIN * RT]; });
  var LOOPS = [middle(1, 12), middle(12, 23)];   // the middle of each opening

  function build(SUB, NR) {
    var NS = NC * SUB, STR = 12, data = new Float32Array((NS + 1) * (NR + 1) * STR), idx = new Uint16Array(NS * NR * 6), o = 0, i, j, k;
    var M = 264, cs = [];
    for (k = 0; k < M; k++) cs.push(at(k / M * NC).p);
    for (i = 0; i <= NS; i++) {                                                     // the first ring is repeated at the end, so nothing jumps where the loop closes
      var fr = frame((i % NS) / SUB);
      for (j = 0; j <= NR; j++) {
        var a = (j % NR) / NR * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        var qa = Math.pow(Math.abs(ca), 2 / SQ) * (ca < 0 ? -1 : 1), qb = Math.pow(Math.abs(sa), 2 / SQ) * (sa < 0 ? -1 : 1);                 // a rounded rectangle: two flat faces, two narrow sides, tight bevels between
        var gx = Math.pow(Math.abs(ca), 2 * (SQ - 1) / SQ) * (ca < 0 ? -1 : 1) / WIDE, gy = Math.pow(Math.abs(sa), 2 * (SQ - 1) / SQ) * (sa < 0 ? -1 : 1) / THIN;
        var nl = Math.sqrt(gx * gx + gy * gy) || 1, mx = gx / nl, my = gy / nl, ex = qa * WIDE * RT, ey = qb * THIN * RT;
        var nx = fr.W[0] * mx + fr.F[0] * my, ny = fr.W[1] * mx + fr.F[1] * my, nz = fr.W[2] * mx + fr.F[2] * my;
        var px = fr.p[0] + fr.W[0] * ex + fr.F[0] * ey, py = fr.p[1] + fr.W[1] * ex + fr.F[1] * ey, pz = fr.p[2] + fr.W[2] * ex + fr.F[2] * ey, occ = 0, prox = 0;
        for (k = 0; k < M; k++) {                                                    // baked once: how much the other strand closes this point in
          var dk = Math.abs(k / M - (i % NS) / NS); dk = Math.min(dk, 1 - dk);
          if (dk < 0.12) continue;
          var qx = cs[k][0] - px, qy = cs[k][1] - py, qz = cs[k][2] - pz, d = Math.sqrt(qx * qx + qy * qy + qz * qz);
          if (d < 1.15) { var fc = (nx * qx + ny * qy + nz * qz) / d; if (fc > 0) { var w = 1 - d / 1.15; occ = Math.max(occ, Math.pow(w, 0.6) * fc); } }
          if (d < 0.6) prox = Math.max(prox, 1 - d / 0.6);   // how close the other strand is, whichever way this point faces
        }
        data[o++] = px; data[o++] = py; data[o++] = pz; data[o++] = nx; data[o++] = ny; data[o++] = nz;
        data[o++] = i / NS; data[o++] = 1 - 1.0 * occ; data[o++] = Math.abs(qa);   // how far towards the border of the band (0 mid-face, 1 at the edge)
        data[o++] = fr.F[0] * (1 + prox); data[o++] = fr.F[1] * (1 + prox); data[o++] = fr.F[2] * (1 + prox);              // which way the band's broad face looks here
      }
    }
    o = 0;
    for (i = 0; i < NS; i++) {
      for (j = 0; j < NR; j++) {
        var W1 = NR + 1, a0 = i * W1 + j, b0 = a0 + 1, c0 = (i + 1) * W1 + j, d0 = c0 + 1;
        idx[o++] = a0; idx[o++] = d0; idx[o++] = b0; idx[o++] = a0; idx[o++] = c0; idx[o++] = d0;
      }
    }
    /* Drawn starting part-way round, so the strand that passes behind is laid down before the one in front blends over it. */
    var per = NR * 6, first = Math.round(6.5 * SUB);
    return { data: data, idx: idx, stride: STR, order: [[first, NS - first], [0, first]], per: per };
  }

  /* ---------- The studio: darkness, one large soft key light, a fine strip for the bevels, and low lights behind for the rim ---------- */
  function basis(c, roll) {
    c = norm(c);
    var ax = norm(cross(Math.abs(c[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], c)), ay = cross(c, ax), cr = Math.cos(roll || 0), sr = Math.sin(roll || 0);
    return [c, [ax[0] * cr + ay[0] * sr, ax[1] * cr + ay[1] * sr, ax[2] * cr + ay[2] * sr], [-ax[0] * sr + ay[0] * cr, -ax[1] * sr + ay[1] * cr, -ax[2] * sr + ay[2] * cr]];
  }
  var KEY = [-0.7, 0.45, 0.56];
  var CARDS = [
    { b: basis([-0.2, 0.86, 0.47], 0.1), h: [1.3, 0.03], col: [0.78,0.88,1.0], gain: 1.4, soft: 0.018 },  // a long fine strip overhead: the silver-blue lines along the bevels
    { b: basis(KEY, 0), h: [0.34, 0.5], col: [0.1,0.3,1.0], gain: 0.7, soft: 0.07 },                       // the key: a large soft blue box, upper left
    { b: basis([0.62, 0.6, 0.5], -0.2), h: [0.4, 0.2], col: [0.8,0.88,1.0], gain: 0.12, soft: 0.2 * 0.45 },        // a cool soft box, upper right
    { b: basis([0.74, -0.42, 0.52], 0), h: [0.36, 0.36], col: [0.05,0.22,1.0], gain: 0.24, soft: 0.3 * 0.45 },      // a low blue fill, lower right
    { b: basis([0.0, -0.92, 0.38], 0), h: [0.9, 0.2], col: [0.04,0.22,1.0], gain: 0.2, soft: 0.3 * 0.45 },         // light coming back up off the floor
    { b: basis([0.9, 0.1, -0.42], 0), h: [0.22, 0.7], col: [0.16,0.5,1.0], gain: 0.36, soft: 0.2 * 0.45 }          // behind, to the right: a restrained cyan rim
  ];

  var VERT = 'attribute vec3 aPos;attribute vec3 aNor;attribute vec3 aDat;attribute vec3 aFace;' +
    'uniform mat4 uVP;uniform mat3 uRot;uniform vec3 uOff;uniform vec4 uCrop;' +
    'varying vec3 vPos;varying vec3 vNor;varying vec3 vDat;varying vec3 vFace;' +
    'void main(){vec3 p=uRot*aPos+uOff;vPos=p;vNor=uRot*aNor;vFace=uRot*aFace;vDat=aDat;vec4 q=uVP*vec4(p,1.0);q.xy=q.xy*uCrop.xy+uCrop.zw*q.w;gl_Position=q;}';

  function fragSource() {
    var cards = CARDS.map(function (c) {
      return 'c+=' + v3([c.col[0] * c.gain, c.col[1] * c.gain, c.col[2] * c.gain]) + '*card(d,' + v3(c.b[0]) + ',' + v3(c.b[1]) + ',' + v3(c.b[2]) + ',vec2(' + f(c.h[0]) + ',' + f(c.h[1]) + '),s+' + f(c.soft || 0) + ');';
    }).join('');
    return 'precision highp float;' +
      'uniform float uTime;uniform float uLife;uniform float uPass;uniform vec2 uAct;' +
      'varying vec3 vPos;varying vec3 vNor;varying vec3 vDat;varying vec3 vFace;' +
      'const vec3 DEEP=vec3(0.0029,0.0198,0.1350);const vec3 MID=vec3(0.0152,0.1425,1.0000);const vec3 BRIGHT=vec3(0.055,0.26,1.0);const vec3 CYAN=vec3(0.08,0.42,1.0);' +
      'const vec3 FOCUS=' + v3(norm([0.5, -0.5, 0.7])) + ';const vec3 KEYD=' + v3(norm(KEY)) + ';' +
      'float card(vec3 d,vec3 c,vec3 ax,vec3 ay,vec2 h,float s){float dc=dot(d,c);vec2 p=vec2(dot(d,ax),dot(d,ay))/max(dc,0.001);vec2 e=smoothstep(h+s,h-s,abs(p));return e.x*e.y*step(0.0,dc);}' +
      'vec3 env(vec3 d,float s){vec3 c=vec3(0.0,0.004,0.013);' + cards + 'return c;}' +
      'vec3 aces(vec3 x){return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0);}' +
      'void main(){' +
      'vec3 N=normalize(vNor);vec3 V=normalize(-vPos);vec3 Fc=normalize(vFace);float prox=clamp(length(vFace)-1.0,0.0,1.0);float u=vDat.x;float ao=vDat.y;float xb=vDat.z;' +
      'float wL=smoothstep(0.085,0.135,u)*(1.0-smoothstep(0.5,0.55,u));float wR=1.0-smoothstep(0.04,0.09,u)*(1.0-smoothstep(0.545,0.595,u));' +   // which loop this point belongs to
      'float on=wL*uAct.x+wR*uAct.y;' +
      'float px=fract(u-uTime*0.045)-0.5;float pl=exp(-px*px*70.0);' +                                                                       // one soft pulse of light travelling round the loop
      'float life=0.8+0.2*sin(u*12.566+0.9)+(0.04*sin(uTime*0.4+u*12.566)+pl*0.3)*uLife+on*0.5;' +
      'float ndv=abs(dot(N,V));float ndf=abs(dot(Fc,V));float edge=pow(1.0-ndv,2.2);vec3 c;float a;' +                                         // edge: where the glass is seen side-on
      'float line=smoothstep(0.72,0.85,xb)*(1.0-smoothstep(0.87,0.96,xb));float wall=smoothstep(0.9,0.97,xb);line*=smoothstep(0.0,0.3,ndv);float sfade=smoothstep(0.0,0.4,ndv);' +                              // line: the bevel between a face and a side of the band; wall: the narrow side itself
      'float path=mix(1.0/max(ndf,0.3),2.4,wall);float thick=smoothstep(1.0,3.0,path);float core=1.0-0.74*(1.0-smoothstep(0.0,0.78,xb))*(1.0-wall);float dgf=1.0+0.16*clamp((vPos.z+6.9)/0.9,-1.0,1.0);' +                                                      // how much glass the eye looks through: the thin way through a face, the long way through a side
      'float lit=mix(0.16,1.0+0.46,smoothstep(-0.25,0.85,dot(N,KEYD)));' +                                                                 // lit by the key on one side, left in shadow on the other
      'if(uPass<0.5){vec3 R=reflect(-V,-N);' +                                                                                                // the far surface, seen through the band
      'c=(env(R,0.1)*vec3(0.1,0.32,1.0)*0.2+mix(DEEP,MID,0.05+0.6*edge)*0.55*life*mix(1.0,0.6000,thick)*core+BRIGHT*line*0.3300*life)*ao*dgf;a=0.7+0.2*thick;}' +
      'else{vec3 R=reflect(-V,N);float fr=0.04+0.96*pow(1.0-ndv,5.0);' +                                                                       // the near surface: clear across the face, deeper where the glass is thick, sharp reflections
      'vec3 spec=env(R,0.01)*(fr*1.4400*sfade+0.1120);float foc=pow(max(dot(N,FOCUS),0.0),10.0);float rim=pow(1.0-ndv,3.0);float lsel=mix(1.0,clamp(dot(env(R,0.12),vec3(0.3,0.4,0.3))*3.0,0.0,1.7),0.6);' +
      'vec3 Nb=normalize(N-2.0*dot(N,Fc)*Fc);vec3 spec2=env(reflect(-V,Nb),0.06)*vec3(0.3,0.45,1.0)*(1.0-fr)*0.06;' +                     // the same lights met again on the far face of the glass
      'vec3 body=mix(DEEP,MID,0.1+0.72*edge+0.36*wall+0.25*line+0.1*smoothstep(0.2,0.7,xb)*(1.0-smoothstep(0.72,0.85,xb)))*lit*mix(1.0,0.6000,thick)*core+BRIGHT*(foc*0.06+line*0.2310*lsel+wall*0.08)*life*lit+CYAN*rim*0.15*life*sfade+vec3(0.64,0.83,1.0)*(pow(1.0-ndv,6.0)*0.1*mix(1.0,lit,1.0)*sfade+line*0.1485*lit*lsel);' +
      'c=(body*dgf+spec2)*ao+spec*mix(1.0,ao,1.0);a=clamp(mix(0.9,0.55,(1.0-smoothstep(0.15,0.5,prox))*smoothstep(0.45,0.85,ndv))+0.3*thick+0.45*edge+0.3*line+foc*0.2+dot(spec,vec3(0.33)),0.0,1.0);}' +
      'gl_FragColor=vec4(pow(aces(c),vec3(0.4545)),a);}';
  }

  /* ---------- Matrices ---------- */
  function persp(fovy, asp, n, fa) { var t = 1 / Math.tan(fovy / 2), nf = 1 / (n - fa); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (fa + n) * nf, -1, 0, 0, 2 * fa * n * nf, 0]; }
  function rot(rx, ry, rz) {            // yaw, then pitch, then roll; returned column by column
    var cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
    return [cy * cz + sy * sx * sz, cx * sz, -sy * cz + cy * sx * sz, -cy * sz + sy * sx * cz, cx * cz, sy * sz + cy * sx * cz, sy * cx, -sx, cy * cx];
  }
  var POSE = { rx: -0.34, ry: 0.2, rz: 0.46, dist: 6.9, fov: 0.3655 }, FRAME = 2;   // the resting view: a little from above, turned slightly, the loops lying left and right

  /* ---------- Renderer ---------- */
  function Renderer(cv, fine) {
    var gl = cv.getContext('webgl', { alpha: true, antialias: true, depth: false, premultipliedAlpha: true, powerPreference: 'default' }) || cv.getContext('experimental-webgl', { alpha: true, antialias: true });
    if (!gl) return null;
    function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader'); return s; }
    var prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fragSource())); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || 'link');
    gl.useProgram(prog);
    var mesh = fine ? build(22, 52) : build(phone ? 9 : 14, phone ? 22 : 34), vb = gl.createBuffer(), ib = gl.createBuffer(), bytes = mesh.stride * 4;
    gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, mesh.data, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.idx, gl.STATIC_DRAW);
    [['aPos', 3, 0], ['aNor', 3, 3], ['aDat', 3, 6], ['aFace', 3, 9]].forEach(function (a) {
      var loc = gl.getAttribLocation(prog, a[0]); if (loc < 0) return;
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, a[1], gl.FLOAT, false, bytes, a[2] * 4);
    });
    var U = {}; ['uVP', 'uRot', 'uOff', 'uTime', 'uLife', 'uPass', 'uAct', 'uCrop'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0); gl.uniform4f(U.uCrop, 1, 1, 0, 0);
    var vp = null, asp = 1, tanF = Math.tan(POSE.fov / 2);   // the picture is composed for a frame FRAME wide; in a narrower box it is fitted by width, exactly as the still picture is
    function part(ranges) { for (var i = 0; i < ranges.length; i++) gl.drawElements(gl.TRIANGLES, ranges[i][1] * mesh.per, gl.UNSIGNED_SHORT, ranges[i][0] * mesh.per * 2); }
    return {
      size: function (w, h, crop) {            // crop: [x0, y0, x1, y1] as fractions of the frame, to render just that part of it
        if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
        gl.viewport(0, 0, w, h);
        if (crop) {
          var sx = 1 / (crop[2] - crop[0]), sy = 1 / (crop[3] - crop[1]);
          asp = FRAME; gl.uniform4f(U.uCrop, sx, sy, -(crop[0] + crop[2] - 1) * sx, (crop[1] + crop[3] - 1) * sy);
        } else { asp = w / h; gl.uniform4f(U.uCrop, 1, 1, 0, 0); }
        tanF = Math.tan(POSE.fov / 2) * Math.max(1, FRAME / asp); vp = new Float32Array(persp(2 * Math.atan(tanF), asp, 1, 30));
      },
      draw: function (rx, ry, rz, ox, oy, time, life, aL, aR) {
        var R = rot(rx, ry, rz);
        gl.uniformMatrix4fv(U.uVP, false, vp); gl.uniformMatrix3fv(U.uRot, false, new Float32Array(R));
        gl.uniform3f(U.uOff, ox, oy, -POSE.dist); gl.uniform1f(U.uTime, time); gl.uniform1f(U.uLife, life); gl.uniform2f(U.uAct, aL || 0, aR || 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.cullFace(gl.FRONT); gl.uniform1f(U.uPass, 0); part(mesh.order);      // every far surface first…
        gl.cullFace(gl.BACK); gl.uniform1f(U.uPass, 1); part(mesh.order);       // …then the surfaces facing us, over them
        return R;
      },
      project: function (R, p, ox, oy) {            // where a point of the sculpture lands in the stage, as fractions of its width and height
        var x = R[0] * p[0] + R[3] * p[1] + R[6] * p[2] + ox, y = R[1] * p[0] + R[4] * p[1] + R[7] * p[2] + oy, z = R[2] * p[0] + R[5] * p[1] + R[8] * p[2] - POSE.dist;
        return [0.5 + (x / (-z * tanF * asp)) * 0.5, 0.5 - (y / (-z * tanF)) * 0.5];
      }
    };
  }

  /* The lit points and the callouts sit on the two nodes; the hit areas and the in-loop pictures sit over the loops. */
  function pct(v) { return (v * 100).toFixed(2) + '%'; }
  function put(el, p) { if (el) { el.style.left = pct(p[0]); el.style.top = pct(p[1]); } }
  function place(r, R, ox, oy) {
    for (var i = 0; i < 2; i++) {
      var p = r.project(R, ANCHORS[i], ox, oy); put(nodes[i], p); put(tags[i], p);
      p = r.project(R, LOOPS[i], ox, oy); put(hits[i], p); put(vizs[i], p);
    }
  }

  /* ---------- A still picture of the resting pose (used to make the poster; also handy for checking) ---------- */
  host.sigSnapshot = function (w, h, type, aL, aR, crop, quality) {
    var cv = document.createElement('canvas'), r = Renderer(cv, true); if (!r) return null;
    r.size(w, h, crop); var R = r.draw(POSE.rx, POSE.ry, POSE.rz, 0, 0, 0, 0, aL || 0, aR || 0);
    return { canvas: cv, url: cv.toDataURL(type || 'image/png', quality || 0.92), tags: ANCHORS.map(function (a) { return r.project(R, a, 0, 0); }), loops: LOOPS.map(function (a) { return r.project(R, a, 0, 0); }) };
  };

  if (reduce || lite || phone || !canvas) return;           // the still picture stays

  /* ---------- Live ---------- */
  var r = null, running = false, visible = false, raf = 0, last = 0, t0 = 0, life = 0;
  var tx = 0, ty = 0, px = 0, py = 0, vx = 0, vy = 0;       // pointer: where it is, where the sculpture has got to, and its speed
  var aL = 0, aR = 0;                                       // how lit each loop is

  /* Drawn finer than the screen and scaled down by the browser. The canvas's own multisampling only smooths the geometry of the
     outline; lines of light thinner than a pixel inside it (the bevel reflection, the gap beside it) still broke into steps. */
  var over = 2, slowT = 0, slowN = -30;
  function resize() {
    if (!r) return;
    var b = art.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2), s = Math.min(dpr * over, 3);
    r.size(Math.max(2, Math.round(b.width * s)), Math.max(2, Math.round(b.height * s)));
  }
  function frameLoop(now) {
    raf = 0; if (!running) return;
    var dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    if (over > 1) { if (slowN >= 0) slowT += dt; if (++slowN === 50) { if (slowT / 50 > 0.021) { over = 1; resize(); } slowT = 0; slowN = 0; } }   // a device that cannot keep up at the finer size goes back to the screen's own
    var t = (now - t0) / 1000;
    life = Math.min(1, life + dt * 0.6);                    // idle motion eases in, so the first frame matches the still
    /* a lightly sprung follow: it lags the pointer, glides past a touch, and settles */
    vx += (tx - px) * 30 * dt; vy += (ty - py) * 30 * dt;
    var damp = Math.exp(-8.5 * dt); vx *= damp; vy *= damp; px += vx * dt; py += vy * dt;
    var k = 1 - Math.exp(-dt * 5); aL += ((act === 0 ? 1 : 0) - aL) * k; aR += ((act === 1 ? 1 : 0) - aR) * k;
    var idleY = Math.sin(t * 0.21) * 0.05 + Math.sin(t * 0.09 + 1.7) * 0.025, idleX = Math.sin(t * 0.16 + 0.6) * 0.028;
    var rx = POSE.rx + (idleX + py * -0.07) * life, ry = POSE.ry + (idleY + px * 0.11) * life;
    var ox = px * 0.03 * life, oy = (Math.sin(t * 0.27) * 0.02 - py * 0.015) * life;
    var R = r.draw(rx, ry, POSE.rz + Math.sin(t * 0.13) * 0.01 * life, ox, oy, t, life, aL, aR);
    place(r, R, ox, oy);
    if (floor) floor.style.transform = 'translate3d(' + (px * 10 * life).toFixed(1) + 'px,' + (py * 5 * life).toFixed(1) + 'px,0)';
    raf = requestAnimationFrame(frameLoop);
  }
  function setRunning(on) {
    on = on && visible && !document.hidden;
    if (on === running) return;
    running = on;
    if (on) { last = performance.now(); if (!t0) t0 = last; if (!raf) raf = requestAnimationFrame(frameLoop); }
  }
  function start() {
    try { r = Renderer(canvas); } catch (err) { r = null; if (window.console) console.warn('sculpture:', err.message); }
    if (!r) return;                                         // no WebGL: the still picture stays
    resize();
    var R = r.draw(POSE.rx, POSE.ry, POSE.rz, 0, 0, 0, 0, 0, 0); place(r, R, 0, 0);
    host.classList.add('sig-live');
    if (window.ResizeObserver) new ResizeObserver(resize).observe(art); else window.addEventListener('resize', resize);
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); running = false; host.classList.remove('sig-live'); });
    window.addEventListener('pointermove', function (e) {
      if (!visible || e.pointerType === 'touch') return;
      var b = art.getBoundingClientRect();
      tx = Math.max(-1, Math.min(1, (e.clientX - (b.left + b.width / 2)) / (window.innerWidth * 0.5)));
      ty = Math.max(-1, Math.min(1, (e.clientY - (b.top + b.height / 2)) / (window.innerHeight * 0.5)));
    }, { passive: true });
    root.addEventListener('mouseleave', function () { tx = 0; ty = 0; });   // pointer gone: drift back to rest
    document.addEventListener('visibilitychange', function () { setRunning(true); });
    setRunning(true);
  }

  if (!('IntersectionObserver' in window)) return;
  var started = false;
  new IntersectionObserver(function (es) {
    visible = es[0].isIntersecting;
    if (visible && !started) { started = true; start(); } else setRunning(visible);
  }, { rootMargin: '120px 0px' }).observe(art);
})();
