/* Infinity Tech Inc. — the infinity sculpture on the home page.
   A loop of sapphire glass around a satin-metal core, with a lit contact point set flush into
   each loop, drawn to the figure-eight of the logo. Light travels round it; each loop answers when it is pointed at.
   Plain WebGL (one mesh, no library). Phones, low-power devices and "reduce motion" keep the
   still picture that is already in the page; the labels and the two loops still respond there.
   (An earlier titanium-and-chrome version is kept in ../infinitytech-brand/sculpture-titanium.) */
(function () {
  'use strict';

  var host = document.querySelector('[data-sig]');
  if (!host) return;
  var stage = host.querySelector('.sig-stage'), canvas = host.querySelector('.sig-canvas');
  var tags = Array.prototype.slice.call(host.querySelectorAll('[data-sig-tag]'));
  var hits = Array.prototype.slice.call(host.querySelectorAll('[data-sig-hit]'));
  var floor = host.querySelector('.sig-floor');
  var root = document.documentElement, mq = window.matchMedia ? function (q) { return window.matchMedia(q).matches; } : function () { return false; };
  var reduce = mq('(prefers-reduced-motion: reduce)'), lite = root.classList.contains('lite'), phone = mq('(max-width: 700px)');

  function norm(v) { var l = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function f(n) { var s = (+n).toFixed(5); return s.indexOf('.') < 0 ? s + '.0' : s; }
  function v3(v) { return 'vec3(' + f(v[0]) + ',' + f(v[1]) + ',' + f(v[2]) + ')'; }

  /* ---------- Which loop is being pointed at (works with or without WebGL) ---------- */
  var act = -1, touchy = mq('(hover: none)');
  function setAct(i) { if (i === act) return; act = i; host.setAttribute('data-act', i < 0 ? '' : i ? 'apps' : 'data'); }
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
     The path of the tube, as the control points of a closed smooth curve: x, y, and how far the strand
     sits in front (+) or behind (-) where the two cross. The two loops are close to the same size. */
  var CP = [[0.45, 0.04, 0.5], [0.0, -0.02, 1], [-0.47, -0.11, 0.5], [-0.79, -0.17, 0], [-0.99, -0.11, 0], [-1.06, 0.09, 0], [-1.01, 0.35, 0], [-0.83, 0.59, 0],
    [-0.51, 0.71, 0], [-0.21, 0.7, 0], [-0.03, 0.57, 0], [0.03, 0.35, -0.5], [0.0, 0.0, -1], [-0.04, -0.3, -0.5], [-0.07, -0.59, 0], [0.01, -0.83, 0],
    [0.21, -0.96, 0], [0.49, -0.91, 0], [0.77, -0.67, 0], [0.94, -0.37, 0], [0.97, -0.16, 0], [0.79, -0.02, 0]]
    .map(function (c, i) { var s = (i >= 2 && i <= 11) ? 1.07 : (i >= 13 || i === 0) ? 0.94 : 1; return [c[0] * s, c[1] * s, c[2]]; });
  var NC = CP.length, RT = 0.118, H = RT * 1.2, CX = 0, CY = 0, WIDE = 1.24, THIN = 0.8;                  // tube radius, over/under offset, centre of the figure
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
  (function () {                                                                  // centre the figure on its own outline
    var x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (var s = 0; s < NC; s += 0.1) { var p = at(s).p; x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    CX = (x0 + x1) / 2; CY = (y0 + y1) / 2;
  })();
  var COLLARS = [6.6, 18.6];                                                      // a contact point on the far side of each loop; the callouts hang from them
  function middle(a, b) { var m = [0, 0, 0], n = 0; for (var s = a; s <= b; s += 0.5) { var p = at(s).p; m[0] += p[0]; m[1] += p[1]; m[2] += p[2]; n++; } return [m[0] / n, m[1] / n, m[2] / n]; }
  var ANCHORS = [at(COLLARS[0]).p, at(COLLARS[1]).p], LOOPS = [middle(3, 11), middle(14, 22)];

  function build(SUB, NR) {
    var NS = NC * SUB, STR = 12, data = new Float32Array((NS + 1) * (NR + 1) * STR), idx = new Uint16Array(NS * NR * 6), o = 0, i, j, k;
    var M = 264, cs = [];
    for (k = 0; k < M; k++) cs.push(at(k / M * NC).p);
    for (i = 0; i <= NS; i++) {                                                     // the first ring is repeated at the end, so nothing jumps where the loop closes
      var c = at((i % NS) / SUB), T = c.t, zt = T[2];
      var U = norm([-zt * T[0], -zt * T[1], 1 - zt * T[2]]), S = cross(T, U);       // the curve is nearly flat, so "up" is simply towards the viewer
      for (j = 0; j <= NR; j++) {                                                    // and the first point of each ring, for the same reason
        var a = (j % NR) / NR * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        var ex = ca * WIDE, ey = sa * THIN, nl = Math.sqrt(ca * ca / (WIDE * WIDE) + sa * sa / (THIN * THIN)), mx = ca / WIDE / nl, my = sa / THIN / nl;   // wider than it is deep
        var nx = S[0] * mx + U[0] * my, ny = S[1] * mx + U[1] * my, nz = S[2] * mx + U[2] * my;
        var px = c.p[0] + (S[0] * ex + U[0] * ey) * RT, py = c.p[1] + (S[1] * ex + U[1] * ey) * RT, pz = c.p[2] + (S[2] * ex + U[2] * ey) * RT, occ = 0;
        for (k = 0; k < M; k++) {                                                    // baked once: how much the other strand closes this point in
          var dk = Math.abs(k / M - (i % NS) / NS); dk = Math.min(dk, 1 - dk);
          if (dk < 0.12) continue;
          var qx = cs[k][0] - px, qy = cs[k][1] - py, qz = cs[k][2] - pz, d = Math.sqrt(qx * qx + qy * qy + qz * qz);
          if (d < 0.42) { var fc = (nx * qx + ny * qy + nz * qz) / d; if (fc > 0) { var w = 1 - d / 0.42; occ = Math.max(occ, w * w * fc); } }
        }
        data[o++] = px; data[o++] = py; data[o++] = pz; data[o++] = nx; data[o++] = ny; data[o++] = nz;
        data[o++] = T[0]; data[o++] = T[1]; data[o++] = T[2];
        data[o++] = i / NS; data[o++] = 1 - 0.7 * occ; data[o++] = j / NR;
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
    var per = NR * 6, first = Math.round(6.5 * SUB), len = 0, prev = cs[M - 1];
    for (k = 0; k < M; k++) { len += Math.sqrt(Math.pow(cs[k][0] - prev[0], 2) + Math.pow(cs[k][1] - prev[1], 2) + Math.pow(cs[k][2] - prev[2], 2)); prev = cs[k]; }
    return { data: data, idx: idx, stride: STR, order: [[first, NS - first], [0, first]], per: per, length: len };
  }

  /* ---------- The studio: darkness, and four lights whose reflections run along the glass and the metal ---------- */
  function basis(c, roll) {
    c = norm(c);
    var ax = norm(cross(Math.abs(c[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], c)), ay = cross(c, ax), cr = Math.cos(roll || 0), sr = Math.sin(roll || 0);
    return [c, [ax[0] * cr + ay[0] * sr, ax[1] * cr + ay[1] * sr, ax[2] * cr + ay[2] * sr], [-ax[0] * sr + ay[0] * cr, -ax[1] * sr + ay[1] * cr, -ax[2] * sr + ay[2] * cr]];
  }
  var CARDS = [
    { b: basis([-0.12, 0.9, 0.42], 0.12), h: [1.7, 0.021], col: [0.8, 0.93, 1.0], gain: 3.7 },             // a long thin strip overhead: the fine bright line
    { b: basis([-0.72, 0.42, 0.55], 0), h: [0.3, 0.5], col: [0.14, 0.58, 1.0], gain: 1.7, soft: 0.28 },    // a very soft cyan box, upper left
    { b: basis([0.6, 0.62, 0.5], -0.2), h: [0.4, 0.17], col: [0.82, 0.9, 1.0], gain: 1.05, soft: 0.18 },   // a cool soft box, upper right
    { b: basis([0.74, -0.42, 0.52], 0), h: [0.36, 0.36], col: [0.05, 0.26, 1.0], gain: 1.0, soft: 0.3 }    // a low blue fill, lower right
  ];

  var VERT = 'attribute vec3 aPos;attribute vec3 aNor;attribute vec3 aTan;attribute vec3 aDat;' +
    'uniform mat4 uVP;uniform mat3 uRot;uniform vec3 uOff;uniform float uInflate;' +
    'varying vec3 vPos;varying vec3 vNor;varying vec3 vTan;varying vec3 vDat;' +
    'void main(){vec3 p=uRot*(aPos+aNor*uInflate)+uOff;vPos=p;vNor=uRot*aNor;vTan=uRot*aTan;vDat=aDat;gl_Position=uVP*vec4(p,1.0);}';

  function fragSource() {
    var cards = CARDS.map(function (c) {
      return 'c+=' + v3([c.col[0] * c.gain, c.col[1] * c.gain, c.col[2] * c.gain]) + '*card(d,' + v3(c.b[0]) + ',' + v3(c.b[1]) + ',' + v3(c.b[2]) + ',vec2(' + f(c.h[0]) + ',' + f(c.h[1]) + '),s+' + f(c.soft || 0) + ');';
    }).join('');
    return 'precision highp float;' +
      'uniform float uTime;uniform float uLife;uniform float uPass;uniform vec2 uAct;uniform vec4 uCon;' +
      'varying vec3 vPos;varying vec3 vNor;varying vec3 vTan;varying vec3 vDat;' +
      'const vec3 DEEP=vec3(0.0008,0.005,0.034);const vec3 MID=vec3(0.004,0.05,0.28);const vec3 BRIGHT=vec3(0.05,0.4,1.0);const vec3 FOCUS=' + v3(norm([0.5, -0.5, 0.7])) + ';const vec3 FOCUS2=' + v3(norm([-0.62, 0.45, 0.64])) + ';' +
      'float card(vec3 d,vec3 c,vec3 ax,vec3 ay,vec2 h,float s){float dc=dot(d,c);vec2 p=vec2(dot(d,ax),dot(d,ay))/max(dc,0.001);vec2 e=smoothstep(h+s,h-s,abs(p));return e.x*e.y*step(0.0,dc);}' +
      'vec3 env(vec3 d,float s){vec3 c=vec3(0.0,0.005,0.016);' + cards + 'return c;}' +
      'vec3 brushed(vec3 R,vec3 T,float s,float spread){vec3 a=vec3(0.0);for(int i=-2;i<=2;i++){float fi=float(i);a+=env(normalize(R+T*fi*spread),s)*(1.0-abs(fi)*0.3);}return a/3.2;}' +
      'vec3 aces(vec3 x){return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0);}' +
      'void main(){' +
      'vec3 N=normalize(vNor);vec3 V=normalize(-vPos);vec3 T=normalize(vTan);float u=vDat.x;' +
      'float wL=smoothstep(0.085,0.135,u)*(1.0-smoothstep(0.5,0.55,u));float wR=1.0-smoothstep(0.04,0.09,u)*(1.0-smoothstep(0.545,0.595,u));' +   // which loop this point belongs to
      'float on=wL*uAct.x+wR*uAct.y;' +
      /* long, soft highlights travelling round the loop */
      'float pl=0.0;for(int i=0;i<3;i++){float x=fract(u-uTime*0.03+float(i)*0.3333)-0.5;pl+=exp(-x*x*170.0);}' +
      'float life=0.74+0.26*sin(u*12.566+0.9)+(0.06*sin(uTime*0.4+u*12.566)+pl*0.7)*uLife+on*0.4;' +
      'if(uPass>1.5&&uPass<2.5){float g=pow(max(dot(N,V),0.0),2.6);gl_FragColor=vec4(BRIGHT*g*0.02*life,g*0.01);return;}' +                      // a breath of light around the glass, no more
      'float ndv=abs(dot(N,V));vec3 c;float a=1.0;' +
      'if(uPass<0.5){vec3 R=reflect(-V,-N);c=(env(R,0.1)*vec3(0.16,0.5,1.0)*0.36+DEEP*1.5)*vDat.y;a=0.5;}' +                                    // the far inside wall, seen through the glass
      'else if(uPass<1.5){vec3 R=reflect(-V,N);float fr=0.045+0.955*pow(1.0-ndv,5.0);' +                                                        // the sapphire: deep at the centre, clearer at the edge, sharp reflections
      'vec3 spec=env(R,0.016)*(fr*0.88+0.05);float foc=pow(max(dot(N,FOCUS),0.0),14.0);float foc2=pow(max(dot(N,FOCUS2),0.0),10.0);' +
      'vec3 body=mix(MID*0.55,DEEP,ndv*ndv)+(BRIGHT*foc*1.15+mix(BRIGHT,MID,0.4)*foc2*0.36)*life+MID*0.1*pow(1.0-ndv,3.0);' +
      'body*=1.0-0.42*smoothstep(0.5,0.26,ndv)*smoothstep(0.04,0.2,ndv);' +                                                              // the dark band where the glass turns away: its thickness
      'body+=mix(BRIGHT,vec3(0.6,0.85,1.0),0.35)*smoothstep(0.13,0.0,ndv)*0.3;' +                                                         // and a hairline of light on the very edge
      'c=body*vDat.y+spec;a=clamp(0.5+0.34*(1.0-ndv)+foc*0.35+dot(spec,vec3(0.33)),0.0,1.0);' +
      'vec2 q=vec2(min(abs(u-uCon.x),abs(u-uCon.y))*uCon.z,(vDat.z-0.25)*uCon.w);float cd=length(q);' +                                   // a contact point set flush into the face of each loop
      'float ring=smoothstep(0.034,0.031,cd)*smoothstep(0.02,0.023,cd);float dot_=smoothstep(0.02,0.012,cd);' +
      'float lit=mix(uAct.x,uAct.y,step(abs(u-uCon.y),abs(u-uCon.x)));' +
      'c=mix(c,vec3(0.02,0.03,0.05)+env(R,0.3)*0.1,ring*0.9);c=mix(c,vec3(0.62,0.86,1.0)*(0.5+0.5*lit+0.08*sin(uTime*1.3)),dot_);a=max(a,max(ring,dot_));}' +
      'else if(uPass<3.5){vec3 R=reflect(-V,N);vec3 m=brushed(R,T,0.34,0.2);' +                                                                  // the satin-metal core inside it
      'float flow=smoothstep(0.8,0.98,sin(u*230.0-uTime*3.4)*0.5+0.5);' +                                                                      // data moving along the core, when the left loop is pointed at
      'c=m*vec3(0.1,0.22,0.55)*0.42+vec3(0.0012,0.005,0.02)+vec3(0.45,0.8,1.0)*(pl*0.2*uLife+flow*wL*uAct.x*0.7+wR*uAct.y*0.28*(0.6+0.4*sin(uTime*1.6+u*40.0)));' +
      'c*=mix(0.7,1.0,vDat.y);}' +
      'gl_FragColor=vec4(pow(aces(c),vec3(0.4545)),a);}';
  }

  /* ---------- Matrices ---------- */
  function persp(fovy, asp, n, fa) { var t = 1 / Math.tan(fovy / 2), nf = 1 / (n - fa); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (fa + n) * nf, -1, 0, 0, 2 * fa * n * nf, 0]; }
  function rot(rx, ry, rz) {            // yaw, then pitch, then roll; returned column by column
    var cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
    return [cy * cz + sy * sx * sz, cx * sz, -sy * cz + cy * sx * sz, -cy * sz + sy * sx * cz, cx * cz, sy * sz + cy * sx * cz, sy * cx, -sx, cy * cx];
  }
  var POSE = { rx: -0.2, ry: 0.24, rz: 0.34, dist: 7.3, fov: 0.46 };   // the resting view: almost face on, turned a little, the loops lying left and right

  /* ---------- Renderer ---------- */
  function Renderer(cv) {
    var gl = cv.getContext('webgl', { alpha: true, antialias: true, depth: true, premultipliedAlpha: true, powerPreference: 'default' }) || cv.getContext('experimental-webgl', { alpha: true, antialias: true, depth: true });
    if (!gl) return null;
    function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader'); return s; }
    var prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fragSource())); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || 'link');
    gl.useProgram(prog);
    var mesh = build(phone ? 9 : 14, phone ? 20 : 30), vb = gl.createBuffer(), ib = gl.createBuffer(), bytes = mesh.stride * 4;
    gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, mesh.data, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.idx, gl.STATIC_DRAW);
    [['aPos', 3, 0], ['aNor', 3, 3], ['aTan', 3, 6], ['aDat', 3, 9]].forEach(function (a) {
      var loc = gl.getAttribLocation(prog, a[0]); if (loc < 0) return;
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, a[1], gl.FLOAT, false, bytes, a[2] * 4);
    });
    var U = {}; ['uVP', 'uRot', 'uOff', 'uTime', 'uLife', 'uPass', 'uInflate', 'uAct', 'uCon'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
    gl.uniform4f(U.uCon, COLLARS[0] / NC, COLLARS[1] / NC, mesh.length, Math.PI * 2 * RT * 1.02);   // where the contact points are, and the scale of the surface around them
    gl.enable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthFunc(gl.LEQUAL); gl.clearColor(0, 0, 0, 0);
    var vp = null, asp = 1, tanF = Math.tan(POSE.fov / 2);
    function part(ranges) { for (var i = 0; i < ranges.length; i++) gl.drawElements(gl.TRIANGLES, ranges[i][1] * mesh.per, gl.UNSIGNED_SHORT, ranges[i][0] * mesh.per * 2); }
    function pass(n, inflate, culled) { gl.uniform1f(U.uPass, n); gl.uniform1f(U.uInflate, inflate); gl.cullFace(culled); }
    return {
      size: function (w, h) { if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } gl.viewport(0, 0, w, h); asp = w / h; vp = new Float32Array(persp(POSE.fov, asp, 1, 30)); },
      draw: function (rx, ry, rz, ox, oy, time, life, aL, aR) {
        var R = rot(rx, ry, rz);
        gl.uniformMatrix4fv(U.uVP, false, vp); gl.uniformMatrix3fv(U.uRot, false, new Float32Array(R));
        gl.uniform3f(U.uOff, ox, oy, -POSE.dist); gl.uniform1f(U.uTime, time); gl.uniform1f(U.uLife, life); gl.uniform2f(U.uAct, aL || 0, aR || 0);
        gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
        pass(2, RT * 1.7, gl.BACK); part(mesh.order);                    // the faint light around it
        pass(0, 0, gl.FRONT); part(mesh.order);                          // every far inside wall
        gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
        pass(3, -RT * 0.5, gl.BACK); part(mesh.order);                   // the metal core
        pass(1, 0, gl.BACK); part(mesh.order);                           // the glass facing us, over all of it
        return R;
      },
      project: function (R, p, ox, oy) {            // where a point of the sculpture lands in the stage, as fractions of its width and height
        var x = R[0] * p[0] + R[3] * p[1] + R[6] * p[2] + ox, y = R[1] * p[0] + R[4] * p[1] + R[7] * p[2] + oy, z = R[2] * p[0] + R[5] * p[1] + R[8] * p[2] - POSE.dist;
        return [0.5 + (x / (-z * tanF * asp)) * 0.5, 0.5 - (y / (-z * tanF)) * 0.5];
      }
    };
  }

  /* The callouts hang from the collars; the two invisible hit areas sit over the loops. */
  function pct(v) { return (v * 100).toFixed(2) + '%'; }
  function place(r, R, ox, oy) {
    var a = r.project(R, ANCHORS[0], ox, oy), b = r.project(R, ANCHORS[1], ox, oy), i, p;
    for (i = 0; i < tags.length && i < 2; i++) { p = i ? b : a; tags[i].style.left = pct(p[0]); tags[i].style.top = pct(p[1]); }
    for (i = 0; i < hits.length && i < 2; i++) { p = r.project(R, LOOPS[i], ox, oy); hits[i].style.left = pct(p[0]); hits[i].style.top = pct(p[1]); }
    stage.style.setProperty('--ax', pct(a[0])); stage.style.setProperty('--ay', pct(a[1]));
    stage.style.setProperty('--bx', pct(b[0])); stage.style.setProperty('--by', pct(b[1]));
  }

  /* ---------- A still picture of the resting pose (used to make the poster; also handy for checking) ---------- */
  host.sigSnapshot = function (w, h, type, aL, aR) {
    var cv = document.createElement('canvas'), r = Renderer(cv); if (!r) return null;
    r.size(w, h); var R = r.draw(POSE.rx, POSE.ry, POSE.rz, 0, 0, 0, 0, aL || 0, aR || 0);
    return { url: cv.toDataURL(type || 'image/png', 0.92), tags: ANCHORS.map(function (a) { return r.project(R, a, 0, 0); }), loops: LOOPS.map(function (a) { return r.project(R, a, 0, 0); }) };
  };

  if (reduce || lite || phone || !canvas) return;           // the still picture stays

  /* ---------- Live ---------- */
  var r = null, running = false, visible = false, raf = 0, last = 0, t0 = 0, life = 0;
  var tx = 0, ty = 0, px = 0, py = 0, vx = 0, vy = 0;       // pointer: where it is, where the sculpture has got to, and its speed
  var aL = 0, aR = 0;                                       // how lit each loop is

  function resize() {
    if (!r) return;
    var b = stage.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    r.size(Math.max(2, Math.round(b.width * dpr)), Math.max(2, Math.round(b.height * dpr)));
  }
  function frameLoop(now) {
    raf = 0; if (!running) return;
    var dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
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
    if (window.ResizeObserver) new ResizeObserver(resize).observe(stage); else window.addEventListener('resize', resize);
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); running = false; host.classList.remove('sig-live'); });
    window.addEventListener('pointermove', function (e) {
      if (!visible || e.pointerType === 'touch') return;
      var b = stage.getBoundingClientRect();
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
  }, { rootMargin: '120px 0px' }).observe(stage);
})();
