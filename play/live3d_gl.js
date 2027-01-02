/* Mzansi Manager - real 3D (WebGL / three.js) renderer for the 3D live match.
   It only DRAWS. The match engine (live_engine.js) and the overlays (live3d.js) are unchanged:
   live3dFrame() hands this module the finished list of people, the ball and the camera each frame.
   Coordinates: game (x along the pitch 0..105, y up, z across 0..68, camera side z<0)  ->  three (x, y, -z).
   If WebGL or three.js fail to load, or the device is too slow, GL3 switches itself off and the canvas renderer carries on. */
(function () {
  'use strict';
  var BASE = (function () { try { var s = document.currentScript && document.currentScript.src; return s ? s.replace(/[^\/]*$/, '') : ''; } catch (e) { return ''; } })();
  var VER = (function () { try { var m = (document.currentScript.src || '').match(/\?v=([\w]+)/); return m ? m[1] : ''; } catch (e) { return ''; } })();
  var T = null;                       /* three namespace once loaded */
  var GL3 = window.GL3 = { state: 'idle', fails: 0, noAdapt: !!window.__noAdapt };   /* idle -> loading -> on | off */
  var R = null;                       /* renderer state */

  GL3.use = function (cv, ls) {
    if (GL3.state === 'off') return null;
    try { localStorage.removeItem('mm_gl_slow'); } catch (x) { }
    if (window.__noGL) { GL3.state = 'off'; GL3.why = 'switched off'; }
    if (GL3.state === 'off') return null;
    if (GL3.state === 'idle') { GL3.state = 'loading'; load(); return null; }
    if (GL3.state !== 'on') return null;
    var wrap = cv.parentElement;
    if (!R || R.wrap !== wrap) { try { setup(wrap, cv); } catch (e) { fail(e); return null; } }
    if (R.ls !== ls) { try { buildMatch(ls); } catch (e) { fail(e); return null; } }
    R.gl.style.display = 'block';
    return GL3;
  };
  GL3._R = function () { return R; }; GL3._T = function () { return T; };
  GL3.hide = function () { if (R && R.gl) R.gl.style.display = 'none'; };

  function fail(e) { try { console.error('GL3 off:', e); } catch (x) { } try { GL3.why = String((e && (e.message || e.name)) || e).replace(/\s+/g, ' ').slice(0, 70); } catch (x) { GL3.why = 'error'; } GL3.state = 'off'; try { if (R && R.gl) R.gl.remove(); if (R && R.r) R.r.dispose(); } catch (x) { } R = null; }
  GL3.fail = fail;

  function load() {
    try {
      var c = document.createElement('canvas'); var ok = !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
      if (!ok) { GL3.why = 'WebGL not available'; GL3.state = 'off'; return; }
      var urls = [BASE + 'three.module.min.js' + (VER ? '?v=' + VER : ''), 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js', 'https://unpkg.com/three@0.160.0/build/three.module.min.js'];
      (function next(i, last) {
        if (i >= urls.length) { fail(last || 'library not found'); return; }
        import(urls[i]).then(function (m) { if (!m || !m.WebGLRenderer) throw new Error('bad library'); T = m; GL3.state = 'on'; GL3.src = i === 0 ? 'local' : 'cdn'; }).catch(function (e) { next(i + 1, e); });
      })(0);
    } catch (e) { fail(e); }
  }

  /* ------------------------------------------------------------------ helpers */
  var V = function (x, y, z) { return new T.Vector3(x, y, -z); };
  var col = function (h) { return new T.Color(h || '#888888'); };
  var cache = {};
  function cached(k, f) { return cache[k] || (cache[k] = f()); }
  function cnv(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function tex(c, rep) { var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; } return t; }
  function mat(c, o) { return new T.MeshStandardMaterial(Object.assign({ color: col(c), roughness: 0.85, metalness: 0 }, o || {})); }
  function skinMat(c) { return cached('sk' + c, function () { return mat(c, { roughness: 0.52, metalness: 0.02 }); }); }
  function mergeGeos(list) { var pos = [], nor = [], uv = [], idx = [], off = 0; list.forEach(function (g) { var p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (var i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0); } if (g.index) { for (var k = 0; k < g.index.count; k++) idx.push(g.index.getX(k) + off); } else { for (var k2 = 0; k2 < p.count; k2++) idx.push(k2 + off); } off += p.count; }); var m = new T.BufferGeometry(); m.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); m.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); m.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); m.setIndex(idx); return m; }
  function strandGeo(kind) {
    return cached('hairG' + kind, function () {
      var L = [], seed = 7, rn = function () { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
      var strand = function (ang, r, y, len, rad, tilt) { var g = new T.CapsuleGeometry(rad, len, 2, 5); g.translate(0, -len / 2, 0); g.rotateX(-tilt); g.translate(0, y, r); g.rotateY(ang); L.push(g); };
      if (kind === 'dreads' || kind === 'locs' || kind === 'braids') {
        var n = kind === 'braids' ? 24 : 18, rad = kind === 'braids' ? 0.011 : 0.017;
        for (var i = 0; i < n; i++) { var ang = Math.PI * 0.32 + (i / (n - 1)) * Math.PI * 1.36, r = 0.104 + rn() * 0.014, len = (kind === 'locs' ? 0.15 : 0.24) + rn() * 0.12; strand(ang, r, 0.2 + rn() * 0.02, len, rad, 0.08 + rn() * 0.1); }
        for (var k = 0; k < 8; k++) { var a2 = Math.PI * (0.5 + k * 0.143); strand(a2, 0.075, 0.25, 0.2 + rn() * 0.08, rad * 1.2, 0.04); }
      }
      return L.length ? mergeGeos(L) : null;
    });
  }
  function clMat(c, r) { return cached('m' + c + (r || ''), function () { return mat(c, r ? { roughness: r } : {}); }); }

  function mobQ() { try { return /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (window.matchMedia && matchMedia('(pointer:coarse)').matches); } catch (e) { return false; } }
  /* ------------------------------------------------------------------ one-time renderer setup */
  function setup(wrap, cv) {
    var gl = wrap.querySelector('#live3dGl');
    if (!gl) { gl = document.createElement('canvas'); gl.id = 'live3dGl'; gl.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;border-radius:inherit'; wrap.insertBefore(gl, cv); }
    cv.style.position = 'absolute'; cv.style.inset = '0'; cv.style.zIndex = '1'; cv.style.background = 'transparent';
    var r = new T.WebGLRenderer({ canvas: gl, antialias: !mobQ(), alpha: false, powerPreference: 'high-performance' });
    r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 0.96;
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
    r.debug.onShaderError = function (g, pr, vs, fs) { try { console.error('GL3 shader: ' + g.getProgramInfoLog(pr).slice(0, 600) + ' VS:' + g.getShaderInfoLog(vs).slice(0, 600)); } catch (e) { } };
    var mob = false; try { mob = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (window.matchMedia && matchMedia('(pointer:coarse)').matches); } catch (e) { }
    if (mob) { r.shadowMap.enabled = false; }
    R = { mob: mob, wrap: wrap, cv: cv, gl: gl, r: r, ls: null, q: 1, shadow: true, dtAvg: 16, frames: 0, lastT: 0, stage: 0 };
    gl.addEventListener('webglcontextlost', function (e) { e.preventDefault(); if (R) R.lost = true; });
    gl.addEventListener('webglcontextrestored', function () { if (R) { R.lost = false; } });
  }

  /* ------------------------------------------------------------------ world textures */
  function pitchTexture(L) {
    var W = 2048, H = Math.round(2048 * 74 / 111), c = cnv(W, H), g = c.getContext('2d');
    var px = function (x) { return (x + 3) / 111 * W; }, pz = function (z) { return (71 - z) / 74 * H; };
    for (var i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#2c8a43' : '#35994d'; var x0 = px(i * 7 - 3 + 3 - 3 + (i ? 0 : 0)); g.fillRect(px(-3 + i * 7) , 0, px(4 + i * 7) - px(-3 + i * 7) + 1, H); }
    for (var k = 0; k < 9000; k++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.05)'; g.fillRect(Math.random() * W, Math.random() * H, 2 + Math.random() * 5, 1 + Math.random() * 2); }
    g.strokeStyle = 'rgba(255,255,255,.92)'; g.lineWidth = 0.13 / 111 * W * 1.1; g.lineCap = 'round'; g.lineJoin = 'round';
    (L.lines || []).forEach(function (pl) { g.beginPath(); pl.forEach(function (p, i) { if (i) g.lineTo(px(p[0]), pz(p[2])); else g.moveTo(px(p[0]), pz(p[2])); }); g.stroke(); });
    g.fillStyle = '#fff'; [[52.5, 34], [11, 34], [94, 34]].forEach(function (s) { g.beginPath(); g.arc(px(s[0]), pz(s[1]), 0.22 / 111 * W, 0, 6.3); g.fill(); });
    var t = tex(c); t.anisotropy = 8; return t;
  }
  function netTexture() { var c = cnv(128, 128), g = c.getContext('2d'); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 3; for (var i = 0; i <= 128; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); } var t = tex(c, true); return t; }
  function glowTexture() { var c = cnv(128, 128), g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,250,225,1)'); r.addColorStop(0.2, 'rgba(255,244,200,.55)'); r.addColorStop(1, 'rgba(255,244,200,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return tex(c); }
  function ballTexture() { var c = cnv(256, 128), g = c.getContext('2d'); g.fillStyle = '#f6f6f6'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#16181d'; [[32, 32], [96, 90], [160, 32], [224, 90], [128, 64], [0, 90], [256, 90]].forEach(function (p) { g.beginPath(); for (var k = 0; k < 5; k++) { var a = k * 1.2566 - 1.57; g.lineTo(p[0] + Math.cos(a) * 15, p[1] + Math.sin(a) * 15); } g.closePath(); g.fill(); }); return tex(c); }
  function faceTexture(skin) {
    return cached('face' + skin, function () {
      var c = cnv(512, 256), g = c.getContext('2d'); g.fillStyle = skin; g.fillRect(0, 0, 512, 256);
      var s = new T.Color(skin), dk = function (a) { return 'rgba(' + Math.round(s.r * 255 * 0.45) + ',' + Math.round(s.g * 255 * 0.4) + ',' + Math.round(s.b * 255 * 0.38) + ',' + a + ')'; };
      var cx = 128; /* u = .25 is the front of the head */
      var gr = g.createRadialGradient(cx, 120, 10, cx, 125, 120); gr.addColorStop(0, 'rgba(255,255,255,.10)'); gr.addColorStop(1, 'rgba(0,0,0,.18)'); g.fillStyle = gr; g.fillRect(cx - 128, 0, 256, 256);
      /* cheeks, brow ridge, under eye shade */
      g.fillStyle = dk(0.22); g.beginPath(); g.ellipse(cx - 28, 138, 14, 5, 0, 0, 6.3); g.ellipse(cx + 28, 138, 14, 5, 0, 0, 6.3); g.fill();
      g.fillStyle = dk(0.25); g.beginPath(); g.ellipse(cx - 27, 112, 17, 7, 0, 0, 6.3); g.ellipse(cx + 27, 112, 17, 7, 0, 0, 6.3); g.fill();
      /* eyes */
      [-27, 27].forEach(function (d) {
        g.fillStyle = '#f3efe9'; g.beginPath(); g.ellipse(cx + d, 124, 12, 6.2, 0, 0, 6.3); g.fill();
        g.fillStyle = '#4a3020'; g.beginPath(); g.arc(cx + d, 124, 5.2, 0, 6.3); g.fill();
        g.fillStyle = '#0a0706'; g.beginPath(); g.arc(cx + d, 124, 2.6, 0, 6.3); g.fill();
        g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(cx + d - 2, 122, 1.4, 0, 6.3); g.fill();
        g.strokeStyle = 'rgba(15,8,5,.85)'; g.lineWidth = 2.4; g.beginPath(); g.ellipse(cx + d, 124, 12, 6.2, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
      });
      /* brows */
      g.strokeStyle = 'rgba(18,10,6,.85)'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx - 42, 105); g.quadraticCurveTo(cx - 27, 98, cx - 10, 103); g.moveTo(cx + 10, 103); g.quadraticCurveTo(cx + 27, 98, cx + 42, 105); g.stroke();
      /* nose */
      g.fillStyle = dk(0.2); g.beginPath(); g.ellipse(cx, 152, 8, 13, 0, 0, 6.3); g.fill();
      g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.ellipse(cx, 144, 3, 9, 0, 0, 6.3); g.fill();
      g.fillStyle = 'rgba(25,10,8,.65)'; g.beginPath(); g.ellipse(cx - 6, 164, 3.2, 2.2, 0, 0, 6.3); g.ellipse(cx + 6, 164, 3.2, 2.2, 0, 0, 6.3); g.fill();
      /* mouth */
      g.fillStyle = dk(0.55); g.beginPath(); g.ellipse(cx, 187, 15, 4.6, 0, 0, 6.3); g.fill();
      g.strokeStyle = 'rgba(40,12,10,.7)'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(cx - 15, 187); g.quadraticCurveTo(cx, 191, cx + 15, 187); g.stroke();
      /* ears are on the sides (u = 0 and .5) */
      g.fillStyle = dk(0.3); g.beginPath(); g.ellipse(2, 130, 5, 12, 0, 0, 6.3); g.ellipse(254, 130, 5, 12, 0, 0, 6.3); g.ellipse(256 + 2, 130, 5, 12, 0, 0, 6.3); g.ellipse(510, 130, 5, 12, 0, 0, 6.3); g.fill();
      var t = tex(c); t.anisotropy = 8; return t;
    });
  }
  function shirtTexture(shirt, alt, pat, sleeve) {
    return cached('sh' + shirt + alt + pat + (sleeve ? 's' : ''), function () {
      var N = 256, c = cnv(N, N), g = c.getContext('2d'); g.fillStyle = shirt; g.fillRect(0, 0, N, N);
      if (pat && alt) { g.fillStyle = alt; if (pat === 1) for (var i = 0; i < N; i += 64) g.fillRect(i + 16, 0, 32, N); else if (pat === 2) for (var j = 0; j < N; j += 64) g.fillRect(0, j + 16, N, 32); else g.fillRect(0, 0, N / 2, N); }
      /* knit / mesh pattern */
      var lum = (function (h) { var q = new T.Color(h); return q.r * 0.3 + q.g * 0.59 + q.b * 0.11; })(shirt);
      g.fillStyle = lum > 0.6 ? 'rgba(0,0,0,.07)' : 'rgba(0,0,0,.16)';
      for (var y = 0; y < N; y += 4) for (var x = (y / 4 % 2) * 2; x < N; x += 4) g.fillRect(x, y, 1.6, 1.6);
      g.fillStyle = 'rgba(255,255,255,.05)';
      for (var y2 = 2; y2 < N; y2 += 4) for (var x2 = ((y2 - 2) / 4 % 2) * 2 + 2; x2 < N; x2 += 4) g.fillRect(x2, y2, 1.2, 1.2);
      var trim = lum > 0.62 ? '#14213d' : '#ffffff';
      if (sleeve) { g.fillStyle = trim; g.fillRect(0, N * 0.84, N, N * 0.16); }
      else {
        /* side panels (u = 0 and .5) */
        g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(0, 0, 12, N); g.fillRect(N - 12, 0, 12, N); g.fillRect(N / 2 - 12, 0, 24, N);
        /* V-neck collar at the front (u = .25) and a back neck band (u = .75) */
        g.fillStyle = trim; g.beginPath(); g.moveTo(N * 0.25 - 36, 0); g.lineTo(N * 0.25 + 36, 0); g.lineTo(N * 0.25 + 30, 8); g.lineTo(N * 0.25, 56); g.lineTo(N * 0.25 - 30, 8); g.closePath(); g.fill();
        g.fillStyle = shirt; g.beginPath(); g.moveTo(N * 0.25 - 26, 0); g.lineTo(N * 0.25 + 26, 0); g.lineTo(N * 0.25, 43); g.closePath(); g.fill();
        g.fillStyle = trim; g.fillRect(N * 0.75 - 38, 0, 76, 8);
        /* hem */
        g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, N - 6, N, 6);
      }
      var gr = g.createLinearGradient(0, 0, 0, N); gr.addColorStop(0, 'rgba(255,255,255,.10)'); gr.addColorStop(1, 'rgba(0,0,0,.16)'); g.fillStyle = gr; g.fillRect(0, 0, N, N);
      var tt = tex(c, true); tt.anisotropy = 8; return tt;
    });
  }
  function numberTexture(n, color) {
    return cached('num' + n + color, function () {
      var c = cnv(64, 64), g = c.getContext('2d'); var lum = (function (h) { var q = new T.Color(h); return q.r * 0.3 + q.g * 0.59 + q.b * 0.11; })(color);
      g.fillStyle = lum > 0.55 ? '#10131a' : '#ffffff'; g.font = '800 46px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 32, 36); return tex(c);
    });
  }

  /* ------------------------------------------------------------------ the match scene (rebuilt when a new match starts) */
  function buildMatch(ls) {
    var r = R.r;
    if (R.scene) { R.scene.traverse(function (o) { if (o.geometry && !o.userData.shared) o.geometry.dispose(); }); }
    var L = ls.l3 || (ls.l3 = typeof l3init === 'function' ? l3init(ls) : null);
    var scene = new T.Scene(); R.scene = scene; R.ls = ls; R.L = L; R.people = {}; R.fixed = {};
    scene.background = col('#05080f'); scene.fog = null;
    var cam = new T.PerspectiveCamera(40, 16 / 9, 0.3, 700); R.cam = cam;

    /* lights */
    scene.add(new T.HemisphereLight('#bcd0ff', '#1d3a24', 0.68));
    var sun = new T.DirectionalLight('#fff1d6', 2.2); sun.position.set(30, 70, 40); sun.castShadow = !R.mob; sun.shadow.mapSize.set(1536, 1536);
    var sc = sun.shadow.camera; sc.left = -42; sc.right = 42; sc.top = 36; sc.bottom = -36; sc.near = 10; sc.far = 200; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
    scene.add(sun); scene.add(sun.target); R.sun = sun;
    var fill = new T.DirectionalLight('#9fb8ff', 0.5); fill.position.set(-40, 40, -30); scene.add(fill);

    /* pitch */
    var pt = pitchTexture(L), pitch = new T.Mesh(new T.PlaneGeometry(111, 74), new T.MeshStandardMaterial({ map: pt, roughness: 0.95 }));
    pitch.rotation.x = -Math.PI / 2; pitch.position.set(52.5, 0, -34); pitch.receiveShadow = true; scene.add(pitch);
    var ground = new T.Mesh(new T.PlaneGeometry(600, 600), mat('#0e1a14', { roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.position.set(52.5, -0.04, -34); ground.receiveShadow = true; scene.add(ground);
    var apron = new T.Mesh(new T.PlaneGeometry(136, 100), mat('#1a4d2b', { roughness: 1 })); apron.rotation.x = -Math.PI / 2; apron.position.set(52.5, -0.02, -34); apron.receiveShadow = true; scene.add(apron);

    /* goals */
    var netMap = netTexture(); R.goals = [];
    [0, 105].forEach(function (gx) {
      var o = gx === 0 ? -1 : 1, g = new T.Group(), white = mat('#f4f4f4', { roughness: 0.4, metalness: 0.2 });
      var post = function (z) { var m = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 2.44, 10), white); m.position.set(gx, 1.22, -z); m.castShadow = true; g.add(m); };
      post(34 - 3.66); post(34 + 3.66);
      var bar = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 7.32, 10), white); bar.rotation.x = Math.PI / 2; bar.position.set(gx, 2.44, -34); bar.castShadow = true; g.add(bar);
      var netM = new T.MeshBasicMaterial({ map: netMap.clone(), transparent: true, opacity: 0.55, side: T.DoubleSide, depthWrite: false }); netM.map.needsUpdate = true;
      var net = new T.Group();
      var back = new T.Mesh(new T.PlaneGeometry(7.32, 2.44), netM.clone()); back.material.map.repeat.set(10, 4); back.position.set(gx + o * 2, 1.22, -34); back.rotation.y = Math.PI / 2; net.add(back);
      var top = new T.Mesh(new T.PlaneGeometry(2, 7.32), netM.clone()); top.material.map.repeat.set(3, 10); top.rotation.x = Math.PI / 2; top.position.set(gx + o, 2.44, -34); top.rotation.z = Math.PI / 2; net.add(top);
      [-1, 1].forEach(function (s) { var sd = new T.Mesh(new T.PlaneGeometry(2, 2.44), netM.clone()); sd.material.map.repeat.set(3, 4); sd.position.set(gx + o, 1.22, -(34 + s * 3.66)); net.add(sd); });
      g.add(net); scene.add(g); R.goals.push({ side: gx === 0 ? 'a' : 'h', gx: gx, net: net, back: back });
    });

    /* corner flags */
    [[0, 0], [105, 0], [105, 68], [0, 68]].forEach(function (p) { var m = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 1.5, 6), mat('#f0f0f0')); m.position.set(p[0], 0.75, -p[1]); scene.add(m); var f = new T.Mesh(new T.PlaneGeometry(0.4, 0.3), new T.MeshBasicMaterial({ color: '#e0252d', side: T.DoubleSide })); f.position.set(p[0] + (p[0] ? -0.2 : 0.2), 1.35, -p[1]); scene.add(f); });

    /* ad boards: LED strips round the pitch */
    var mkBoards = function () {
      var tx = (L.tex && L.tex.mm) ? L.tex : null, c = cnv(3072, 240), g = c.getContext('2d');
      if (tx) { g.drawImage(tx.mm, 0, 0); g.drawImage(tx.pa, 1536, 0); } else { g.save(); g.scale(2, 2); g.fillStyle = '#18222f'; g.fillRect(0, 0, 1536, 120); g.fillStyle = '#f2b928'; g.font = '800 50px Arial'; g.textAlign = 'center'; g.fillText('MZANSI MANAGER', 384, 76); g.fillStyle = '#fff'; g.fillRect(768, 0, 768, 120); g.fillStyle = '#0e2a3a'; g.fillText('panar.co.za', 1152, 76); g.restore(); }
      return c;
    };
    R.boardCanvas = mkBoards(); R.boardTexSrc = L.tex || null;
    var bt = tex(R.boardCanvas, true); R.boardTex = bt;
    var bmat = new T.MeshBasicMaterial({ map: bt, color: '#e8e8e8' });
    var board = function (len, x, z, ry) { var m = bt.clone(); m.needsUpdate = true; m.wrapS = m.wrapT = T.RepeatWrapping; m.repeat.set(len / 14.8, 1); var bm2 = new T.MeshBasicMaterial({ map: m, color: '#e8e8e8' }); var mm = new T.Mesh(new T.PlaneGeometry(len, 0.95), bm2); mm.position.set(x, 0.48, -z); mm.rotation.y = ry; scene.add(mm); var bk = new T.Mesh(mm.geometry, bm2); bk.rotation.y = Math.PI; bk.position.z = -0.03; mm.add(bk); R.boardMats = (R.boardMats || []).concat(bm2); };
    board(112, 52.5, -2.8, Math.PI); board(34.5, 13.75, 70.8, 0); board(14, 52, 70.8, 0); board(35.5, 90.75, 70.8, 0);
    [['h', 38], ['a', 66]].forEach(function (dg) {
      var kc = (L.kit && L.kit[dg[0]] && L.kit[dg[0]].shirt) || '#c0392b', xc = dg[1];
      var bx2 = function (w, h, d, x, y, z, m) { var b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(x, y, -z); scene.add(b); return b; };
      bx2(12.4, 0.1, 0.55, xc, 0.46, 71.85, mat(kc, { roughness: 0.6 })); bx2(12.4, 0.5, 0.08, xc, 0.78, 72.3, mat(kc, { roughness: 0.6 }));
      bx2(13, 2.3, 0.1, xc, 1.2, 73.3, mat('#161c27', { roughness: 0.7 })); bx2(0.1, 2.3, 1.8, xc - 6.5, 1.2, 72.3, mat('#161c27', { roughness: 0.7 })); bx2(0.1, 2.3, 1.8, xc + 6.5, 1.2, 72.3, mat('#161c27', { roughness: 0.7 }));
      var rf = bx2(13.2, 0.1, 2.6, xc, 2.4, 72.2, new T.MeshStandardMaterial({ color: '#9fb4c8', roughness: 0.3, transparent: true, opacity: 0.45 }));
    }); board(74, -2.8, 34, Math.PI / 2); board(74, 107.8, 34, -Math.PI / 2);

    /* floodlight towers */
    var glow = glowTexture(), tower = mat('#2b3342', { roughness: 0.6 });
    [[-9, -9], [114, -9], [-9, 77], [114, 77]].forEach(function (p) {
      var pole = new T.Mesh(new T.CylinderGeometry(0.35, 0.55, 36, 8), tower); pole.position.set(p[0], 18, -p[1]); scene.add(pole);
      var head = new T.Mesh(new T.BoxGeometry(5, 3, 0.6), new T.MeshBasicMaterial({ color: '#fff7dc' })); head.position.set(p[0], 36, -p[1]); head.lookAt(52.5, 20, -34); scene.add(head);
      var sp = new T.Sprite(new T.SpriteMaterial({ map: glow, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.95 })); sp.scale.set(26, 26, 1); sp.position.set(p[0], 36, -p[1]); scene.add(sp);
    });

    /* stands + crowd */
    R.stands = {};
    var S = L.stands || (typeof L3STANDS !== 'undefined' ? L3STANDS : null);
    var bodyGeo = new T.BoxGeometry(0.46, 0.6, 0.34), headGeo = new T.SphereGeometry(0.17, 6, 4);
    var uni = { uTime: { value: 0 }, uJump: { value: 0 }, uStH: { value: 0 }, uStA: { value: 0 }, uArH: { value: 0 }, uArA: { value: 0 }, uClH: { value: 0 }, uClA: { value: 0 }, uJH: { value: 0 }, uJA: { value: 0 } };
    R.crowdU = uni;
    var CROWD_HEAD = 'uniform float uTime;uniform float uJump;uniform float uStH;uniform float uStA;uniform float uArH;uniform float uArA;uniform float uClH;uniform float uClA;uniform float uJH;uniform float uJA;attribute float aPh;attribute float aTm;\n';
    var CROWD_CODE = {
      body: 'float stand = mix(uStH,uStA,aTm); float jmp = max(uJump, mix(uJH,uJA,aTm)); float bob = abs(sin(uTime*3.0+aPh*6.28))*(0.05+jmp*0.34); transformed.y = transformed.y*(1.0+0.45*stand)+0.13*stand+bob;',
      head: 'float stand = mix(uStH,uStA,aTm); float jmp = max(uJump, mix(uJH,uJA,aTm)); float bob = abs(sin(uTime*3.0+aPh*6.28))*(0.05+jmp*0.34); transformed.y += 0.27*stand+bob;',
      arm: 'float stand = mix(uStH,uStA,aTm); float jmp = max(uJump, mix(uJH,uJA,aTm)); float bob = abs(sin(uTime*3.0+aPh*6.28))*(0.05+jmp*0.34); float up = mix(uArH,uArA,aTm); float cl = mix(uClH,uClA,aTm)*(1.0-up); float sc = max(0.0001, up*(0.85+0.25*sin(uTime*7.0+aPh*6.28)) + cl*0.5); transformed.y = 0.2 + (transformed.y-0.2)*sc; transformed.x *= mix(1.0, 0.2+0.8*abs(sin(uTime*10.0+aPh*6.28)), cl); transformed.z += cl*0.2; transformed.y += 0.13*stand+bob;',
      flag: 'float stand = mix(uStH,uStA,aTm); float jmp = max(uJump, mix(uJH,uJA,aTm)); float up = mix(uArH,uArA,aTm); transformed.z += sin(uTime*6.0+position.x*7.0+aPh*6.28)*(0.08+0.12*up)*position.x; transformed.y += 0.13*stand + abs(sin(uTime*3.0+aPh*6.28))*(0.05+jmp*0.34) + up*0.5;'
    };
    var patch = function (m, kind) { m.onBeforeCompile = function (sh) { for (var k in uni) sh.uniforms[k] = uni[k]; sh.vertexShader = CROWD_HEAD + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n ' + CROWD_CODE[kind || 'body']); }; return m; };
    ['N', 'S', 'W', 'E'].forEach(function (id) {
      var st = S[id], grp = new T.Group();
      var P0 = st(0, 0), P1 = st(1, 0), P2 = st(1, 1), P3 = st(0, 1);
      var geo = new T.BufferGeometry(), v = [].concat(P0, P1, P2, P0, P2, P3).map(function (n, i) { return n; });
      var arr = []; [P0, P1, P2, P0, P2, P3].forEach(function (p) { arr.push(p[0], p[1], -p[2]); });
      geo.setAttribute('position', new T.Float32BufferAttribute(arr, 3)); geo.computeVertexNormals();
      var slope = new T.Mesh(geo, mat('#2a3750', { roughness: 0.9, side: T.DoubleSide })); slope.receiveShadow = true; grp.add(slope);
      /* back wall + roof lip */
      var wall = function (a, b) { var g2 = new T.BufferGeometry(), A = st(a[0], a[1]), B = st(b[0], b[1]); var ps = [A[0], 0, -A[2], B[0], 0, -B[2], B[0], B[1], -B[2], A[0], 0, -A[2], B[0], B[1], -B[2], A[0], A[1], -A[2]]; g2.setAttribute('position', new T.Float32BufferAttribute(ps, 3)); g2.computeVertexNormals(); var m = new T.Mesh(g2, mat('#10161f', { side: T.DoubleSide })); grp.add(m); };
      wall([0, 1], [1, 1]); wall([0, 0], [0, 1]); wall([1, 0], [1, 1]);
      var fans = L.fans[id] || [], n = fans.length; if (R.mob) { n = Math.round(n * 0.55); fans = fans.slice(0, n); }
      var bm = patch(new T.MeshStandardMaterial({ roughness: 0.9 }), 'body'), hm = patch(new T.MeshStandardMaterial({ roughness: 0.8 }), 'head');
      var ib = new T.InstancedMesh(bodyGeo, bm, n), ih = new T.InstancedMesh(headGeo, hm, n), ph = new Float32Array(n), tmA = new Float32Array(n), mx = new T.Matrix4(), q = new T.Quaternion(), sc2 = new T.Vector3(1, 1, 1), pos = new T.Vector3();
      var inward = (id === 'N' || id === 'S') ? (id === 'N' ? 0 : Math.PI) : (id === 'W' ? -Math.PI / 2 : Math.PI / 2);
      /* face the pitch */
      q.setFromAxisAngle(new T.Vector3(0, 1, 0), { N: 0, S: Math.PI, W: Math.PI / 2, E: -Math.PI / 2 }[id]);
      fans.forEach(function (f, i) {
        var m = st(f.u, f.v); pos.set(m[0], m[1] + 0.62, -m[2]); mx.compose(pos, q, sc2); ib.setMatrixAt(i, mx);
        pos.y += 0.52; mx.compose(pos, q, sc2); ih.setMatrixAt(i, mx);
        ib.setColorAt(i, col(f.c || f.col)); ih.setColorAt(i, col(f.skin || '#8a5a3a')); ph[i] = f.ph / 6.28; tmA[i] = f.tm == null ? 0.5 : f.tm;
      });
      bodyGeo.setAttribute('aPh', new T.InstancedBufferAttribute(ph, 1)); ib.geometry = bodyGeo.clone(); ib.geometry.setAttribute('aPh', new T.InstancedBufferAttribute(ph, 1));
      ih.geometry = headGeo.clone(); ih.geometry.setAttribute('aPh', new T.InstancedBufferAttribute(ph, 1)); ib.geometry.setAttribute('aTm', new T.InstancedBufferAttribute(tmA, 1)); ih.geometry.setAttribute('aTm', new T.InstancedBufferAttribute(tmA, 1));
      ib.frustumCulled = false; ih.frustumCulled = false; ib.instanceColor.needsUpdate = true; ih.instanceColor.needsUpdate = true;
      if (L.tier === 2) { var rA = st(0, 1), rB = st(1, 1), mx2 = (rA[0] + rB[0]) / 2, mz2 = (rA[2] + rB[2]) / 2, dx2 = 52.5 - mx2, dz2 = 34 - mz2, dl = Math.hypot(dx2, dz2) || 1, ox = dx2 / dl * 7, oz = dz2 / dl * 7, ry = rA[1] + 1.2; var rg2 = new T.BufferGeometry(), rp = [rA[0], ry, -rA[2], rB[0], ry, -rB[2], rB[0] + ox, ry - 1.4, -(rB[2] + oz), rA[0], ry, -rA[2], rB[0] + ox, ry - 1.4, -(rB[2] + oz), rA[0] + ox, ry - 1.4, -(rA[2] + oz)]; rg2.setAttribute('position', new T.Float32BufferAttribute(rp, 3)); rg2.computeVertexNormals(); grp.add(new T.Mesh(rg2, mat('#1b2232', { side: T.DoubleSide, roughness: 0.5 }))); }
      grp.add(ib); grp.add(ih); scene.add(grp); R.stands[id] = grp;
      /* raised arms / clapping hands */
      try {
        var ag = new T.BufferGeometry(), apos = [], bx0 = function (x0, x1, y0, y1, z0, z1) { var v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], f = [[0, 1, 2, 0, 2, 3], [5, 4, 7, 5, 7, 6], [4, 0, 3, 4, 3, 7], [1, 5, 6, 1, 6, 2], [3, 2, 6, 3, 6, 7], [4, 5, 1, 4, 1, 0]]; f.forEach(function (t) { t.forEach(function (k) { apos.push(v[k][0], v[k][1], v[k][2]); }); }); };
        bx0(-0.27, -0.2, 0.2, 0.72, -0.04, 0.04); bx0(0.2, 0.27, 0.2, 0.72, -0.04, 0.04);
        ag.setAttribute('position', new T.Float32BufferAttribute(apos, 3)); ag.computeVertexNormals();
        var iaN = Math.ceil(n * 0.9), ia = new T.InstancedMesh(ag, patch(new T.MeshStandardMaterial({ roughness: 0.85, side: T.DoubleSide }), 'arm'), iaN), aph = new Float32Array(iaN), atm = new Float32Array(iaN);
        for (var ai = 0; ai < iaN; ai++) { var fa = fans[ai]; var ma = st(fa.u, fa.v); pos.set(ma[0], ma[1] + 0.62, -ma[2]); mx.compose(pos, q, sc2); ia.setMatrixAt(ai, mx); ia.setColorAt(ai, col(fa.skin || '#8a5a3a')); aph[ai] = fa.ph / 6.28; atm[ai] = fa.tm == null ? 0.5 : fa.tm; }
        ag.setAttribute('aPh', new T.InstancedBufferAttribute(aph, 1)); ag.setAttribute('aTm', new T.InstancedBufferAttribute(atm, 1));
        ia.frustumCulled = false; ia.instanceColor.needsUpdate = true; grp.add(ia);
        /* flags */
        var fg = new T.BufferGeometry(), fpos = [0, -0.5, 0, 0.04, -0.5, 0, 0.04, 1.0, 0, 0, -0.5, 0, 0.04, 1.0, 0, 0, 1.0, 0, 0.04, 0.35, 0, 0.95, 0.35, 0, 0.95, 0.85, 0, 0.04, 0.35, 0, 0.95, 0.85, 0, 0.04, 0.85, 0];
        fg.setAttribute('position', new T.Float32BufferAttribute(fpos, 3)); fg.computeVertexNormals();
        var nF = Math.floor(n / 15), ifl = new T.InstancedMesh(fg, patch(new T.MeshStandardMaterial({ roughness: 0.9, side: T.DoubleSide }), 'flag'), nF), fph = new Float32Array(nF), ftm = new Float32Array(nF);
        for (var fi = 0; fi < nF; fi++) { var ff = fans[fi * 15 + 3]; if (!ff) continue; var mf = st(ff.u, ff.v); pos.set(mf[0], mf[1] + 1.35, -mf[2]); mx.compose(pos, q, sc2); ifl.setMatrixAt(fi, mx); ifl.setColorAt(fi, col(ff.tm === 1 ? (L.kit && L.kit.a ? L.kit.a.shirt : '#c0392b') : (ff.scarf || ff.col))); fph[fi] = ff.ph / 6.28; ftm[fi] = ff.tm == null ? 0.5 : ff.tm; }
        fg.setAttribute('aPh', new T.InstancedBufferAttribute(fph, 1)); fg.setAttribute('aTm', new T.InstancedBufferAttribute(ftm, 1));
        ifl.frustumCulled = false; if (ifl.instanceColor) ifl.instanceColor.needsUpdate = true; grp.add(ifl);
      } catch (ec) { }
    });
    /* TV camera positions behind the boards */
    R.camProps = [];
    (typeof L3CREW !== 'undefined' ? L3CREW.cm : []).forEach(function (p) {
      var cg = new T.Group(), dk = new T.MeshStandardMaterial({ color: 0x15181d, roughness: 0.6 }), ln = new T.MeshStandardMaterial({ color: 0x050607, roughness: 0.3 });
      for (var k = 0; k < 3; k++) { var leg = new T.Mesh(new T.CylinderGeometry(0.02, 0.025, 1.3, 5), dk), a2 = k * 2.094; leg.position.set(Math.cos(a2) * 0.28, 0.65, Math.sin(a2) * 0.28); leg.rotation.set(Math.sin(a2) * 0.2, 0, -Math.cos(a2) * 0.2); cg.add(leg); }
      var hd = new T.Group(); hd.position.y = 1.4; var bd = new T.Mesh(new T.BoxGeometry(0.34, 0.3, 0.7), dk); bd.position.z = 0.1; hd.add(bd); var lens = new T.Mesh(new T.CylinderGeometry(0.11, 0.14, 0.4, 10), ln); lens.rotation.x = Math.PI / 2; lens.position.z = 0.62; hd.add(lens); var hood = new T.Mesh(new T.BoxGeometry(0.3, 0.02, 0.3), ln); hood.position.set(0, 0.16, 0.7); hd.add(hood);
      cg.add(hd); cg.userData = { hd: hd }; cg.position.set(p[0], 0, -p[1]); scene.add(cg); R.camProps.push(cg);
    });
    /* club crest banners hung over the seats */
    R.banners = [];
    try {
      var tms = [G.teams[ls.ctx.h], G.teams[ls.ctx.a]];
      var bannerTex = function (t, variant) {
        var c = cnv(512, 288), g = c.getContext('2d'), c1 = t.c1 || '#245', c2 = t.c2 || '#fff';
        var draw = function () {
          var gr = g.createLinearGradient(0, 0, 512, 288); gr.addColorStop(0, c1); gr.addColorStop(1, '#0a0f1a'); g.fillStyle = gr; g.fillRect(0, 0, 512, 288);
          if (variant === 1) { g.fillStyle = c2; g.globalAlpha = 0.9; g.beginPath(); g.moveTo(150, 0); g.lineTo(290, 0); g.lineTo(140, 288); g.lineTo(0, 288); g.closePath(); g.fill(); g.globalAlpha = 1; }
          g.lineWidth = 14; g.strokeStyle = '#ffffff'; g.strokeRect(7, 7, 498, 274); g.lineWidth = 5; g.strokeStyle = c2; g.strokeRect(20, 20, 472, 248);
          if (typeof r3crestDraw === 'function') r3crestDraw(g, t, variant === 1 ? 360 : 140, 144, 190);
          g.fillStyle = '#fff'; g.strokeStyle = 'rgba(0,0,0,.75)'; g.lineWidth = 8; g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle';
          var nm = String(typeof l3short === 'function' ? l3short(t) : (t.s || t.n || '')).toUpperCase(), fsz = nm.length > 9 ? 50 : nm.length > 6 ? 62 : 74; g.font = '900 ' + fsz + 'px Barlow,Arial Black,Arial,sans-serif';
          var tx = variant === 1 ? 160 : 365, ty = variant === 1 ? 144 : 120; g.strokeText(nm, tx, ty); g.fillText(nm, tx, ty);
          g.font = '800 30px Barlow,Arial,sans-serif'; g.lineWidth = 5; var sub = variant === 1 ? 'ULTRAS' : 'FOREVER'; g.strokeText(sub, tx, ty + 62); g.fillStyle = c2 === '#ffffff' || c2 === '#fff' ? '#ffd24a' : c2; g.fillText(sub, tx, ty + 62);
        };
        draw(); var tx2 = tex(c); [900, 2500, 6000].forEach(function (ms) { setTimeout(function () { try { draw(); tx2.needsUpdate = true; } catch (e) { } }, ms); }); return tx2;
      };
      var spots = [['N', 0.18, 0, 0, 0.42, 6.4], ['N', 0.5, 0, 1, 0.5, 6.4], ['N', 0.84, 1, 0, 0.42, 6.4], ['S', 0.2, 0, 1, 0.42, 6.4], ['S', 0.52, 0, 0, 0.5, 6.4], ['S', 0.86, 1, 1, 0.42, 6.4], ['W', 0.3, 0, 0, 0.45, 5.4], ['W', 0.7, 0, 1, 0.45, 5.4], ['E', 0.5, 1, 0, 0.45, 5.4]];
      if (R.mob) spots = spots.filter(function (x, i) { return i % 2 === 0; });
      spots.forEach(function (sp2) {
        var t = tms[sp2[2]], st2 = S[sp2[0]]; if (!t || !st2) return;
        var m = st2(sp2[1], sp2[4]), w2 = sp2[5], h2 = w2 * 0.5625;
        var mesh = new T.Mesh(new T.PlaneGeometry(w2, h2), new T.MeshBasicMaterial({ map: bannerTex(t, sp2[3]), toneMapped: false, color: 0xe6e6e6 }));
        mesh.position.set(m[0], m[1] + 2.3 + h2 / 2, -m[2]); mesh.up.set(0, 1, 0); mesh.lookAt(new T.Vector3(52.5, mesh.position.y - 3, -34)); mesh.userData = { st: sp2[0], ph: Math.random() * 6, q0: mesh.quaternion.clone() };
        var bkp = new T.Mesh(mesh.geometry, mesh.material); bkp.rotation.y = Math.PI; bkp.position.z = -0.03; mesh.add(bkp);
        scene.add(mesh); R.banners.push(mesh);
      });
    } catch (eb) { }
    /* camera flashes in the stands */
    try {
      if (!R.mob) {
        var pn = 140, pp = new Float32Array(pn * 3), pph = new Float32Array(pn);
        for (var pi = 0; pi < pn; pi++) { var sid = ['N', 'S', 'W', 'E'][pi % 4], m3 = S[sid](Math.random(), 0.15 + Math.random() * 0.8); pp[pi * 3] = m3[0]; pp[pi * 3 + 1] = m3[1] + 1.4; pp[pi * 3 + 2] = -m3[2]; pph[pi] = Math.random(); }
        var pgeo = new T.BufferGeometry(); pgeo.setAttribute('position', new T.BufferAttribute(pp, 3)); pgeo.setAttribute('aPh', new T.BufferAttribute(pph, 1));
        R.flashU = { uTime: { value: 0 }, uFl: { value: 0 }, uSize: { value: 520 } };
        var pmat = new T.ShaderMaterial({ uniforms: R.flashU, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'attribute float aPh; uniform float uTime; uniform float uFl; uniform float uSize; varying float vA; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mv; gl_PointSize = clamp(uSize/(-mv.z), 2.0, 40.0); float f = fract(uTime*0.9 + aPh); vA = smoothstep(0.0,0.02,f)*(1.0-smoothstep(0.02,0.09,f))*uFl; }', fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord-0.5); gl_FragColor = vec4(1.0,1.0,0.94,vA*smoothstep(0.5,0.0,d)); }' });
        var pts = new T.Points(pgeo, pmat); pts.frustumCulled = false; scene.add(pts); R.flashPts = pts;
      }
    } catch (ep) { }

    /* sky dome */
    var skyC = cnv(8, 256), sg = skyC.getContext('2d'), gr = sg.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#03060d'); gr.addColorStop(0.6, '#0b1424'); gr.addColorStop(1, '#1b2a44'); sg.fillStyle = gr; sg.fillRect(0, 0, 8, 256);
    var sky = new T.Mesh(new T.SphereGeometry(520, 16, 12), new T.MeshBasicMaterial({ map: tex(skyC), side: T.BackSide, fog: false })); scene.add(sky);

    /* ball */
    var ball = new T.Mesh(new T.SphereGeometry(0.15, 20, 14), new T.MeshStandardMaterial({ map: ballTexture(), roughness: 0.45 })); ball.castShadow = true; ball.scale.setScalar(1.3); scene.add(ball); R.ball = ball; R.bpos = null;
    var TN = 16, tpA = new Float32Array(TN * 3), tcA = new Float32Array(TN * 3), tgG = new T.BufferGeometry(); tgG.setAttribute('position', new T.BufferAttribute(tpA, 3)); tgG.setAttribute('color', new T.BufferAttribute(tcA, 3));
    var trail = new T.Points(tgG, new T.PointsMaterial({ size: 0.3, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, sizeAttenuation: true })); trail.frustumCulled = false; scene.add(trail); R.trail = { p: tpA, c: tcA, g: tgG, N: TN, h: [] };
    var bsh = new T.Mesh(new T.CircleGeometry(0.22, 16), new T.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.4, depthWrite: false })); bsh.rotation.x = -Math.PI / 2; bsh.position.y = 0.012; scene.add(bsh); R.bsh = bsh;

    /* goal-celebration flares */
    var N = 90, fp = new Float32Array(N * 3), fg = new T.BufferGeometry(); fg.setAttribute('position', new T.BufferAttribute(fp, 3));
    var flares = new T.Points(fg, new T.PointsMaterial({ map: glow, size: 3.2, transparent: true, depthWrite: false, blending: T.AdditiveBlending, color: '#ff5a2a', sizeAttenuation: true })); flares.frustumCulled = false; flares.visible = false; scene.add(flares); R.flares = flares; R.flareSeed = Array.from({ length: N }, function (_, i) { return { a: Math.random(), b: Math.random(), c: Math.random() }; });

    R.blobTex = (function () { var c = cnv(64, 64), g = c.getContext('2d'), r2 = g.createRadialGradient(32, 32, 0, 32, 32, 32); r2.addColorStop(0, 'rgba(0,0,0,.55)'); r2.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r2; g.fillRect(0, 0, 64, 64); return tex(c); })();
    R.blobGeo = new T.PlaneGeometry(1.5, 1.5); R.blobMat = new T.MeshBasicMaterial({ map: R.blobTex, transparent: true, depthWrite: false });
  }

  /* ------------------------------------------------------------------ people (articulated figures) */
  function makeFigure(o) {
    var S = (o.hs || 1) * 1.06, kit = o.kit, g = new T.Group(), root = new T.Group(); g.add(root);
    var skin = skinMat(o.skin || '#8a5a3a'), shirt = new T.MeshStandardMaterial({ map: shirtTexture(kit.shirt, kit.alt || l3lt(kit.shirt, 0.4), kit.pat || 0), roughness: 0.75 });
    var sleeve = new T.MeshStandardMaterial({ map: shirtTexture(kit.shirt, kit.alt || l3lt(kit.shirt, 0.4), 0, true), roughness: 0.75, color: kit.sleeve ? col(kit.sleeve) : 0xffffff });
    var shorts = clMat(kit.shorts || '#1b1e26', 0.8), sock = clMat(kit.sock || kit.shirt, 0.8), boot = clMat(o.boot || '#0b0b0e', 0.5);
    var P = { g: g, root: root, S: S, o: o, mats: [shirt] };
    if (o.role === 'bb') { var bl = new T.Mesh(new T.SphereGeometry(0.11, 10, 8), new T.MeshStandardMaterial({ color: 0xf4f4f4, roughness: 0.6 })); bl.position.set(0.3 * S, 1.0 * S, 0.16 * S); root.add(bl); }
    var add = function (par, geo, m, x, y, z) { var me = new T.Mesh(geo, m); me.position.set(x || 0, y || 0, z || 0); me.castShadow = true; par.add(me); return me; };
    P.hip = new T.Group(); P.hip.position.y = 0.92; root.add(P.hip);
    var torso = add(P.hip, new T.CapsuleGeometry(0.165, 0.36, 4, 12), shirt, 0, 0.3, 0); torso.scale.set(1.2, 1, 0.72); P.torso = torso;
    add(P.hip, new T.CylinderGeometry(0.175, 0.19, 0.22, 12), shorts, 0, -0.03, 0).scale.set(1.15, 1, 0.78);
    P.chest = new T.Group(); P.chest.position.y = 0.5; P.hip.add(P.chest);
    if (o.num) { var np = new T.Mesh(new T.PlaneGeometry(0.28, 0.28), new T.MeshBasicMaterial({ map: numberTexture(o.num, kit.shirt), transparent: true, depthWrite: false })); np.position.set(0, -0.08, -0.125); np.rotation.y = Math.PI; P.chest.add(np); }
    P.neck = new T.Group(); P.neck.position.y = 0.13; P.chest.add(P.neck);
    var head = new T.Mesh(new T.SphereGeometry(0.118, 16, 12), new T.MeshStandardMaterial({ map: faceTexture(o.skin || '#8a5a3a'), roughness: 0.65 })); head.position.set(0, 0.14, 0.01); head.scale.set(0.95, 1.08, 1); head.castShadow = true; P.neck.add(head); P.head = head;
    var hs = o.hairStyle || 'fade', hc = clMat(o.hair || '#1d1713', 0.9);
    var neckM = new T.Mesh(new T.CylinderGeometry(0.052, 0.062, 0.12, 10), skin); neckM.position.set(0, 0.04, 0.005); neckM.castShadow = false; P.neck.add(neckM);
    if (!R.mob) [-1, 1].forEach(function (ei) { var ear = new T.Mesh(new T.SphereGeometry(0.03, 8, 6), skin); ear.scale.set(0.45, 1, 0.8); ear.position.set(ei * 0.116, 0.135, 0.005); P.neck.add(ear); });
    if (hs !== 'bald') {
      var big = hs === 'afro' || hs === 'curls' || hs === 'curly' || hs === 'bun', hi = hs === 'hightop';
      var capR = big ? 0.15 : hi ? 0.13 : (hs === 'buzz' || hs === 'lineup' || hs === 'cornrows' || hs === 'fade') ? 0.123 : 0.128;
      var cap = new T.Mesh(new T.SphereGeometry(capR, 18, 12, 0, 6.2832, 0, big ? 2.1 : (hs === 'buzz' || hs === 'fade' || hs === 'lineup') ? 1.38 : 1.52), hc); cap.position.set(0, big ? 0.16 : 0.15, -0.012); cap.rotation.x = -0.12; cap.castShadow = true; P.neck.add(cap);
      if (hi) { var ht = new T.Mesh(new T.CylinderGeometry(0.1, 0.115, 0.09, 12), hc); ht.position.set(0, 0.27, -0.01); P.neck.add(ht); }
      if (hs === 'mohawk') { var mh = new T.Mesh(new T.BoxGeometry(0.03, 0.085, 0.2), hc); mh.position.set(0, 0.27, -0.01); P.neck.add(mh); }
      if (hs === 'cornrows') { var cr = new T.Mesh(new T.BoxGeometry(0.012, 0.01, 0.2), clMat('#000', 0.9)); for (var ci = -2; ci <= 2; ci++) { var rw = cr.clone(); rw.position.set(ci * 0.03, 0.272 - Math.abs(ci) * 0.012, -0.012); P.neck.add(rw); } }
      if (hs === 'bun') { var bn = new T.Mesh(new T.SphereGeometry(0.05, 10, 8), hc); bn.position.set(0, 0.3, -0.03); P.neck.add(bn); }
      var sg = (hs === 'dreads' || hs === 'locs' || hs === 'braids') ? strandGeo(hs) : null;
      if (sg) { var sm = new T.Mesh(sg, hc); sm.position.set(0, 0.0, 0.01); sm.castShadow = true; P.neck.add(sm); }
      if (hs === 'long') { var bk = new T.Mesh(new T.CapsuleGeometry(0.1, 0.16, 3, 8), hc); bk.position.set(0, 0.06, -0.075); bk.scale.set(1, 1, 0.6); P.neck.add(bk); }
    }
    if (o.beard) { var bd = new T.Mesh(new T.SphereGeometry(0.1, 12, 8, 0, 6.2832, 2.3, 0.75), hc); bd.position.set(0, 0.13, 0.03); bd.scale.set(1.02, 1.0, 1.08); P.neck.add(bd); }
    /* arms */
    P.arm = [];
    [-1, 1].forEach(function (i) {
      var sh = new T.Group(); sh.position.set(i * 0.215, 0.08, 0); P.chest.add(sh);
      add(sh, new T.CapsuleGeometry(0.05, 0.2, 3, 8), sleeve, 0, -0.13, 0);
      if (!R.mob) add(sh, new T.SphereGeometry(0.056, 10, 8), clMat(kit.shirt, 0.75), 0, 0.0, 0);
      var el = new T.Group(); el.position.y = -0.29; sh.add(el);
      add(el, new T.CapsuleGeometry(0.04, 0.2, 3, 8), skin, 0, -0.12, 0);
      var hd = add(el, new T.SphereGeometry(0.046, 10, 8), skin, 0, -0.285, 0.004); hd.scale.set(0.9, 1.25, 0.6);
      if (!R.mob) { var th = add(el, new T.CapsuleGeometry(0.012, 0.035, 2, 5), skin, i * -0.036, -0.265, 0.025); th.rotation.z = i * 0.5; }
      if (o.cap && i === -1) { var cb0 = o.kit && new T.Color(o.kit.shirt).getHSL({}); var yl = cb0 && cb0.h > 0.1 && cb0.h < 0.19 && cb0.s > 0.5 && cb0.l > 0.4; var band = new T.Mesh(new T.CylinderGeometry(0.066, 0.066, 0.075, 14), new T.MeshBasicMaterial({ color: yl ? '#ff5a1f' : '#ffe100' })); band.position.set(0, -0.1, 0); sh.add(band); var bs2 = new T.Mesh(new T.CylinderGeometry(0.0675, 0.0675, 0.012, 14), new T.MeshBasicMaterial({ color: '#111' })); bs2.position.set(0, -0.1, 0); sh.add(bs2); }
      P.arm.push({ sh: sh, el: el, i: i });
    });
    if (o.key === 'ref') { var cm = new T.Mesh(new T.PlaneGeometry(0.12, 0.17), new T.MeshBasicMaterial({ color: '#f5c518', side: T.DoubleSide })); cm.position.set(0, -0.36, 0.03); cm.visible = false; P.arm[1].el.add(cm); P.card = cm; }
    /* legs */
    P.leg = [];
    [-1, 1].forEach(function (i) {
      var hp = new T.Group(); hp.position.set(i * 0.105, -0.04, 0); P.hip.add(hp);
      add(hp, new T.CapsuleGeometry(0.078, 0.3, 3, 8), skin, 0, -0.22, 0);
      var sl = add(hp, new T.CylinderGeometry(0.098, 0.108, 0.2, 12), shorts, 0, -0.1, 0); sl.castShadow = true;
      if (!R.mob) var st2 = add(hp, new T.CylinderGeometry(0.109, 0.109, 0.022, 12), clMat(kit.trim || (new T.Color(kit.shorts || '#1b1e26').getHSL({}).l > 0.6 ? '#14213d' : '#ffffff'), 0.7), 0, -0.2, 0);
      var kn = new T.Group(); kn.position.y = -0.46; hp.add(kn);
      add(kn, new T.CapsuleGeometry(0.06, 0.3, 3, 8), sock, 0, -0.22, 0);
      add(kn, new T.CylinderGeometry(0.064, 0.062, 0.06, 12), clMat(kit.sockTop || '#f4f4f4', 0.8), 0, -0.07, 0);
      var an = new T.Group(); an.position.y = -0.46; kn.add(an);
      var bt = add(an, new T.CapsuleGeometry(0.047, 0.17, 3, 8), boot, 0, -0.03, 0.075); bt.rotation.x = Math.PI / 2; bt.scale.set(1, 1, 0.78);
      if (!R.mob) { add(an, new T.BoxGeometry(0.098, 0.016, 0.285), clMat('#d9d9de', 0.6), 0, -0.072, 0.07); add(an, new T.BoxGeometry(0.07, 0.01, 0.07), clMat('#f2f2f2', 0.5), 0, 0.018, 0.045).rotation.x = -0.35; }
      P.leg.push({ hp: hp, kn: kn, an: an, i: i });
    });
    /* shadow blob under every figure */
    var blob = new T.Mesh(R.blobGeo, R.blobMat); blob.rotation.x = -Math.PI / 2; blob.position.y = 0.015; blob.scale.setScalar(S * 1.25); g.add(blob); P.blob = blob;
    /* linesman flag */
    if (o.flag) { var fl = new T.Group(), pole = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 0.5, 6), mat('#ddd')); pole.position.y = 0.25; fl.add(pole); var cl = new T.Mesh(new T.PlaneGeometry(0.34, 0.28), new T.MeshBasicMaterial({ color: '#e8d21c', side: T.DoubleSide })); cl.position.set(0.18, 0.4, 0); fl.add(cl); fl.position.set(0, -0.28, 0.04); P.arm[1].el.add(fl); }
    g.scale.setScalar(S);
    P.st = { x: o.x, z: o.z, hd: o.key && o.key[0] === 'a' ? -Math.PI / 2 : Math.PI / 2, ph: Math.random() * 6, sp: 0, t: 0, bx: 0 };
    R.scene.add(g); return P;
  }
  function lt(c, a) { return typeof l3lt === 'function' ? l3lt(c, a) : '#ffffff'; }
  var l3lt = function (c, a) { return typeof window.l3lt === 'function' ? window.l3lt(c, a) : '#ffffff'; };

  function figureFor(o) {
    var k = o.key, F = R.people[k];
    var sig = [o.kit && o.kit.shirt, o.kit && o.kit.shorts, o.skin, o.hair, o.hairStyle, o.num, o.p && o.p.id, o.beard ? 1 : 0, o.boot, o.kit && o.kit.alt, o.kit && o.kit.pat, o.cap ? 'C' : ''].join('|');
    if (F && F.sig !== sig) { R.scene.remove(F.g); F = null; }
    if (!F) { F = R.people[k] = makeFigure(o); F.sig = sig; }
    return F;
  }

  var ZERO = 0;
  function pose(F, o, dt, ball, ls, now) {
    var st = F.st, S = F.S;
    /* ground speed from the eased positions */
    var dx = o.x - st.x, dz = o.z - st.z, dist = Math.hypot(dx, dz); if (dist > 6) { st.x = o.x; st.z = o.z; dist = 0; dx = dz = 0; }
    var sp = dt > 0 ? dist / dt : 0; var spPrev = st.sp; st.sp += (sp - st.sp) * Math.min(1, dt * 7); var v = Math.min(1, st.sp / 3.4); if (st.sp > 0.7) v = Math.max(v, 0.82); else if (st.sp > 0.2) v = Math.max(v, 0.5);
    if (F.vr === undefined) { var hh = 0; for (var q = 0; q < o.key.length; q++) hh = (hh * 31 + o.key.charCodeAt(q)) % 997; F.vr = (hh % 100) / 100; F.vr2 = ((hh * 7) % 100) / 100; }
    var acc = dt > 0 ? (st.sp - spPrev) / dt : 0; st.ac = (st.ac || 0) + (acc - (st.ac || 0)) * Math.min(1, dt * 4);
    if (dist > 0.0004) st.ph += dist * 2.5; /* ~3.1 m per stride cycle */
    /* heading */
    var tgt = null;
    if (st.sp > 0.28 && dist > 0.0004) tgt = Math.atan2(dx, -dz); else if (ball) tgt = Math.atan2(ball.x - o.x, -(ball.z - o.z));
    if (o.key[0] === 'l' && st.sp <= 0.4) tgt = (o.z < 34) ? Math.PI : 0;
    if (o.pose === 'sit') tgt = (o.z > 34) ? 0 : Math.PI;
    try { var sp0 = ls && ls.sp && now < ls.sp.until ? ls.sp : null; if (sp0 && sp0.takerKey === o.key) { var gxT = sp0.side === 'h' ? 105 : 0; if (sp0.type === 'freekick' || sp0.type === 'penalty') tgt = Math.atan2(gxT - o.x, -(34 - o.z)); else if (sp0.type === 'corner') tgt = Math.atan2(gxT - o.x, -(34 - o.z)); else if (sp0.type === 'throwin') tgt = Math.atan2(0, -(o.z < 34 ? 1 : -1)) + 0; } } catch (e0) { }
    var turn = 0;
    if (tgt != null) { var d = tgt - st.hd; d = Math.atan2(Math.sin(d), Math.cos(d)); var stp = d * Math.min(1, dt * (st.sp > 0.4 ? (Math.abs(d) > 0.9 ? 18 : 10) : 3.2)); st.hd += stp; turn = dt > 0 ? stp / dt : 0; }
    st.tr = (st.tr || 0) + (turn - (st.tr || 0)) * Math.min(1, dt * 6);
    st.x = o.x; st.z = o.z;
    var ps = (o.pose || '').split(':'), pz = ps[0], pr = ps.length > 1 ? +ps[1] : 0.5;
    var gkHi = false; if (pz === 'sdhigh') { pz = 'dive'; gkHi = true; }
    if (pz === 'cheer' && o.p && ls && ls.sp && ls.sp.gEv && ls.sp.gEv.scorer === o.p.id) { var cb = ls.sp.celeb || 'plane'; if (v > 0.5) pz = cb === 'plane' ? 'plane' : cb === 'badge' ? 'badge' : cb === 'shush' ? 'shush' : cb === 'huddle' ? 'cheer' : ''; else pz = cb === 'flagslide' ? 'slide' : cb === 'kneel' ? 'kneel' : cb === 'dance' ? 'dance' : cb === 'shush' ? 'shush' : cb === 'flip' ? 'flip' : cb === 'badge' ? 'badge' : cb === 'plane' ? 'plane' : cb === 'clapsolo' ? 'cheer' : 'cheer'; }
    var ph = st.ph, A = (0.88 + 0.14 * F.vr) * 0.95 * v, run = v > 0.04;
    var legs = [], arms = [];
    [0, 1].forEach(function (k) {
      var i = k ? 1 : -1, phi = ph + (i > 0 ? 0 : Math.PI);
      var hipA = Math.sin(phi) * A + 0.03, knee = 0.12 + v * (0.15 + 1.05 * Math.max(0, Math.cos(phi))), ank = 0.25 * v * Math.cos(phi + 0.6);
      if ((pz === 'kick' || pz === 'pass') && i > 0) { var pw = pz === 'kick' ? 1 : 0.6, bk = -0.95 * pw, fw = 1.2 * pw + 0.1, k0 = 0.3 + 1.4 * pw; if (pr < 0.35) { hipA = bk * pr / 0.35; knee = 0.3 + 1.3 * pw * pr / 0.35; } else if (pr < 0.6) { var s2 = (pr - 0.35) / 0.25; hipA = bk + (fw - bk) * s2; knee = k0 + (0.15 - k0) * s2; } else { hipA = fw + 0.2 * (pr - 0.6) / 0.4; knee = 0.15; } ank = 0.5; }
      if ((pz === 'kick' || pz === 'pass') && i < 0) { knee = 0.3; hipA = 0.05; }
      if (pz === 'head') { hipA = 0.3 * i + 0.2; knee = 0.8 + 0.3 * i; }
      if (pz === 'kneel') { hipA = i > 0 ? 1.5 : -0.1; knee = i > 0 ? 1.5 : 2.5; }
      if (pz === 'slide') { hipA = i > 0 ? 0.32 : -0.3; knee = i > 0 ? 0.06 : 1.95; }
      if (pz === 'tack') { hipA = i > 0 ? 1.05 : -0.2; knee = i > 0 ? 0.12 : 0.8; ank = i > 0 ? 0.5 : 0; }
      if (pz === 'down') { hipA = 0.5 * i + 0.3; knee = 0.9 + 0.3 * i; }
      if (pz === 'dive') { hipA = 0.55 * i; knee = 0.35 + 0.3 * i; }
      if (pz === 'dance') { var dph = now / 170 + (i > 0 ? Math.PI : 0); hipA = 0.45 * Math.sin(dph); knee = 0.5 + 0.5 * Math.abs(Math.sin(dph)); }
      if (pz === 'flip') { hipA = 1.35; knee = 1.9; }
      if (pz === 'sit') { hipA = 1.5; knee = 1.5; ank = 0; }
      if (pz === 'shove') { hipA = i > 0 ? 0.55 : -0.35; knee = i > 0 ? 0.35 : 0.5; }
      if (pz === 'despair') { hipA = i > 0 ? 1.5 : -0.1; knee = i > 0 ? 1.5 : 2.5; }
      legs.push({ h: hipA, k: knee, a: ank });
      var sw = -Math.sin(phi) * (0.7 + 0.3 * F.vr2) * 0.85 * v, el = 0.35 + 0.85 * v, sd = i * (0.1 + 0.1 * (1 - v)), up = 0;
      if (pz === 'cheer' || pz === 'kneel') { sw = 3.0 + Math.sin(now / 120 + k * 2) * 0.35; el = 0.25; sd = i * 0.5; }
      if (pz === 'plane') { sw = 0.0; el = 0.05; sd = i * 1.45; }
      if (pz === 'throw') { sw = 3.0; el = 0.5; sd = i * 0.12; }
      if (pz === 'point') { sw = i > 0 ? 1.45 : 0.1; el = 0.05; sd = i > 0 ? 0.35 : 0.1; }
      if (pz === 'card') { if (i > 0) { sw = 3.05; el = 0.08; sd = 0.14; } else { sw = 0.25; el = 0.45; sd = 0.1; } }
      if (pz === 'head') { sw = 2.4; el = 0.3; sd = i * 0.6; }
      if (pz === 'dive') { sw = 3.05; el = 0.05; sd = i * 0.32; }
      if (pz === 'scatch') { sw = 1.95; el = 0.25; sd = i * 0.1; }
      if (pz === 'stip') { if (i > 0) { sw = 3.1; el = 0.05; sd = 0.1; } else { sw = 1.1; el = 0.5; sd = -0.2; } }
      if (pz === 'spunch') { sw = 1.65; el = 1.9; sd = i * 0.12; }
      if (pz === 'down') { sw = 0.6 * i; el = 0.5; sd = i * 0.5; }
      if (pz === 'slide') { sw = -0.2; el = 0.25; sd = i * 1.0; }
      if (pz === 'tack') { sw = 0.7; el = 0.5; sd = i * 0.7; }
      if (pz === 'hug') { sw = 1.55 + 0.05 * Math.sin(now / 130 + k), el = 1.0; sd = i * -0.5; }
      if (pz === 'clap') { sw = 1.25 + 0.06 * Math.sin(now / 95 + F.vr * 6); el = 1.3; sd = i * (-0.04 + 0.13 * Math.abs(Math.sin(now / 100 + F.vr * 6))); }
      if (pz === 'dance') { sw = 2.5 + Math.sin(now / 170 + k * Math.PI) * 0.7; el = 0.5; sd = i * 0.45; }
      if (pz === 'sit') { sw = 0.5; el = 0.7; sd = i * 0.18; }
      if (pz === 'shush') { if (i > 0) { sw = 2.5; el = 2.25; sd = -0.08; } else { sw = 1.05; el = 1.9; sd = -0.1; } }
      if (pz === 'badge') { if (i > 0) { sw = 1.15; el = 2.45; sd = -0.18; } else { sw = 3.0; el = 0.2; sd = 0.35; } }
      if (pz === 'flip') { sw = 3.0; el = 0.3; sd = i * 0.3; }
      if (pz === 'shove') { sw = 1.55; el = 0.1; sd = i * 0.1; }
      if (pz === 'sad') { sw = 0.45; el = 1.7; sd = i * 0.75; }
      if (pz === 'despair') { sw = 2.3; el = 2.3; sd = i * 0.2; }
      if (o.flag && i > 0) { sw = 2.5; el = 0.2; sd = 0.15; }
      arms.push({ s: sw, e: el, d: sd });
    });
    /* body attitude */
    var lean = 0.06 + 0.24 * v, twist = Math.sin(ph) * 0.22 * v, rollZ = 0, hipLift = 0, pitchBody = 0, jump = 0, yaw = st.hd;
    if (pz === 'cheer') { jump = Math.abs(Math.sin(now / 190 + st.bx)) * 0.2; lean = -0.1; }
    if (pz === 'plane') { lean = 0.25; }
    if (pz === 'head') { jump = 0.55 * Math.sin(Math.min(1, pr) * Math.PI); lean = -0.2 + 0.5 * pr; }
    if (pz === 'throw') { lean = -0.2; }
    if (pz === 'kneel') { lean = -0.35; hipLift = -0.42; }
    if (pz === 'slide') { pitchBody = -1.2; lean = 0; hipLift = -0.62; }
    if (pz === 'tack') { lean = 0.32; hipLift = -0.06; }
    if (pz === 'kick' || pz === 'pass') lean = pr < 0.35 ? -0.1 : 0.18;
    if (pz === 'down') { rollZ = Math.PI / 2 * 0.98; hipLift = -0.7; lean = 0; }
    var dz2 = 1; if (ls && ls.bs && ls.bs.to) dz2 = ls.bs.to.z > o.z ? 1 : -1;
    if (pz === 'dive') { if (!st.dd) st.dd = dz2; dz2 = st.dd; } else if (pz !== 'scatch' && pz !== 'stip' && pz !== 'spunch') st.dd = 0;
    if (pz === 'dive') { var tt = Math.min(1, st.t), ea = tt * tt * (3 - 2 * tt); rollZ = -dz2 * (gkHi ? 1.2 : 1.5) * ea; jump = (gkHi ? 0.95 : 0.55) * Math.sin(Math.min(1, st.t * 0.9) * Math.PI * 0.62); hipLift = gkHi ? -0.05 : -0.3 * ea; pitchBody = 0.18 * ea; yaw = st.hd; st.rzk = rollZ; st.hlk = hipLift; }
    else if (st.rzk) { st.rzk *= Math.max(0, 1 - dt * 2.4); st.hlk *= Math.max(0, 1 - dt * 2.4); if (Math.abs(st.rzk) < 0.02) st.rzk = st.hlk = 0; rollZ = st.rzk; hipLift = st.hlk || 0; }
    if (pz === 'scatch') { jump = 0.14 * Math.sin(Math.min(1, st.t) * 3); lean = 0.12; }
    if (pz === 'stip') { jump = 0.78 * Math.sin(Math.min(1, st.t) * 2.6); lean = -0.28; rollZ = -dz2 * 0.35 * Math.min(1, st.t); }
    if (pz === 'spunch') { jump = 0.5 * Math.sin(Math.min(1, st.t) * 2.6); lean = -0.12; }
    if (pz === 'dance') { jump = Math.abs(Math.sin(now / 170)) * 0.1; twist = Math.sin(now / 340) * 0.6; lean = -0.05; }
    if (pz === 'sit') { lean = 0.06; }
    if (pz === 'clap') { lean = 0.08; }
    if (pz === 'hug') { lean = 0.22; jump = Math.abs(Math.sin(now / 210 + st.bx)) * 0.1; }
    if (pz === 'shush' || pz === 'badge') { lean = -0.05; }
    if (pz === 'shove') { lean = 0.38; }
    if (pz === 'sad') { lean = 0.32; }
    if (pz === 'despair') { lean = 0.25; hipLift = -0.42; }
    if (pz === 'feint') { rollZ = Math.sin(now / 150 + F.vr * 3) * 0.2; twist = Math.sin(now / 150 + F.vr * 3) * 0.45; }
    st.fl = pz === 'flip' ? (st.fl || 0) + dt * 1.5 : 0;
    if (pz === 'flip') { var fa = Math.min(1, st.fl); pitchBody = -fa * 6.2832; jump = 0.9 * Math.sin(fa * Math.PI); lean = 0; hipLift = 0; }
    st.t = (pz === 'dive' || pz === 'scatch' || pz === 'stip' || pz === 'spunch') ? st.t + dt * 2.2 : 0;
    /* blend every pose value so nothing snaps: movement flows from one action into the next */
    var C = F.cur; if (!C) { C = F.cur = { legs: [{ h: 0, k: 0.12, a: 0 }, { h: 0, k: 0.12, a: 0 }], arms: [{ s: 0, e: 0.35, d: 0.1 }, { s: 0, e: 0.35, d: 0.1 }], lean: 0.06, twist: 0, pitch: 0, roll: 0, lift: 0, jump: 0, ny: 0 }; }
    var act = pz && pz !== 'point' && pz !== 'feint', kb = 1 - Math.exp(-dt * (act ? 13 : 26)), kslow = 1 - Math.exp(-dt * 9);
    if (pz === 'kick' || pz === 'pass' || pz === 'head') kb = 1 - Math.exp(-dt * 34);
    legs.forEach(function (l, k) { var c = C.legs[k]; c.h += (l.h - c.h) * kb; c.k += (l.k - c.k) * kb; c.a += (l.a - c.a) * kb; });
    arms.forEach(function (a, k) { var c = C.arms[k]; c.s += (a.s - c.s) * kb; c.e += (a.e - c.e) * kb; c.d += (a.d - c.d) * kb; });
    var accL = Math.max(-0.1, Math.min(0.2, (st.ac || 0) * 0.014)), tiltZ = (pz ? 0 : Math.max(-0.14, Math.min(0.14, st.tr * Math.min(1, st.sp / 5) * 0.045)));
    C.lean += ((lean + accL * (pz ? 0 : 1)) - C.lean) * kslow; C.twist += (twist - C.twist) * kb; C.pitch += (pitchBody - C.pitch) * kslow * 1.4; C.roll += ((rollZ + tiltZ) - C.roll) * kslow * 1.2; C.lift += (hipLift - C.lift) * kslow * 1.4; C.jump += (jump - C.jump) * (1 - Math.exp(-dt * 22)); if (pz === 'flip') { C.pitch = pitchBody; C.jump = jump; }
    /* foot contact: lowest foot decides the hip height */
    var low = 1e9; C.legs.forEach(function (l) { var y = -(0.46 * Math.cos(l.h) + 0.46 * Math.cos(l.h - l.k)) - 0.06; if (y < low) low = y; });
    var hipY = pz === 'sit' ? 0.58 : (pz === 'slide' || pz === 'kneel' || pz === 'despair' || pz === 'down') ? 0.92 + C.lift : (-low) + C.jump + (run ? Math.abs(Math.cos(ph)) * 0.03 * v : 0) + (1 - v) * Math.sin(now / 820 + F.vr * 6) * 0.004;
    F.root.position.y = 0; F.hip.position.y = hipY;
    F.hip.position.x = Math.sin(ph) * 0.022 * v;
    F.g.position.set(o.x, 0, -o.z); F.g.rotation.set(0, yaw, 0);
    var idle = 1 - v, brth = Math.sin(now / 760 + F.vr * 6.28) * 0.012 * idle, sway = Math.sin(now / 1900 + F.vr2 * 6.28) * 0.018 * idle;
    F.hip.rotation.set(C.pitch, C.twist * 0.5, C.roll + sway); F.chest.rotation.set(C.lean + brth, -C.twist, -sway * 0.6);
    F.leg.forEach(function (L2, k) { var l = C.legs[k]; L2.hp.rotation.set(-l.h, 0, L2.i * 0.03); L2.kn.rotation.set(l.k, 0, 0); L2.an.rotation.set(-l.a * 0.6, 0, 0); });
    F.arm.forEach(function (A2, k) { var a = C.arms[k]; A2.sh.rotation.set(-a.s, 0, A2.i * a.d); A2.el.rotation.set(-a.e, 0, 0); });
    /* head looks at the ball */
    var look = 0; if (ball && !pz && o.key[0] !== 'l') { look = Math.atan2(ball.x - o.x, -(ball.z - o.z)) - st.hd; look = Math.atan2(Math.sin(look), Math.cos(look)); look = Math.max(-0.95, Math.min(0.95, look)) * (0.35 + 0.4 * idle); }
    C.ny += (look - C.ny) * (1 - Math.exp(-dt * 7));
    F.neck.rotation.set(-C.lean * 0.7, C.ny, 0);
    if (F.card) { F.card.visible = pz === 'card'; if (pz === 'card') F.card.material.color.set(ps[1] === 'r' ? '#e5322d' : '#f5c518'); }
    F.blob.position.y = 0.015 - hipY * 0; F.blob.scale.setScalar(F.S * (1.25 - jump * 0.6)); F.blob.material = R.blobMat;
  }

  /* ------------------------------------------------------------------ per-frame render */
  GL3.render = function (ls, L, now, people, ball, shk, W, H, dprEff) {
    if (R && R.lost) return true;
    var r = R.r, cam = R.cam, gl = R.gl;
    var szc = (typeof l3sz === 'function') ? l3sz(R.wrap) : [R.wrap.clientWidth, R.wrap.clientHeight], cw = szc[0], ch = szc[1];
    var pr = Math.min(window.devicePixelRatio || 1, 2) * R.q;
    if (R.pw !== cw || R.ph !== ch || R.ppr !== pr) { r.setPixelRatio(pr); r.setSize(cw, ch, false); R.pw = cw; R.ph = ch; R.ppr = pr; cam.aspect = cw / ch; cam.updateProjectionMatrix(); }
    var dt = R.lastT ? Math.min(0.1, Math.max(0.004, (now - R.lastT) / 1000)) : 0.016; R.lastT = now;
    /* adaptive quality: shadows off, then lower resolution, then give up */
    if (R.mob && R.stage === 0) R.stage = 1;
    R.dtAvg = R.dtAvg * 0.96 + dt * 1000 * 0.04; R.frames++;
    if (!GL3.noAdapt && R.frames % 90 === 0 && R.frames > 100) {
      if (R.dtAvg > 26 && R.stage === 0) { R.stage = 1; r.shadowMap.enabled = false; R.sun.castShadow = false; R.scene.traverse(function (o) { if (o.material) { var m = o.material; (Array.isArray(m) ? m : [m]).forEach(function (q) { q.needsUpdate = true; }); } }); }
      else if (R.dtAvg > 30 && R.stage === 1) { R.stage = 2; R.q = 0.75; }
      else if (R.dtAvg > 38 && R.stage === 2) { R.stage = 3; R.q = 0.6; }
      else if (R.dtAvg > 46 && R.stage === 3) { R.stage = 4; R.q = 0.5; }
    }
    R.stats = { stage: R.stage, ms: R.dtAvg };
    /* camera */
    if (GL3.dbgCam) shk = GL3.dbgCam;
    cam.fov = shk.fov; cam.updateProjectionMatrix();
    cam.position.copy(V(shk.x, shk.y, shk.z)); cam.lookAt(V(shk.tx, shk.ty, shk.tz)); cam.updateMatrixWorld();
    /* stands near the camera hide for the goal-end cameras */
    ['N', 'S', 'W', 'E'].forEach(function (id) { if (R.stands[id]) R.stands[id].visible = (L.hide || []).indexOf(id) < 0; });
    /* sun follows play so the shadow map stays sharp */
    R.sun.position.set(ball.x + 26, 70, -ball.z + 34); R.sun.target.position.set(ball.x, 0, -ball.z); R.sun.target.updateMatrixWorld();
    /* crowd */
    var ex = ls.goalAt && now - ls.goalAt < 4200 ? 1 : 0, sv = ls.saveAt && now - ls.saveAt < 1200 ? 0.3 : 0;
    var CU = R.crowdU, tg = ls.goalAt ? now - ls.goalAt : 1e9, gs2 = ls.goalSide;
    var env = tg < 0 ? 0 : tg < 350 ? tg / 350 : tg < 3300 ? 1 : tg < 4400 ? 1 - (tg - 3300) / 1100 : 0, clg = tg > 3200 && tg < 8000 ? Math.min(1, (tg - 3200) / 500) * (tg > 7000 ? (8000 - tg) / 1000 : 1) : 0;
    var scH = gs2 === 'h' ? env : 0, scA = gs2 === 'a' ? env : 0, bsx2 = ls.bs, amb = 0, ambH = 0, ambA = 0;
    if (bsx2 && ls.started && !ls.ft) { var gd2 = Math.min(bsx2.x, 105 - bsx2.x); if (gd2 < 30 && bsx2.mode !== 'dead' && bsx2.mode !== 'net') { amb = (30 - gd2) / 30; var att = bsx2.x > 52.5 ? 'h' : 'a'; if (att === 'h') ambH = amb; else ambA = amb; } if (bsx2.mode === 'shot') { if (bsx2.side === 'h') scH = Math.max(scH, 0.55); else scA = Math.max(scA, 0.55); } }
    var introClap = ls.intro ? 0.9 : 0;
    CU.uTime.value = now / 1000; CU.uJump.value = sv;
    CU.uStH.value = scH; CU.uStA.value = scA; CU.uArH.value = scH > 0.9 ? 1 : 0; CU.uArA.value = scA > 0.9 ? 1 : 0; CU.uJH.value = scH > 0.9 ? 1 : 0; CU.uJA.value = scA > 0.9 ? 1 : 0;
    CU.uClH.value = Math.max(introClap, ambH * 0.9, gs2 === 'h' ? clg : 0); CU.uClA.value = Math.max(introClap, ambA * 0.9, gs2 === 'a' ? clg : 0);
    if (R.flashU) { R.flashU.uTime.value = now / 1000; R.flashU.uFl.value = (tg < 5200 ? 1 : 0) + (ls.intro ? 0.5 : 0) + (sv ? 0.3 : 0); }
    if (R.banners) R.banners.forEach(function (bn) { bn.quaternion.copy(bn.userData.q0); bn.rotateZ(Math.sin(now / 900 + bn.userData.ph) * 0.03); bn.visible = (L.hide || []).indexOf(bn.userData.st) < 0; });
    /* ball: eased, rolls */
    var bp = R.bpos || (R.bpos = { x: ball.x, y: ball.y, z: ball.z });
    if (Math.hypot(ball.x - bp.x, ball.z - bp.z) > 25) { bp.x = ball.x; bp.z = ball.z; bp.y = ball.y; }
    var kb = 1 - Math.exp(-dt * 26), ox = bp.x, oz = bp.z; bp.x += (ball.x - bp.x) * kb; bp.z += (ball.z - bp.z) * kb; bp.y += (ball.y - bp.y) * (1 - Math.exp(-dt * 20));
    var mdx = bp.x - ox, mdz = bp.z - oz, md = Math.hypot(mdx, mdz);
    R.ball.position.set(bp.x, Math.max(0.2, bp.y), -bp.z);
    { var TR = R.trail, spd = dt > 0 ? md / dt : 0, fa = Math.max(0, Math.min(1, (spd - 6) / 9));
      if (fa > 0.02) { TR.h.unshift([bp.x, Math.max(0.2, bp.y), -bp.z]); if (TR.h.length > TR.N) TR.h.pop(); } else if (TR.h.length) TR.h.pop();
      for (var ti = 0; ti < TR.N; ti++) { var hp = TR.h[ti] || TR.h[TR.h.length - 1] || [bp.x, 0.2, -bp.z], br = TR.h[ti] ? (1 - ti / TR.N) * 0.75 * Math.max(fa, TR.h.length / TR.N * 0.4) : 0; TR.p[ti * 3] = hp[0]; TR.p[ti * 3 + 1] = hp[1]; TR.p[ti * 3 + 2] = hp[2]; TR.c[ti * 3] = br; TR.c[ti * 3 + 1] = br * 0.97; TR.c[ti * 3 + 2] = br * 0.85; }
      TR.g.attributes.position.needsUpdate = true; TR.g.attributes.color.needsUpdate = true; }
    if (md > 1e-5) { var ax = new T.Vector3(mdz, 0, mdx).normalize(); R.ball.rotateOnWorldAxis(ax, md / 0.15); }
    R.bsh.position.set(bp.x, 0.012, -bp.z); R.bsh.scale.setScalar(1 + Math.max(0, bp.y - 0.15) * 0.25); R.bsh.material.opacity = Math.max(0.12, 0.42 - bp.y * 0.06);
    /* goal nets ripple */
    R.goals.forEach(function (g) { var hit = ls.goalAt && ((g.gx > 50) === (ls.goalSide === 'h')) ? (now - ls.goalAt) / 1000 : 99; var o2 = g.gx === 0 ? -1 : 1; g.net.position.x = hit < 1.6 ? o2 * Math.sin(hit * 14) * 0.35 * Math.exp(-hit * 2.6) : 0; });
    /* flares behind the scoring end */
    var fl = R.flares; if (ex && ls.goalAt) { fl.visible = true; var t0 = (now - ls.goalAt) / 1000, gxx = ls.goalSide === 'h' ? -13 : 118, pos = fl.geometry.attributes.position; R.flareSeed.forEach(function (s, i) { var tt = (t0 * 0.6 + s.a) % 1; pos.setXYZ(i, gxx + (s.b - 0.5) * 14 + (gxx > 50 ? 1 : -1) * tt * 4, 2 + tt * 12 + s.c * 3, -(34 + (s.c - 0.5) * 70)); }); pos.needsUpdate = true; } else fl.visible = false;
    /* people */
    (R.camProps || []).forEach(function (cg) { var dx = bp.x - cg.position.x, dz = bp.z - (-cg.position.z); var want = Math.atan2(dx, -(dz)) ; var cur = cg.rotation.y; var d = Math.atan2(Math.sin(want - cur), Math.cos(want - cur)); cg.rotation.y = cur + d * Math.min(1, dt * 1.5); });
    /* fourth official's electronic board: red number off, green number on */
    try {
      if (!R.b4) {
        var cv = document.createElement('canvas'); cv.width = 256; cv.height = 160; var tx = new T.CanvasTexture(cv), bm = new T.Mesh(new T.PlaneGeometry(0.92, 0.575), new T.MeshBasicMaterial({ map: tx, side: T.DoubleSide }));
        bm.rotation.y = Math.PI; bm.position.set(55.5, 2.3, 2.2); bm.visible = false; scene.add(bm); R.b4 = { m: bm, cv: cv, tx: tx, key: '' };
      }
      var b4 = ls.board4, on4 = !!(b4 && performance.now() < b4.until); R.b4.m.visible = on4;
      if (on4) { var kk4 = b4.out + '|' + b4.inn; if (R.b4.key !== kk4) { R.b4.key = kk4; var g4 = R.b4.cv.getContext('2d'); g4.fillStyle = '#05070b'; g4.fillRect(0, 0, 256, 160); g4.fillStyle = '#ff2d2d'; g4.fillRect(0, 0, 128, 160); g4.fillStyle = '#18c25a'; g4.fillRect(128, 0, 128, 160); g4.fillStyle = '#fff'; g4.font = '900 86px system-ui,sans-serif'; g4.textAlign = 'center'; g4.textBaseline = 'middle'; g4.fillText(String(b4.out), 64, 86); g4.fillText(String(b4.inn), 192, 86); g4.font = '900 20px system-ui,sans-serif'; g4.fillText('OUT', 64, 18); g4.fillText('IN', 192, 18); R.b4.tx.needsUpdate = true; } }
    } catch (eb4) { }
    /* the cup: lifted by the winning captain at the end of a final */
    try {
      if (!R.tr) {
        var gm = new T.MeshBasicMaterial({ color: 0xf5c518 }), gd = new T.MeshBasicMaterial({ color: 0xb8860b }), tg = new T.Group();
        var bs0 = new T.Mesh(new T.CylinderGeometry(0.1, 0.12, 0.08, 14), gd); bs0.position.y = 0.04; tg.add(bs0);
        var st0 = new T.Mesh(new T.CylinderGeometry(0.03, 0.05, 0.22, 10), gm); st0.position.y = 0.19; tg.add(st0);
        var bw0 = new T.Mesh(new T.CylinderGeometry(0.15, 0.05, 0.26, 16), gm); bw0.position.y = 0.43; tg.add(bw0);
        [-1, 1].forEach(function (sd) { var h0 = new T.Mesh(new T.TorusGeometry(0.08, 0.016, 6, 12), gd); h0.position.set(sd * 0.17, 0.45, 0); tg.add(h0); });
        tg.scale.set(1.25, 1.25, 1.25); tg.visible = false; scene.add(tg); R.tr = tg;
      }
      var cel = ls.cel, tr = cel && cel.tr && ls.ft; R.tr.visible = !!tr;
      if (tr) { R.tr.position.set(cel.tr.x, cel.tr.y, -cel.tr.z); R.tr.rotation.y = now / 600; }
    } catch (etr) { }
    var seen = {}, bq = { x: bp.x, z: bp.z };
    people.forEach(function (o) {
      var F = figureFor(o); seen[o.key] = 1;
      var a = o.alpha == null ? 1 : o.alpha; F.g.visible = a > 0.4; if (!F.g.visible) { F.st.x = o.x; F.st.z = o.z; return; }
      if (!F.st.bx) F.st.bx = Math.random() * 6;
      pose(F, o, dt, bq, ls, now);
    });
    Object.keys(R.people).forEach(function (k) { if (!seen[k] && R.people[k].g.visible) R.people[k].g.visible = false; });
    /* board textures pick up the sponsor art once it has loaded */
    if (L.tex && R.boardTexSrc !== L.tex) { R.boardTexSrc = L.tex; var g2 = R.boardCanvas.getContext('2d'); g2.drawImage(L.tex.mm, 0, 0); g2.drawImage(L.tex.pa, 1536, 0); (R.boardMats || []).forEach(function (m) { m.map.needsUpdate = true; }); R.boardTex.needsUpdate = true; }
    r.render(R.scene, cam);
    return true;
  };
})();
