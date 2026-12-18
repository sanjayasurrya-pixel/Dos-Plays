const $ = id => document.getElementById(id), cl = (v, a, b) => Math.max(a, Math.min(b, v));
    let AC;
    let muted = false;
    function showFatal(msg) {
      const o = $('ov'); if (!o) return;
      o.className = ''; o.style.display = 'flex';
      o.innerHTML = `<div class="pop"><div class="hd" style="--g1:#c92a2a;--g2:#862e9c"><div class="ic">!</div><h1>Game tidak bisa dimuat</h1></div><p class="sub">${msg}</p><div class="bt"><button id="retry" class="pr">Muat ulang</button></div></div>`;
      const r = $('retry'); if (r) r.onclick = () => location.reload();
    }
    window.addEventListener('error', () => { if (!window.__dpStarted) showFatal('Terjadi kesalahan saat memuat. Coba muat ulang halaman.'); });
    if (typeof THREE === 'undefined') { showFatal('Three.js gagal dimuat. Periksa koneksi/file lokal lalu muat ulang.'); throw new Error('THREE not loaded'); }
    const Sfx = {
      init() { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)() },
      play(f, d = 0.1, type = 'triangle', vol = 0.06, sweep = 0) {
        if (muted) return;
        this.init(); try {
          if (AC.state === 'suspended') AC.resume();
          const o = AC.createOscillator(), g = AC.createGain();
          o.type = type; o.frequency.setValueAtTime(f, AC.currentTime);
          if (sweep) o.frequency.exponentialRampToValueAtTime(f + sweep, AC.currentTime + d);
          g.gain.setValueAtTime(vol, AC.currentTime); g.gain.exponentialRampToValueAtTime(0.001, AC.currentTime + d);
          o.connect(g); g.connect(AC.destination); o.start(); o.stop(AC.currentTime + d);
        } catch (e) { }
      },
      hit() { this.play(400, 0.1, 'square', 0.04, 200) },
      dash() { this.play(800, 0.12, 'sawtooth', 0.03, 400) },
      goal() { this.play(440, 0.4, 'triangle', 0.07, 440); setTimeout(() => this.play(660, 0.4, 'triangle', 0.07, 220), 100) },
      fail() { this.play(150, 0.5, 'sawtooth', 0.06, -50) },
      coin() { this.play(880, 0.1, 'sine', 0.08, 440) },
      pop() { this.play(1000, 0.05, 'sine', 0.05, -500) }
    };
    const beep = (f, d = 0.1) => Sfx.play(f, d);
    const pop = () => Sfx.pop();
    let R;
    try {
      R = new THREE.WebGLRenderer({ antialias: true, canvas: $('cv') });
    } catch (e) {
      showFatal('WebGL tidak tersedia di perangkat/browser ini. Coba browser lain atau aktifkan WebGL.');
      throw e;
    }
    R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
    R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.25;
    R.outputColorSpace = THREE.SRGBColorSpace;
    const S = new THREE.Scene(), C = new THREE.PerspectiveCamera(48, 1, .1, 140);
    S.background = new THREE.Color(0xf8b1d1);
    S.fog = new THREE.FogExp2(0xf8b1d1, 0.018);
    
    // Cinematic 3-point lighting setup
    const hemi = new THREE.HemisphereLight(0xfff0f6, 0x543855, 1.2); S.add(hemi);
    const dl = new THREE.DirectionalLight(0xffffff, 1.1); dl.position.set(8, 16, 10);
    dl.castShadow = true; dl.shadow.mapSize.set(2048, 2048);
    dl.shadow.camera.near = 0.5; dl.shadow.camera.far = 60;
    dl.shadow.camera.left = -12; dl.shadow.camera.right = 12;
    dl.shadow.camera.top = 12; dl.shadow.camera.bottom = -12;
    dl.shadow.bias = -0.0005; S.add(dl);

    // Dynamic Steam-style colored rim lights
    const pinkLight = new THREE.PointLight(0xff3399, 2.2, 55); pinkLight.position.set(-6, 8, 5); S.add(pinkLight);
    const cyanLight = new THREE.PointLight(0x00d2ff, 1.8, 55); cyanLight.position.set(6, 8, -5); S.add(cyanLight);
    function fit() { R.setSize(innerWidth, innerHeight); C.aspect = innerWidth / innerHeight; C.fov = C.aspect < 1 ? 78 : 50; C.updateProjectionMatrix() }
    addEventListener('resize', fit); fit();
    const clear = () => { while (S.children.length > 3) S.remove(S.children[3]); S.background = new THREE.Color(0xf3a6c8); S.fog = new THREE.Fog(0xf3a6c8, 18, 55); dl.castShadow = false; dl.position.set(5, 10, 6); dl.target.position.set(0, 0, 0) };
    const pinkAccent = (x=0,z=0,scale=1) => { const ring=new THREE.Mesh(new THREE.RingGeometry(1.6*scale,1.85*scale,48), new THREE.MeshBasicMaterial({color:0xff5fa8,transparent:true,opacity:.24,side:THREE.DoubleSide})); ring.rotation.x=-Math.PI/2; ring.position.set(x,.03,z); S.add(ring); const core=new THREE.Mesh(new THREE.CircleGeometry(.55*scale,32), new THREE.MeshBasicMaterial({color:0xffb3d9,transparent:true,opacity:.14})); core.rotation.x=-Math.PI/2; core.position.set(x,.031,z); S.add(core); return {ring,core}; };
    const M = (g, c) => { const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: c, flatShading: true })); S.add(m); return m };
    const box = (w, h, d, c, x, y, z) => { const m = M(new THREE.BoxGeometry(w, h, d), c); m.position.set(x, y, z); return m };
    /* input: keyboard + drag di separuh layar */
    const K = {}, T = [{ x: 0, y: 0 }, { x: 0, y: 0 }], ts = {}, DASH = [0, 0];
    addEventListener('keydown', e => { if (e.key === 'Escape' && G && !ended) { e.preventDefault(); paused ? resume() : pause(); return } if (paused) return; K[e.key.toLowerCase()] = 1; if (e.key === ' ' || e.key === 'e') DASH[0] = 1; if (e.key === 'Enter' || e.key === '/') DASH[1] = 1; if (e.key === ' ' || e.key.startsWith('Arrow')) e.preventDefault() });
    addEventListener('keyup', e => { delete K[e.key.toLowerCase()] });
    const cv = $('cv');
    cv.addEventListener('pointerdown', e => { const p = e.clientX < innerWidth / 2 ? 0 : 1, el = document.createElement('div'); el.className = 'sk'; el.innerHTML = '<i></i>'; el.style.left = e.clientX + 'px'; el.style.top = e.clientY + 'px'; el.style.borderColor = p ? '#2F7DF6' : '#FF4848'; el.style.background = p ? 'rgba(47,125,246,.25)' : 'rgba(255,72,72,.25)'; el.firstChild.style.background = p ? '#D7EBFF' : '#FFD6D6'; document.body.appendChild(el); ts[e.pointerId] = { p, x: e.clientX, y: e.clientY, el, t0: performance.now() }; cv.setPointerCapture(e.pointerId) });
    cv.addEventListener('pointermove', e => { const s = ts[e.pointerId]; if (!s) return; const dx = cl((e.clientX - s.x) / 45, -1, 1), dy = cl((e.clientY - s.y) / 45, -1, 1); T[s.p].x = dx; T[s.p].y = dy; s.el.firstChild.style.transform = `translate(${dx * 28}px,${dy * 28}px)` });
    const up = e => { const s = ts[e.pointerId]; if (s) { if (performance.now() - s.t0 < 260 && Math.hypot(T[s.p].x, T[s.p].y) < .3) DASH[s.p] = 1; T[s.p].x = T[s.p].y = 0; s.el.remove(); delete ts[e.pointerId] } };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    function inp(p) {
      const b = p ? [K.arrowleft, K.arrowright, K.arrowup, K.arrowdown] : [K.a, K.d, K.w, K.s];
      let x = (b[1] ? 1 : 0) - (b[0] ? 1 : 0) + T[p].x, y = (b[3] ? 1 : 0) - (b[2] ? 1 : 0) + T[p].y; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l } return { x, y }
    }
    /* game: pemain */
    function player(c) {
      const g = new THREE.Group(); S.add(g);
      const b = new THREE.Mesh(new THREE.SphereGeometry(.5, 14, 12), new THREE.MeshStandardMaterial({ color: c, flatShading: true })); b.position.y = .5; g.add(b);
      const h = new THREE.Mesh(new THREE.ConeGeometry(.28, .5, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true })); h.position.y = 1.15; g.add(h); return g
    }
    let G = null, fl = 0;
    const flash = t => { $('fl').textContent = t; fl = 1.4 };
    /* GAME 1: Ping pong rally bersama */
    function pong(v = 0, lv = 0) {
      clear(); pinkAccent(); C.position.set(0, 8.5, 10.5); C.lookAt(0, 0, 0); DASH[0] = DASH[1] = 0; sh(5, 12, 6, 10);
      const VN = [
        { bg: 0x3a4a6b, tb: '#1c6fb0', sd: 0x12466e, rm: 0x1a3550, fl: 0, lm: 0xfff4d6 },
        { bg: 0x66c7f4, tb: '#0ca678', sd: 0x087f5b, rm: 0x0b7285, fl: 1, lm: 0xfff9db },
        { bg: 0x090b22, tb: '#111638', sd: 0x090d24, rm: 0x38e1ff, fl: 2, lm: 0x9775fa },
        { bg: 0xc5e6ff, tb: '#4dabf7', sd: 0x1c7ed6, rm: 0x74c0fc, fl: 3, lm: 0xe7f5ff }
      ][v % 4];
      S.background.set(VN.bg); if (v === 2) S.fog = new THREE.Fog(0x090b22, 18, 45);
      const tex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t };
      const mat = o => new THREE.MeshStandardMaterial(o), dots = (g, w, h, n, col) => { g.fillStyle = col; for (let i = 0; i < n; i++)g.fillRect(Math.random() * w, Math.random() * h, 2, 2) };
      const fx = mkFX(40);
      const tt = tex(300, 550, (g, w, h) => { g.fillStyle = VN.tb; g.fillRect(0, 0, w, h); dots(g, w, h, 2600, 'rgba(255,255,255,.06)'); g.strokeStyle = v === 2 ? '#38e1ff' : '#fff'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12); g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2, 6); g.lineTo(w / 2, h - 6); g.stroke() });
      const ft = tex(256, 256, (g, w, h) => {
        if (VN.fl === 0) { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#b07a45' : '#a06c3a'; g.fillRect(0, i * 32, w, 32); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(0, i * 32, w, 2) } dots(g, w, h, 800, 'rgba(60,30,0,.2)') }
        else if (VN.fl === 1) { g.fillStyle = '#f3d08a'; g.fillRect(0, 0, w, h); dots(g, w, h, 1200, 'rgba(180,130,50,.18)') }
        else if (VN.fl === 2) { g.fillStyle = '#0d102b'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(56,225,255,.35)'; g.lineWidth = 2; g.strokeRect(0, 0, w, h); g.strokeStyle = 'rgba(255,77,141,.2)'; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke() }
        else { g.fillStyle = '#bfe3ff'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(Math.random() * w, Math.random() * h); g.lineTo(Math.random() * w, Math.random() * h); g.stroke() } }
      });
      ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(6, 6);
      const fm = new THREE.Mesh(new THREE.PlaneGeometry(50, 50), mat({ map: ft, roughness: v === 3 ? .15 : .75 })); fm.rotation.x = -Math.PI / 2; fm.position.y = -1.4; fm.receiveShadow = true; S.add(fm);
      if (v === 1) { const oc = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), mat({ color: 0x1098ad })); oc.rotation.x = -Math.PI / 2; oc.position.set(0, -1.45, -28); S.add(oc) }
      const tp = new THREE.Mesh(new THREE.BoxGeometry(6, .3, 11), [0, 1, 2, 3, 4, 5].map(i => i === 2 ? mat({ map: tt, roughness: v === 3 ? .2 : .45 }) : mat({ color: VN.sd }))); tp.position.y = -.15; cast(tp, true); S.add(tp);
      [[-2.6, -4.8], [2.6, -4.8], [-2.6, 4.8], [2.6, 4.8]].forEach(([x, z]) => cast(box(.35, 1.3, .35, 0x2b2b2b, x, -.8, z)));
      cast(box(.2, .45, 11, VN.rm, -3.1, .08, 0), true); cast(box(.2, .45, 11, VN.rm, 3.1, .08, 0), true);
      const nt = tex(128, 32, g => { g.strokeStyle = v === 2 ? 'rgba(56,225,255,.9)' : 'rgba(255,255,255,.85)'; g.lineWidth = 2; for (let x = 0; x <= 128; x += 8) { g.moveTo(x, 0); g.lineTo(x, 32) } for (let y = 0; y <= 32; y += 8) { g.moveTo(0, y); g.lineTo(128, y) } g.stroke() });
      const net = new THREE.Mesh(new THREE.PlaneGeometry(6, .5), mat({ map: nt, transparent: true, side: THREE.DoubleSide })); net.position.set(0, .27, 0); S.add(net);
      box(6.2, .05, .05, v === 2 ? 0x38e1ff : 0xffffff, 0, .53, 0); box(.1, .6, .1, 0x222222, -3.1, .25, 0); box(.1, .6, .1, 0x222222, 3.1, .25, 0);
      const bt = tex(128, 64, g => { g.fillStyle = v === 2 ? '#38e1ff' : '#ff922b'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#fff'; g.fillRect(0, 26, 128, 12) });
      const ball = new THREE.Mesh(new THREE.SphereGeometry(.3, 20, 16), mat({ map: bt, emissive: v === 2 ? 0x0c8599 : 0x000000 })); cast(ball); S.add(ball);
      const sh2 = new THREE.Mesh(new THREE.CircleGeometry(.3, 16), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .35 })); sh2.rotation.x = -Math.PI / 2; S.add(sh2);
      const tr = []; for (let i = 0; i < 12; i++) { const s = glowSp(v === 2 ? 'rgba(56,225,255,.85)' : 'rgba(255,200,80,.8)', .65); s.material.opacity = 0; S.add(s); tr.push({ s, l: 0 }) } let ti = 0;
      const bonus = new THREE.Mesh(new THREE.OctahedronGeometry(.42, 0), mat({ color: 0xffd43b, emissive: 0xc97a00, flatShading: true })); bonus.visible = false; S.add(bonus);
      const pad = (c, s) => { const g = new THREE.Group(), f = new THREE.Mesh(new THREE.CylinderGeometry(.75, .75, .14, 24), mat({ color: c, roughness: .35 })); f.rotation.x = Math.PI / 2; g.add(f); g.add(box(.16, .12, .6, 0xc89b5e, 0, 0, s * .95)); g.position.y = .4; S.add(g); return cast(g) };
      const pd = [pad(0xe03131, 1), pad(0x1c7ed6, -1)], vel = [0, 0], kick = [0, 0], sm = [0, 0], hits = [0, 0];
      let b, score = 0, streak = 0, lives = 3, cd = 3, lvl = lv + 1, best = 0, nb = false, over = false, note = 'Geser kiri/kanan · Tombol AKSI = SMASH', bT = 8, bx = 0, shake = 0;
      try { best = +localStorage.getItem('duoPongBest') || 0 } catch (e) { }
      const sb = () => { $('hud').innerHTML = `<div class="sb"><div><small>SKOR</small><b>${score}</b></div><div><small>BERUNTUN</small><b>${streak}</b></div><div><small>REKOR</small><b>${best}</b></div><div><small>NYAWA</small><b>${'♥'.repeat(lives)}${'♡'.repeat(3 - lives)}</b></div></div><div class="who"><span style="color:#B3122A">Merah ${hits[0]}</span> · <span style="color:#0B4FA8">Biru ${hits[1]}</span> · Level ${lvl}</div>` };
      const serve = d => { const sp = (3.5 + .45 * (lvl - 1)) * (v === 3 ? 1.12 : 1); b = { x: 0, z: 0, vx: (Math.random() - .5) * 2.2, vz: sp * d } };
      const place = () => { const h = .3 + Math.sin(Math.PI * cl((b.z + 5) / 10, 0, 1)); ball.position.set(b.x, h, b.z); sh2.position.set(b.x, .02, b.z); sh2.scale.setScalar(1 - h * .25) };
      const bp = (f, d = .09) => Sfx.play(f, d, 'square', 0.05);
      const hit = (p, s) => {
        const isSm = sm[p] > 0; b.z = s * 4.95; const mult = isSm ? 1.16 : 1.05; b.vz = -s * Math.min(10 + lvl * .4, Math.abs(b.vz) * mult); b.vx = cl(b.vx + (b.x - pd[p].position.x) * 1.9 + vel[p] * .14, -5.8, 5.8); streak++; hits[p]++; const pts = (1 + Math.floor(streak / 5)) + (isSm ? 2 : 0); score += pts; kick[p] = 1;
        fx.burst(b.x, .5, b.z, isSm ? 0xff922b : (p ? 0x4dabf7 : 0xff6b6b), isSm ? 12 : 6, isSm ? 8 : 4); if (isSm) { shake = .25; flash('SMASH! +' + (pts)); bp(760, .12) } else bp(520 + Math.min(streak, 20) * 25);
        const nl = Math.max(lvl, lv + 1 + Math.floor(score / 15)); if (nl > lvl) { lvl = nl; flash('Level ' + lvl) } else if (!isSm && streak % 10 === 0) flash(streak + ' beruntun!');
        if (score > best) { best = score; nb = true; try { localStorage.setItem('duoPongBest', best) } catch (e) { } } sb()
      };
      const miss = s => {
        lives--; streak = 0; bp(140, .3); shake = .35; sb();
        if (lives <= 0) { over = true; $('fl').textContent = ''; end('Game selesai!', 'Tim yang solid! Kalian saling melengkapi.', pong, '🏓', [['SKOR', score], ['MERAH', hits[0]], ['BIRU', hits[1]], ['LEVEL', lvl], ['REKOR', best]], nb, ['#1c7ed6', '#12b886']); return }
        note = 'Meleset! Tetap semangat'; cd = 2.2; serve(-s)
      };
      serve(Math.random() < .5 ? 1 : -1); sb(); place();
      return {
        reset: () => { G = pong(v, lv) }, u(dt) {
          const now = performance.now() / 1000;
          for (let p = 0; p < 2; p++) { if (DASH[p]) { DASH[p] = 0; sm[p] = .28 } sm[p] = Math.max(0, sm[p] - dt); vel[p] += (inp(p).x * 10.5 - vel[p]) * Math.min(1, dt * 14); const g = pd[p]; g.position.x = cl(g.position.x + vel[p] * dt, -2.05, 2.05); kick[p] = Math.max(0, kick[p] - dt * 5); g.position.z = (p ? -1 : 1) * (5.35 - kick[p] * .4) }
          fx.upd(dt); tr.forEach(q => { if (q.l > 0) { q.l -= dt; q.s.material.opacity = Math.max(0, q.l * 2.2) } });
          if (shake > 0) { shake = Math.max(0, shake - dt * 2); C.position.set((Math.random() - .5) * shake, 8.5 + (Math.random() - .5) * shake, 10.5) } else C.position.set(0, 8.5, 10.5);
          if (over) return;
          ball.rotation.x += b.vz * dt * 2;
          if (cd > 0) { cd -= dt; $('fl').textContent = note + '  ' + Math.max(1, Math.ceil(cd)); if (cd <= 0) { note = ''; $('fl').textContent = '' } place(); return }
          b.x += b.vx * dt; b.z += b.vz * dt;
          if (lvl >= 4) b.vx += Math.sin(now * 2.2) * dt * .9;
          const q = tr[ti % 12]; ti++; q.s.position.copy(ball.position); q.l = .35;
          bT -= dt; if (!bonus.visible && bT <= 0) { bonus.visible = true; bx = (Math.random() - .5) * 4.2; bonus.position.set(bx, 1.15, 0) }
          if (bonus.visible) { bonus.rotation.y += dt * 3; bonus.position.y = 1.15 + Math.sin(now * 4) * .15; if (Math.hypot(b.x - bx, b.z) < .85) { bonus.visible = false; bT = 12; score += 5; if (lives < 3) lives++; fx.burst(bx, 1.2, 0, 0xffd43b, 14, 7); bp(920, .15); flash('BONUS BINTANG +5'); sb() } }
          if (Math.abs(b.x) > 2.7) { b.x = cl(b.x, -2.7, 2.7); b.vx *= -1; fx.burst(b.x, .4, b.z, 0xffffff, 4, 3); bp(300, .04) }
          for (let p = 0; p < 2; p++) {
            const s = p ? -1 : 1, d = b.z * s;
            if (b.vz * s > 0) { if (d > 4.95 && d < 5.5 && Math.abs(b.x - pd[p].position.x) < 1.18) hit(p, s); else if (d >= 5.5) { miss(s); break } }
          }
          if (!over) place()
        }
      }
    }
    /* GAME 2: Koin hanya terambil kalau berdua dekat */

    function mkTex(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t }
    function hero(c, css, name) {
  const g = new THREE.Group();

  // body capsule
  const bodyGeom = new THREE.CylinderGeometry(0.22, 0.22, 0.8, 8);
  const bodyMat = new THREE.MeshStandardMaterial({color: c, emissive: c, emissiveIntensity: 0.5, roughness: 0.6, metalness: 0.2});
  const body = new THREE.Mesh(bodyGeom, bodyMat);
  body.position.set(0, 0.4, 0);
  g.add(body);

  // head
  const headGeom = new THREE.SphereGeometry(0.24, 12, 12);
  const headMat = new THREE.MeshStandardMaterial({color: c, emissive: c, emissiveIntensity: 0.8, roughness: 0.4});
  const head = new THREE.Mesh(headGeom, headMat);
  head.position.set(0, 1.0, 0);
  g.add(head);

  // arms
  const armGeom = new THREE.CylinderGeometry(0.06, 0.06, 0.4, 4);
  const armMat = new THREE.MeshStandardMaterial({color: c, emissive: c, emissiveIntensity: 0.5});
  const armL = new THREE.Mesh(armGeom, armMat);
  armL.rotation.x = Math.PI / 2;
  armL.position.set(-0.16, 0.7, 0);
  g.add(armL);
  const armR = armL.clone();
  armR.position.set(0.16, 0.7, 0);
  g.add(armR);

  // legs
  const legGeom = new THREE.CylinderGeometry(0.08, 0.08, 0.6, 4);
  const legMat = new THREE.MeshStandardMaterial({color: c, emissive: c, emissiveIntensity: 0.5});
  const legL = new THREE.Mesh(legGeom, legMat);
  legL.rotation.x = Math.PI / 2;
  legL.position.set(-0.1, 0, 0);
  g.add(legL);
  const legR = legL.clone();
  legR.position.set(0.1, 0, 0);
  g.add(legR);

  g.userData.body = body;
  S.add(g);
  return g
}

    function coins(v = 0, lv = 0) {
      clear(); pinkAccent(); C.position.set(0, 12, 8); C.lookAt(0, 0, 0); sh(6, 15, 8, 12);
      const VN = [
        { bg: 0x9fd8f5, og: 0x5aa86a, fl: '#62b86f', fl2: '#7ccf84', fl3: '#4e9f5b', rk: 0x9aa0a6, fn: '#a86f3c', tr: 0x2f9e44 },
        { bg: 0xffd8a8, og: 0xe6b86e, fl: '#f3cc7a', fl2: '#ffe099', fl3: '#d9ad54', rk: 0xc8884a, fn: '#b57a3c', tr: 0x5c940d },
        { bg: 0xbfe3ff, og: 0xdff1ff, fl: '#eef7ff', fl2: '#ffffff', fl3: '#c5e3fa', rk: 0x74c0fc, fn: '#6c8ea8', tr: 0x1098ad },
        { bg: 0x2b1629, og: 0xc92a2a, fl: '#3a3538', fl2: '#4d454a', fl3: '#262225', rk: 0x212529, fn: '#5c2b29', tr: 0xd9480f }
      ][v % 4];
      S.background.set(VN.bg); if (v === 3) S.fog = new THREE.Fog(0x2b1629, 22, 52);
      const mat = o => new THREE.MeshStandardMaterial(o);
      const gt = mkTex(256, 256, (g, w, h) => { g.fillStyle = VN.fl; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.07)'; for (let i = 0; i < 8; i += 2)g.fillRect(0, i * 32, w, 32); for (let i = 0; i < 900; i++) { g.strokeStyle = i % 2 ? VN.fl2 : VN.fl3; const x = Math.random() * w, y = Math.random() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 2, y - 5); g.stroke() } });
      gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(3, 2);
      const wt = mkTex(128, 64, (g, w) => { for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? VN.fn : '#8c5a2b'; g.fillRect(0, i * 16, w, 16); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, i * 16, w, 2) } });
      const gf = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), mat({ map: gt, roughness: v === 2 ? .2 : .85 })); gf.rotation.x = -Math.PI / 2; gf.receiveShadow = true; S.add(gf);
      const og = new THREE.Mesh(new THREE.PlaneGeometry(70, 50), v === 3 ? new THREE.MeshBasicMaterial({ color: 0xc92a2a }) : mat({ color: VN.og })); og.rotation.x = -Math.PI / 2; og.position.y = -.02; S.add(og);
      const wm = mat({ map: wt }), fb = (w, h, d, x, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wm); m.position.set(x, h / 2, z); cast(m, true); S.add(m) };
      fb(14.6, .5, .2, 0, -5.1); fb(14.6, .5, .2, 0, 5.1); fb(.2, .5, 10.2, -7.1, 0); fb(.2, .5, 10.2, 7.1, 0);
      [[-7.1, -5.1], [7.1, -5.1], [-7.1, 5.1], [7.1, 5.1]].forEach(([x, z]) => fb(.35, .9, .35, x, z));
      const tree = (x, z, s) => { const a = new THREE.Mesh(new THREE.CylinderGeometry(.18 * s, .25 * s, 1.2 * s, 8), mat({ color: 0x7b4f2a })); a.position.set(x, .6 * s, z); cast(a); S.add(a); const b = new THREE.Mesh(new THREE.ConeGeometry(s, 2.4 * s, 9), mat({ color: VN.tr, flatShading: true })); b.position.set(x, 2 * s, z); cast(b); S.add(b) };
      [[-9, -4, 1], [-9.5, 3, 1.2], [9, -3, 1.1], [9.5, 4, 1], [-5, -8, 1.2], [3, -8.5, 1], [7, -8, 1.3], [-8, 8, 1], [8, 8, 1.1]].forEach(a => tree(...a));
      const fc = [0xff6b6b, 0xffd43b, 0xf783ac, 0xffffff]; for (let i = 0; i < 36; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(.09, 6, 5), mat({ color: v === 2 ? 0x74c0fc : fc[i % 4] })); f.position.set((Math.random() - .5) * 13.6, .08, (Math.random() - .5) * 9.6); S.add(f) }
      const rocks = [[-3, -1.6], [3.2, 1.7], [0, -3], [-1.2, 2.9]]; if (lv >= 2) rocks.push([4.2, -2.5], [-4.2, 2.4]);
      rocks.forEach(([x, z]) => { const r = new THREE.Mesh(new THREE.DodecahedronGeometry(.8, 0), mat({ color: VN.rk, flatShading: true })); r.position.set(x, .4, z); r.scale.y = .8; cast(r, true); S.add(r) });
      const ct = mkTex(64, 64, g => { g.fillStyle = '#ffc400'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#e08e00'; g.lineWidth = 6; g.beginPath(); g.arc(32, 32, 26, 0, 7); g.stroke(); g.fillStyle = '#e08e00'; g.font = 'bold 32px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('★', 32, 34) });
      const cg = new THREE.Group(), cm = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, .14, 24), [mat({ color: 0xe8a900, metalness: .5, roughness: .35 }), mat({ map: ct }), mat({ map: ct })]); cm.rotation.x = Math.PI / 2; cg.add(cm);
      const gm = new THREE.Mesh(new THREE.OctahedronGeometry(.6, 0), mat({ color: 0xff7fba, emissive: 0x0e7490, flatShading: true })); gm.visible = false; cg.add(gm); cast(cg); S.add(cg);
      const flat = (geo, col, op) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op })); m.rotation.x = -Math.PI / 2; S.add(m); return m };
      const ring = flat(new THREE.RingGeometry(1.45, 1.6, 40), 0xffffff, .9), prog = flat(new THREE.CircleGeometry(1.45, 40), 0x51cf66, .35), csh = flat(new THREE.CircleGeometry(.5, 16), 0, .3);
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 1, 6), new THREE.MeshBasicMaterial({ color: 0x51cf66 })); S.add(rope);
      const pl = [cast(hero(0xe03131, '#e03131', 'MERAH')), cast(hero(0x1c7ed6, '#1c7ed6', 'BIRU'))]; pl[0].position.set(-2, 0, 1.5); pl[1].position.set(2, 0, 1.5);
      const pt = []; for (let i = 0; i < 18; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(.09, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffe066 })); m.visible = false; S.add(m); pt.push({ m, v: new THREE.Vector3(), l: 0 }) }
      const burst = (x, z, col) => pt.forEach(p => { p.m.visible = true; p.m.material.color.set(col); p.m.position.set(x, .8, z); p.v.set((Math.random() - .5) * 5, Math.random() * 4 + 2, (Math.random() - .5) * 5); p.l = .7 });
      const maxT = 60 + lv * 5;
      let cx = 0, cz = 0, gem = false, life = 13, hold = 0, t = maxT, score = 0, got = 0, combo = 1, maxC = 1, since = 9, cd = 3, over = false, best = 0, nb = false, sec = maxT, bar = null, note = 'Berdua dekati koin! Awas duri & bom', spdB = 0, puT = 11;
      const pu = new THREE.Mesh(new THREE.OctahedronGeometry(.45, 0), mat({ color: 0xbe4bdb, emissive: 0x6741d9, flatShading: true })); pu.visible = false; S.add(pu); let px = 0, pz = 0;
      try { best = +localStorage.getItem('duoCoinsBest') || 0 } catch (e) { }
      const sb = () => { $('hud').innerHTML = `<div class="sb"><div><small>SKOR</small><b>${score}</b></div><div><small>KOIN</small><b>${got}</b></div><div><small>KOMBO</small><b>x${combo}</b></div><div><small>WAKTU</small><b>${Math.max(0, Math.ceil(t))}d</b></div></div><div class="who">Level ${lv + 1} · Rekor ${best}</div><div class="tb"><i></i></div>`; bar = $('hud').querySelector('.tb i') };
      const spawn = () => { for (let i = 0; i < 30; i++) { cx = (Math.random() - .5) * 11.5; cz = (Math.random() - .5) * 7.5; if (rocks.every(r => Math.hypot(r[0] - cx, r[1] - cz) > 1.9) && pl.every(g => Math.hypot(g.position.x - cx, g.position.z - cz) > 2.5)) break } gem = Math.random() < (.2 + lv * .05); cg.children[0].visible = !gem; cg.children[1].visible = gem; life = gem ? 9 : 13; hold = 0 };
      spawn(); sb();
      const hitR = (p, q) => rocks.some(r => { const ex = q.x - p.x, ez = q.z - p.z, l = ex * ex + ez * ez, k = l ? cl(((r[0] - p.x) * ex + (r[1] - p.z) * ez) / l, 0, 1) : 0; return Math.hypot(p.x + ex * k - r[0], p.z + ez * k - r[1]) < .95 });
      const stun = [0, 0], inv = [0, 0], bombs = []; let shake = 0, bombT = Math.max(3, 6.5 - lv * .8), sk = 0, skx = 0, skz = 0;
      const shock = flat(new THREE.RingGeometry(.9, 1, 32), 0xffa94d, .9); shock.visible = false;
      const trapPos = [[-5, 1, 0], [5, -2, 1.3], [1, .3, 2.6], [-2.2, -3.2, 1.9], [3.8, 3.2, .7]].slice(0, 2 + lv);
      const traps = trapPos.map(([x, z, o]) => { const g = new THREE.Group(), base = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, .08, 20), new THREE.MeshStandardMaterial({ color: 0x495057 })); base.position.y = .04; g.add(base); const sp = []; for (let i = 0; i < 7; i++) { const an = i / 6 * Math.PI * 2, rr = i ? .55 : 0, c = new THREE.Mesh(new THREE.ConeGeometry(.12, .6, 6), new THREE.MeshStandardMaterial({ color: 0xdee2e6, metalness: .6, roughness: .3 })); c.position.set(Math.cos(an) * rr, .3, Math.sin(an) * rr); g.add(c); sp.push(c) } g.position.set(x, 0, z); S.add(g); return { x, z, o, base, sp, on: false } });
      const mkBomb = (x, z) => { const g = new THREE.Group(), body = new THREE.Mesh(new THREE.SphereGeometry(.45, 16, 12), new THREE.MeshStandardMaterial({ color: 0x222222, roughness: .4 })), fu = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .3, 6), new THREE.MeshStandardMaterial({ color: 0x8d6e63 })), sp = new THREE.Mesh(new THREE.SphereGeometry(.1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffa94d })); body.position.y = .5; fu.position.y = 1.05; sp.position.y = 1.25; g.add(body, fu, sp); g.position.set(x, 0, z); S.add(g); const ring = flat(new THREE.CircleGeometry(2.4, 32), 0xff4d4d, .2); ring.position.set(x, .03, z); return { g, body, sp, ring, x, z, l: Math.max(2.3, 3.5 - lv * .25) } };
      const hurt = (p, txt) => { if (inv[p] > 0) return; inv[p] = 2; stun[p] = 1.2; t = Math.max(0, t - 3); combo = 1; Sfx.fail(); flash(txt + '  -3d'); burst(pl[p].position.x, pl[p].position.z, 0xff6b6b); sb() };
      return {
        reset: () => { G = coins(v, lv) }, u(dt) {
          if (over) return; const now = performance.now() / 1000, o0 = pl[0].position.clone(), o1 = pl[1].position.clone();
          spdB = Math.max(0, spdB - dt); const spd = (spdB > 0 ? 8 : 5.5) * (v === 2 ? 1.1 : 1);
          for (let p = 0; p < 2; p++) {
            stun[p] = Math.max(0, stun[p] - dt); inv[p] = Math.max(0, inv[p] - dt); const vv = stun[p] > 0 ? { x: 0, y: 0 } : inp(p), g = pl[p], mv = vv.x || vv.y; g.rotation.z = stun[p] > 0 ? Math.sin(now * 40) * .25 : 0; g.position.x += vv.x * dt * spd; g.position.z += vv.y * dt * spd;
            if (mv) { g.rotation.y = Math.atan2(vv.x, vv.y); g.position.y = Math.abs(Math.sin(now * 12)) * .14; g.userData.body.scale.y = 1 + Math.sin(now * 24) * .07 } else { g.position.y *= .8; g.userData.body.scale.y = 1 }
          }
          const a = pl[0].position, b = pl[1].position, dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .001, R = 6;
          if (d > R) { const k = (d - R) / 2 / d; a.x += dx * k; a.z += dz * k; b.x -= dx * k; b.z -= dz * k }
          pl.forEach(g => { const q = g.position; rocks.forEach(r => { const ex = q.x - r[0], ez = q.z - r[1], e = Math.hypot(ex, ez); if (e < 1.3 && e > 0) { q.x = r[0] + ex / e * 1.3; q.z = r[1] + ez / e * 1.3 } }); q.x = cl(q.x, -6.5, 6.5); q.z = cl(q.z, -4.5, 4.5) });
          let snag = false;
          if (!hitR(o0, o1) && hitR(a, b)) {
            snag = true;
            if (!hitR(a, o1)) { b.x = o1.x; b.z = o1.z }
            else if (!hitR(o0, b)) { a.x = o0.x; a.z = o0.z }
            else { a.x = o0.x; a.z = o0.z; b.x = o1.x; b.z = o1.z }
          }
          const d2 = Math.hypot(b.x - a.x, b.z - a.z); rope.position.set((a.x + b.x) / 2, .45, (a.z + b.z) / 2); rope.lookAt(b.x, .45, b.z); rope.rotateX(Math.PI / 2); rope.scale.set(1, d2 || .01, 1); rope.material.color.setHSL(.33 * Math.max(0, 1 - d2 / R), .8, .5); if (snag) rope.material.color.set(0xff6b6b);
          const pulse = life < 3 ? 1 + Math.sin(now * 20) * .12 : 1;
          cg.position.set(cx, .95 + Math.sin(now * 3) * .12, cz); cg.rotation.y += dt * (gem ? 2 : 3); cg.scale.setScalar((1 + hold * .35) * pulse);
          ring.position.set(cx, .04, cz); prog.position.set(cx, .03, cz); csh.position.set(cx, .02, cz);
          pt.forEach(p => { if (p.l > 0) { p.l -= dt; p.v.y -= 12 * dt; p.m.position.addScaledVector(p.v, dt); if (p.l <= 0) p.m.visible = false } });
          traps.forEach(tr => { const ph = (now + tr.o) % 4, s = ph < 2.4 ? .05 : ph < 3 ? .35 : 1; tr.on = ph >= 3; tr.sp.forEach(c => { c.scale.y = s; c.position.y = .3 * s }); tr.base.material.color.set(ph >= 2.4 && ph < 3 ? (Math.sin(now * 30) > 0 ? 0xff6b6b : 0x495057) : tr.on ? 0x7a1f1f : 0x495057) });
          if (sk > 0) { sk -= dt; shock.visible = true; shock.position.set(skx, .06, skz); shock.scale.setScalar(2.6 * (1 - Math.max(0, sk) / .35) + .1); shock.material.opacity = Math.max(0, sk) / .35 } else shock.visible = false;
          if (shake > 0) { C.position.set((Math.random() - .5) * shake, 12 + (Math.random() - .5) * shake * .5, 8); shake = Math.max(0, shake - dt * 1.5); if (shake === 0) C.position.set(0, 12, 8) }
          if (cd > 0) { cd -= dt; $('fl').textContent = note + '  ' + Math.max(1, Math.ceil(cd)); if (cd <= 0) { note = ''; $('fl').textContent = '' } return }
          t -= dt; life -= dt; since += dt;
          puT -= dt; if (!pu.visible && puT <= 0) { pu.visible = true; px = (Math.random() - .5) * 10; pz = (Math.random() - .5) * 6 }
          if (pu.visible) { pu.rotation.y += dt * 3; pu.position.set(px, .75 + Math.sin(now * 4) * .15, pz); if (pl.some(g => Math.hypot(g.position.x - px, g.position.z - pz) < 1)) { pu.visible = false; puT = 14; spdB = 6; burst(px, pz, 0xbe4bdb); beep(820, .12); flash('TURBO BERSAMA!') } }
          traps.forEach(tr => { if (tr.on) pl.forEach((g, p) => { if (Math.hypot(g.position.x - tr.x, g.position.z - tr.z) < 1.1) hurt(p, 'Kena duri!') }) });
          bombT -= dt;
          if (bombT <= 0 && bombs.length < (lv >= 3 ? 3 : 2)) { const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2; let bx = 0, bz = 0; for (let i = 0; i < 20; i++) { bx = cl(mx + (Math.random() - .5) * 7, -6, 6); bz = cl(mz + (Math.random() - .5) * 5, -4, 4); if (rocks.every(r => Math.hypot(r[0] - bx, r[1] - bz) > 1.5) && Math.hypot(bx - cx, bz - cz) > 2.2) break } bombs.push(mkBomb(bx, bz)); bombT = Math.max(3, 6.5 - lv * .8) + Math.random() * 2; beep(300, .1) }
          for (let i = bombs.length - 1; i >= 0; i--) {
            const o = bombs[i]; o.l -= dt; const hot = o.l < 1.2 ? Math.sin(now * 40) > 0 : Math.sin(now * 10) > .6; o.body.material.color.set(hot ? 0xe03131 : 0x222222); o.sp.position.y = 1.25 + Math.sin(now * 30) * .05; o.g.scale.setScalar(1 + (3.5 - o.l) * .06); o.ring.material.opacity = .15 + .15 * Math.sin(now * 12);
            if (o.l <= 0) {
              S.remove(o.g); S.remove(o.ring); bombs.splice(i, 1); sk = .35; skx = o.x; skz = o.z; shake = .6; burst(o.x, o.z, 0xff922b); beep(90, .35);
              pl.forEach((g, p) => { const ex = g.position.x - o.x, ez = g.position.z - o.z, e = Math.hypot(ex, ez) || 1; if (e < 2.4) { g.position.x = cl(g.position.x + ex / e * 1.5, -6.5, 6.5); g.position.z = cl(g.position.z + ez / e * 1.5, -4.5, 4.5); hurt(p, 'Kena bom!') } })
            }
          }
          const both = pl.every(g => Math.hypot(g.position.x - cx, g.position.z - cz) < 1.6), need = gem ? .9 : .6;
          hold = both ? hold + dt : Math.max(0, hold - dt);
          ring.material.color.set(both ? 0x2b8a3e : gem ? 0xff7fba : 0xffffff); prog.scale.setScalar(Math.max(.001, hold / need));
          if (hold >= need) { combo = since < 5 ? Math.min(5, combo + 1) : 1; maxC = Math.max(maxC, combo); since = 0; const gain = (gem ? 3 : 1) * combo; score += gain; got++; t = Math.min(90, t + (gem ? 4 : 2)); burst(cx, cz, gem ? 0xff7fba : 0xffe066); beep(gem ? 880 : 660, .12); flash('+' + gain + (combo > 1 ? '  x' + combo : '')); if (score > best) { best = score; nb = true; try { localStorage.setItem('duoCoinsBest', best) } catch (e) { } } spawn(); sb() }
          else if (life <= 0) { combo = 1; flash('Koin hilang!'); beep(180, .2); spawn(); sb() }
          if (since > 5 && combo > 1) { combo = 1; sb() }
          if (Math.ceil(t) !== sec) { sec = Math.ceil(t); sb() }
          if (bar) bar.style.width = cl(t / maxT * 100, 0, 100) + '%';
          if (t <= 0) { over = true; $('fl').textContent = ''; beep(200, .4); end('Waktu habis!', got > 0 ? 'Kerja sama yang kompak!' : 'Ayo coba lagi, kalian pasti bisa!', coins, '⏱', [['SKOR', score], ['KOIN', got], ['KOMBO', 'x' + maxC], ['REKOR', best]], nb, ['#fab005', '#f76707']) }
        }
      }
    }
    /* GAME 3: Sumo Bola (duel) */
    function sumo(v = 0, lv = 0) {
      clear(); pinkAccent(); C.position.set(0, 12, 9); C.lookAt(0, 0, 0); DASH[0] = DASH[1] = 0; sh(5, 14, 7, 10);
      const VN = [
        { bg: 0x2d1b4e, a1: '#f4d58d', a2: '#e0a458', rim: 0xc0392b, sd: 0x6b4423, l1: '#b3260f', l2: 1, rk: 0x3d2b56 },
        { bg: 0x8ecae6, a1: '#d8f3dc', a2: '#b7e4c7', rim: 0x2b8a3e, sd: 0x5c3b1e, l1: '#1c7fb8', l2: 0, rk: 0x748c7a },
        { bg: 0xbfe3ff, a1: '#eef7ff', a2: '#bae6fd', rim: 0x38bdf8, sd: 0x4a7a9c, l1: '#0c4a6e', l2: 2, rk: 0x94a3b8 },
        { bg: 0x060818, a1: '#1e293b', a2: '#0f172a', rim: 0xff7fba, sd: 0x334155, l1: '#090b1a', l2: 3, rk: 0x475569 }
      ][v % 4];
      S.background.set(VN.bg);
      const mat = o => new THREE.MeshStandardMaterial(o), arc = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7) };
      const lt = mkTex(256, 256, (g, w, h) => {
        g.fillStyle = VN.l1; g.fillRect(0, 0, w, h);
        if (VN.l2 === 1) { for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(255,' + (120 + Math.random() * 100 | 0) + ',0,.5)'; arc(g, Math.random() * w, Math.random() * h, 8 + Math.random() * 22); g.fill() } }
        else if (VN.l2 === 3) { for (let i = 0; i < 90; i++) { g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2) } }
        else { for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 2; arc(g, Math.random() * w, Math.random() * h, 8 + Math.random() * 16); g.stroke() } }
      });
      lt.wrapS = lt.wrapT = THREE.RepeatWrapping; lt.repeat.set(5, 5);
      const lava = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ map: lt })); lava.rotation.x = -Math.PI / 2; lava.position.y = -4; S.add(lava);
      if (VN.l2 === 1) { const pl2 = new THREE.PointLight(0xff6a00, 1.3, 30); pl2.position.set(0, -2, 0); S.add(pl2) }
      for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28, r = 11 + Math.random() * 3, m = new THREE.Mesh(new THREE.DodecahedronGeometry(1 + Math.random() * 1.4, 0), mat({ color: VN.rk, flatShading: true })); m.position.set(Math.cos(a) * r, -1.5 + Math.random() * 2, Math.sin(a) * r); S.add(m) }
      const at = mkTex(256, 256, (g, w) => { const c = w / 2; for (let i = 8; i > 0; i--) { g.fillStyle = i % 2 ? VN.a1 : VN.a2; arc(g, c, c, i * c / 8); g.fill() } g.strokeStyle = v === 3 ? '#ff7fba' : '#8a5a2b'; g.lineWidth = 6; arc(g, c, c, c - 3); g.stroke(); g.fillStyle = v === 3 ? '#ff7fba' : '#c0392b'; arc(g, c, c, 16); g.fill() });
      const ar = new THREE.Group(), arena = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, .8, 48), [mat({ color: VN.sd }), mat({ map: at, roughness: v === 2 ? .15 : .7 }), mat({ color: 0x333333 })]); arena.position.y = -.4; arena.receiveShadow = true;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(6, .14, 8, 64), mat({ color: VN.rim })); rim.rotation.x = Math.PI / 2; rim.position.y = .02; ar.add(arena, rim); S.add(ar);
      const mk = (c) => {
        const g = new THREE.Group(), m = new THREE.Mesh(new THREE.SphereGeometry(.6, 24, 18), mat({ color: c, roughness: .35 })); m.position.y = .6; g.add(m);
        [-.22, .22].forEach(x => { const e = new THREE.Mesh(new THREE.SphereGeometry(.15, 10, 8), mat({ color: 0xffffff })); e.position.set(x, .8, .5); g.add(e); const q = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), mat({ color: 0x111111 })); q.position.set(x, .8, .63); g.add(q) });
        const rg = new THREE.Mesh(new THREE.RingGeometry(.85, 1, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .9, side: THREE.DoubleSide })); rg.rotation.x = -Math.PI / 2; rg.position.y = .05; g.add(rg);
        const sh2 = new THREE.Mesh(new THREE.CircleGeometry(.6, 16), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .3 })); sh2.rotation.x = -Math.PI / 2; sh2.position.y = .02; g.add(sh2);
        S.add(g); return { g: cast(g), m, rg, sh: sh2, x: 0, z: 0, vx: 0, vz: 0, y: 0, vy: 0, cd: 0, dt: 0, fall: false, fx: 1, fz: 0, mega: 0 }
      };
      const pt = []; for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(.1, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffffff })); m.visible = false; S.add(m); pt.push({ m, v: new THREE.Vector3(), l: 0 }) }
      const burst = (x, y, z, col, n, sp) => { let k = 0; for (const q of pt) { if (q.l <= 0 && k < n) { k++; q.m.visible = true; q.m.material.color.set(col); q.m.position.set(x, y, z); q.v.set((Math.random() - .5) * sp, Math.random() * sp * .7 + 1, (Math.random() - .5) * sp); q.l = .7 } } };
      const P = [mk(0xe03131), mk(0x1c7ed6)], sc = [0, 0], tgt = lv >= 2 ? 5 : 3;
      const pu = new THREE.Mesh(new THREE.OctahedronGeometry(.45, 0), mat({ color: 0xffd43b, emissive: 0xb37400, flatShading: true })); pu.visible = false; S.add(pu);
      let R = 6, tm = 0, ph = 'ready', cdn = 3, rnd = 1, shake = 0, endT = 0, over = false, note = 'Dorong lawan keluar arena!', puT = 5, px = 0, pz = 0;
      const sb = () => { $('hud').innerHTML = `<div class='sb'><div><small style='color:#B3122A'>MERAH</small><b>${sc[0]}</b></div><div><small>RONDE ${rnd} · LV ${lv + 1}</small><b>VS</b></div><div><small style='color:#0B4FA8'>BIRU</small><b>${sc[1]}</b></div></div><div class='who'>Raih ${tgt} kemenangan · Tombol AKSI = DASH</div>` };
      const reset = () => { P[0].x = -3; P[1].x = 3; P.forEach((p, i) => { p.z = 0; p.vx = p.vz = 0; p.y = 0; p.vy = 0; p.fall = false; p.cd = 0; p.dt = 0; p.mega = 0; p.fx = i ? -1 : 1; p.fz = 0; p.g.visible = true; p.g.rotation.z = 0; p.g.scale.setScalar(1); p.sh.visible = true }); R = 6; tm = 0; ph = 'ready'; cdn = 3; pu.visible = false; puT = 5; $('fl').textContent = '' };
      reset(); sb();
      return {
        reset: () => { G = sumo(v, lv) }, u(dt) {
          if (over) return; const now = performance.now() / 1000;
          lt.offset.x += dt * .03; lt.offset.y += dt * .015;
          P.forEach((p, i) => {
            const act = (ph === 'play' || ph === 'roundEnd') && !p.fall, vv = act ? inp(i) : { x: 0, y: 0 }, m = Math.hypot(vv.x, vv.y);
            if (m > .3) { p.fx = vv.x / m; p.fz = vv.y / m }
            p.mega = Math.max(0, p.mega - dt);
            p.vx += vv.x * 16 * dt; p.vz += vv.y * 16 * dt;
            if (DASH[i]) { DASH[i] = 0; if (act && p.cd <= 0 && ph === 'play') { p.vx += p.fx * 13.5; p.vz += p.fz * 13.5; p.dt = .3; p.cd = 1.4; beep(420, .08); burst(p.x, .3, p.z, 0xffe8b0, 8, 4) } }
            const fric = v === 2 ? 1.3 : 2.2, sp = Math.hypot(p.vx, p.vz), k = 1 - Math.min(1, dt * (sp > 9 && p.dt <= 0 ? 4.5 : fric)); p.vx *= k; p.vz *= k;
            p.x += p.vx * dt; p.z += p.vz * dt; p.cd -= dt; p.dt -= dt;
            if (p.dt > 0) burst(p.x, .3, p.z, 0xffe8b0, 1, 2)
          });
          if (ph === 'play') {
            tm += dt; const shDelay = Math.max(3, 8 - lv * 1.2), shSpd = .22 + lv * .05; if (tm > shDelay) { const nr = Math.max(3, 6 - (tm - shDelay) * shSpd); if (R > 5.99 && nr < 6) flash('Arena menyusut!'); R = nr }
            puT -= dt; if (!pu.visible && puT <= 0) { pu.visible = true; px = (Math.random() - .5) * (R * .9); pz = (Math.random() - .5) * (R * .9) }
            if (pu.visible) { pu.rotation.y += dt * 3; pu.position.set(px, .7 + Math.sin(now * 4) * .15, pz); P.forEach((p, i) => { if (!p.fall && Math.hypot(p.x - px, p.z - pz) < 1.1) { pu.visible = false; puT = 9; p.mega = 5; p.cd = 0; burst(px, .7, pz, 0xffd43b, 12, 6); beep(860, .12); flash((i ? 'BIRU' : 'MERAH') + ': MEGA SUMO') } }) }
          }
          ar.scale.set(R / 6, 1, R / 6);
          const [a, b] = P;
          if (!a.fall && !b.fall) {
            const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .01, minD = .6 * (a.mega > 0 ? 1.35 : 1) + .6 * (b.mega > 0 ? 1.35 : 1);
            if (d < minD) {
              const nx = dx / d, nz = dz / d, ov = minD - d; a.x -= nx * ov / 2; a.z -= nz * ov / 2; b.x += nx * ov / 2; b.z += nz * ov / 2;
              const rv = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
              if (rv > 0) {
                const j = rv * .95, ma = a.mega > 0 ? 1.6 : 1, mb = b.mega > 0 ? 1.6 : 1; a.vx -= nx * j * mb / ma; a.vz -= nz * j * mb / ma; b.vx += nx * j * ma / mb; b.vz += nz * j * ma / mb;
                if (a.dt > 0) { b.vx += nx * 7 * ma; b.vz += nz * 7 * ma } if (b.dt > 0) { a.vx -= nx * 7 * mb; a.vz -= nz * 7 * mb }
                shake = Math.min(.6, rv * .05); burst((a.x + b.x) / 2, .8, (a.z + b.z) / 2, 0xffffff, 8, 5); beep(180 + rv * 20, .06)
              }
            }
          }
          const out = P.map(p => Math.hypot(p.x, p.z) > R + .15);
          P.forEach((p, i) => {
            if (out[i] && !p.fall) { p.fall = true; p.sh.visible = false; p.vy = 0 }
            if (p.fall) { p.vy -= 20 * dt; p.y += p.vy * dt; p.g.rotation.z += dt * 3; if (p.y < -3.8 && p.g.visible) { p.g.visible = false; burst(p.x, -3.5, p.z, 0xff922b, 14, 6); beep(110, .3) } }
          });
          if (ph === 'play' && (out[0] || out[1])) {
            ph = 'roundEnd'; endT = 2.4; shake = .4;
            if (out[0] && out[1]) $('fl').textContent = 'Seri!';
            else { const w = out[0] ? 1 : 0; sc[w]++; sb(); $('fl').textContent = (w ? 'BIRU' : 'MERAH') + ' menang ronde!'; const q = P[w];[0xffd43b, 0xff6b6b, 0x4dabf7].forEach(c => burst(q.x, 1.5, q.z, c, 12, 8)); beep(660, .15) }
          }
          if (ph === 'ready') { cdn -= dt; $('fl').textContent = cdn > .5 ? note + '  ' + Math.ceil(cdn - .5) : 'DORONG!'; if (cdn <= 0) { ph = 'play'; $('fl').textContent = ''; note = '' } }
          if (ph === 'roundEnd') {
            endT -= dt; if (endT <= 0) {
              if (sc[0] >= tgt || sc[1] >= tgt) { over = true; $('fl').textContent = ''; const w = sc[0] > sc[1] ? 0 : 1; end(w ? 'Biru juara!' : 'Merah juara!', 'Duel yang seru! Mau balas dendam?', sumo, '🏆', [['MERAH', sc[0]], ['BIRU', sc[1]], ['RONDE', rnd]], false, w ? ['#1c7ed6', '#4dabf7'] : ['#e03131', '#ff8787']) }
              else { rnd++; sb(); reset() }
            }
          }
          P.forEach(p => { const sp = Math.hypot(p.vx, p.vz); p.g.position.set(p.x, p.y, p.z); p.g.scale.setScalar(p.mega > 0 ? 1.35 : 1); if (sp > .8 && !p.fall) p.g.rotation.y = Math.atan2(p.vx, p.vz); p.m.scale.set(1 + sp * .012, 1 - sp * .018, 1 + sp * .012); p.rg.scale.setScalar(.4 + .6 * (1 - Math.max(0, p.cd) / 1.4)); p.rg.material.color.set(p.cd <= 0 ? 0xffd43b : 0xffffff) });
          pt.forEach(q => { if (q.l > 0) { q.l -= dt; q.v.y -= 12 * dt; q.m.position.addScaledVector(q.v, dt); if (q.l <= 0) q.m.visible = false } });
          const mx = (a.x + b.x) / 2 * .35; if (shake > 0) shake = Math.max(0, shake - dt * 2);
          C.position.set(mx + (Math.random() - .5) * shake, 12 + (Math.random() - .5) * shake, 9); C.lookAt(mx, 0, 0)
        }
      }
    }
    /* GAME 4: Sepak Bola Mini (duel) */
    function soccer(v = 0, lv = 0) {
      clear(); pinkAccent(); C.position.set(0, 12, 8.5); C.lookAt(0, 0, 0); DASH[0] = DASH[1] = 0; sh(4, 14, 6, 12);
      const VN = [
        { bg: 0x1b2a49, p1: '#3fa34d', p2: '#46b055', tk: '#b5523b', og: '#4a5560', ln: '#fff', bc: '#f8f9fa' },
        { bg: 0x74c0fc, p1: '#f3cc7a', p2: '#e9be63', tk: '#0c8599', og: '#1098ad', ln: '#fff', bc: '#ffe066' },
        { bg: 0xbfe3ff, p1: '#e7f5ff', p2: '#d0ebff', tk: '#0B4FA8', og: '#0B4FA8', ln: '#1c7ed6', bc: '#ff922b' },
        { bg: 0x080b1f, p1: '#101538', p2: '#161d4a', tk: '#090b22', og: '#060818', ln: '#38e1ff', bc: '#fff' }
      ][v % 4];
      S.background.set(VN.bg);
      const W = 7, H = 4.5, GZ = 1.6, mat = o => new THREE.MeshStandardMaterial(o), tgtG = lv < 1 ? 3 : lv < 3 ? 5 : 7;
      const ft = mkTex(512, 330, (g, w, h) => { g.fillStyle = VN.p1; g.fillRect(0, 0, w, h); g.fillStyle = VN.p2; for (let i = 0; i < 14; i += 2)g.fillRect(i * w / 14, 0, w / 14, h); for (let i = 0; i < 2200; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,40,0,.07)'; g.fillRect(Math.random() * w, Math.random() * h, 1.5, 4) }; g.fillStyle = 'rgba(255,255,255,.14)'; g.font = 'bold 26px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('DosPlays', w / 2, h / 2); g.strokeStyle = VN.ln; g.lineWidth = 4; g.strokeRect(6, 6, w - 12, h - 12); g.beginPath(); g.moveTo(w / 2, 6); g.lineTo(w / 2, h - 6); g.stroke(); g.beginPath(); g.arc(w / 2, h / 2, 46, 0, 7); g.stroke(); g.strokeRect(6, h / 2 - 110, 80, 220); g.strokeRect(w - 86, h / 2 - 110, 80, 220); g.strokeRect(6, h / 2 - 58, 30, 116); g.strokeRect(w - 36, h / 2 - 58, 30, 116) });
      const pf = new THREE.Mesh(new THREE.PlaneGeometry(14, 9), mat({ map: ft, roughness: v === 2 ? .2 : v === 3 ? .3 : .8 })); pf.rotation.x = -Math.PI / 2; pf.receiveShadow = true; S.add(pf);
      const ct = mkTex(128, 128, (g, w, h) => { g.fillStyle = VN.og; g.fillRect(0, 0, w, h); for (let i = 0; i < 300; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.08)'; g.fillRect(Math.random() * w, Math.random() * h, 3, 3) } }); ct.wrapS = ct.wrapT = THREE.RepeatWrapping; ct.repeat.set(14, 10);
      const tk = mkTex(256, 180, (g, w, h) => { g.fillStyle = VN.tk; g.fillRect(0, 0, w, h); for (let i = 0; i < 400; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.08)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2) } g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 3; g.strokeRect(8, 8, w - 16, h - 16) });
      const trk = new THREE.Mesh(new THREE.PlaneGeometry(16.4, 11.2), mat({ map: tk })); trk.rotation.x = -Math.PI / 2; trk.position.y = -.01; trk.receiveShadow = true; S.add(trk);
      const og = new THREE.Mesh(new THREE.PlaneGeometry(70, 50), mat({ map: ct })); og.rotation.x = -Math.PI / 2; og.position.y = -.02; S.add(og);
      const bd = mkTex(256, 32, (g, w, h) => { g.fillStyle = '#1c7ed6'; g.fillRect(0, 0, w / 3, h); g.fillStyle = '#e03131'; g.fillRect(w / 3, 0, w / 3, h); g.fillStyle = '#2b8a3e'; g.fillRect(2 * w / 3, 0, w / 3, h); g.fillStyle = '#fff'; g.font = 'bold 13px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';['DOSPLAYS', 'MAIN BERDUA', 'DUEL SERU'].forEach((t, i) => g.fillText(t, w / 6 + i * w / 3, h / 2 + 1)) });
      [-1, 1].forEach(s => { const m = new THREE.Mesh(new THREE.BoxGeometry(14.8, .6, .15), mat({ map: bd })); m.position.set(0, .3, s * (H + .3)); cast(m, true); S.add(m) });
      const nt = mkTex(64, 64, g => { g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2; for (let i = 0; i <= 64; i += 8) { g.moveTo(i, 0); g.lineTo(i, 64); g.moveTo(0, i); g.lineTo(64, i) } g.stroke() });
      const nm = mat({ map: nt, transparent: true, side: THREE.DoubleSide }), pn = (w, h, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), nm); m.position.set(x, y, z); m.rotation.y = ry; S.add(m) };
      [-1, 1].forEach(s => {
        pn(GZ * 2, 1, s * (W + 1.2), .5, 0, Math.PI / 2);[-1, 1].forEach(t => pn(1.2, 1, s * (W + .6), .5, t * GZ, 0));
        [-GZ, GZ].forEach(z => { const p = new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, 1.1, 8), mat({ color: s < 0 ? 0xff8787 : 0x74c0fc })); p.position.set(s * W, .55, z); cast(p); S.add(p) });
        const cb = new THREE.Mesh(new THREE.BoxGeometry(.1, .1, GZ * 2), mat({ color: 0xffffff })); cb.position.set(s * W, 1.1, 0); cast(cb); S.add(cb)
      });
      const crowd = [], cc = [0xff6b6b, 0xffd43b, 0x4dabf7, 0xffffff, 0x69db7c, 0xf783ac];
      for (let r = 0; r < 2; r++)for (let i = 0; i < 22; i++) [-1, 1].forEach(s => { const m = new THREE.Mesh(new THREE.BoxGeometry(.45, .5, .45), mat({ color: cc[(i * 7 + r * 3 + (s > 0 ? 1 : 0)) % 6] })); m.position.set(-6.3 + i * .6, .55 + r * .5, s * (H + 1 + r * .8)); m.userData.y = m.position.y; S.add(m); crowd.push(m) });
      const stx = mkTex(256, 64, (g, w, h) => { g.fillStyle = '#262b38'; g.fillRect(0, 0, w, h); const c6 = ['#ff6b6b', '#ffd43b', '#4dabf7', '#ffffff', '#69db7c', '#f783ac']; for (let i = 0; i < 500; i++) { g.fillStyle = c6[i % 6]; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 3, 0, 7); g.fill() } });
      [-1, 1].forEach(s => [0, 1, 2].forEach(t => { const hh = .6 + t * .5, m = new THREE.Mesh(new THREE.BoxGeometry(17, hh, 1.1), mat({ map: stx })); m.position.set(0, hh / 2, s * (H + 2.9 + t * 1.1)); S.add(m) }));
      [[-9.5, -6], [9.5, -6], [-9.5, 6], [9.5, 6]].forEach(([x, z]) => { const po = new THREE.Mesh(new THREE.CylinderGeometry(.12, .15, 6, 8), mat({ color: 0x555b66 })); po.position.set(x, 3, z); S.add(po); const lh = new THREE.Mesh(new THREE.BoxGeometry(1.2, .6, .3), new THREE.MeshBasicMaterial({ color: 0xfff6cc })); lh.position.set(x, 6.2, z); S.add(lh) });
      const fl3 = new THREE.PointLight(0xfff2cc, .5, 40); fl3.position.set(0, 9, 0); S.add(fl3);
      const bt = mkTex(128, 64, (g, w, h) => { g.fillStyle = VN.bc; g.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++)for (let j = 0; j < 3; j++) { const x = i * 16 + (j % 2) * 8 + 8, y = j * 22 + 10; g.strokeStyle = '#adb5bd'; g.lineWidth = 1; g.strokeRect(i * 16, j * 22, 16, 22); g.fillStyle = '#212529'; g.beginPath(); for (let k = 0; k < 5; k++) { const an = k * 1.2566 - 1.5708; g.lineTo(x + Math.cos(an) * 7, y + Math.sin(an) * 7) } g.closePath(); g.fill() } });
      const ball = new THREE.Mesh(new THREE.SphereGeometry(.4, 18, 14), mat({ map: bt })); cast(ball); S.add(ball);
      const bsh = new THREE.Mesh(new THREE.CircleGeometry(.4, 16), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .3 })); bsh.rotation.x = -Math.PI / 2; bsh.position.y = .02; S.add(bsh);
      const mk = (c, css, name) => {
        const jt = mkTex(128, 64, (k, w, h) => { k.fillStyle = css; k.fillRect(0, 0, w, h); k.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 8; i += 2)k.fillRect(i * w / 8, 0, w / 8, h) }); const g = new THREE.Group(), m = new THREE.Mesh(new THREE.SphereGeometry(.6, 24, 18), mat({ map: jt, roughness: .35 })); m.position.y = .6; g.add(m);
        [-.22, .22].forEach(x => { const e = new THREE.Mesh(new THREE.SphereGeometry(.15, 10, 8), mat({ color: 0xffffff })); e.position.set(x, .8, .5); g.add(e); const q = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), mat({ color: 0x111111 })); q.position.set(x, .8, .63); g.add(q) });
        const rg = new THREE.Mesh(new THREE.RingGeometry(.85, 1, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .9, side: THREE.DoubleSide })); rg.rotation.x = -Math.PI / 2; rg.position.y = .05; g.add(rg);
        const sh2 = new THREE.Mesh(new THREE.CircleGeometry(.6, 16), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .3 })); sh2.rotation.x = -Math.PI / 2; sh2.position.y = .02; g.add(sh2);
        [-.25, .25].forEach(x => { const f = new THREE.Mesh(new THREE.SphereGeometry(.17, 8, 6), mat({ color: 0xf1f3f5 })); f.position.set(x, .1, .15); f.scale.y = .6; g.add(f) });
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: mkTex(128, 48, (k, w, h) => { k.fillStyle = css; k.fillRect(4, 4, w - 8, h - 8); k.fillStyle = '#fff'; k.font = 'bold 26px sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(name, w / 2, h / 2 + 1) }), transparent: true })); sp.scale.set(1.5, .56, 1); sp.position.y = 1.9; g.add(sp);
        S.add(g); return { g: cast(g), m, rg, x: 0, z: 0, vx: 0, vz: 0, cd: 0, dt: 0, fx: 1, fz: 0 }
      };
      const pt = []; for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(.1, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffffff })); m.visible = false; S.add(m); pt.push({ m, v: new THREE.Vector3(), l: 0 }) }
      const burst = (x, y, z, col, n, sp) => { let k = 0; for (const q of pt) { if (q.l <= 0 && k < n) { k++; q.m.visible = true; q.m.material.color.set(col); q.m.position.set(x, y, z); q.v.set((Math.random() - .5) * sp, Math.random() * sp * .7 + 1, (Math.random() - .5) * sp); q.l = .7 } } };
      const P = [mk(0xe03131, '#e03131', 'MERAH'), mk(0x1c7ed6, '#1c7ed6', 'BIRU')], sc = [0, 0], B = { x: 0, z: 0, vx: 0, vz: 0 };
      let ph = 'ready', cdn = 3, tl = 90 + lv * 15, gold = false, gt = 0, shake = 0, cheer = 0, over = false, lastS = -1, note = 'Target ' + tgtG + ' gol · Tombol AKSI = TENDANG!', zoom = 0, puT = Math.max(3, 7 - lv), ks = [0, 0], buff = [0, 0], bk = ['', ''], pk = 0, px = 0, pz = 0;
      const pu = new THREE.Mesh(new THREE.OctahedronGeometry(.45, 0), mat({ color: 0xffd43b, emissive: 0x996600, flatShading: true })); pu.visible = false; S.add(pu);
      const sb = () => { const s = Math.max(0, Math.ceil(tl)), mm = Math.floor(s / 60), ss = s % 60; $('hud').innerHTML = `<div class='sb'><div><small style='color:#B3122A'>MERAH</small><b>${sc[0]}</b></div><div><small>${gold ? 'GOLDEN GOAL' : 'LV ' + (lv + 1) + ' · ' + tgtG + ' GOL'}</small><b>${gold ? '\u26a1' : mm + ':' + String(ss).padStart(2, '0')}</b></div><div><small style='color:#0B4FA8'>BIRU</small><b>${sc[1]}</b></div></div><div class='who'>Tombol AKSI = TENDANG (Spasi / Enter)</div>` };
      const reset = () => { P.forEach((p, i) => { p.x = i ? 3.2 : -3.2; p.z = 0; p.vx = p.vz = 0; p.cd = 0; p.dt = 0; p.fx = i ? -1 : 1; p.fz = 0 }); B.x = B.z = B.vx = B.vz = 0; ph = 'ready'; cdn = 3; $('fl').textContent = '' };
      const goal = w => { sc[w]++; ph = 'goal'; gt = 2.4; shake = .7; cheer = 1.2; sb(); $('fl').textContent = 'GOL! \u26bd ' + (w ? 'BIRU' : 'MERAH') + ' mencetak gol!';[0xffd43b, 0xff6b6b, 0x4dabf7, 0xffffff].forEach(c => burst(B.x, 1, B.z, c, 10, 9)); beep(520, .12); setTimeout(() => beep(780, .2), 120) };
      const fin = () => { over = true; $('fl').textContent = ''; const w = sc[0] > sc[1] ? 0 : 1; end(w ? 'Biru menang!' : 'Merah menang!', 'Pertandingan yang seru! Mau tanding ulang?', soccer, '⚽', [['MERAH', sc[0]], ['BIRU', sc[1]], ['TENDANG MERAH', ks[0]], ['TENDANG BIRU', ks[1]]], false, w ? ['#1c7ed6', '#4dabf7'] : ['#e03131', '#ff8787']) };
      reset(); sb();
      return {
        reset: () => { G = soccer(v, lv) }, u(dt) {
          if (over) return; const now = performance.now() / 1000; if (ph === 'goal' && gt > 1.7) dt *= .4;
          P.forEach((p, i) => {
            const act = ph === 'play' || ph === 'goal', vv = act ? inp(i) : { x: 0, y: 0 }, m = Math.hypot(vv.x, vv.y);
            if (m > .3) { p.fx = vv.x / m; p.fz = vv.y / m }
            const bf = buff[i] > 0 ? bk[i] : -1, tb = bf === 0 ? 1.45 : 1; buff[i] -= dt; p.rad = bf === 1 ? 1.5 : 1; p.vx += vv.x * 17 * tb * dt; p.vz += vv.y * 17 * tb * dt;
            if (DASH[i]) {
              DASH[i] = 0; if (ph === 'play' && p.cd <= 0) {
                p.cd = 1.2; const tx = B.x - p.x, tz = B.z - p.z, td = Math.hypot(tx, tz) || .01;
                if (td < 1.8) { let dx = p.fx + .5 * tx / td, dz = p.fz + .5 * tz / td; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; const pw = buff[i] > 0 && bk[i] === 2 ? 25 : 15.5 + lv * .6; B.vx = dx * pw + p.vx * .3; B.vz = dz * pw + p.vz * .3; ks[i]++; shake = .25; burst(B.x, .5, B.z, 0xffffff, 10, 6); beep(300, .1) }
                else { p.vx += p.fx * 8; p.vz += p.fz * 8; p.dt = .25; burst(p.x, .3, p.z, 0xffe8b0, 6, 4); beep(420, .06) }
              }
            }
            const fric = v === 2 ? 1.4 : 2.4, sp = Math.hypot(p.vx, p.vz), k = 1 - Math.min(1, dt * (sp > 8 * tb ? 4.5 : fric)); p.vx *= k; p.vz *= k;
            p.x = cl(p.x + p.vx * dt, -W + .7, W - .7); p.z = cl(p.z + p.vz * dt, -H + .6, H - .6); p.cd -= dt; p.dt -= dt;
            if (p.dt > 0) burst(p.x, .3, p.z, 0xffe8b0, 1, 2)
          });
          const [a, b] = P, dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .01;
          if (d < 1.25) { const nx = dx / d, nz = dz / d, ov = (1.25 - d) / 2; a.x -= nx * ov; a.z -= nz * ov; b.x += nx * ov; b.z += nz * ov; const rv = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz; if (rv > 0) { a.vx -= nx * rv * .9; a.vz -= nz * rv * .9; b.vx += nx * rv * .9; b.vz += nz * rv * .9 } }
          // Bulletproof collision & position clamping (anti-tunneling / anti-sandwich glitch)
          if (ph !== 'ready') {
            // Sub-step ball motion for bulletproof precision
            const substeps = 4;
            const dts = dt / substeps;
            for(let step=0; step<substeps; step++) {
              B.x += B.vx * dts; B.z += B.vz * dts;
              
              // Check player collisions inside substeps
              P.forEach(p => {
                const ex = B.x - p.x, ez = B.z - p.z, e = Math.hypot(ex, ez) || .01, R1 = .6 + (p.rad || 1);
                if (e < R1) {
                  const nx = ex / e, nz = ez / e;
                  B.x = p.x + nx * (R1 + 0.03);
                  B.z = p.z + nz * (R1 + 0.03);
                  const vr = (B.vx - p.vx) * nx + (B.vz - p.vz) * nz;
                  if (vr < 0) {
                    B.vx = (B.vx - nx * vr * 1.4) + p.vx * .3;
                    B.vz = (B.vz - nz * vr * 1.4) + p.vz * .3;
                    if (vr < -2 && step === 0) beep(240, .03);
                  }
                }
              });

              // Strict field boundaries
              if (Math.abs(B.z) > H - .4) { B.z = Math.sign(B.z) * (H - .4); B.vz *= -.8; }
              const ax_ = Math.abs(B.x);
              if (ax_ > W - .4 && Math.abs(B.z) >= GZ - .1) { B.x = Math.sign(B.x) * (W - .4); B.vx *= -.8; }
            }
            const k = 1 - Math.min(1, dt * .4); B.vx *= k; B.vz *= k;
          }

          // Absolute barrier: Ball cannot pass behind players if they are inside the field (prevent accidental own-goal glitch on sandwich)
          if (P[0].x > -W + 0.8 && B.x < P[0].x - 0.2 && Math.abs(B.z) < GZ) { B.x = P[0].x + 0.65; B.vx = Math.abs(B.vx) * 0.9; }
          if (P[1].x < W - 0.8 && B.x > P[1].x + 0.2 && Math.abs(B.z) < GZ) { B.x = P[1].x - 0.65; B.vx = -Math.abs(B.vx) * 0.9; }

          // Ball speed clamp
          const bsp = Math.hypot(B.vx, B.vz);
          if (bsp > 26) { B.vx = (B.vx/bsp)*26; B.vz = (B.vz/bsp)*26; }
          const ax = Math.abs(B.x), sx = Math.sign(B.x) || 1;
          if (ax <= W) {
            if (Math.abs(B.z) > H - .4) { B.z = Math.sign(B.z) * (H - .4); B.vz = Math.abs(B.vz) * -1.1 * Math.sign(B.z); }
            if (ax > W - .4 && Math.abs(B.z) >= GZ - .1) { B.x = sx * (W - .41); B.vx = Math.abs(B.vx) * -1.1 * sx; }
          }
          else { if (Math.abs(B.z) > GZ - .4) { B.z = Math.sign(B.z) * (GZ - .4); B.vz *= -.6 } if (ax > W + .8) { B.x = sx * (W + .8); B.vx *= -.4 } }
          if (ph === 'play' && ax > W && Math.abs(B.z) < GZ) goal(B.x > 0 ? 0 : 1);
          const bs = Math.hypot(B.vx, B.vz); ball.position.set(B.x, .4, B.z); ball.rotation.z -= B.vx * dt / .4; ball.rotation.x += B.vz * dt / .4; bsh.position.set(B.x, .02, B.z); if (bs > 11) burst(B.x, .4, B.z, 0xffa94d, 1, 2);
          if (ph === 'ready') { cdn -= dt; $('fl').textContent = cdn > .5 ? note + '  ' + Math.ceil(cdn - .5) : 'KICK OFF!'; if (cdn <= 0) { ph = 'play'; $('fl').textContent = ''; note = '' } }
          else if (ph === 'play') {
            tl -= dt; if (Math.ceil(tl) !== lastS) { lastS = Math.ceil(tl); sb() }
            puT -= dt; if (!pu.visible && puT <= 0) { pk = Math.floor(Math.random() * 3); px = (Math.random() - .5) * 8; pz = (Math.random() - .5) * 5; pu.visible = true; pu.material.color.set([0x4dabf7, 0xff922b, 0xff6b6b][pk]); pu.material.emissive.set([0x1864ab, 0xa84300, 0x8a1c1c][pk]) }
            if (pu.visible) { pu.rotation.y += dt * 3; pu.position.set(px, .8 + Math.sin(now * 4) * .15, pz); P.forEach((p, i) => { if (Math.hypot(p.x - px, p.z - pz) < 1.1) { pu.visible = false; puT = Math.max(5, 9 - lv); buff[i] = 6; bk[i] = pk; burst(px, .8, pz, [0x4dabf7, 0xff922b, 0xff6b6b][pk], 12, 6); beep(880, .15); flash((i ? 'BIRU' : 'MERAH') + ': ' + ['TURBO', 'MEGA', 'TENDANGAN API'][pk]) } }) }
            if (tl <= 0 && !gold) { if (sc[0] !== sc[1]) fin(); else { gold = true; sb(); flash('GOLDEN GOAL! \u26a1') } }
          }
          else if (ph === 'goal') { gt -= dt; if (gt > .6) burst(B.x + (Math.random() - .5) * 8, 5, B.z + (Math.random() - .5) * 5, cc[(Math.random() * 6) | 0], 1, 2); if (gt <= 0) { if (sc[0] >= tgtG || sc[1] >= tgtG || gold) fin(); else reset() } }
          P.forEach((p, i) => { const sp = Math.hypot(p.vx, p.vz); p.g.position.set(p.x, 0, p.z); if (sp > .8) p.g.rotation.y = Math.atan2(p.vx, p.vz); p.m.scale.set(1 + sp * .012, 1 - sp * .018, 1 + sp * .012); p.rg.scale.setScalar(.4 + .6 * (1 - Math.max(0, p.cd) / 1.2)); p.g.scale.setScalar(p.rad || 1); p.m.material.emissive.set(buff[i] > 0 ? [0x1864ab, 0xa84300, 0x8a1c1c][bk[i]] : 0x000000); p.rg.material.color.set(p.cd <= 0 ? 0xffd43b : 0xffffff) });
          pt.forEach(q => { if (q.l > 0) { q.l -= dt; q.v.y -= 12 * dt; q.m.position.addScaledVector(q.v, dt); if (q.l <= 0) q.m.visible = false } });
          cheer = Math.max(0, cheer - dt * .5); crowd.forEach((c, i) => { c.position.y = c.userData.y + Math.abs(Math.sin(now * 4 + i)) * (.06 + cheer * .5) });
          zoom += ((ph === 'goal' ? 1 : 0) - zoom) * Math.min(1, dt * 3); const cx = B.x * (.25 + .4 * zoom); if (shake > 0) shake = Math.max(0, shake - dt * 2);
          C.position.set(cx + (Math.random() - .5) * shake, 12 - 4 * zoom + (Math.random() - .5) * shake, 8.5 - 2.5 * zoom); C.lookAt(cx, 0, 0)
        }
      }
    }
    /* GAME 5 & 6: Dorong Kotak + Lompat Tebing (co-op) */
    function cb(px, pz, r, bx, bz, hs) { const cx = cl(px, bx - hs, bx + hs), cz = cl(pz, bz - hs, bz + hs), dx = px - cx, dz = pz - cz, d = Math.hypot(dx, dz); if (d >= r) return null; if (d > 1e-4) return { nx: dx / d, nz: dz / d, pen: r - d }; const ox = hs - Math.abs(px - bx), oz = hs - Math.abs(pz - bz); return ox < oz ? { nx: Math.sign(px - bx) || 1, nz: 0, pen: ox + r } : { nx: 0, nz: Math.sign(pz - bz) || 1, pen: oz + r } }
    const fmt = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
    function mkFX(n) {
      const pt = []; for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(.1, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffffff })); m.visible = false; S.add(m); pt.push({ m, v: new THREE.Vector3(), l: 0 }) }
      return {
        burst(x, y, z, col, k, sp) { pop(); let c = 0; for (const q of pt) { if (q.l <= 0 && c < k) { c++; q.m.visible = true; q.m.material.color.set(col); q.m.position.set(x, y, z); q.v.set((Math.random() - .5) * sp, Math.random() * sp * .7 + 1, (Math.random() - .5) * sp); q.l = .7 } } },
        upd(dt) { pt.forEach(q => { if (q.l > 0) { q.l -= dt; q.v.y -= 12 * dt; q.m.position.addScaledVector(q.v, dt); if (q.l <= 0) q.m.visible = false } }) }
      }
    }
    function sh(x, y, z, ext) { dl.castShadow = true; dl.position.set(x, y, z); dl.target.position.set(0, 0, 0); S.add(dl.target); const c = dl.shadow.camera; c.left = -ext; c.right = ext; c.top = ext; c.bottom = -ext; c.near = 1; c.far = 70; c.updateProjectionMatrix(); dl.shadow.bias = -.0006 }
    function cast(o, r) { o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = !!r } }); return o }
    const CL = [
      { par: 60, m: ['#############', '#...........#', '#.1.......l.#', '#...........#', '#....H......#', '#...........#', '#.2.L.....h.#', '#...........#', '#############'] },
      { par: 90, m: ['#############', '#.1.....#...#', '#..H....#.h.#', '#...........#', '#...L.....l.#', '#...........#', '#..H....#.h.#', '#.2.....#...#', '#############'] },
      { par: 130, m: ['#############', '#.1.....#...#', '#...H...#.h.#', '#.......D...#', '#.L.p...D...#', '#.......D...#', '#...H...#.h.#', '#.2.....#...#', '#############'] },
      { par: 120, m: ['#############', '#.1..#....l.#', '#..L.#..D...#', '#.......D...#', '#..H.p..#...#', '#.......#...#', '#.2..L..#.h.#', '#.......#.l.#', '#############'] },
      { par: 150, m: ['#############', '#.1...#...h.#', '#..H..D.....#', '#.....#..L..#', '#..p..#.....#', '#..L..#..H..#', '#.....D.....#', '#.2...#...h.#', '#############'] },
      { par: 180, m: ['###############', '#.1...#...#..h#', '#..H..D...#...#', '#.....#..L..l.#', '#..p..#...#...#', '#..L..#...D...#', '#.....#..H..h.#', '#.2...#...#..l#', '###############'] }];
    let CRSTAT = { stars: 0, time: 0 };
    function crates(v = 0, lv = 0) {
      clear(); pinkAccent(); lv = cl(lv, 0, CL.length - 1); const L = CL[lv], rows = L.m, Wd = rows[0].length, Hd = rows.length;
      const VN = [
        { bg: 0x141a26, og: 0x232a36, fl: '#4a5461', br: '#9c4a2a', br2: '#b05a36', li: 0xffe0a8 },
        { bg: 0x1c1812, og: 0x2d2418, fl: '#7d6b52', br: '#8c7656', br2: '#a38b67', li: 0xffb86b },
        { bg: 0x070a18, og: 0x0f172a, fl: '#1e293b', br: '#334155', br2: '#475569', li: 0x38e1ff },
        { bg: 0x162a3d, og: 0x243b53, fl: '#bfe3ff', br: '#0B4FA8', br2: '#0B4FA8', li: 0xe7f5ff }
      ][v % 4];
      C.position.set(0, 13 + (Wd > 13 ? 1.2 : 0), 8.5 + (Wd > 13 ? 1 : 0)); C.lookAt(0, 0, .3); S.background.set(VN.bg); DASH[0] = DASH[1] = 0; if (lv === 0) CRSTAT = { stars: 0, time: 0 };
      sh(-5, 14, 6, 12);
      const mat = o => new THREE.MeshStandardMaterial(o), X = tx => tx - Wd / 2 + .5, Z = tz => tz - Hd / 2 + .5, fx = mkFX(40);
      const rep = (t, x, y) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(x, y); return t };
      const noise = (g, w, h, n) => { for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.1)'; g.fillRect(Math.random() * w, Math.random() * h, 3, 3) } };
      const rivets = (g, w, h, c) => { g.fillStyle = c;[[12, 12], [w - 12, 12], [12, h - 12], [w - 12, h - 12]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill() }) };
      const ft = rep(mkTex(128, 128, (g, w, h) => { g.fillStyle = VN.fl; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16)for (let x = 0; x < w; x += 16) { g.strokeStyle = 'rgba(255,255,255,.07)'; g.beginPath(); g.moveTo(x + 3, y + 13); g.lineTo(x + 13, y + 3); g.stroke(); g.strokeStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.moveTo(x + 3, y + 3); g.lineTo(x + 13, y + 13); g.stroke() } noise(g, w, h, 160); g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.1)'; g.strokeRect(3, 3, w - 6, h - 6); rivets(g, w, h, '#2f353f') }), Wd, Hd);
      const bt = mkTex(128, 128, (g, w, h) => { g.fillStyle = '#2b2424'; g.fillRect(0, 0, w, h); for (let r = 0; r < 8; r++)for (let c = 0; c < 5; c++) { const x = c * 32 + (r % 2) * 16 - 16, y = r * 16; g.fillStyle = (r + c) % 2 ? VN.br : VN.br2; g.fillRect(x + 1, y + 1, 30, 14); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x + 1, y + 1, 30, 3) } noise(g, w, h, 200) });
      const hz = mkTex(64, 16, (g, w, h) => { g.fillStyle = '#fcc419'; g.fillRect(0, 0, w, h); g.fillStyle = '#1c1f24'; for (let i = -2; i < 8; i++) { g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16 + 8, 0); g.lineTo(i * 16 + 24, h); g.lineTo(i * 16 + 16, h); g.fill() } });
      const wood = top => mkTex(128, 128, (g, w, h) => { g.fillStyle = '#b9792f'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#c98a3d' : '#b9792f'; g.fillRect(0, i * 25.6, w, 25.6); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, i * 25.6, w, 2); for (let k = 0; k < 12; k++) { g.fillStyle = 'rgba(90,50,10,.25)'; g.fillRect(Math.random() * w, i * 25.6 + Math.random() * 22, 10 + Math.random() * 20, 1.5) } } g.strokeStyle = '#6b3f12'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10); if (!top) { g.lineWidth = 8; g.beginPath(); g.moveTo(10, 10); g.lineTo(w - 10, h - 10); g.stroke(); g.fillStyle = 'rgba(255,255,255,.55)'; g.font = 'bold 14px sans-serif'; g.textAlign = 'center'; g.fillText('FRAGILE', w / 2, h - 20) } rivets(g, w, h, '#d9d9d9') });
      const steel = top => mkTex(128, 128, (g, w, h) => { g.fillStyle = '#5f6b7a'; g.fillRect(0, 0, w, h); for (let i = 0; i < w; i += 2) { g.fillStyle = i % 4 ? 'rgba(255,255,255,.04)' : 'rgba(0,0,0,.07)'; g.fillRect(i, 0, 1, h) } g.lineWidth = 12; g.strokeStyle = '#fcc419'; g.strokeRect(6, 6, w - 12, h - 12); g.setLineDash([16, 16]); g.strokeStyle = '#1c1f24'; g.strokeRect(6, 6, w - 12, h - 12); g.setLineDash([]); g.fillStyle = '#2b3038'; g.fillRect(28, 28, w - 56, h - 56); g.fillStyle = '#fff'; g.font = 'bold 40px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('\u00d72', w / 2, h / 2 - 4); g.font = 'bold 13px sans-serif'; g.fillStyle = '#fcc419'; g.fillText(top ? 'DUA ORANG' : 'BERAT', w / 2, h / 2 + 26); rivets(g, w, h, '#cfd4da') });
      const padT = (col, lab) => mkTex(128, 128, (g, w, h) => { g.fillStyle = col + '33'; g.fillRect(0, 0, w, h); g.strokeStyle = col; g.lineWidth = 7;[[8, 8, 1, 1], [w - 8, 8, -1, 1], [8, h - 8, 1, -1], [w - 8, h - 8, -1, -1]].forEach(([x, y, sx, sy]) => { g.beginPath(); g.moveTo(x, y + sy * 34); g.lineTo(x, y); g.lineTo(x + sx * 34, y); g.stroke() }); g.fillStyle = col; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.globalAlpha = .7; g.fillText(lab, w / 2, h / 2); g.globalAlpha = 1 });
      const okT = mkTex(128, 128, (g, w, h) => { g.fillStyle = '#37b24d55'; g.fillRect(0, 0, w, h); g.strokeStyle = '#51cf66'; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12); g.lineWidth = 12; g.beginPath(); g.moveTo(32, 66); g.lineTo(54, 90); g.lineTo(98, 38); g.stroke() });
      const tH = padT('#ff922b', '\u00d72'), tL = padT('#22b8cf', '\u00d71');
      const shT = rep(mkTex(64, 64, (g, w, h) => { g.fillStyle = 'rgba(60,170,255,.4)'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(190,235,255,.85)'; g.lineWidth = 2; for (let y = 0; y < h; y += 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke() } }), 1, 1);
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(Wd, Hd), mat({ map: ft, roughness: v === 3 ? .15 : .7 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; S.add(fl);
      const og = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), mat({ color: VN.og })); og.rotation.x = -Math.PI / 2; og.position.y = -.02; og.receiveShadow = true; S.add(og);
      const strip = (w, h, x, z, rx, ry) => { const t = hz.clone(); t.needsUpdate = true; rep(t, rx, ry); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t })); m.rotation.x = -Math.PI / 2; m.position.set(x, .012, z); S.add(m) };
      const ex = Wd / 2 - 1, ez = Hd / 2 - 1; strip(Wd - 2, .2, 0, -ez + .1, (Wd - 2) * 3, 1); strip(Wd - 2, .2, 0, ez - .1, (Wd - 2) * 3, 1); strip(.2, Hd - 2, -ex + .1, 0, 1, (Hd - 2) * 3); strip(.2, Hd - 2, ex - .1, 0, 1, (Hd - 2) * 3);
      const li = new THREE.PointLight(VN.li, .65, 26); li.position.set(-3.5, 6, 0); S.add(li); const li2 = li.clone(); li2.position.set(3.5, 6, 0); S.add(li2);
      const wm = [mat({ map: bt }), mat({ map: bt }), mat({ color: 0x59606b, metalness: .4, roughness: .5 }), mat({ color: 0x222222 }), mat({ map: bt }), mat({ map: bt })];
      const mk6 = (s, t) => [mat({ map: s }), mat({ map: s }), mat({ map: t }), mat({ map: t }), mat({ map: s }), mat({ map: s })];
      const wS = wood(false), wT = wood(true), sS = steel(false), sT = steel(true);
      const wr = [], boxes = [], pads = [], plates = [], doors = [], st = [];
      rows.forEach((r, tz) => [...r].forEach((c, tx) => {
        const x = X(tx), z = Z(tz);
        if (c === '#') { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1.3, 1), wm); m.position.set(x, .65, z); cast(m, true); S.add(m); wr.push({ x, z }) }
        else if (c === 'D') { const t = shT.clone(); t.needsUpdate = true; rep(t, 1, 1); const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1.3, 1), mat({ map: t, transparent: true, opacity: .85, emissive: 0x1864ab, emissiveIntensity: .6 })); m.position.set(x, .65, z); S.add(m); const w = { x, z, door: m, open: false }; wr.push(w); doors.push(w) }
        else if (c === 'H' || c === 'L') {
          const hv = c === 'H', hs = hv ? .85 : .45, h = hv ? 1.5 : .9, mats = hv ? mk6(sS, sT) : mk6(wS, wT), m = new THREE.Mesh(new THREE.BoxGeometry(hs * 2, h, hs * 2), mats); m.position.set(x, h / 2, z); cast(m, true); S.add(m); const q = { x, z, hs, hv, m, h, mats, n: 0, touch: false, dots: [] };
          if (hv) { [-.25, .25].forEach(dx => { const d = new THREE.Mesh(new THREE.SphereGeometry(.12, 10, 8), new THREE.MeshBasicMaterial({ color: 0x868e96 })); d.position.set(dx, h / 2 + .4, 0); m.add(d); q.dots.push(d) }) } boxes.push(q)
        }
        else if (c === 'h' || c === 'l') {
          const hv = c === 'h', s = hv ? 2 : 1.2, m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ map: hv ? tH : tL, transparent: true })); m.rotation.x = -Math.PI / 2; m.position.set(x, .025, z); S.add(m);
          const ring = new THREE.Mesh(new THREE.RingGeometry(s * .62, s * .68, 32), new THREE.MeshBasicMaterial({ color: hv ? 0xff922b : 0x22b8cf, transparent: true, opacity: .7 })); ring.rotation.x = -Math.PI / 2; ring.position.set(x, .03, z); S.add(ring);
          const beam = new THREE.Mesh(new THREE.CylinderGeometry(s * .45, s * .45, 3, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0x69db7c, transparent: true, opacity: .22, side: THREE.DoubleSide })); beam.position.set(x, 1.5, z); beam.visible = false; S.add(beam);
          pads.push({ x, z, hv, m, ring, beam, ok: false })
        }
        else if (c === 'p') { const m = new THREE.Mesh(new THREE.CylinderGeometry(.5, .55, .08, 24), mat({ color: 0xfcc419, emissive: 0x664d00 })); m.position.set(x, .04, z); m.receiveShadow = true; S.add(m); plates.push({ x, z, m }) }
        else if (c === '1' || c === '2') st[+c - 1] = { x, z }
      }));
      const bandT = mkTex(64, 64, (g, w, h) => { g.fillStyle = '#b03a2e'; g.fillRect(0, 0, w, h); g.fillStyle = '#7b241c'; g.fillRect(0, 14, w, 6); g.fillRect(0, 44, w, 6); noise(g, w, h, 60) });
      const barrel = (x, z) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.34, .34, .9, 14), mat({ map: bandT, metalness: .3, roughness: .5 })); m.position.set(x, .45, z); cast(m, true); S.add(m) };
      [[-1.3, -2], [-1.3, -.8], [-2.2, -1.4], [1.4, 1.5], [1.4, 2.6], [2.3, 2]].forEach(([a, b]) => barrel(a > 0 ? Wd / 2 + a : -Wd / 2 + a, b));
      [[-Wd / 2 - 1.6, 2.6], [Wd / 2 + 1.6, -2.5]].forEach(([x, z]) => { [0, 1].forEach(k => { const m = new THREE.Mesh(new THREE.BoxGeometry(.9, .9, .9), mk6(wS, wT)); m.position.set(x + k * .1, .45 + k * .9, z); m.rotation.y = k * .4; cast(m, true); S.add(m) }) });
      const motes = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: VN.li, size: .07, transparent: true, opacity: .6 })); const mp = new Float32Array(180); for (let i = 0; i < 60; i++) { mp[i * 3] = (Math.random() - .5) * Wd; mp[i * 3 + 1] = .3 + Math.random() * 4; mp[i * 3 + 2] = (Math.random() - .5) * Hd } motes.geometry.setAttribute('position', new THREE.BufferAttribute(mp, 3)); S.add(motes);
      const P = [hero(0xe03131, '#e03131', 'MERAH'), hero(0x1c7ed6, '#1c7ed6', 'BIRU')].map((g, i) => ({ g: cast(g), x: st[i].x, z: st[i].z, vx: 0, vz: 0, ix: 0, iz: 0, ps: 0, step: 0 }));
      let t = 0, done = false, fin = 0, hold = 0, lastHint = -9, lastStuck = -9, lastN = -1, lastSec = -1, over = false;
      const sb = n => { $('hud').innerHTML = `<div class='sb'><div><small>LEVEL</small><b>${lv + 1}/${CL.length}</b></div><div><small>KOTAK</small><b>${n}/${pads.length}</b></div><div><small>WAKTU</small><b>${fmt(t)}</b></div></div><div class='who'>Par ${fmt(L.par)} \u00b7 Kotak \u00d72 harus didorong berdua</div>` };
      const blocked = (q, x, z) => wr.some(w => !w.open && Math.abs(x - w.x) < q.hs + .5 && Math.abs(z - w.z) < q.hs + .5) || boxes.some(o => o !== q && Math.abs(x - o.x) < q.hs + o.hs && Math.abs(z - o.z) < q.hs + o.hs);
      const wallPass = () => P.forEach(p => wr.forEach(w => { if (w.open) return; const c = cb(p.x, p.z, .45, w.x, w.z, .5); if (c) { p.x += c.nx * c.pen; p.z += c.nz * c.pen } }));
      sb(0); if (lv === 0) setTimeout(() => flash('Dorong kotak ke pad yang sesuai!'), 300);
      return {
        reset: () => { G = crates(v, lv) }, u(dt) {
          if (over) return; const now = performance.now() / 1000;
          if (!done) t += dt;
          P.forEach((p, i) => { const vv = inp(i); p.ix = vv.x; p.iz = vv.y; p.vx += (vv.x * 5.6 - p.vx) * Math.min(1, dt * 14); p.vz += (vv.y * 5.6 - p.vz) * Math.min(1, dt * 14); p.x += p.vx * dt; p.z += p.vz * dt; p.step -= dt; if (Math.hypot(p.vx, p.vz) > 3 && p.step <= 0) { p.step = .16; fx.burst(p.x, .08, p.z, 0x9aa3ad, 1, 1.2) } });
          const a = P[0], b = P[1], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .01;
          if (d < .9) { const k = (.9 - d) / 2; a.x -= dx / d * k; a.z -= dz / d * k; b.x += dx / d * k; b.z += dz / d * k }
          wallPass();
          boxes.forEach(q => {
            const cs = []; P.forEach(p => { const c = cb(p.x, p.z, .45, q.x, q.z, q.hs); if (c) cs.push({ p, c, k: Math.max(0, -(p.ix * c.nx + p.iz * c.nz)) }) }); q.touch = cs.length > 0; q.n = 0; if (!cs.length) return;
            if (!q.hv) { cs.forEach(({ p, c, k }) => { if (k > .25) { const nx = q.x - c.nx * c.pen, nz = q.z - c.nz * c.pen; if (!blocked(q, nx, nz)) { q.x = nx; q.z = nz; q.n = 1; p.ps = .2; return } } p.x += c.nx * c.pen; p.z += c.nz * c.pen }) }
            else {
              const pu = cs.filter(o => o.k > .25); q.n = pu.length; let sx = 0, sz = 0; pu.forEach(({ c, k }) => { sx -= c.nx * k; sz -= c.nz * k }); const sl = Math.hypot(sx, sz);
              const back = f => cs.forEach(({ p, c }) => { p.x += c.nx * c.pen * f; p.z += c.nz * c.pen * f });
              if (pu.length === 2 && sl > .9) {
                const pen = Math.min(pu[0].c.pen, pu[1].c.pen), mx = q.x + sx / sl * pen * .6, mz = q.z + sz / sl * pen * .6;
                if (blocked(q, mx, mz)) back(1); else { q.x = mx; q.z = mz; back(.4); P.forEach(p => p.ps = .2); if (Math.random() < .3) fx.burst(q.x, .1, q.z, 0xcfcfcf, 1, 2) }
              }
              else { back(1); if (cs.length === 1 && now - lastHint > 4) { lastHint = now; flash('Kotak berat! Dorong berdua \ud83d\udcaa') } }
            }
          });
          wallPass();
          boxes.forEach(q => { if (pads.some(p => Math.hypot(p.x - q.x, p.z - q.z) < .8)) return; const ox = blocked(q, q.x + .08, q.z) || blocked(q, q.x - .08, q.z), oz = blocked(q, q.x, q.z + .08) || blocked(q, q.x, q.z - .08); if (ox && oz && now - lastStuck > 8) { lastStuck = now; flash('Kotak macet di pojok? Tekan \u21bb') } });
          const pOn = plates.some(pl => boxes.some(q => Math.hypot(q.x - pl.x, q.z - pl.z) < .6) || P.some(p => Math.hypot(p.x - pl.x, p.z - pl.z) < .6));
          plates.forEach(pl => { pl.m.material.color.set(pOn ? 0x69db7c : 0xfcc419); pl.m.material.emissive.set(pOn ? 0x1b5e20 : 0x664d00) });
          doors.forEach(w => { w.open = pOn; w.door.position.y += ((pOn ? -.95 : .65) - w.door.position.y) * Math.min(1, dt * 8); w.door.material.opacity = pOn ? .3 : .85; w.door.material.map.offset.y -= dt * .5 });
          pads.forEach((p, i) => {
            const q = boxes.find(b => b.hv === p.hv && Math.hypot(b.x - p.x, b.z - p.z) < (p.hv ? .85 : .65)), ok = !!q; if (q && !q.touch) { q.x += (p.x - q.x) * Math.min(1, dt * 5); q.z += (p.z - q.z) * Math.min(1, dt * 5) }
            if (ok !== p.ok) { p.ok = ok; p.m.material.map = ok ? okT : p.hv ? tH : tL; p.m.material.needsUpdate = true; p.beam.visible = ok; if (ok) { fx.burst(p.x, .5, p.z, 0x69db7c, 10, 6); beep(740, .12) } }
            p.ring.scale.setScalar(1 + .06 * Math.sin(now * 3 + i)); p.ring.material.opacity = ok ? .2 : .5 + .4 * Math.sin(now * 3 + i)
          });
          const n = pads.filter(p => p.ok).length;
          if (n !== lastN || Math.floor(t) !== lastSec) { lastN = n; lastSec = Math.floor(t); sb(n) }
          if (!done) { if (n === pads.length && pads.length > 0) { hold += dt; if (hold > .5) { done = true; const s = t <= L.par * .6 ? 3 : t <= L.par ? 2 : 1; CRSTAT.stars += s; CRSTAT.time += t; fin = 2.8; flash('Level selesai! ' + '\u2b50'.repeat(s));[0xffd43b, 0xff6b6b, 0x4dabf7, 0x69db7c].forEach(c => fx.burst(0, 2, 0, c, 10, 10)); beep(660, .15); setTimeout(() => beep(880, .2), 150) } } else hold = 0 }
          else { fin -= dt; if (fin <= 0) { over = true; if (lv + 1 < CL.length) { G = crates(v, lv + 1) } else end('Gudang beres!', 'Kerja sama kalian mantap! Semua kotak sudah di tempatnya.', crates, '\ud83d\udce6', [['LEVEL', CL.length], ['BINTANG', CRSTAT.stars + '/' + CL.length * 3], ['WAKTU', fmt(CRSTAT.time)]], false, ['#f59f00', '#e8590c']); return } }
          boxes.forEach(q => { q.m.position.set(q.x, q.h / 2, q.z); if (q.hv) { q.dots.forEach((dd, i) => dd.material.color.set(i < q.n ? 0x69db7c : 0x868e96)); q.mats.forEach(m => m.emissive.set(q.n === 2 ? 0x4d3300 : q.n === 1 ? 0x201500 : 0x000000)) } });
          P.forEach(p => { const sp = Math.hypot(p.vx, p.vz); p.ps -= dt; p.g.position.set(p.x, Math.abs(Math.sin(now * 14)) * Math.min(.1, sp * .02), p.z); if (sp > .6) p.g.rotation.y = Math.atan2(p.vx, p.vz); const bs = p.ps > 0 ? [1.1, .9, 1.1] : [1, 1, 1]; p.g.userData.body.scale.set(bs[0], bs[1], bs[2]) });
          const pa = motes.geometry.attributes.position; for (let i = 0; i < 60; i++) { pa.array[i * 3 + 1] += dt * .15; pa.array[i * 3] += Math.sin(now + i) * dt * .1; if (pa.array[i * 3 + 1] > 4.3) pa.array[i * 3 + 1] = .3 } pa.needsUpdate = true;
          fx.upd(dt)
        }
      }
    }
    function cliff(v = 0, lv = 0) {
      clear(); pinkAccent(); C.position.set(0, 2, 15); C.lookAt(0, 1, 0); DASH[0] = DASH[1] = 0;
      const VN = [
        { s0: '#2f7be0', s1: '#9fd4ff', s2: '#fff0c8', fog: 0xcfe9ff, rk: '#8a6b4f', gr: '#5fb04a', gr2: '#74c85d', lv: '#c2300f', lc: 0xff6a00, far: '#8fa8d0', near: '#4f9a63' },
        { s0: '#3a0f2e', s1: '#b83227', s2: '#ff922b', fog: 0x6e2820, rk: '#3f3738', gr: '#5c3c2e', gr2: '#7a4b38', lv: '#e03131', lc: 0xff922b, far: '#522b3a', near: '#3d2326' },
        { s0: '#193c6e', s1: '#8ecae6', s2: '#e7f5ff', fog: 0xd0ebff, rk: '#6c8ea8', gr: '#eef7ff', gr2: '#ffffff', lv: '#0c8599', lc: 0x38bdf8, far: '#b8d4f0', near: '#7aa8cc' },
        { s0: '#070b1e', s1: '#1a224d', s2: '#3b2e6e', fog: 0x141b3d, rk: '#3a4259', gr: '#20c997', gr2: '#38d9a9', lv: '#5f3dc4', lc: 0x9775fa, far: '#1f2a4d', near: '#15203b' }
      ][v % 4];
      S.background = mkTex(16, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, VN.s0); q.addColorStop(.55, VN.s1); q.addColorStop(1, VN.s2); g.fillStyle = q; g.fillRect(0, 0, w, h) });
      S.fog = new THREE.Fog(VN.fog, 40, 105); sh(-8, 20, 12, 24);
      const mat = o => new THREE.MeshStandardMaterial(o), fx = mkFX(50), L = 5.2;
      const rep = (t, x, y) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(x, y); return t }, cln = (t, x, y) => { const c = t.clone(); c.needsUpdate = true; return rep(c, x, y) };
      const layer = (col, snow, trees, k, z, hh, sc) => {
        const t = rep(mkTex(512, 128, (g, wd, h) => {
          const pf = x => h * (.28 + .3 * Math.abs(Math.sin(x * sc)) + .1 * Math.sin(x * sc * 3)); const q = g.createLinearGradient(0, 0, 0, h); if (snow) { q.addColorStop(0, '#ffffff'); q.addColorStop(.3, '#e6eefb'); q.addColorStop(.42, col); q.addColorStop(1, col) } else { q.addColorStop(0, col); q.addColorStop(1, col) }
          g.fillStyle = q; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= wd; x += 4)g.lineTo(x, pf(x)); g.lineTo(wd, h); g.fill();
          if (trees) { g.fillStyle = v === 2 ? '#4a7c9e' : '#2f6b3f'; for (let x = 4; x < wd; x += 11) { const y = pf(x) + 3, s = 9 + Math.random() * 10; g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s * .4, y); g.lineTo(x - s * .4, y); g.fill() } }
        }), 3, 1),
          m = new THREE.Mesh(new THREE.PlaneGeometry(240, hh), new THREE.MeshBasicMaterial({ map: t, transparent: true })); m.position.z = z; S.add(m); return { t, m, k }
      };
      const far = layer(VN.far, 1, 0, .00075, -60, 50, .02454), near = layer(VN.near, 0, 1, .00275, -35, 34, .0368);
      const glowT = (a, b) => mkTex(128, 128, g => { const q = g.createRadialGradient(64, 64, 4, 64, 64, 64); q.addColorStop(0, a); q.addColorStop(.35, b); q.addColorStop(1, 'rgba(255,230,140,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128) });
      const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT(v === 3 ? 'rgba(230,240,255,1)' : 'rgba(255,250,200,1)', v === 3 ? 'rgba(160,190,255,.5)' : 'rgba(255,230,140,.6)'), transparent: true, fog: false })); sun.scale.set(26, 26, 1); S.add(sun);
      const cT = mkTex(128, 64, g => { g.fillStyle = 'rgba(255,255,255,.95)';[[40, 38, 22], [64, 30, 26], [90, 38, 22], [64, 42, 24]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill() }); g.fillStyle = 'rgba(190,210,235,.45)'; g.fillRect(14, 50, 100, 12) });
      const clouds = []; for (let i = 0; i < 7; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cT, transparent: true, opacity: v === 3 ? .35 : .9 })); const sc = 8 + Math.random() * 8; s.scale.set(sc, sc / 2, 1); s.position.set(-40 + i * 13, 8 + Math.random() * 9, -25 - Math.random() * 10); S.add(s); clouds.push(s) }
      const bT = mkTex(32, 16, g => { g.strokeStyle = '#2b2b2b'; g.lineWidth = 2; g.beginPath(); g.moveTo(2, 12); g.quadraticCurveTo(10, 0, 16, 10); g.quadraticCurveTo(22, 0, 30, 12); g.stroke() });
      const birds = []; for (let i = 0; i < 4; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: bT, transparent: true })); s.scale.set(1.6, .8, 1); s.position.set(-30 + i * 18, 11 + i * 1.5, -18); S.add(s); birds.push(s) }
      const rk = mkTex(128, 128, (g, w, h) => { g.fillStyle = VN.rk; g.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? 'rgba(0,0,0,.1)' : 'rgba(255,255,255,.06)'; g.fillRect(0, i * 16, w, 16); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, i * 16, w, 2) } for (let i = 0; i < 220; i++) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(Math.random() * w, Math.random() * h, 4, 2) } });
      const gr = mkTex(64, 32, (g, w, h) => { g.fillStyle = VN.gr; g.fillRect(0, 0, w, h); for (let i = 0; i < 140; i++) { g.fillStyle = i % 2 ? VN.gr2 : VN.gr; g.fillRect(Math.random() * w, Math.random() * h, 2, 5) } });
      const wd = mkTex(64, 32, (g, w, h) => { for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#b5812f' : '#c99246'; g.fillRect(i * 16, 0, 16, h); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(i * 16, 0, 2, h) } });
      const PLT = [[-6, 6, 0], [8, 13, .5], [15, 19, 1.5], [21.5, 24, 1], [27, 33, 2.5], [34, 37, 1.5], [40, 44, 3], [46, 49, 2], [51, 56, 3.5], [58, 61, 2.5], [63, 70, 4], [72, 80, 3]];
      if (lv >= 2) PLT.push([82, 88, 4.5], [90, 98, 3.5]);
      if (lv >= 4) PLT.push([100, 106, 5], [108, 116, 4]);
      const XF = PLT[PLT.length - 1][1] - 3;
      const SPK = [[10.5, 11.8, .5], [30.5, 31.8, 2.5], [66, 67.5, 4]];
      if (lv >= 1) SPK.push([53, 54.2, 3.5]);
      if (lv >= 3) SPK.push([74.5, 75.8, 3], [93, 94.2, 3.5]);
      const inSpk = x => SPK.some(s => x > s[0] - .6 && x < s[1] + .6);
      PLT.forEach(([x0, x1, top]) => {
        const w = x1 - x0, hu = 5, hl = top + 16 - hu, cx = (x0 + x1) / 2;
        const up = new THREE.Mesh(new THREE.BoxGeometry(w, hu, 3), mat({ map: cln(rk, w / 4, hu / 4) })); up.position.set(cx, top - hu / 2, 0); cast(up, true); S.add(up);
        const lo = new THREE.Mesh(new THREE.BoxGeometry(w, hl, 3), mat({ map: cln(rk, w / 4, hl / 4), color: 0x8a7a7a })); lo.position.set(cx, top - hu - hl / 2, 0); lo.receiveShadow = true; S.add(lo);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(w + .3, .45, 3.2), mat({ map: cln(gr, w / 2, 1) })); cap.position.set(cx, top - .22, 0); cast(cap, true); S.add(cap);
        const lip = new THREE.Mesh(new THREE.BoxGeometry(w + .35, .28, .5), mat({ map: cln(gr, w / 2, 1), color: 0xd8f5a2 })); lip.position.set(cx, top - .5, 1.55); S.add(lip);
        for (let i = 0; i < Math.max(2, Math.round(w / 2)); i++) {
          const x = x0 + .6 + Math.random() * (w - 1.2); if (inSpk(x)) continue; const k = Math.random();
          if (k < .35) { const r = new THREE.Mesh(new THREE.DodecahedronGeometry(.18 + Math.random() * .16, 0), mat({ color: 0x9a9fa5, flatShading: true })); r.position.set(x, top + .1, (Math.random() - .5) * 2); cast(r); S.add(r) }
          else if (k < .7) { const f = new THREE.Mesh(new THREE.SphereGeometry(.08, 6, 5), mat({ color: [0xff6b6b, 0xffd43b, 0xf783ac, 0xffffff][i % 4] })); f.position.set(x, top + .12, (Math.random() - .5) * 2.2); S.add(f) }
          else { const b = new THREE.Mesh(new THREE.SphereGeometry(.3, 8, 6), mat({ color: v === 2 ? 0x74c0fc : 0x3f8f3a, flatShading: true })); b.position.set(x, top + .15, -.9 + Math.random() * .4); b.scale.y = .7; cast(b); S.add(b) }
        }
      });
      const tree = (x, y) => { const tr = new THREE.Mesh(new THREE.CylinderGeometry(.15, .22, 1.2, 6), mat({ color: 0x7b4f2a })); tr.position.set(x, y + .6, -1.1); cast(tr); S.add(tr);[[1.05, 1.8, 1.5], [.8, 1.6, 2.5], [.55, 1.4, 3.4]].forEach(([r, h, yy], i) => { const lf = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), mat({ color: v === 2 ? [0x38bdf8, 0x7dd3fc, 0xe0f2fe][i] : [0x2b8a3e, 0x2f9e44, 0x40c057][i], flatShading: true })); lf.position.set(x, y + yy, -1.1); cast(lf); S.add(lf) }) };
      [[-4, 0], [17, 1.5], [29, 2.5], [53, 3.5], [66.5, 4], [75, 3]].forEach(([x, y]) => tree(x, y));
      SPK.forEach(([x0, x1, top]) => { for (let x = x0 + .15; x < x1; x += .35) { const c = new THREE.Mesh(new THREE.ConeGeometry(.17, .55, 6), mat({ color: 0xced4da, metalness: .6, roughness: .3 })); c.position.set(x, top + .27, 0); cast(c); S.add(c) } });
      const crRaw = [[37.2, 39.8, 2.2], [49.4, 50.6, 2.9]]; if (lv >= 2) crRaw.push([80.2, 81.8, 3.6]); if (lv >= 4) crRaw.push([98.2, 99.8, 4.1]);
      const CR = crRaw.map(([x0, x1, y]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, .4, 2.6), mat({ map: cln(wd, (x1 - x0) / 1.5, 1) })); cast(m, true); S.add(m); return { x0, x1, y, y0: y, m, t: -1, fall: false, vy: 0, gone: false, rt: 0 } });
      const gT = glowT('rgba(255,230,90,.9)', 'rgba(255,200,40,.35)');
      const gemRaw = [[10.5, 2], [17, 3.2], [22.7, 2.8], [30, 4.5], [35.5, 3.2], [42, 5], [47.5, 4], [53.5, 5.5], [59.5, 4.5], [66, 6]];
      if (lv >= 2) gemRaw.push([85, 6], [94, 5]); if (lv >= 4) gemRaw.push([103, 6.5], [112, 5.5]);
      const GEM = gemRaw.map(([x, y]) => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(.35, 0), mat({ color: 0xffd43b, emissive: 0xb38600, metalness: .3, flatShading: true })); m.position.set(x, y, 0); S.add(m); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: gT, transparent: true, blending: THREE.AdditiveBlending })); s.scale.set(1.7, 1.7, 1); s.position.set(x, y, -.2); S.add(s); return { x, y, m, s, got: false } });
      const board = (txt, col) => { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'); g.fillStyle = col; g.fillRect(0, 0, 256, 64); g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeRect(4, 4, 248, 56); g.fillStyle = '#fff'; g.font = 'bold 30px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 128, 34); return new THREE.CanvasTexture(c) };
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .6), new THREE.MeshBasicMaterial({ map: board('MULAI \u2192', '#a8672a') })); sign.position.set(-3.2, 1.9, -.8); S.add(sign);
      const sp0 = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 1.9, 6), mat({ color: 0x7b4f2a })); sp0.position.set(-3.2, .95, -.85); cast(sp0); S.add(sp0);
      const finY = PLT[PLT.length - 1][2];
      [-1.9, 1.9].forEach(dx => { const p = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, 4.4, 8), mat({ color: 0xf1f3f5 })); p.position.set(XF + dx, finY + 2.2, 0); cast(p); S.add(p) });
      const ban = new THREE.Mesh(new THREE.PlaneGeometry(3.8, .95), new THREE.MeshBasicMaterial({ map: board('FINISH', '#c92a2a'), side: THREE.DoubleSide })); ban.position.set(XF, finY + 4.1, 0); S.add(ban);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.4, .9), new THREE.MeshBasicMaterial({ color: 0xffd43b, side: THREE.DoubleSide })); flag.position.set(XF + .7, finY + 2.9, -.2); S.add(flag);
      const lvT = rep(mkTex(256, 256, (g, w, h) => { g.fillStyle = VN.lv; g.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { g.fillStyle = 'rgba(255,' + (130 + Math.random() * 100 | 0) + ',0,.35)'; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 8 + Math.random() * 22, 0, 7); g.fill() } }), 40, 3);
      const lvm = new THREE.Mesh(new THREE.BoxGeometry(300, 40, 6), new THREE.MeshBasicMaterial({ map: lvT, fog: false })); S.add(lvm);
      const lv2 = rep(lvT.clone(), 30, 2); lv2.needsUpdate = true; const lvs = new THREE.Mesh(new THREE.PlaneGeometry(300, 40), new THREE.MeshBasicMaterial({ map: lv2, transparent: true, opacity: .45, blending: THREE.AdditiveBlending, fog: false })); lvs.position.z = 3.05; S.add(lvs);
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(120, 5), new THREE.MeshBasicMaterial({ map: mkTex(4, 64, (g, w, h) => { const q = g.createLinearGradient(0, h, 0, 0); q.addColorStop(0, 'rgba(255,120,0,.55)'); q.addColorStop(1, 'rgba(255,120,0,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h) }), transparent: true, fog: false })); S.add(gl);
      const ll = new THREE.PointLight(VN.lc, 1.2, 25); S.add(ll);
      const emb = []; for (let i = 0; i < 26; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(.07, 5, 4), new THREE.MeshBasicMaterial({ color: VN.lc, fog: false })); m.userData = { dx: (Math.random() - .5) * 40, sp: .8 + Math.random() * 1.6, ph: Math.random() * 6 }; S.add(m); emb.push(m) }
      const rt = mkTex(16, 64, g => { g.fillStyle = '#c8924f'; g.fillRect(0, 0, 16, 64); g.strokeStyle = '#8a5a28'; g.lineWidth = 3; for (let y = -8; y < 72; y += 12) { g.beginPath(); g.moveTo(0, y + 8); g.lineTo(16, y); g.stroke() } });
      const rope = []; for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.055, .055, 1, 6), mat({ map: rt })); m.castShadow = true; S.add(m); rope.push(m) }
      const rv0 = new THREE.Vector3(), rv1 = new THREE.Vector3(), vy = new THREE.Vector3(0, 1, 0), pts = []; for (let i = 0; i < 15; i++)pts.push(new THREE.Vector3());
      const climber = (c, css, nm) => {
        const g = new THREE.Group(), M = (geo, o, x, y, z) => { const e = new THREE.Mesh(geo, mat(o)); e.position.set(x, y, z); g.add(e); return e };
        const jt = mkTex(128, 64, (k, w, h) => { k.fillStyle = css; k.fillRect(0, 0, w, h); k.fillStyle = 'rgba(255,255,255,.85)'; k.fillRect(0, h * .58, w, 7) });
        const body = M(new THREE.SphereGeometry(.5, 20, 16), { map: jt, roughness: .5 }, 0, .55, 0);
        [-.2, .2].forEach(x => { M(new THREE.SphereGeometry(.13, 10, 8), { color: 0xffffff }, x, .72, .42); M(new THREE.SphereGeometry(.065, 8, 6), { color: 0x111111 }, x, .72, .54) });
        const strap = M(new THREE.TorusGeometry(.5, .045, 6, 20), { color: 0x2b2b2b }, 0, .72, 0); strap.rotation.x = Math.PI / 2;
        M(new THREE.SphereGeometry(.53, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), { color: c }, 0, .85, 0); M(new THREE.SphereGeometry(.13, 8, 6), { color: 0xffffff }, 0, 1.4, 0);
        M(new THREE.BoxGeometry(.5, .6, .28), { color: 0x8d5a2b }, 0, .5, -.52);
        const legs = [-.2, .2].map(x => { const e = M(new THREE.SphereGeometry(.17, 8, 6), { color: 0x2b2b2b }, x, .1, .1); e.scale.y = .6; return e });
        const arms = [-.52, .52].map(x => M(new THREE.SphereGeometry(.13, 8, 6), { color: 0xffffff }, x, .5, .05));
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: mkTex(128, 48, (k, w, h) => { k.fillStyle = css; k.fillRect(4, 4, w - 8, h - 8); k.fillStyle = '#fff'; k.font = 'bold 26px sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(nm, w / 2, h / 2 + 1) }), transparent: true, fog: false })); sp.scale.set(1.5, .56, 1); sp.position.y = 2; g.add(sp);
        g.userData = { body, legs, arms }; S.add(g); return cast(g)
      };
      const mkp = (c, css, nm, x) => ({ g: climber(c, css, nm), x, y: 0, vx: 0, vy: 0, px: x, py: 0, gr: false, wg: false, coy: 0, jb: 0, ac: 0, inv: 0, jh: false, taut: false, sx: x, sy: 0, ry: 1 });
      const P = [mkp(0xe03131, '#e03131', 'MERAH', -2), mkp(0x1c7ed6, '#1c7ed6', 'BIRU', .6)], a = P[0], b = P[1];
      let tm = 0, lavaY = -10, lives = 5, gems = 0, over = false, camX = -1, camY = 0, prog = 0, lastP = -1, cd = 2.4;
      const sb = () => { $('hud').innerHTML = `<div class='sb'><div><small>NYAWA</small><b>${'\u2764\ufe0f'.repeat(Math.max(0, lives))}</b></div><div><small>GEM</small><b>${gems}/${GEM.length}</b></div><div><small>LV ${lv + 1}</small><b>${Math.round(prog * 100)}%</b></div></div><div class='who'>Tali saling menahan \u00b7 jalan pelan di tepi tebing!</div>` };
      const hit = (p, x0, x1, top, solid, c) => {
        if (c && c.gone) return; if (p.x + .38 <= x0 || p.x - .38 >= x1 || p.y >= top || (!solid && p.y + 1.05 <= top - .4)) return;
        if (p.vy <= 0 && p.py >= top - .12) { if (p.vy < -9) fx.burst(p.x, top, 0, 0xe9ecef, 5, 4); p.y = top; p.vy = 0; p.gr = true; if (c && c.t === -1) c.t = .5 }
        else if (solid) { if (p.x + .38 - x0 < x1 - (p.x - .38)) p.x = x0 - .38; else p.x = x1 + .38; p.vx = 0 }
      };
      const die = (i, why) => {
        const p = P[i]; if (p.inv > 0 || over) return; lives--; lavaY -= 1.6; fx.burst(p.x, p.y + .6, 0, 0xff6b6b, 12, 7); beep(130, .3); sb();
        if (lives <= 0) { over = true; $('fl').textContent = ''; end('Yah, terjatuh!', 'Semangat! Coba lagi dan saling jaga ya.', cliff, '\ud83d\udca5', [['GEM', gems + '/' + GEM.length], ['JARAK', Math.round(prog * 100) + '%'], ['WAKTU', fmt(tm)]], false, ['#e03131', '#862e9c']); return }
        flash(why + ' -1 \u2764\ufe0f'); const o = P[1 - i]; p.x = o.sx + (i ? 1 : -1); p.y = o.sy + .3; p.vx = p.vy = 0; p.inv = 2
      };
      sb();
      return {
        reset: () => { G = cliff(v, lv) }, u(dt) {
          if (over) return; const now = performance.now() / 1000, run = cd <= 0;
          if (!run) { cd -= dt; $('fl').textContent = cd > 0 ? 'Geser = jalan · Tombol AKSI = lompat' : '' }
          if (run) {
            tm += dt; lavaY += dt * (.11 + lv * .04);
            P.forEach((p, i) => {
              const v = inp(i); p.px = p.x; p.py = p.y; p.vx += (v.x * 6.5 - p.vx) * Math.min(1, dt * (p.gr ? 14 : 7)); p.coy = p.gr ? .12 : p.coy - dt; p.jb -= dt; p.ac -= dt; p.inv -= dt;
              if (DASH[i] || (v.y < -.7 && !p.jh)) { DASH[i] = 0; p.jb = .15 } p.jh = v.y < -.7;
              if (p.jb > 0 && p.coy > 0) { p.vy = 11; p.jb = 0; p.coy = 0; beep(560, .07); fx.burst(p.x, p.y, 0, 0xe9ecef, 4, 3) }
              else if (p.jb > 0 && p.taut && p.y < P[1 - i].y - 1.5 && p.ac <= 0) { p.vy = 10; p.jb = 0; p.ac = .6; beep(700, .07) }
              p.vy = Math.max(-20, p.vy - 26 * dt); p.x += p.vx * dt; p.y += p.vy * dt; p.wg = p.gr; p.gr = false; p.taut = false
            });
            const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || .01;
            if (d > L) { const ex = d - L, nx = dx / d, ny = dy / d, wa = a.wg ? .08 : 1, wb = b.wg ? .08 : 1, s = wa + wb; a.x += nx * ex * wa / s; a.y += ny * ex * wa / s; b.x -= nx * ex * wb / s; b.y -= ny * ex * wb / s; a.taut = b.taut = true; const lo = a.y < b.y ? a : b; if (lo.vy < 0) lo.vy = 0; P.forEach(p => { p.vx *= .97 }) }
            CR.forEach(c => {
              if (c.t > 0) { c.t -= dt; c.m.position.x = (c.x0 + c.x1) / 2 + Math.sin(now * 60) * .04; if (c.t <= 0) { c.fall = true; c.t = -2 } }
              if (c.fall) { c.vy -= 20 * dt; c.y += c.vy * dt; if (c.y < c.y0 - 9) { c.gone = true; c.fall = false; c.rt = 3 } }
              if (c.gone) { c.rt -= dt; if (c.rt <= 0) { c.gone = false; c.y = c.y0; c.t = -1; c.vy = 0 } }
              c.m.visible = !c.gone; if (c.t <= 0) c.m.position.x = (c.x0 + c.x1) / 2; c.m.position.set(c.m.position.x, c.y - .2, 0)
            });
            P.forEach((p, i) => {
              PLT.forEach(r => hit(p, r[0], r[1], r[2], true, null)); CR.forEach(c => hit(p, c.x0, c.x1, c.y, false, c));
              if (p.gr) { p.sx = p.x; p.sy = p.y }
              SPK.forEach(s => { if (p.x + .38 > s[0] + .1 && p.x - .38 < s[1] - .1 && p.y < s[2] + .5 && p.y > s[2] - 1) die(i, 'Duri!') });
              if (p.y + .3 < lavaY || p.y < -14) die(i, 'Lava!')
            });
            if (over) return;
            GEM.forEach(g => { if (!g.got && P.some(p => Math.hypot(p.x - g.x, p.y + .55 - g.y) < .9)) { g.got = true; g.m.visible = false; g.s.visible = false; gems++; fx.burst(g.x, g.y, 0, 0xffd43b, 8, 5); beep(900, .1); sb() } });
            prog = cl((a.x + b.x) / 2 / XF, 0, 1); if (Math.round(prog * 100) !== lastP) { lastP = Math.round(prog * 100); sb() }
            if (Math.abs(a.x - XF) < 2.6 && Math.abs(b.x - XF) < 2.6 && a.gr && b.gr) { over = true; $('fl').textContent = ''; end('Puncak tercapai!', 'Tali kalian kuat dan kerja sama kalian hebat!', cliff, '\ud83c\udfd4\ufe0f', [['GEM', gems + '/' + GEM.length], ['NYAWA', lives], ['WAKTU', fmt(tm)]], false, ['#2f9e44', '#1c7ed6']); return }
          }
          const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; camX += (mx - camX) * Math.min(1, dt * 4); camY += (my - camY) * Math.min(1, dt * 3);
          C.position.set(camX, camY + 2, 15); C.lookAt(camX, camY + 1, 0);
          dl.position.set(camX - 8, 20, 12); dl.target.position.set(camX, 0, 0); dl.target.updateMatrixWorld();
          far.t.offset.x = camX * far.k; far.m.position.set(camX, camY * .8 + 6, -60); near.t.offset.x = camX * near.k; near.m.position.set(camX, camY * .8 + 3, -35);
          sun.position.set(camX + 22, camY + 14, -70);
          clouds.forEach((c, i) => { c.position.x += dt * (.4 + i * .08); if (c.position.x > camX + 50) c.position.x -= 100; if (c.position.x < camX - 50) c.position.x += 100; c.position.y += (camY * .3 + 10 + (i % 3) * 3 - c.position.y) * dt * .2 });
          birds.forEach((s, i) => { s.position.x += dt * (2.5 + i * .4); if (s.position.x > camX + 45) s.position.x -= 90; s.scale.y = .8 * (.55 + .45 * Math.sin(now * 8 + i * 2)); s.position.y += (camY * .4 + 12 + i * 1.5 - s.position.y) * dt * .3 });
          lvm.position.set(camX, lavaY - 20, 0); lvs.position.set(camX, lavaY - 20 + 0, 3.05); lvT.offset.x += dt * .02; lv2.offset.x -= dt * .03; lv2.offset.y += dt * .01; gl.position.set(camX, lavaY + 2.5, 3.2); ll.position.set(camX, lavaY + 1, 3);
          emb.forEach(m => { const u = m.userData; u.ph += dt * u.sp; m.position.set(camX + u.dx + Math.sin(u.ph * 2) * .4, lavaY + (u.ph % 6) * 1.1, .5) });
          GEM.forEach((g, i) => { g.m.rotation.y += dt * 2; g.m.position.y = g.y + Math.sin(now * 3 + i) * .12; g.s.position.y = g.m.position.y; g.s.material.opacity = .6 + .4 * Math.sin(now * 4 + i) });
          flag.rotation.y = Math.sin(now * 3) * .4; ban.rotation.z = Math.sin(now * 2) * .02;
          P.forEach((p, i) => {
            const tg = p.vx > .5 ? 1 : p.vx < -.5 ? -1 : (p.ry >= 0 ? 1 : -1); p.ry += (tg * 1.1 - p.ry) * Math.min(1, dt * 10);
            p.g.position.set(p.x, p.y + (p.gr && Math.abs(p.vx) > 1 ? Math.abs(Math.sin(now * 14)) * .08 : 0), i ? .4 : -.4); p.g.rotation.y = p.ry;
            const u = p.g.userData, sw = p.gr ? Math.sin(now * 16) * Math.min(1, Math.abs(p.vx) / 4) * .35 : 0;
            u.legs[0].position.z = .1 + sw; u.legs[1].position.z = .1 - sw; u.arms[0].position.z = .05 - sw * .8; u.arms[1].position.z = .05 + sw * .8; u.arms.forEach(m => m.position.y = p.gr ? .5 : .72);
            u.body.scale.y = 1.05 + Math.min(.25, Math.abs(p.vy) * .015) * (p.vy > 0 ? 1 : -.6); p.g.visible = p.inv <= 0 || Math.floor(now * 12) % 2 === 0
          });
          const ax = a.x, ay = a.y + .55, bx = b.x, by = b.y + .55, dd = Math.hypot(bx - ax, by - ay), sag = Math.max(0, L - dd) * .45;
          pts.forEach((v, k) => { const q = k / 14; v.set(ax + (bx - ax) * q, ay + (by - ay) * q - Math.sin(q * Math.PI) * sag, 0) });
          rope.forEach((m, k) => { rv0.copy(pts[k + 1]).sub(pts[k]); const len = rv0.length() || .01; m.position.copy(pts[k]).addScaledVector(rv0, .5); m.scale.y = len; m.quaternion.setFromUnitVectors(vy, rv0.normalize()) });
          fx.upd(dt)
        }
      }
    }
    /* GAME 7-10: Air Hockey, Tangkap Bintang, Panahan, Kapten & Navigator */
    const rp = (t, x, y) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(x, y); return t };
    const GTX = {}; const glowTex = c => GTX[c] || (GTX[c] = mkTex(64, 64, g => { const q = g.createRadialGradient(32, 32, 2, 32, 32, 32); q.addColorStop(0, c); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64) }));
    const glowSp = (c, s) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(c), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); sp.scale.set(s, s, 1); return sp };
    const popTxt = (txt, col) => { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'); g.font = 'bold 44px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 6; g.strokeStyle = '#000'; g.strokeText(txt, 64, 34); g.fillStyle = col; g.fillText(txt, 64, 34); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false })); s.scale.set(2.2, 1.1, 1); return s };
    function airhockey() {
      clear(); pinkAccent(); C.position.set(0, 11, 6.8); C.lookAt(0, 0, .2); S.background.set(0x07051a); DASH[0] = DASH[1] = 0;
      const W = 3, H = 5, GW = 1.25, PR = .3, MR = .5, TG = 7, mat = o => new THREE.MeshStandardMaterial(o), fx = mkFX(50);
      const gt = rp(mkTex(128, 128, (g, w, h) => { g.fillStyle = '#0b0824'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,60,200,.5)'; g.lineWidth = 2; g.strokeRect(0, 0, w, h); g.strokeStyle = 'rgba(60,200,255,.22)'; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke() }), 30, 30);
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ map: gt })); fl.rotation.x = -Math.PI / 2; fl.position.y = -1.2; S.add(fl);
      const tt = mkTex(300, 500, (g, w, h) => {
        const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#10206e'); q.addColorStop(.5, '#0a1238'); q.addColorStop(1, '#4a1160'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.12)'; for (let y = 8; y < h; y += 12)for (let x = 8 + (y / 12 % 2) * 6; x < w; x += 12)g.fillRect(x, y, 2, 2);
        g.lineWidth = 4; g.strokeStyle = '#38e1ff'; g.shadowColor = '#38e1ff'; g.shadowBlur = 12; g.strokeRect(5, 5, w - 10, h - 10); g.beginPath(); g.moveTo(5, h / 2); g.lineTo(w - 5, h / 2); g.stroke(); g.beginPath(); g.arc(w / 2, h / 2, 52, 0, 7); g.stroke();
        g.strokeStyle = '#ff4d8d'; g.shadowColor = '#ff4d8d'; g.beginPath(); g.arc(w / 2, h - 5, 70, Math.PI, 0); g.stroke(); g.strokeStyle = '#4d9dff'; g.shadowColor = '#4d9dff'; g.beginPath(); g.arc(w / 2, 5, 70, 0, Math.PI); g.stroke()
      });
      const dk = () => mat({ color: 0x0a0a1a });
      const tb = new THREE.Mesh(new THREE.BoxGeometry(2 * W, .4, 2 * H), [dk(), dk(), mat({ map: tt, roughness: .25, metalness: .3 }), dk(), dk(), dk()]); tb.position.y = -.2; S.add(tb);
      const neon = (w, h, d, x, z, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: c })); m.position.set(x, .12, z); S.add(m); return m };
      const rails = [neon(.3, .4, 2 * H + .6, -W - .15, 0, 0x38e1ff), neon(.3, .4, 2 * H + .6, W + .15, 0, 0x38e1ff)];
      [[-1, 0x4d9dff], [1, 0xff4d8d]].forEach(([s, c]) => [-1, 1].forEach(t => { const w = W + .3 - GW; rails.push(neon(w, .4, .3, t * (GW + w / 2), s * (H + .15), c)) }));
      [[-1, '#4d9dff'], [1, '#ff4d8d']].forEach(([s, c]) => { const m = glowSp(c, 1); m.scale.set(GW * 3, 1.6, 1); m.position.set(0, .3, s * (H + .3)); S.add(m) });
      const lr = new THREE.PointLight(0xff4d8d, .9, 12); lr.position.set(0, 2.5, 3.5); S.add(lr); const lb = new THREE.PointLight(0x4d9dff, .9, 12); lb.position.set(0, 2.5, -3.5); S.add(lb);
      const bok = []; for (let i = 0; i < 14; i++) { const s = glowSp(['rgba(255,60,200,.9)', 'rgba(60,200,255,.9)', 'rgba(255,220,80,.8)'][i % 3], 2 + Math.random() * 3); s.position.set((Math.random() - .5) * 26, -.5 + Math.random() * 4, (Math.random() - .5) * 22); s.userData.p = Math.random() * 6; S.add(s); bok.push(s) }
      const gfm = new THREE.Mesh(new THREE.PlaneGeometry(2 * W, 2 * H), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); gfm.rotation.x = -Math.PI / 2; gfm.position.y = .04; S.add(gfm);
      const mkM = (c, e) => {
        const g = new THREE.Group(), b = new THREE.Mesh(new THREE.CylinderGeometry(MR, MR * 1.05, .18, 28), mat({ color: c, emissive: e, emissiveIntensity: .9, metalness: .5, roughness: .3 })), k = new THREE.Mesh(new THREE.CylinderGeometry(.2, .26, .3, 16), mat({ color: 0xffffff, emissive: e, emissiveIntensity: .4 })); b.position.y = .09; k.position.y = .28; g.add(b, k);
        const rg = new THREE.Mesh(new THREE.RingGeometry(MR * 1.1, MR * 1.25, 32), new THREE.MeshBasicMaterial({ color: e, transparent: true, opacity: .8, side: THREE.DoubleSide })); rg.rotation.x = -Math.PI / 2; rg.position.y = .02; g.add(rg); S.add(g); return { g, rg, x: 0, z: 0, vx: 0, vz: 0, cd: 0, dt: 0 }
      };
      const M = [mkM(0xff4d8d, 0xff2d75), mkM(0x4d9dff, 0x2d7dff)]; M[0].z = 3.6; M[1].z = -3.6;
      const pg = new THREE.Group(), pm = new THREE.Mesh(new THREE.CylinderGeometry(PR, PR, .14, 24), mat({ color: 0xffffff, emissive: 0x38e1ff, emissiveIntensity: 1 })); pm.position.y = .07; pg.add(pm); const pgl = glowSp('rgba(120,230,255,.9)', 1.8); pgl.position.y = .2; pg.add(pgl); S.add(pg);
      const tr = []; for (let i = 0; i < 18; i++) { const s = glowSp('rgba(120,230,255,.9)', .8); s.material.opacity = 0; S.add(s); tr.push({ s, l: 0 }) } let ti = 0;
      const pk = { x: 0, z: 0, vx: 0, vz: 0 }; const sc = [0, 0];
      let ph = 'ready', cdn = 2.4, gt2 = 0, shake = 0, gfl = 0, gcol = 0xffffff, over = false, note = 'Raih ' + TG + ' gol! Tombol AKSI = SMASH';
      const sb = () => { $('hud').innerHTML = `<div class='sb'><div><small style='color:#B3122A'>MERAH</small><b>${sc[0]}</b></div><div><small>RAIH ${TG}</small><b>VS</b></div><div><small style='color:#0B4FA8'>BIRU</small><b>${sc[1]}</b></div></div><div class='who'>Tombol AKSI = SMASH (Spasi / Enter)</div>` };
      const serve = d => { pk.x = 0; pk.z = 0; pk.vx = (Math.random() - .5) * 3; pk.vz = 5 * d };
      const goal = w => { sc[w]++; ph = 'goal'; gt2 = 2; shake = .6; gfl = .8; gcol = w ? 0x4d9dff : 0xff4d8d; sb(); $('fl').textContent = 'GOL! ' + (w ? 'BIRU' : 'MERAH') + ' mencetak gol!'; for (let k = 0; k < 3; k++)fx.burst(pk.x, .5, Math.sign(pk.z) * H, [0xffffff, gcol, 0x38e1ff][k], 14, 10); beep(520, .15); setTimeout(() => beep(780, .25), 140); pk.vx = pk.vz = 0; pk.z = Math.sign(pk.z) * (H + .6); pk.last = w };
      serve(Math.random() < .5 ? 1 : -1); sb();
      return {
        u(dt) {
          if (over) return; const now = performance.now() / 1000;
          if (ph === 'goal' && gt2 > 1.4) dt *= .35;
          M.forEach((m, i) => {
            const v = inp(i); m.cd -= dt; m.dt -= dt;
            if (DASH[i]) { DASH[i] = 0; if (m.cd <= 0 && ph === 'play') { m.cd = 1.2; m.dt = .22; beep(520, .06); fx.burst(m.x, .4, m.z, i ? 0x4d9dff : 0xff4d8d, 6, 5) } }
            const sp = m.dt > 0 ? 15 : 7.5, nx = cl(m.x + v.x * sp * dt, -(W - MR), W - MR), nz = cl(m.z + v.y * sp * dt, i ? -(H - MR) : .55, i ? -.55 : H - MR);
            m.vx = (nx - m.x) / Math.max(dt, .001); m.vz = (nz - m.z) / Math.max(dt, .001); m.x = nx; m.z = nz;
            m.g.position.set(m.x, 0, m.z); m.rg.material.opacity = m.cd <= 0 ? .9 : .35
          });
          if (ph === 'ready') { cdn -= dt; $('fl').textContent = cdn > .5 ? note + '  ' + Math.ceil(cdn - .5) : 'MULAI!'; if (cdn <= 0) { ph = 'play'; $('fl').textContent = ''; note = '' } }
          else if (ph === 'play') {
            pk.x += pk.vx * dt; pk.z += pk.vz * dt; const k = 1 - Math.min(1, dt * .12); pk.vx *= k; pk.vz *= k;
            if (Math.abs(pk.x) > W - PR) { pk.x = Math.sign(pk.x) * (W - PR); pk.vx *= -.96; fx.burst(pk.x, .2, pk.z, 0x38e1ff, 3, 3); beep(260, .03) }
            if (Math.abs(pk.z) > H - PR) { if (Math.abs(pk.x) < GW - .05) { if (Math.abs(pk.z) > H + .05) goal(pk.z > 0 ? 1 : 0) } else { pk.z = Math.sign(pk.z) * (H - PR); pk.vz *= -.96; beep(260, .03) } }
            if (ph === 'play') M.forEach((m, i) => {
              const dx = pk.x - m.x, dz = pk.z - m.z, d = Math.hypot(dx, dz) || .01; if (d < PR + MR) {
                const nx = dx / d, nz = dz / d; pk.x = m.x + nx * (PR + MR); pk.z = m.z + nz * (PR + MR); const vr = (pk.vx - m.vx) * nx + (pk.vz - m.vz) * nz;
                if (vr < 0) { pk.vx -= 1.9 * vr * nx; pk.vz -= 1.9 * vr * nz; const sp = Math.hypot(pk.vx, pk.vz) || 1; if (sp < 5) { pk.vx *= 5 / sp; pk.vz *= 5 / sp } else if (sp > 15) { pk.vx *= 15 / sp; pk.vz *= 15 / sp } pk.last = i; shake = Math.min(.35, Math.abs(vr) * .03); fx.burst(pk.x, .3, pk.z, i ? 0x4d9dff : 0xff4d8d, 8, 6); beep(200 + Math.abs(vr) * 15, .05) }
              }
            })
          }
          else if (ph === 'goal') {
            gt2 -= dt; if (gt2 <= 0) {
              if (sc[0] >= TG || sc[1] >= TG) { over = true; $('fl').textContent = ''; const w = sc[0] > sc[1] ? 0 : 1; end(w ? 'Biru menang!' : 'Merah menang!', 'Duel neon yang panas! Mau tanding ulang?', airhockey, '\ud83c\udfd2', [['MERAH', sc[0]], ['BIRU', sc[1]], ['TARGET', TG]], false, w ? ['#1c7ed6', '#4dabf7'] : ['#e03131', '#ff8787']); return }
              $('fl').textContent = ''; ph = 'play'; serve(pk.last === 0 ? -1 : 1)
            }
          }
          pg.position.set(pk.x, 0, pk.z); const ps = Math.hypot(pk.vx, pk.vz);
          const q = tr[ti % 18]; ti++; q.s.position.set(pk.x, .15, pk.z); q.l = .35; q.s.scale.set(.5 + ps * .05, .5 + ps * .05, 1);
          tr.forEach(q => { if (q.l > 0) { q.l -= dt; q.s.material.opacity = Math.max(0, q.l * 1.6) } });
          rails.forEach((m, i) => m.scale.y = 1 + .15 * Math.sin(now * 4 + i));
          bok.forEach(s => { s.material.opacity = .35 + .3 * Math.sin(now * 1.5 + s.userData.p) });
          if (gfl > 0) { gfl -= dt; gfm.material.opacity = Math.max(0, gfl); gfm.material.color.set(gcol) } else gfm.material.opacity = 0;
          if (shake > 0) shake = Math.max(0, shake - dt * 2); C.position.set((Math.random() - .5) * shake, 11 + (Math.random() - .5) * shake, 6.8);
          fx.upd(dt)
        }
      }
    }
    function catchstars() {
      clear(); pinkAccent(); C.position.set(0, 8.5, 11.5); C.lookAt(0, 2.4, 0); S.background.set(0x0a0f2c); DASH[0] = DASH[1] = 0;
      const W = 7, D = 2.7, mat = o => new THREE.MeshStandardMaterial(o), fx = mkFX(60);
      const spv = []; for (let i = 0; i < 260; i++)spv.push((Math.random() - .5) * 90, 3 + Math.random() * 28, -45 + Math.random() * 20);
      const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(spv, 3)); S.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: .28, fog: false })));
      const moon = glowSp('rgba(255,250,220,1)', 16); moon.position.set(-14, 15, -35); S.add(moon);
      const hl = new THREE.Mesh(new THREE.PlaneGeometry(100, 16), new THREE.MeshBasicMaterial({ map: mkTex(512, 96, (g, w, h) => { g.fillStyle = '#10213a'; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8)g.lineTo(x, h * (.35 + .25 * Math.sin(x * .02) + .15 * Math.sin(x * .055))); g.lineTo(w, h); g.fill(); g.fillStyle = '#0b1830'; for (let x = 6; x < w; x += 14) { const y = h * (.55 + .2 * Math.sin(x * .03)), s = 10 + Math.random() * 10; g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + 5, y + 4); g.lineTo(x - 5, y + 4); g.fill() } }), transparent: true, fog: false })); hl.position.set(0, 6, -26); S.add(hl);
      const gtx = rp(mkTex(128, 128, (g, w, h) => { g.fillStyle = '#1d4b4a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { g.fillStyle = i % 2 ? '#2a6a5a' : '#153a3c'; g.fillRect(Math.random() * w, Math.random() * h, 2, 6) } g.fillStyle = 'rgba(255,255,230,.05)'; g.beginPath(); g.arc(40, 40, 30, 0, 7); g.fill() }), 8, 5);
      const gr = new THREE.Mesh(new THREE.PlaneGeometry(60, 34), mat({ map: gtx })); gr.rotation.x = -Math.PI / 2; S.add(gr);
      [[-11, -3, 1.3], [-9.5, 2, 1], [11, -2, 1.2], [9.8, 3, 1], [-6, -7, 1.1], [6, -8, 1.3]].forEach(([x, z, s]) => { const t = new THREE.Mesh(new THREE.CylinderGeometry(.15 * s, .2 * s, 1.2 * s, 6), mat({ color: 0x3a2a20 })); t.position.set(x, .6 * s, z); S.add(t);[0, 1, 2].forEach(k => { const c = new THREE.Mesh(new THREE.ConeGeometry((1.2 - k * .3) * s, 1.7 * s, 8), mat({ color: [0x0f3d3a, 0x14504a, 0x1a6358][k], flatShading: true })); c.position.set(x, (1.6 + k * 1.1) * s, z); S.add(c) }) });
      const lamp = new THREE.PointLight(0xaec8ff, .6, 40); lamp.position.set(0, 9, 3); S.add(lamp);
      const ff = []; for (let i = 0; i < 26; i++) { const s = glowSp('rgba(220,255,120,.9)', .6); s.userData = { x: (Math.random() - .5) * 16, y: .5 + Math.random() * 3, z: (Math.random() - .5) * 6, p: Math.random() * 9 }; S.add(s); ff.push(s) }
      const bT = mkTex(64, 32, (g, w, h) => { g.fillStyle = '#b9792f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#7a4a1d'; g.lineWidth = 3; for (let x = 0; x < w; x += 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke() } for (let y = 6; y < h; y += 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke() } });
      const mkP = (c, css, nm, x) => {
        const g = hero(c, css, nm), sp = g.children.find(o => o.isSprite); if (sp) sp.position.y = 3;
        const bk = new THREE.Mesh(new THREE.CylinderGeometry(.8, .55, .55, 16, 1, true), new THREE.MeshStandardMaterial({ map: bT, side: THREE.DoubleSide })); bk.position.y = 1.95; g.add(bk);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(.8, .05, 6, 18), mat({ color: 0x7a4a1d })); rim.rotation.x = Math.PI / 2; rim.position.y = 2.22; g.add(rim);
        return { g, bk, x, z: 0, vx: 0, vz: 0, cd: 0, dt: 0, st: 0, fr: 0, sc: 0, inv: 0 }
      };
      const P = [mkP(0xe03131, '#e03131', 'MERAH', -2.5), mkP(0x1c7ed6, '#1c7ed6', 'BIRU', 2.5)];
      const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? .2 : .46, a = i / 10 * Math.PI * 2 + Math.PI / 2; i ? star.lineTo(Math.cos(a) * r, Math.sin(a) * r) : star.moveTo(Math.cos(a) * r, Math.sin(a) * r) }
      const sgeo = new THREE.ExtrudeGeometry(star, { depth: .16, bevelEnabled: false }); sgeo.translate(0, 0, -.08);
      const items = [], mkItem = type => {
        const g = new THREE.Group(); let m;
        if (type === 'star' || type === 'gold') { m = new THREE.Mesh(sgeo, mat({ color: type === 'gold' ? 0xffa94d : 0xffe066, emissive: type === 'gold' ? 0xc2410c : 0xb38600, emissiveIntensity: .9 })); if (type === 'gold') m.scale.setScalar(1.5); g.add(m); const gl = glowSp(type === 'gold' ? 'rgba(255,170,60,.9)' : 'rgba(255,230,100,.8)', type === 'gold' ? 2.8 : 1.8); g.add(gl) }
        else if (type === 'bomb') { m = new THREE.Mesh(new THREE.SphereGeometry(.38, 14, 10), mat({ color: 0x22252b, metalness: .6, roughness: .4 })); g.add(m); const fu = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .3, 6), mat({ color: 0x8d6e63 })); fu.position.y = .45; g.add(fu); const sp = glowSp('rgba(255,90,40,.95)', .9); sp.position.y = .62; g.add(sp); g.userData.sp = sp }
        else { m = new THREE.Mesh(new THREE.OctahedronGeometry(.45, 0), mat({ color: 0x74e3ff, emissive: 0x1098ad, emissiveIntensity: .7, transparent: true, opacity: .85, flatShading: true })); g.add(m); g.add(glowSp('rgba(120,230,255,.9)', 2)) }
        S.add(g); const sh = new THREE.Mesh(new THREE.CircleGeometry(.7, 16), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .35 })); sh.rotation.x = -Math.PI / 2; sh.position.y = .03; S.add(sh); return { g, sh, type, x: 0, z: 0, y: 11, vy: 0, spin: Math.random() * 6 }
      };
      let t = 60, sp = 1, spT = 1, over = false, cd = 3, sec = -1, fever = false, tot = 0, note = 'Tangkap bintang, hindari bom!';
      const sb = () => { $('hud').innerHTML = `<div class='sb'><div><small style='color:#B3122A'>MERAH</small><b>${P[0].sc}</b></div><div><small>${fever ? 'FEVER x2' : 'WAKTU'}</small><b>${Math.max(0, Math.ceil(t))}</b></div><div><small style='color:#0B4FA8'>BIRU</small><b>${P[1].sc}</b></div></div><div class='who'>Tombol AKSI = DASH (tabrak lawan untuk curi poin)</div>` };
      sb();
      const take = (p, i, it) => {
        const f = fever ? 2 : 1; let txt = '', col = '#ffe066';
        if (it.type === 'star') { p.sc += f; txt = '+' + f; beep(760, .07) } else if (it.type === 'gold') { p.sc += 3 * f; txt = '+' + 3 * f; col = '#ffa94d'; beep(980, .12); fx.burst(it.x, 2, it.z, 0xffa94d, 10, 6) }
        else if (it.type === 'bomb') { p.sc = Math.max(0, p.sc - 2); p.st = .9; txt = '-2'; col = '#ff6b6b'; beep(110, .3); fx.burst(it.x, 2, it.z, 0xff6b6b, 12, 8) }
        else { P[1 - i].fr = 2; txt = 'BEKU!'; col = '#74e3ff'; beep(300, .2); fx.burst(P[1 - i].x, 1.5, P[1 - i].z, 0x74e3ff, 12, 6) }
        tot++; const s = popTxt(txt, col); s.position.set(p.x, 3.4, p.z); s.userData.l = .9; S.add(s); pops.push(s); sb()
      };
      const pops = [];
      return {
        u(dt) {
          if (over) return; const now = performance.now() / 1000;
          if (cd > 0) { cd -= dt; $('fl').textContent = cd > 0 ? note + '  ' + Math.ceil(cd) : ''; if (cd <= 0) { $('fl').textContent = '' } }
          else {
            t -= dt; if (Math.ceil(t) !== sec) { sec = Math.ceil(t); sb() }
            if (!fever && t < 15) { fever = true; flash('FEVER x2! \ud83d\udd25'); sb() }
            if (t <= 0) { over = true; $('fl').textContent = ''; const a = P[0].sc, b = P[1].sc, w = a > b ? 0 : 1; const tie = a === b; end(tie ? 'Seri! \ud83e\udd1d' : (w ? 'Biru menang!' : 'Merah menang!'), tie ? 'Sama kuat! Tanding ulang?' : 'Tangkapan yang hebat!', catchstars, '\u2b50', [['MERAH', a], ['BIRU', b], ['TANGKAPAN', tot]], false, tie ? ['#7048e8', '#f06595'] : w ? ['#1c7ed6', '#4dabf7'] : ['#e03131', '#ff8787']); return }
            spT -= dt; if (spT <= 0) { spT = Math.max(.32, .95 - (60 - t) * .011); const r = Math.random(), type = r < .62 ? 'star' : r < .7 ? 'gold' : r < .88 ? 'bomb' : 'ice', it = mkItem(type); it.x = (Math.random() - .5) * 2 * (W - .8); it.z = (Math.random() - .5) * 2 * D; it.vy = type === 'gold' ? 5.5 : 3.5 + Math.random() * 1.5; items.push(it) }
          }
          P.forEach((p, i) => {
            const run = cd <= 0, v = run && p.st <= 0 && p.fr <= 0 ? inp(i) : { x: 0, y: 0 }; p.st -= dt; p.fr -= dt; p.cd -= dt; p.dt -= dt; p.inv -= dt;
            if (DASH[i]) { DASH[i] = 0; if (run && p.cd <= 0 && p.st <= 0 && p.fr <= 0) { p.cd = 1.5; p.dt = .22; beep(420, .06); fx.burst(p.x, .3, p.z, 0xffe8b0, 6, 4) } }
            const spd = p.dt > 0 ? 14 : 6.2; p.vx += (v.x * spd - p.vx) * Math.min(1, dt * 12); p.vz += (v.y * spd - p.vz) * Math.min(1, dt * 12); p.x = cl(p.x + p.vx * dt, -W, W); p.z = cl(p.z + p.vz * dt, -D, D)
          });
          const a = P[0], b = P[1];
          [[a, b, 0], [b, a, 1]].forEach(([p, o, i]) => { if (p.dt > 0 && o.inv <= 0 && Math.hypot(p.x - o.x, p.z - o.z) < 1.3) { o.inv = 1.2; o.st = .8; o.vx = p.vx * .6; o.vz = p.vz * .6; if (o.sc > 0) { o.sc--; p.sc++ } fx.burst(o.x, 1.5, o.z, 0xffffff, 10, 8); beep(180, .15); sb() } });
          const d = Math.hypot(b.x - a.x, b.z - a.z) || .01; if (d < 1.2) { const k = (1.2 - d) / 2, dx = (b.x - a.x) / d, dz = (b.z - a.z) / d; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k }
          for (let n = items.length - 1; n >= 0; n--) {
            const it = items[n]; if (cd <= 0) it.y -= it.vy * dt; it.spin += dt * 2;
            it.g.position.set(it.x, it.y, it.z); it.g.rotation.y = it.spin; if (it.type === 'bomb' && it.g.userData.sp) it.g.userData.sp.material.opacity = .6 + .4 * Math.sin(now * 20);
            const k = 1 - cl(it.y / 11, 0, 1); it.sh.position.set(it.x, .03, it.z); it.sh.scale.setScalar(.3 + k * .9); it.sh.material.opacity = .15 + k * .3;
            let caught = false; if (it.y < 2.5 && it.y > 1.5) { let bi = -1, bd = .95; P.forEach((p, i) => { const dd = Math.hypot(p.x - it.x, p.z - it.z); if (dd < bd) { bd = dd; bi = i } }); if (bi >= 0) { take(P[bi], bi, it); caught = true } }
            if (caught || it.y < .2) { if (!caught) { fx.burst(it.x, .2, it.z, it.type === 'bomb' ? 0xff922b : 0xffe066, 4, 4) } S.remove(it.g); S.remove(it.sh); items.splice(n, 1) }
          }
          P.forEach((p, i) => {
            const sp2 = Math.hypot(p.vx, p.vz); p.g.position.set(p.x, Math.abs(Math.sin(now * 14)) * Math.min(.12, sp2 * .02), p.z); if (sp2 > .6) p.g.rotation.y = Math.atan2(p.vx, p.vz); p.g.rotation.z = p.st > 0 ? Math.sin(now * 40) * .25 : 0;
            p.g.userData.body.material.emissive.set(p.fr > 0 ? 0x1098ad : 0x000000); p.g.visible = p.inv <= 0 || Math.floor(now * 14) % 2 === 0; p.bk.material.emissive.set(p.dt > 0 ? 0x553300 : 0x000000)
          });
          for (let n = pops.length - 1; n >= 0; n--) { const s = pops[n]; s.userData.l -= dt; s.position.y += dt * 1.6; s.material.opacity = Math.min(1, s.userData.l * 2); if (s.userData.l <= 0) { S.remove(s); pops.splice(n, 1) } }
          ff.forEach(s => { const u = s.userData; u.p += dt; s.position.set(u.x + Math.sin(u.p * .7) * 1.2, u.y + Math.sin(u.p * 1.3) * .4, u.z + Math.cos(u.p * .5) * 1); s.material.opacity = .4 + .5 * Math.sin(u.p * 3) });
          fx.upd(dt)
        }
      }
    }
    function archery() {
      clear(); pinkAccent(); C.position.set(0, 2.8, 6.5); C.lookAt(0, 2.3, -12); DASH[0] = DASH[1] = 0;
      S.background = mkTex(16, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#3d8fe8'); q.addColorStop(.6, '#a9dcff'); q.addColorStop(1, '#fff3cf'); g.fillStyle = q; g.fillRect(0, 0, w, h) }); S.fog = new THREE.Fog(0xcfe9ff, 30, 90);
      sh(-6, 16, 8, 16);
      const mat = o => new THREE.MeshStandardMaterial(o), fx = mkFX(50), TZ = -12, R = 2, WIND = .8;
      const lay = (col, z, y, hh, sc, snow) => { const t = rp(mkTex(512, 128, (g, wd, h) => { const pf = x => h * (.3 + .28 * Math.abs(Math.sin(x * sc)) + .1 * Math.sin(x * sc * 3)), q = g.createLinearGradient(0, 0, 0, h); if (snow) { q.addColorStop(0, '#fff'); q.addColorStop(.3, '#e6eefb'); q.addColorStop(.42, col); q.addColorStop(1, col) } else { q.addColorStop(0, col); q.addColorStop(1, col) } g.fillStyle = q; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= wd; x += 4)g.lineTo(x, pf(x)); g.lineTo(wd, h); g.fill() }), 3, 1), m = new THREE.Mesh(new THREE.PlaneGeometry(260, hh), new THREE.MeshBasicMaterial({ map: t, transparent: true })); m.position.set(0, y, z); S.add(m) };
      lay('#9db4d8', -70, 14, 60, .02454, 1); lay('#5aa36b', -48, 6, 30, .0368, 0);
      const cT = mkTex(128, 64, g => { g.fillStyle = 'rgba(255,255,255,.95)';[[40, 38, 22], [64, 30, 26], [90, 38, 22], [64, 42, 24]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill() }) });
      const cl2 = []; for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cT, transparent: true, opacity: .9 })); const z = 8 + Math.random() * 10; s.scale.set(z, z / 2, 1); s.position.set(-30 + i * 12, 14 + Math.random() * 8, -40); S.add(s); cl2.push(s) }
      const gtx = rp(mkTex(256, 256, (g, w, h) => { g.fillStyle = '#5db35a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.05)'; g.fillRect(0, i * 32, w, 32) } for (let i = 0; i < 500; i++) { g.fillStyle = i % 2 ? '#78c96c' : '#47984a'; g.fillRect(Math.random() * w, Math.random() * h, 2, 6) } }), 10, 16);
      const gr = new THREE.Mesh(new THREE.PlaneGeometry(70, 110), mat({ map: gtx })); gr.rotation.x = -Math.PI / 2; gr.position.z = -25; gr.receiveShadow = true; S.add(gr);
      const lane = new THREE.Mesh(new THREE.PlaneGeometry(7, 40), mat({ color: 0x8cc77a })); lane.rotation.x = -Math.PI / 2; lane.position.set(0, .01, -8); S.add(lane);
      const woodT = mkTex(64, 64, (g, w, h) => { for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#a8672a' : '#b97a38'; g.fillRect(0, i * 16, w, 16); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, i * 16, w, 2) } });
      [-1, 1].forEach(s => { for (let z = 2; z > -30; z -= 4) { const p = new THREE.Mesh(new THREE.BoxGeometry(.2, 1.1, .2), mat({ map: woodT })); p.position.set(s * 6.2, .55, z); cast(p); S.add(p) } [.45, .9].forEach(y => { const r = new THREE.Mesh(new THREE.BoxGeometry(.1, .1, 32), mat({ map: woodT })); r.position.set(s * 6.2, y, -14); S.add(r) }) });
      const tree = (x, z, s) => { const tr = new THREE.Mesh(new THREE.CylinderGeometry(.2 * s, .28 * s, 1.4 * s, 6), mat({ color: 0x7b4f2a })); tr.position.set(x, .7 * s, z); cast(tr); S.add(tr);[[1.2, 2, 2], [.95, 1.8, 3.1], [.65, 1.5, 4]].forEach(([r, h, y], i) => { const c = new THREE.Mesh(new THREE.ConeGeometry(r * s, h * s, 8), mat({ color: [0x2b8a3e, 0x2f9e44, 0x40c057][i], flatShading: true })); c.position.set(x, y * s, z); cast(c); S.add(c) }) };
      [[-9, -6, 1.3], [-8, -16, 1.5], [9.5, -9, 1.4], [8.5, -20, 1.6], [-11, -26, 1.5], [11, -28, 1.5], [-8.5, 2, 1.1], [9, 3, 1.2]].forEach(a => tree(...a));
      const hayT = mkTex(64, 64, (g, w, h) => { g.fillStyle = '#d9b24a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 150; i++) { g.strokeStyle = i % 2 ? '#b88e2a' : '#ecc95e'; g.beginPath(); const x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); g.lineTo(x + 8, y + (Math.random() - .5) * 3); g.stroke() } g.strokeStyle = '#8a6a1f'; g.lineWidth = 3; g.strokeRect(0, h / 2 - 2, w, 4) });
      [[-4.3, -8], [4.3, -8], [-4.8, -14.5], [4.8, -14.5]].forEach(([x, z]) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(.7, .7, .9, 14), mat({ map: hayT })); b.position.set(x, .45, z); b.rotation.z = Math.PI / 2; b.rotation.y = .3; cast(b, true); S.add(b) });
      const bt = mkTex(256, 256, (g, w, h) => { const c = w / 2;[['#1a1a1a', 1], ['#f8f9fa', .8], ['#2f7be0', .6], ['#e03131', .4], ['#ffd43b', .2]].forEach(([col, r], i) => { g.fillStyle = col; g.beginPath(); g.arc(c, c, c * r, 0, 7); g.fill(); g.strokeStyle = i === 0 ? '#555' : 'rgba(0,0,0,.45)'; g.lineWidth = 2; g.beginPath(); g.arc(c, c, c * r, 0, 7); g.stroke() }); for (let i = 0; i < 240; i++) { g.fillStyle = 'rgba(120,90,30,.12)'; g.fillRect(Math.random() * w, Math.random() * h, 5, 2) } });
      const tg = new THREE.Group(), bg = new THREE.CylinderGeometry(R, R, .35, 40); bg.rotateX(Math.PI / 2);
      const board = new THREE.Mesh(bg, [mat({ color: 0xb08a3e }), mat({ map: bt }), mat({ color: 0x8a6a2c })]); board.castShadow = true; tg.add(board);
      [-.9, .9].forEach(x => { const l = new THREE.Mesh(new THREE.BoxGeometry(.2, 3.4, .2), mat({ map: woodT })); l.position.set(x, -1.9, -.3); l.rotation.z = x * .12; tg.add(l) });
      tg.position.set(0, 2.6, TZ); S.add(tg);
      const flags = [-1, 1].map(s => { const p = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 4, 6), mat({ color: 0xf1f3f5 })); p.position.set(s * 5.4, 2, -9); cast(p); S.add(p); const f = new THREE.Mesh(new THREE.PlaneGeometry(1.4, .8), new THREE.MeshBasicMaterial({ color: s < 0 ? 0xff6b6b : 0x4dabf7, side: THREE.DoubleSide })); f.geometry.translate(.7, 0, 0); f.position.set(s * 5.4, 3.6, -9); S.add(f); return f });
      const aimZ = TZ + .3;
      const mkRet = col => { const g = new THREE.Group(), r = new THREE.Mesh(new THREE.RingGeometry(.3, .37, 28), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, depthTest: false, transparent: true })); g.add(r);[[.9, .05], [.05, .9]].forEach(([w, h]) => { const l = new THREE.Mesh(new THREE.PlaneGeometry(w * .8, h * .8), new THREE.MeshBasicMaterial({ color: col, depthTest: false, transparent: true })); g.add(l) }); g.renderOrder = 9; g.traverse(o => { if (o.isMesh) o.renderOrder = 9 }); S.add(g); return g };
      const woodMat = mat({ color: 0x8d5a2b }), arrG = (() => { const g = new THREE.CylinderGeometry(.025, .025, 1.1, 6); g.rotateX(Math.PI / 2); return g })(), tipG = (() => { const g = new THREE.ConeGeometry(.06, .18, 6); g.rotateX(Math.PI / 2); g.translate(0, 0, .6); return g })();
      const mkArrow = col => { const g = new THREE.Group(); g.add(new THREE.Mesh(arrG, woodMat)); g.add(new THREE.Mesh(tipG, mat({ color: 0xced4da, metalness: .7 }))); const f = new THREE.Mesh(new THREE.BoxGeometry(.18, .01, .22), new THREE.MeshBasicMaterial({ color: col })); f.position.z = -.5; g.add(f); const f2 = f.clone(); f2.rotation.z = Math.PI / 2; g.add(f2); return cast(g) };
      const archer = (c, css, nm, x) => { const g = hero(c, css, nm); g.position.set(x, 0, 2); g.rotation.y = Math.PI; const bow = new THREE.Mesh(new THREE.BoxGeometry(.07, 1.2, .07), woodMat); bow.position.set(0, 1, .75); g.add(bow); const st = new THREE.Mesh(new THREE.BoxGeometry(.015, 1.15, .015), new THREE.MeshBasicMaterial({ color: 0xffffff })); st.position.set(0, 1, .55); g.add(st); const nk = mkArrow(c); nk.position.set(0, 1, .5); g.add(nk); cast(g); return { g, nk } };
      const P = [{ ...archer(0xe03131, '#e03131', 'MERAH', -1.8), rx: -1.5, ry: 2.6, cd: 0, sc: 0, ar: 6, col: 0xff6b6b, sx: -1.8 }, { ...archer(0x1c7ed6, '#1c7ed6', 'BIRU', 1.8), rx: 1.5, ry: 2.6, cd: 0, sc: 0, ar: 6, col: 0x4dabf7, sx: 1.8 }];
      P.forEach(p => { p.ret = mkRet(p.col) });
      const flying = [], pops = []; let shake2 = 0, t = 0, shots = 0, over = false, cd = 2.4, best = 0, sudden = false, lastSec = -1, note = 'Bidik & ketuk untuk memanah!';
      const wind = () => Math.max(-1, Math.min(1, Math.sin(t * .4) * .8 + Math.sin(t * .17 + 1) * .4));
      const sb = () => { const w = wind(); $('hud').innerHTML = `<div class='sb'><div><small style='color:#B3122A'>MERAH</small><b>${P[0].sc}</b></div><div><small>PANAH ${P[0].ar} \u00b7 ${P[1].ar}</small><b>${w < -.15 ? '\u2190' : w > .15 ? '\u2192' : '\u00b7'}</b></div><div><small style='color:#0B4FA8'>BIRU</small><b>${P[1].sc}</b></div></div><div class='who'>Tombol AKSI = TEMBAK · Angin ${w < 0 ? 'ke kiri' : 'ke kanan'} ${Math.abs(w).toFixed(1)}</div>` };
      sb();
      const tpos = () => { const sp = Math.min(1.25, .55 + shots * .05); return [3.3 * Math.sin(t * sp), 2.7 + 1.1 * Math.sin(t * sp * 1.37)] };
      return {
        u(dt) {
          if (over) return; const now = performance.now() / 1000; t += dt;
          if (cd > 0) { cd -= dt; $('fl').textContent = cd > 0 ? note + '  ' + Math.ceil(cd) : ''; if (cd <= 0) $('fl').textContent = '' }
          const [tx, ty] = tpos(); tg.position.x = tx; tg.position.y = ty;
          const w = wind(); flags.forEach((f, i) => { f.rotation.y = -w * .9 + Math.sin(now * 6 + i) * .15; f.scale.x = .6 + Math.abs(w) * .7 });
          if (Math.floor(t) !== lastSec) { lastSec = Math.floor(t); sb() }
          P.forEach((p, i) => {
            const v = cd <= 0 ? inp(i) : { x: 0, y: 0 }; p.cd -= dt; p.rx = cl(p.rx + v.x * 6.5 * dt, -6, 6); p.ry = cl(p.ry - v.y * 6.5 * dt, .5, 5.5);
            const am = .08 + .05 * Math.min(1, Math.hypot(v.x, v.y)), sx = Math.sin(now * 1.5 + i * 2) * am, sy = Math.cos(now * 1.8 + i) * am; p.ax = p.rx + sx; p.ay = p.ry + sy;
            p.ret.position.set(p.ax, p.ay, aimZ); p.ret.visible = p.ar > 0; p.ret.scale.setScalar(p.cd > 0 ? 1.25 : 1);
            p.g.rotation.y = Math.PI + cl((p.ax - p.sx) * .04, -.3, .3); p.nk.visible = p.ar > 0 && (p.cd <= 0 || p.cd > .7);
            if (DASH[i]) { DASH[i] = 0; if (cd <= 0 && p.cd <= 0 && p.ar > 0) { p.cd = .9; p.ar--; shots++; const a = mkArrow(p.col); S.add(a); const wx = wind() * .55; flying.push({ m: a, u: 0, sx: p.sx, sy: 1.5, sz: 1.7, ex: p.ax + wx, ey: p.ay, ez: aimZ, i }); beep(520, .08); sb() } }
          });
          for (let n = flying.length - 1; n >= 0; n--) {
            const f = flying[n]; f.u += dt / .5; const u = Math.min(1, f.u), x = f.sx + (f.ex - f.sx) * u, y = f.sy + (f.ey - f.sy) * u + Math.sin(u * Math.PI) * .9, z = f.sz + (f.ez - f.sz) * u; f.m.position.set(x, y, z); const u2 = Math.min(1, u + .02); f.m.lookAt(f.sx + (f.ex - f.sx) * u2, f.sy + (f.ey - f.sy) * u2 + Math.sin(u2 * Math.PI) * .9, f.sz + (f.ez - f.sz) * u2);
            if (f.u >= 1) {
              const lx = f.ex - tg.position.x, ly = f.ey - tg.position.y, d = Math.hypot(lx, ly), p = P[f.i]; let pts = 0;[[.3, 10], [.65, 8], [1, 6], [1.4, 4], [2, 2]].some(([r, s]) => { if (d < r) { pts = s; return true } return false });
              if (pts > 0) {
                p.sc += pts; best = Math.max(best, pts); flying.splice(n, 1); tg.add(f.m); f.m.position.set(lx, ly, .2); f.m.rotation.set(0, Math.PI, 0); beep(300 + pts * 60, .1); fx.burst(f.ex, f.ey, aimZ, pts === 10 ? 0xffd43b : 0xffffff, pts === 10 ? 14 : 6, pts === 10 ? 8 : 4);
                const s = popTxt(pts === 10 ? 'BULLSEYE +10' : '+' + pts, pts === 10 ? '#ffd43b' : '#fff'); s.position.set(f.ex, f.ey + .8, aimZ + .5); s.userData.l = 1.1; S.add(s); pops.push(s); shake2 = pts === 10 ? .25 : .08; sb()
              }
              else { flying.splice(n, 1); const s = popTxt('MELESET', '#ff8787'); s.position.set(f.ex, f.ey + .6, aimZ + .5); s.userData.l = .9; S.add(s); pops.push(s); f.m.position.z = aimZ - 1; beep(150, .1); setTimeout(() => S.remove(f.m), 1500) }
            }
          }
          for (let n = pops.length - 1; n >= 0; n--) { const s = pops[n]; s.userData.l -= dt; s.position.y += dt * 1.2; s.material.opacity = Math.min(1, s.userData.l * 2); if (s.userData.l <= 0) { S.remove(s); pops.splice(n, 1) } }
          if (cd <= 0 && !flying.length && P[0].ar === 0 && P[1].ar === 0) { if (P[0].sc === P[1].sc) { sudden = true; P[0].ar = P[1].ar = 1; flash('SERI! Panah penentu! \u26a1'); sb() } else { over = true; const w = P[0].sc > P[1].sc ? 0 : 1; end(w ? 'Biru menang!' : 'Merah menang!', 'Bidikan yang tajam! Mau tanding ulang?', archery, '\ud83c\udff9', [['MERAH', P[0].sc], ['BIRU', P[1].sc], ['TERBAIK', best]], false, w ? ['#1c7ed6', '#4dabf7'] : ['#e03131', '#ff8787']); return } }
          cl2.forEach((s, i) => { s.position.x += dt * (.5 + i * .1); if (s.position.x > 45) s.position.x -= 90 });
          if (shake2 > 0) shake2 = Math.max(0, shake2 - dt); C.position.set((Math.random() - .5) * shake2, 2.8 + (Math.random() - .5) * shake2, 6.5);
          fx.upd(dt)
        }
      }
    }
    function seaquest() {
      clear(); pinkAccent(); C.position.set(0, 15, 9); C.lookAt(0, 0, -4); S.background.set(0x2aa3c9); S.fog = new THREE.Fog(0x2aa3c9, 28, 80); DASH[0] = DASH[1] = 0;
      const mat = o => new THREE.MeshStandardMaterial(o), fx = mkFX(70), GOAL = 520;
      const seaT = rp(mkTex(256, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#1c7fb8'); q.addColorStop(1, '#2a9bd0'); g.fillStyle = q; g.fillRect(0, 0, w, h); for (let i = 0; i < 130; i++) { g.strokeStyle = 'rgba(255,255,255,' + (.08 + Math.random() * .14) + ')'; g.lineWidth = 2; const x = Math.random() * w, y = Math.random() * h; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 10, y - 5, x + 22, y); g.stroke() } }), 12, 12);
      const sea = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshBasicMaterial({ map: seaT })); sea.rotation.x = -Math.PI / 2; S.add(sea);
      const foT = rp(mkTex(256, 256, g => { for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, 3 + Math.random() * 8, 0, 7); g.fill() } }), 9, 9);
      const foam = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshBasicMaterial({ map: foT, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); foam.rotation.x = -Math.PI / 2; foam.position.y = .02; S.add(foam);
      const sun = new THREE.DirectionalLight(0xfff0d0, .8); sun.position.set(-8, 14, 6); S.add(sun);
      const woodT = mkTex(64, 64, (g, w, h) => { for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#8a5a2b' : '#9c6a34'; g.fillRect(0, i * 16, w, 16); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(0, i * 16, w, 2) } });
      const sailT = mkTex(128, 128, (g, w, h) => { g.fillStyle = '#f5ecd0'; g.fillRect(0, 0, w, h); g.fillStyle = '#c92a2a'; for (let i = 0; i < 4; i += 2)g.fillRect(0, i * 32 + 16, w, 16); g.fillStyle = '#2b2b2b'; g.beginPath(); g.arc(w / 2, 50, 16, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(w / 2 - 7, 46, 5, 5); g.fillRect(w / 2 + 3, 46, 5, 5); g.fillRect(w / 2 - 6, 60, 12, 5); g.strokeStyle = 'rgba(0,0,0,.2)'; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, h); g.stroke() } });
      const rockT = mkTex(64, 64, (g, w, h) => { g.fillStyle = '#7d868f'; g.fillRect(0, 0, w, h); for (let i = 0; i < 110; i++) { g.fillStyle = ['rgba(0,0,0,.14)', 'rgba(255,255,255,.1)', 'rgba(70,120,60,.25)'][i % 3]; g.fillRect(Math.random() * w, Math.random() * h, 5, 3) } });
      const ship = new THREE.Group(), hull = new THREE.Mesh(new THREE.BoxGeometry(1.7, .7, 3.4), mat({ map: woodT })); hull.position.y = .25; ship.add(hull);
      const bow = new THREE.Mesh(new THREE.ConeGeometry(.9, 1.5, 4), mat({ map: woodT })); bow.rotation.x = -Math.PI / 2; bow.rotation.z = Math.PI / 4; bow.position.set(0, .25, -2.4); bow.scale.set(.9, 1, .5); ship.add(bow);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(1.5, .08, 3.2), mat({ color: 0xc99a5b })); deck.position.y = .63; ship.add(deck);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(.07, .09, 3.4, 8), mat({ color: 0x5c3b1e })); mast.position.set(0, 2.2, -.5); ship.add(mast);
      const sail = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.2, 6, 6), mat({ map: sailT, side: THREE.DoubleSide })); sail.position.set(0, 2.2, -.45); ship.add(sail);
      const flg = new THREE.Mesh(new THREE.PlaneGeometry(.8, .45), new THREE.MeshBasicMaterial({ color: 0x111111, side: THREE.DoubleSide })); flg.geometry.translate(.4, 0, 0); flg.position.set(0, 4, -.5); flg.rotation.y = Math.PI / 2; ship.add(flg);
      const tur = new THREE.Group(); tur.position.set(0, .8, -1); const bs = new THREE.Mesh(new THREE.CylinderGeometry(.34, .4, .25, 14), mat({ color: 0x3a3f47, metalness: .6 })); tur.add(bs); const brl = new THREE.Mesh(new THREE.CylinderGeometry(.15, .2, 1.2, 12), mat({ color: 0x22262b, metalness: .7, roughness: .3 })); brl.rotation.x = Math.PI / 2; brl.position.set(0, .25, .6); tur.add(brl); ship.add(tur);
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(.3, .04, 6, 12), mat({ color: 0x5c3b1e })); wheel.position.set(0, 1.1, 1.2); ship.add(wheel);
      const cap = hero(0xe03131, '#e03131', 'KAPTEN'), nav = hero(0x1c7ed6, '#1c7ed6', 'NAVIGATOR'); S.remove(cap); S.remove(nav); cap.scale.setScalar(.5); nav.scale.setScalar(.5); cap.position.set(0, .65, 1.05); nav.position.set(.45, .65, .1); cap.rotation.y = Math.PI; ship.add(cap, nav);
      S.add(ship);
      const rocks = [], mines = [], snakes = [], crates = [], balls = [];
      const mkRock = (x, z, big) => { const r = big ? 1.4 : .9, m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), mat({ map: rockT, flatShading: true })); m.position.set(x, r * .35, z); m.scale.y = .8; m.rotation.set(Math.random(), Math.random(), 0); S.add(m); const ring = new THREE.Mesh(new THREE.RingGeometry(r * 1.05, r * 1.5, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .45, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.set(x, .04, z); S.add(ring); rocks.push({ m, ring, x, z, r, hp: big ? 4 : 2 }) };
      const mkMine = (x, z) => { const g = new THREE.Group(), b = new THREE.Mesh(new THREE.SphereGeometry(.5, 14, 10), mat({ color: 0x9c2b2b, metalness: .5, roughness: .4 })); g.add(b); for (let i = 0; i < 8; i++) { const s = new THREE.Mesh(new THREE.ConeGeometry(.1, .3, 5), mat({ color: 0xced4da })); const a = i / 8 * Math.PI * 2; s.position.set(Math.cos(a) * .55, 0, Math.sin(a) * .55); s.rotation.z = -Math.cos(a) * Math.PI / 2; s.rotation.x = Math.sin(a) * Math.PI / 2; g.add(s) } const l = glowSp('rgba(255,70,50,.9)', 1.2); l.position.y = .6; g.add(l); g.position.set(x, .3, z); S.add(g); mines.push({ g, l, x, z, r: .7 }) };
      const mkCrate = (x, z) => { const g = new THREE.Group(), b = new THREE.Mesh(new THREE.BoxGeometry(.9, .7, .9), mat({ map: woodT })); g.add(b); const h = popTxt('\u2764', '#ff6b6b'); h.scale.set(1.2, .6, 1); h.position.y = 1; g.add(h); g.add(glowSp('rgba(255,120,150,.8)', 2.2)); g.position.set(x, .3, z); S.add(g); crates.push({ g, x, z }) };
      const mkSnake = (x, z) => {
        const segs = []; const gm = new THREE.SphereGeometry(.5, 12, 9); for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(i ? new THREE.SphereGeometry(.42 - i * .03, 10, 8) : gm, mat({ color: i % 2 ? 0x2f9e44 : 0x37b24d, flatShading: true })); m.position.set(x, .2, z + i * .5); S.add(m); segs.push({ m, x, z: z + i * .5 }) }
        [-.2, .2].forEach(ex => { const e = new THREE.Mesh(new THREE.SphereGeometry(.1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3b3b })); e.position.set(ex, .25, -.38); segs[0].m.add(e) }); snakes.push({ segs, x, z, hp: 3, bite: 0, latch: 0, fl: 0 })
      };
      const sg = { x: 0, z: 0, vz: 0, hp: 5, inv: 0, slow: 0, ang: 0, aim: 0, fire: 0 }; let kills = 0, over = false, cd = 3, spD = 0, lastSp = 0, note = 'Merah = Kemudi \u00b7 Biru = Meriam (ketuk tembak)', sec = -1;
      const sb = () => { $('hud').innerHTML = `<div class='sb'><div><small>NYAWA</small><b>${'\u2764\ufe0f'.repeat(Math.max(0, sg.hp))}</b></div><div><small>JARAK</small><b>${Math.min(100, Math.round(-sg.z / GOAL * 100))}%</b></div><div><small>MONSTER</small><b>${kills}</b></div></div><div class='who'>Merah: geser = kemudi \u00b7 Biru: geser = bidik, ketuk = tembak</div>` }; sb();
      const harb = new THREE.Group(); const isl = new THREE.Mesh(new THREE.CylinderGeometry(9, 11, 1.2, 24), mat({ color: 0xe8d398 })); isl.position.y = .2; harb.add(isl);[[-3, 2], [3, -2], [0, 4]].forEach(([x, z]) => { const t = new THREE.Mesh(new THREE.CylinderGeometry(.15, .2, 3, 6), mat({ color: 0x7b4f2a })); t.position.set(x, 2.3, z); harb.add(t);[0, 1, 2, 3, 4].forEach(k => { const l = new THREE.Mesh(new THREE.ConeGeometry(.3, 2, 5), mat({ color: 0x2f9e44 })); l.position.set(x + Math.cos(k * 1.26) * .9, 3.8, z + Math.sin(k * 1.26) * .9); l.rotation.z = Math.cos(k * 1.26) * 1.1; l.rotation.x = -Math.sin(k * 1.26) * 1.1; harb.add(l) }) });
      const dock = new THREE.Mesh(new THREE.BoxGeometry(3, .2, 7), mat({ map: woodT })); dock.position.set(0, .6, 9); harb.add(dock);
      const bc = document.createElement('canvas'); bc.width = 256; bc.height = 64; { const g = bc.getContext('2d'); g.fillStyle = '#c92a2a'; g.fillRect(0, 0, 256, 64); g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeRect(4, 4, 248, 56); g.fillStyle = '#fff'; g.font = 'bold 28px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PELABUHAN', 128, 34) }
      const ban = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(bc), side: THREE.DoubleSide })); ban.position.set(0, 5, 6); harb.add(ban); harb.position.set(0, 0, -GOAL - 10); S.add(harb);
      const spawn = z => {
        const r = Math.random(), dist = -sg.z, x = (Math.random() - .5) * 16;
        if (r < .5) { mkRock(x, z, Math.random() < .3); if (Math.random() < .4) mkRock(x + (Math.random() < .5 ? -1 : 1) * (2.5 + Math.random() * 2), z - 1.5, false) }
        else if (r < .68) mkMine(x, z); else if (r < .86 && dist > 40) mkSnake(Math.random() < .5 ? -12 : 12, z); else mkCrate(x, z)
      };
      const boom = (x, z, rad) => {
        fx.burst(x, .6, z, 0xff922b, 14, 9); fx.burst(x, .6, z, 0xffe066, 8, 7); beep(90, .35); shake = .5;
        if (Math.hypot(sg.x - x, sg.z - z) < rad + .8) hurt(); rocks.forEach(r => { if (Math.hypot(r.x - x, r.z - z) < rad + r.r) r.hp -= 2 }); snakes.forEach(s => { if (Math.hypot(s.segs[0].x - x, s.segs[0].z - z) < rad) s.hp -= 2 })
      };
      let shake = 0;
      const hurt = () => { if (sg.inv > 0 || over) return; sg.hp--; sg.inv = 1.3; sg.slow = .8; shake = .5; fx.burst(sg.x, 1, sg.z, 0xff6b6b, 10, 7); beep(130, .3); sb(); if (sg.hp <= 0) { over = true; $('fl').textContent = ''; end('Kapal tenggelam!', 'Jangan menyerah! Kemudi dan meriam harus kompak.', seaquest, '\ud83c\udf0a', [['JARAK', Math.round(-sg.z) + ' m'], ['MONSTER', kills], ['PROGRES', Math.min(100, Math.round(-sg.z / GOAL * 100)) + '%']], false, ['#e03131', '#862e9c']) } };
      return {
        reset: () => { G = seaquest() }, u(dt) {
          if (over) return; const now = performance.now() / 1000;
          const run = cd <= 0; if (!run) { cd -= dt; $('fl').textContent = cd > 0 ? note + '  ' + Math.ceil(cd) : ''; if (cd <= 0) $('fl').textContent = '' }
          const vk = run ? inp(0) : { x: 0, y: 0 }, vn = inp(1);
          const base = cl(6.5 - vk.y * 3, 3.5, 9.5), tv = run ? (sg.slow > 0 ? 2 : base) : 0; sg.vz += (tv - sg.vz) * Math.min(1, dt * 3); sg.slow -= dt; sg.inv -= dt;
          sg.ang += (vk.x * 1 - sg.ang) * Math.min(1, dt * 4); sg.x = cl(sg.x + (vk.x * 7) * dt, -9, 9); sg.z -= sg.vz * dt;
          if (Math.hypot(vn.x, vn.y) > .3) { const ta = Math.atan2(vn.x, vn.y); let d = ta - sg.aim; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; sg.aim += d * Math.min(1, dt * 10) }
          sg.fire -= dt; if (DASH[1]) { DASH[1] = 0; if (run && sg.fire <= 0) { sg.fire = .45; const dx = Math.sin(sg.aim), dz = Math.cos(sg.aim), m = new THREE.Mesh(new THREE.SphereGeometry(.2, 10, 8), mat({ color: 0x15171a, metalness: .7, roughness: .3 })); m.position.set(sg.x, .9, sg.z - 1); S.add(m); balls.push({ m, x: sg.x + dx * 1.1, z: sg.z - 1 + dz * 1.1, vx: dx * 17, vz: dz * 17 - sg.vz * .3, l: 1.5 }); fx.burst(sg.x + dx * 1.4, .9, sg.z - 1 + dz * 1.4, 0xcfcfcf, 6, 3); beep(150, .12); shake = Math.max(shake, .12) } } DASH[0] = 0;
          if (run && -sg.z < GOAL - 50) { spD += sg.vz * dt; if (spD > Math.max(4.5, 9 - (-sg.z) * .008)) { spD = 0; spawn(sg.z - 48) } }
          for (let n = balls.length - 1; n >= 0; n--) {
            const b = balls[n]; b.x += b.vx * dt; b.z += b.vz * dt; b.l -= dt; b.m.position.set(b.x, .9, b.z); let dead = b.l <= 0;
            rocks.forEach(r => { if (!dead && Math.hypot(r.x - b.x, r.z - b.z) < r.r + .2) { r.hp--; dead = true; fx.burst(b.x, .6, b.z, 0xb0b6bd, 6, 5); beep(200, .05) } });
            mines.forEach(m => { if (!dead && Math.hypot(m.x - b.x, m.z - b.z) < .8) { m.dead = true; dead = true } });
            snakes.forEach(s => s.segs.forEach((sgm, k) => { if (!dead && Math.hypot(sgm.x - b.x, sgm.z - b.z) < (k ? .5 : .75)) { s.hp--; s.fl = .15; dead = true; fx.burst(b.x, .6, b.z, 0x69db7c, 8, 6); beep(240, .06) } }));
            if (dead) { S.remove(b.m); balls.splice(n, 1) }
          }
          for (let n = rocks.length - 1; n >= 0; n--) {
            const r = rocks[n]; if (r.hp <= 0) { fx.burst(r.x, .6, r.z, 0xb0b6bd, 12, 7); beep(100, .2); S.remove(r.m); S.remove(r.ring); rocks.splice(n, 1); continue }
            if (sg.inv <= 0 && Math.hypot(sg.x - r.x, sg.z - r.z) < r.r + .85) { hurt(); sg.x += (sg.x < r.x ? -1 : 1) * 1.2 }
            if (r.z > sg.z + 14) { S.remove(r.m); S.remove(r.ring); rocks.splice(n, 1) }
          }
          for (let n = mines.length - 1; n >= 0; n--) {
            const m = mines[n]; m.g.position.y = .3 + Math.sin(now * 2 + n) * .12; m.l.material.opacity = .5 + .5 * Math.sin(now * 8 + n);
            if (m.dead || Math.hypot(sg.x - m.x, sg.z - m.z) < m.r + .8) { boom(m.x, m.z, 2.6); S.remove(m.g); mines.splice(n, 1) } else if (m.z > sg.z + 14) { S.remove(m.g); mines.splice(n, 1) }
          }
          for (let n = crates.length - 1; n >= 0; n--) {
            const c = crates[n]; c.g.position.y = .35 + Math.sin(now * 2.5 + n) * .12; c.g.rotation.y += dt;
            if (Math.hypot(sg.x - c.x, sg.z - c.z) < 1.6) { if (sg.hp < 5) { sg.hp++; sb() } fx.burst(c.x, 1, c.z, 0xff6b9d, 10, 6); beep(880, .12); flash('+1 \u2764\ufe0f'); S.remove(c.g); crates.splice(n, 1) } else if (c.z > sg.z + 14) { S.remove(c.g); crates.splice(n, 1) }
          }
          for (let n = snakes.length - 1; n >= 0; n--) {
            const s = snakes[n], h = s.segs[0]; s.fl -= dt; s.bite -= dt;
            if (s.hp <= 0) { kills++; fx.burst(h.x, .6, h.z, 0x69db7c, 16, 9); Sfx.fail(); s.segs.forEach(g => S.remove(g.m)); snakes.splice(n, 1); sb(); if (Math.random() < .35) mkCrate(h.x, h.z); continue }
            const dx = sg.x - h.x, dz = sg.z - h.z, d = Math.hypot(dx, dz) || .01;
            if (d > 2) { s.latch = 0; const sp = 3.8 + Math.min(2, -sg.z * .004); h.x += dx / d * sp * dt; h.z += dz / d * sp * dt }
            else { s.latch += dt; h.x += dx * Math.min(1, dt * 3); h.z += dz * Math.min(1, dt * 3); if (s.bite <= 0 && sg.inv <= 0) { s.bite = 1; hurt() } if (s.latch > 7) { h.x += (dx > 0 ? -1 : 1) * 3; s.latch = 0 } }
            for (let k = 1; k < s.segs.length; k++) { const a = s.segs[k - 1], b = s.segs[k], ex = a.x - b.x, ez = a.z - b.z, e = Math.hypot(ex, ez) || .01; if (e > .5) { b.x += ex / e * (e - .5); b.z += ez / e * (e - .5) } }
            s.segs.forEach((g, k) => { g.m.position.set(g.x, .2 + Math.sin(now * 5 + k * .8) * .12, g.z); g.m.material.emissive.set(s.fl > 0 ? 0xffffff : 0x000000) });
            h.m.rotation.y = Math.atan2(dx, dz) + Math.PI; if (h.z > sg.z + 16) { s.segs.forEach(g => S.remove(g.m)); snakes.splice(n, 1) }
          }
          if (run && -sg.z >= GOAL - 6 && !over) { over = true; $('fl').textContent = ''; end('Pelabuhan tercapai!', 'Kapten dan Navigator yang hebat!', seaquest, '\u2693', [['JARAK', GOAL + ' m'], ['MONSTER', kills], ['NYAWA', sg.hp]], false, ['#1c7ed6', '#12b886']); return }
          ship.position.set(sg.x, Math.sin(now * 2) * .08, sg.z); ship.rotation.z = -sg.ang * .18; ship.rotation.y = -sg.ang * .12; ship.rotation.x = Math.sin(now * 1.7) * .03;
          tur.rotation.y = sg.aim; ship.visible = sg.inv <= 0 || Math.floor(now * 14) % 2 === 0;
          sail.scale.x = 1 + Math.sin(now * 3) * .04; flg.rotation.y = Math.PI / 2 + Math.sin(now * 6) * .4; wheel.rotation.z += sg.ang * dt * 3;
          if (run && Math.random() < dt * 22) fx.burst(sg.x + (Math.random() - .5) * .8, .1, sg.z + 1.9, 0xffffff, 1, 1.5);
          sea.position.set(0, 0, sg.z); seaT.offset.y = -sg.z * .1; seaT.offset.x += dt * .004; foam.position.set(0, .02, sg.z); foT.offset.y = -sg.z * .075 + now * .02; foT.offset.x = now * .015;
          if (shake > 0) shake = Math.max(0, shake - dt * 2); C.position.set(sg.x * .55 + (Math.random() - .5) * shake, 15 + (Math.random() - .5) * shake, sg.z + 9); C.lookAt(sg.x * .55, 0, sg.z - 4);
          if (Math.floor(-sg.z) !== sec) { sec = Math.floor(-sg.z); if (sec % 10 === 0) sb() }
          fx.upd(dt)
        }
      }
    }
    /* menu */
    
    
    
    function relay() {
      clear(); pinkAccent(); C.position.set(0, 5.5, 12); C.lookAt(0, 1, -8); DASH[0]=DASH[1]=0;
      const mat = o => new THREE.MeshStandardMaterial(o), fx = mkFX(40);
      S.background = mkTex(16,256,(g,w,h)=>{const q=g.createLinearGradient(0,0,0,h);q.addColorStop(0,'#ff86b8');q.addColorStop(1,'#ffdced');g.fillStyle=q;g.fillRect(0,0,w,h);});
      S.fog = new THREE.Fog(0xffcfe2, 20, 75);
      sh(-8, 18, 10, 18);
      const roadTex = mkTex(256,512,(g,w,h)=>{g.fillStyle='#4a4452';g.fillRect(0,0,w,h);for(let i=0;i<1200;i++){g.fillStyle=Math.random()>.5?'rgba(255,255,255,.04)':'rgba(0,0,0,.05)';g.fillRect(Math.random()*w,Math.random()*h,2,2);} g.fillStyle='#ff7fb7';g.fillRect(0,0,12,h);g.fillRect(w-12,0,12,h); g.strokeStyle='rgba(255,255,255,.6)';g.lineWidth=6;g.setLineDash([30,24]);g.beginPath();g.moveTo(w/2,0);g.lineTo(w/2,h);g.stroke();g.setLineDash([]);});
      roadTex.wrapS=roadTex.wrapT=THREE.RepeatWrapping; roadTex.repeat.set(1,10);
      const road = new THREE.Mesh(new THREE.PlaneGeometry(10,220), mat({map:roadTex, roughness:.95})); road.rotation.x=-Math.PI/2; road.position.z=-100; road.receiveShadow=true; S.add(road);
      const grass = new THREE.Mesh(new THREE.PlaneGeometry(40,220), mat({color:0x7fcf8a, map:grainTexGen('#7fcf8a',.08,256)})); grass.rotation.x=-Math.PI/2; grass.position.set(0,-.02,-100); grass.receiveShadow=true; S.add(grass);
      // finish/handoff
      const gate=(z,label,col)=>{ const g=new THREE.Group(); [-5.2,5.2].forEach(x=>{const p=new THREE.Mesh(new THREE.BoxGeometry(.5,3,.5),mat({color:0xfff6fb})); p.position.set(x,1.5,0); cast(p); g.add(p);}); const b=new THREE.Mesh(new THREE.BoxGeometry(10.8,.8,.3),mat({color:col})); b.position.y=2.8; g.add(b); const t=popTxt(label,'#fff'); t.scale.set(3.5,1.4,1); t.position.set(0,2.8,.25); g.add(t); g.position.z=z; S.add(g); };
      gate(-100,'GANTI!','#ffd43b'); gate(-200,'FINISH','#51cf66');

      const mkObs=(z)=>{ const g=new THREE.Group(); const box=new THREE.Mesh(new THREE.BoxGeometry(2.2,1.2,1), mat({map:grainTexGen('#ff5f8f',.1,128), color:0xff5f8f, roughness:.6})); box.position.y=.6; cast(box,true); g.add(box); const warn=new THREE.Mesh(new THREE.BoxGeometry(2.3,.2,1.05), mat({color:0xfff3bf})); warn.position.y=1.1; g.add(warn); g.position.set((Math.random()-.5)*5,0,z); S.add(g); return g; };
      const obs=[]; for(let i=1;i<18;i++){ if(i===10) continue; obs.push(mkObs(-i*10 - 5)); }
      // coins for fun
      const stars=[]; for(let i=1;i<20;i++){ const m=new THREE.Mesh(new THREE.OctahedronGeometry(.35,0), mat({color:0xffd43b, emissive:0xffb300, emissiveIntensity:.8})); m.position.set((Math.random()-.5)*5,.8,-i*10); S.add(m); stars.push(m); }

      const P=[hero(0xe03131,'#e03131','MERAH'), hero(0x1c7ed6,'#1c7ed6','BIRU')];
      P.forEach((p,i)=>{ p.position.set(i?1:-1,0,0); p.rotation.y=Math.PI; S.add(p); p.userData={vx:0,vy:0}; });
      P[1].visible=false;
      let turn=0, over=false, cd=2, score=0, stun=0;
      const sb=()=> $('hud').innerHTML=`<div class='sb'><div><small>GILIRAN</small><b style="color:${turn?'#9ad4ff':'#ffb0b0'}">${turn?'BIRU':'MERAH'}</b></div><div><small>JARAK</small><b>${Math.round(Math.max(0,-P[turn].position.z))}m</b></div><div><small>BINTANG</small><b>${score}</b></div></div><div class='who'>Geser kiri/kanan · AKSI = LOMPAT</div>`;
      sb();
      return {
        reset:()=>{G=relay();},
        u(dt){
          if(over) return; sb();
          if(cd>0){cd-=dt; $('fl').textContent=cd>1?'Siap-siap lari!':'MULAI!'; if(cd<=0)$('fl').textContent=''; return;}
          const p=P[turn];
          p.visible=true;
          const v=inp(turn);
          stun-=dt;
          const speed = stun>0 ? 6 : 10.5;
          p.userData.vx += ((v.x*7) - p.userData.vx) * Math.min(1,dt*10);
          p.position.x = cl(p.position.x + p.userData.vx*dt, -4, 4);
          p.position.z -= speed*dt;
          p.userData.vy -= 25*dt;
          p.position.y = Math.max(0, p.position.y + p.userData.vy*dt);
          if(p.position.y===0) p.userData.vy=0;
          if(DASH[turn]){ DASH[turn]=0; if(p.position.y<=0.01){ p.userData.vy=9; beep(520,.06); fx.burst(p.position.x,.2,p.position.z,0xffffff,5,2);} }
          // bob
          if(p.position.y<=0.01) p.position.y = Math.abs(Math.sin(performance.now()/90))*.06;
          // stars
          stars.forEach(s=>{ s.rotation.y+=dt*2; s.position.y=.8+Math.sin(performance.now()/300+s.position.z)*.15; if(!s.userData.got && Math.abs(s.position.z-p.position.z)<1 && Math.abs(s.position.x-p.position.x)<1.2 && p.position.y<1.8){ s.userData.got=true; s.visible=false; score++; beep(900,.05); fx.burst(s.position.x,.8,s.position.z,0xffd43b,8,3);} });
          // obs
          obs.forEach(o=>{ if(stun<=0 && Math.abs(o.position.z-p.position.z)<0.8 && Math.abs(o.position.x-p.position.x)<1.6 && p.position.y<1.0){ stun=.7; beep(120,.08); fx.burst(p.position.x,.7,p.position.z,0xffb3c7,8,3); p.position.z += 1.2; } });

          if(turn===0 && p.position.z <= -100){ turn=1; P[1].position.set(0,0,-100); P[1].visible=true; cd=1.2; flash('Giliran BIRU! Lanjutkan lari!'); beep(700,.1); setTimeout(()=>beep(980,.1),120); }
          if(turn===1 && p.position.z <= -200){ over=true; end('Finish!', 'Kalian sampai garis akhir bareng!', relay, '🏁', [['BINTANG',score],['TIM','Merah & Biru']], false, ['#51cf66','#ff7fb7']); }
          const camZ = p.position.z;
          C.position.lerp(new THREE.Vector3(p.position.x*.25, 5.5, camZ+12), .15);
          C.lookAt(p.position.x*.15, 1, camZ-7);
          fx.upd(dt);
        }
      }
    }

    function fire() {
      clear(); pinkAccent(); C.position.set(0, 8, 16); C.lookAt(0,4,0); DASH[0]=DASH[1]=0;
      const mat=o=>new THREE.MeshStandardMaterial(o), fx=mkFX(80);
      S.background = mkTex(16,256,(g,w,h)=>{const q=g.createLinearGradient(0,0,0,h);q.addColorStop(0,'#4a2840');q.addColorStop(1,'#ffb088');g.fillStyle=q;g.fillRect(0,0,w,h);});
      S.fog=new THREE.Fog(0x6a3a48,18,55); sh(-6,18,10,20);
      const ground=new THREE.Mesh(new THREE.PlaneGeometry(30,20), mat({map:grainTexGen('#8a7a74',.1,256), roughness:1})); ground.rotation.x=-Math.PI/2; ground.receiveShadow=true; S.add(ground);
      const bTex=mkTex(256,256,(g,w,h)=>{g.fillStyle='#7a6a72';g.fillRect(0,0,w,h);for(let y=20;y<h-20;y+=54)for(let x=18;x<w-18;x+=52){g.fillStyle='#2e2433';g.fillRect(x,y,36,36);g.strokeStyle='rgba(255,180,120,.15)';g.lineWidth=3;g.strokeRect(x,y,36,36);} for(let i=0;i<700;i++){g.fillStyle='rgba(0,0,0,.05)';g.fillRect(Math.random()*w,Math.random()*h,2,2);} });
      const building=new THREE.Mesh(new THREE.BoxGeometry(16,12,3), mat({map:bTex, roughness:.9})); building.position.set(0,6,-4); cast(building,true); S.add(building);
      const roof=new THREE.Mesh(new THREE.BoxGeometry(17,.6,4), mat({color:0x5a4a52})); roof.position.set(0,12.3,-4); S.add(roof);

      const fires=[];
      const makeFire=(x,y)=>{ const g=new THREE.Group(); const c=new THREE.Mesh(new THREE.SphereGeometry(.6,12,10), new THREE.MeshStandardMaterial({color:0xff9a2a,emissive:0xff5a00,emissiveIntensity:1.3,transparent:true,opacity:.9})); const o=new THREE.Mesh(new THREE.ConeGeometry(.75,1.5,8), new THREE.MeshStandardMaterial({color:0xffd36a,emissive:0xff8a00,emissiveIntensity:1,transparent:true,opacity:.8})); o.position.y=.45; g.add(c); g.add(o); const l=new THREE.PointLight(0xff7a2a,1,8); l.position.y=.8; g.add(l); g.position.set(x,y,-2.3); S.add(g); fires.push({g,c,o,l,hp:1,alive:true}); };
      [[-5,9.5],[0,10],[5,9.5],[-5,5.5],[0,6],[5,5.5],[-2.5,2.5],[2.5,2.5]].forEach(([x,y])=>makeFire(x,y));

      const P=[hero(0xe03131,'#e03131','MERAH'), hero(0x1c7ed6,'#1c7ed6','BIRU')];
      P.forEach((p,i)=>{ p.position.set(i?2.5:-2.5,0,6); S.add(p); p.userData={cd:0}; });
      let time=50, over=false;
      const sb=()=> $('hud').innerHTML=`<div class='sb'><div><small>API SISA</small><b>${fires.filter(f=>f.alive).length}</b></div><div><small>WAKTU</small><b>${Math.ceil(time)}s</b></div></div><div class='who'>Geser untuk mengarah · AKSI = SEMPROT AIR</div>`;
      sb();
      const waterBursts=[];
      const shoot=(p,idx)=>{
        if(p.userData.cd>0) return;
        p.userData.cd=.18;
        const aimX = cl(p.position.x, -7, 7);
        const aimY = 6;
        // shoot water upward toward nearest fire in x range
        let target=null, best=99;
        fires.forEach(f=>{ if(!f.alive) return; const d=Math.abs(f.g.position.x-aimX); if(d<best){best=d; target=f;} });
        const tx = target? target.g.position.x : aimX;
        const ty = target? target.g.position.y : 8;
        for(let i=0;i<7;i++){
          const t=i/7;
          fx.burst(aimX + (tx-aimX)*t + (Math.random()-.5)*.4, 1.5 + (ty-1.5)*t + (Math.random()-.5)*.4, 6 + (-2.3-6)*t, 0x8fd3ff, 1, 1.5);
        }
        beep(220+idx*40,.04);
        // extinguish nearest fire in column
        fires.forEach(f=>{ if(!f.alive) return; if(Math.abs(f.g.position.x-aimX) < 2.2){ f.hp -= .28; f.g.scale.setScalar(Math.max(.2,f.hp)); fx.burst(f.g.position.x,f.g.position.y,f.g.position.z+1,0xd8f3ff,3,2); if(f.hp<=0){ f.alive=false; f.g.visible=false; beep(880,.08); fx.burst(f.g.position.x,f.g.position.y,f.g.position.z+1,0xffffff,10,4);} } });
      };
      return {
        reset:()=>{G=fire();},
        u(dt){
          if(over) return; time-=dt;
          P.forEach((p,i)=>{
            const v=inp(i);
            p.position.x = cl(p.position.x + v.x*7*dt, -7, 7);
            p.position.z = cl(p.position.z + v.y*2*dt, 4, 8);
            p.userData.cd-=dt;
            if(DASH[i]){ DASH[i]=0; shoot(p,i); }
            // small auto spray when moving under fire (helper)
            if(Math.random()<dt*1.5) {
              fires.forEach(f=>{ if(f.alive && Math.abs(f.g.position.x-p.position.x)<1.5){ f.hp-=dt*.15; f.g.scale.setScalar(Math.max(.2,f.hp)); if(Math.random()<.2) fx.burst(f.g.position.x,f.g.position.y,f.g.position.z+.8,0xa5d8ff,1,1.5); if(f.hp<=0){ f.alive=false; f.g.visible=false; beep(880,.06); fx.burst(f.g.position.x,f.g.position.y,f.g.position.z+1,0xffffff,8,3);} } });
            }
          });
          fires.forEach((f,i)=>{ if(!f.alive) return; const w=1+Math.sin(performance.now()/120+i)*.08; f.o.scale.set(w,1+Math.sin(performance.now()/90+i)*.15,w); f.l.intensity=.8+Math.sin(performance.now()/80+i)*.3; });
          sb();
          const left=fires.filter(f=>f.alive).length;
          if(left===0){ over=true; end('Api Padam!', 'Kerja sama pemadam yang hebat!', fire, '🚒', [['WAKTU SISA',Math.ceil(time)+'s']], false, ['#4dabff','#74c0fc']); }
          else if(time<=0){ over=true; end('Waktu Habis!', 'Masih ada api tersisa.', fire, '🔥', [['SISA API',left]], false, ['#ff6b6b','#ff922b']); }
          fx.upd(dt);
        }
      }
    }

    function laser() {
      clear(); pinkAccent(); C.position.set(0,16,.01); C.lookAt(0,0,0); DASH[0]=DASH[1]=0;
      const mat=o=>new THREE.MeshStandardMaterial(o), fx=mkFX(60);
      S.background.set(0x1a102a); S.fog=new THREE.FogExp2(0x1a102a,.02);
      sh(0,20,0,20);
      const floorTex=mkTex(256,256,(g,w,h)=>{g.fillStyle='#1d1530';g.fillRect(0,0,w,h);g.strokeStyle='rgba(255,95,168,.22)';g.lineWidth=2;for(let i=0;i<=8;i++){const p=i*w/8;g.beginPath();g.moveTo(p,0);g.lineTo(p,h);g.stroke();g.beginPath();g.moveTo(0,p);g.lineTo(w,p);g.stroke();} g.strokeStyle='rgba(255,95,168,.55)';g.lineWidth=4;g.strokeRect(8,8,w-16,h-16);});
      floorTex.wrapS=floorTex.wrapT=THREE.RepeatWrapping; floorTex.repeat.set(2,2);
      const floor=new THREE.Mesh(new THREE.PlaneGeometry(20,20), mat({map:floorTex, roughness:.85})); floor.rotation.x=-Math.PI/2; floor.receiveShadow=true; S.add(floor);
      [[0,-10,20,.4],[0,10,20,.4],[-10,0,.4,20],[10,0,.4,20]].forEach(([x,z,w,d])=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,.5,d), new THREE.MeshStandardMaterial({color:0xff4fa3,emissive:0xff2f8f,emissiveIntensity:.5})); m.position.set(x,.25,z); S.add(m);});

      // heroes as carriers
      const P=[hero(0xe03131,'#e03131','MERAH'), hero(0x1c7ed6,'#1c7ed6','BIRU')];
      P[0].position.set(-4,0,3); P[1].position.set(4,0,-3); P.forEach(p=>{p.rotation.y=Math.PI; S.add(p);});
      // beam between heroes
      const beam=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,1,10,1,true), new THREE.MeshBasicMaterial({color:0xff7fd8, transparent:true, opacity:.95}));
      const beamCore=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,1,10,1,true), new THREE.MeshBasicMaterial({color:0xffffff, transparent:true, opacity:1}));
      S.add(beam); S.add(beamCore);
      // target
      const target=new THREE.Group(); const tRing=new THREE.Mesh(new THREE.TorusGeometry(.9,.12,16,40), mat({color:0xffd43b,emissive:0xffaa00,emissiveIntensity:.9})); tRing.rotation.x=Math.PI/2; tRing.position.y=.9; target.add(tRing);
      const tCore=new THREE.Mesh(new THREE.SphereGeometry(.3,16,12), mat({color:0xfff3bf,emissive:0xffd43b,emissiveIntensity:1.2})); tCore.position.y=.9; target.add(tCore); S.add(target);
      let tx=2,tz=2,score=0,time=60,over=false,combo=0,comboT=0;
      const place=()=>{ tx=(Math.random()-.5)*14; tz=(Math.random()-.5)*14; target.position.set(tx,0,tz); };
      place();
      const sb=()=> $('hud').innerHTML=`<div class='sb'><div><small>SKOR</small><b>${score}</b></div><div><small>WAKTU</small><b>${Math.ceil(time)}s</b></div><div><small>KOMBO</small><b style="color:#ffd43b">x${1+combo}</b></div></div><div class='who'>Gerakkan kedua pemain agar sinar laser kena target</div>`;
      sb();
      return {
        reset:()=>{G=laser();},
        u(dt){
          if(over) return; time-=dt; comboT-=dt; if(comboT<=0) combo=0;
          [0,1].forEach(i=>{ const v=inp(i); P[i].position.x=cl(P[i].position.x+v.x*6.5*dt,-8.5,8.5); P[i].position.z=cl(P[i].position.z+v.y*6.5*dt,-8.5,8.5); });
          const p0=P[0].position.clone(); p0.y=.9; const p1=P[1].position.clone(); p1.y=.9;
          const mid=p0.clone().add(p1).multiplyScalar(.5); const diff=p1.clone().sub(p0); const len=diff.length();
          beam.position.copy(mid); beam.scale.set(1,len,1); beamCore.position.copy(mid); beamCore.scale.set(1,len,1);
          const dir=diff.clone().normalize(); const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), dir); beam.quaternion.copy(q); beamCore.quaternion.copy(q);
          target.rotation.y+=dt*1.5; tRing.position.y=.9+Math.sin(performance.now()/250)*.1; tCore.position.y=tRing.position.y;
          const tpos=new THREE.Vector3(tx,.9,tz); const ap=tpos.clone().sub(p0); const tproj=cl(ap.dot(dir),0,len); const closest=p0.clone().add(dir.clone().multiplyScalar(tproj)); const dist=closest.distanceTo(tpos);
          const hit=dist<1.0;
          beam.material.color.set(hit?0x7CFFB2:0xff7fd8); beamCore.material.color.set(hit?0xd7ffe8:0xffffff);
          if(hit){ score+=1+combo; combo=Math.min(5,combo+1); comboT=2; fx.burst(tx,.9,tz,0xffd43b,12,4); fx.burst(tx,.9,tz,0xff7fd8,8,3); beep(880+combo*70,.06); place(); }
          sb();
          if(time<=0){ over=true; end('Waktu Habis!', 'Sinar kalian kompak!', laser, '⚡', [['SKOR',score]], false, ['#ff4fa3','#7b5ea7']); }
          fx.upd(dt);
        }
      }
    }

    function colorswap() {
      clear(); pinkAccent(); C.position.set(0,14,10); C.lookAt(0,0,0); DASH[0]=DASH[1]=0;
      const mat=o=>new THREE.MeshStandardMaterial(o), fx=mkFX(50);
      S.background = mkTex(16,256,(g,w,h)=>{const q=g.createLinearGradient(0,0,0,h);q.addColorStop(0,'#ff8fbe');q.addColorStop(1,'#ffd9ec');g.fillStyle=q;g.fillRect(0,0,w,h);});
      S.fog=new THREE.Fog(0xffcfe3,18,55); sh(-6,18,8,18);
      const floorTex=mkTex(256,256,(g,w,h)=>{g.fillStyle='#f7eaf2';g.fillRect(0,0,w,h);for(let i=0;i<600;i++){g.fillStyle='rgba(0,0,0,.03)';g.fillRect(Math.random()*w,Math.random()*h,2,2);} });
      const floor=new THREE.Mesh(new THREE.PlaneGeometry(16,12), mat({map:floorTex, roughness:1})); floor.rotation.x=-Math.PI/2; floor.receiveShadow=true; S.add(floor);
      // two big zones
      const zoneMatPink = mat({color:0xff5fa8, emissive:0xff2f8f, emissiveIntensity:.25, roughness:.6});
      const zoneMatBlue = mat({color:0x4dabff, emissive:0x1c7ed6, emissiveIntensity:.25, roughness:.6});
      const zPink=new THREE.Mesh(new THREE.BoxGeometry(7, .3, 10), zoneMatPink); zPink.position.set(-4,.15,0); zPink.receiveShadow=true; S.add(zPink);
      const zBlue=new THREE.Mesh(new THREE.BoxGeometry(7, .3, 10), zoneMatBlue); zBlue.position.set(4,.15,0); zBlue.receiveShadow=true; S.add(zBlue);
      const div=new THREE.Mesh(new THREE.BoxGeometry(.3,.35,10.2), mat({color:0xffffff})); div.position.set(0,.18,0); S.add(div);
      // labels
      const mkLabel=(txt,css)=>{ const t=popTxt(txt,css); t.scale.set(3.5,1.6,1); t.position.set(0,.2,0); return t; };
      const pinkLabel=mkLabel('PINK','#ffd6ea'); pinkLabel.position.set(-4,.35,0); pinkLabel.rotation.x=-Math.PI/2; S.add(pinkLabel);
      const blueLabel=mkLabel('BIRU','#d0ebff'); blueLabel.position.set(4,.35,0); blueLabel.rotation.x=-Math.PI/2; S.add(blueLabel);

      const P=[hero(0xe03131,'#e03131','MERAH'), hero(0x1c7ed6,'#1c7ed6','BIRU')];
      P[0].position.set(-2, .35, 2); P[1].position.set(2,.35,2); P.forEach(p=>{p.rotation.y=Math.PI; S.add(p);});
      let target=0, timer=3.5, round=1, score=0, over=false, cd=1.2, state='play'; // 0=pink,1=blue
      const pick=()=>{ target=Math.random()>.5?1:0; timer=Math.max(1.8, 3.5 - round*0.15); };
      pick();
      const sb=()=> $('hud').innerHTML=`<div class='sb'><div><small>RONDE</small><b>${round}</b></div><div><small>SKOR</small><b>${score}</b></div><div><small>WAKTU</small><b>${Math.ceil(timer)}s</b></div></div><div class='who'>Pindah ke zona warna yang diminta!</div>`;
      const showTarget=()=>{ $('fl').textContent = target===0 ? 'KE ZONA PINK!' : 'KE ZONA BIRU!'; $('fl').style.color = target===0 ? '#ffb3d9' : '#a5d8ff'; };
      sb(); showTarget();
      return {
        reset:()=>{G=colorswap();},
        u(dt){
          if(over) return;
          if(cd>0){ cd-=dt; sb(); return; }
          [0,1].forEach(i=>{ const v=inp(i); P[i].position.x=cl(P[i].position.x+v.x*6*dt,-7,7); P[i].position.z=cl(P[i].position.z+v.y*6*dt,-4.5,4.5); });
          timer-=dt; sb(); showTarget();
          // highlight target zone
          zPink.material.emissiveIntensity = target===0 ? .7 + Math.sin(performance.now()/150)*.15 : .15;
          zBlue.material.emissiveIntensity = target===1 ? .7 + Math.sin(performance.now()/150)*.15 : .15;
          zPink.scale.y = target===0 ? 1.1 : 1; zBlue.scale.y = target===1 ? 1.1 : 1;

          if(timer<=0){
            const p0ok = (target===0 ? P[0].position.x < -0.5 : P[0].position.x > 0.5);
            const p1ok = (target===0 ? P[1].position.x < -0.5 : P[1].position.x > 0.5);
            if(p0ok && p1ok){
              score++; round++; beep(880,.08); fx.burst(-4,.8,0,0xff5fa8,10,3); fx.burst(4,.8,0,0x4dabff,10,3);
              flash('Benar! Kompak!'); pick(); cd=0.8; showTarget();
            } else {
              over=true; $('fl').textContent='';
              end('Kurang kompak!', 'Ajak teman pindah ke warna yang sama.', colorswap, '🎨', [['RONDE',round],['SKOR',score]], false, ['#ff5fa8','#4dabff']);
            }
          }
          fx.upd(dt);
        }
      }
    }

    function orbit() {
      clear(); pinkAccent(); C.position.set(0,18,.01); C.lookAt(0,0,0); DASH[0]=DASH[1]=0;
      const mat=o=>new THREE.MeshStandardMaterial(o), fx=mkFX(60);
      S.background = mkTex(32,256,(g,w,h)=>{const q=g.createLinearGradient(0,0,0,h);q.addColorStop(0,'#1a0d33');q.addColorStop(1,'#3b1748');g.fillStyle=q;g.fillRect(0,0,w,h); for(let i=0;i<140;i++){g.fillStyle='rgba(255,255,255,'+(Math.random()*.8)+')';g.fillRect(Math.random()*w,Math.random()*h,2,2);} });
      S.fog=new THREE.FogExp2(0x1a0d33,.015); sh(-6,18,8,20);
      for(let i=0;i<70;i++){ const s=new THREE.Mesh(new THREE.SphereGeometry(.05+Math.random()*.08,6,6), new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.4+Math.random()*.6})); s.position.set((Math.random()-.5)*40,-1+Math.random()*2,(Math.random()-.5)*40); S.add(s); }

      const planetTex=mkTex(256,256,(g,w,h)=>{const q=g.createRadialGradient(w*.35,h*.35,w*.1,w*.5,h*.5,w*.6);q.addColorStop(0,'#ffe08a');q.addColorStop(.5,'#ff8f5a');q.addColorStop(1,'#c44a7a');g.fillStyle=q;g.fillRect(0,0,w,h); g.strokeStyle='rgba(120,30,60,.25)'; g.lineWidth=8; for(let i=0;i<5;i++){g.beginPath(); g.arc(Math.random()*w,Math.random()*h,20+Math.random()*30,0,Math.PI*2); g.stroke();} });
      const planet=new THREE.Mesh(new THREE.SphereGeometry(1.7,28,22), mat({map:planetTex, emissive:0xff6a4a, emissiveIntensity:.25, roughness:.7})); planet.position.y=.3; S.add(planet);
      const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTexGen('rgba(255,140,120,1)',64), transparent:true, opacity:.8, blending:THREE.AdditiveBlending})); glow.scale.set(6.5,6.5,1); glow.position.y=.3; S.add(glow);
      const ring=new THREE.Mesh(new THREE.RingGeometry(4.8,5.05,80), new THREE.MeshBasicMaterial({color:0xff8fc4,transparent:true,opacity:.25,side:THREE.DoubleSide})); ring.rotation.x=-Math.PI/2; ring.position.y=.05; S.add(ring);

      // hero riders on pods
      const mkPod=(col,css,name)=>{
        const g=new THREE.Group();
        const pod=new THREE.Mesh(new THREE.CylinderGeometry(.7,.9,.35,16), mat({color:col, emissive:col, emissiveIntensity:.25, roughness:.4, metalness:.2})); pod.position.y=.2; g.add(pod);
        const rim=new THREE.Mesh(new THREE.TorusGeometry(.75,.08,10,24), mat({color:0xffffff, transparent:true, opacity:.6})); rim.rotation.x=Math.PI/2; rim.position.y=.38; g.add(rim);
        const rider=hero(col,css,name); rider.scale.set(.55,.55,.55); rider.position.y=.38; g.add(rider);
        S.add(g); return {g,rider};
      };
      const pods=[mkPod(0xe03131,'#e03131','MERAH'), mkPod(0x1c7ed6,'#1c7ed6','BIRU')];

      let ang=0, rad=5, score=0, over=false, time=0;
      const gems=[], ast=[];
      const spawnGem=()=>{ const a=Math.random()*Math.PI*2,r=3.2+Math.random()*4.2; const m=new THREE.Mesh(new THREE.OctahedronGeometry(.35,0), mat({color:0xffd43b,emissive:0xffa800,emissiveIntensity:.9})); m.position.set(Math.cos(a)*r,.5,Math.sin(a)*r); S.add(m); gems.push({m,a,r,t:Math.random()*10}); };
      const spawnAst=()=>{ const a=Math.random()*Math.PI*2,r=3.2+Math.random()*4.5; const m=new THREE.Mesh(new THREE.DodecahedronGeometry(.5+Math.random()*.25,0), mat({map:grainTexGen('#8a7a8f',.12,128), color:0x9a8aa0, roughness:1})); m.position.set(Math.cos(a)*r,.5,Math.sin(a)*r); S.add(m); ast.push({m,rot:(Math.random()-.5)*1.2}); };
      for(let i=0;i<5;i++) spawnGem();
      for(let i=0;i<4;i++) spawnAst();

      const hud=()=> $('hud').innerHTML=`<div class='sb'><div><small>SKOR</small><b>${score}</b></div><div><small>JARAK</small><b>${rad.toFixed(1)}</b></div></div><div class='who'>Merah: cepat/lambat orbit · Biru: dekat/jauh orbit</div>`;
      hud();
      return {
        reset:()=>{G=orbit();},
        u(dt){
          if(over) return; time+=dt;
          const v0=inp(0), v1=inp(1);
          ang += (0.8 + v0.x*1.5) * dt;
          rad = cl(rad + v1.y*4*dt, 2.8, 7.5);
          ring.scale.set(rad/5,rad/5,1);
          const p0=new THREE.Vector3(Math.cos(ang)*rad,.0,Math.sin(ang)*rad);
          const p1=new THREE.Vector3(Math.cos(ang+Math.PI)*rad,.0,Math.sin(ang+Math.PI)*rad);
          pods[0].g.position.copy(p0); pods[1].g.position.copy(p1);
          pods[0].g.lookAt(0,0,0); pods[0].g.rotateY(Math.PI/2);
          pods[1].g.lookAt(0,0,0); pods[1].g.rotateY(Math.PI/2);
          if(Math.random()<.02 && gems.length<7) spawnGem();
          if(Math.random()<.008 && ast.length<6) spawnAst();
          for(let i=gems.length-1;i>=0;i--){ const g=gems[i]; g.t+=dt; g.m.rotation.y+=dt*2; g.m.position.y=.5+Math.sin(g.t*3)*.12; const d0=p0.distanceTo(g.m.position), d1=p1.distanceTo(g.m.position); if(d0<1.1||d1<1.1){ score+=10; fx.burst(g.m.position.x,.6,g.m.position.z,0xffd43b,10,4); beep(980,.05); S.remove(g.m); gems.splice(i,1);} }
          for(let i=ast.length-1;i>=0;i--){ const a=ast[i]; a.m.rotation.x+=a.rot*dt; a.m.rotation.y+=dt*.5; const d0=p0.distanceTo(a.m.position), d1=p1.distanceTo(a.m.position); if(d0<1.0||d1<1.0){ over=true; fx.burst((d0<d1?p0.x:p1.x),.6,(d0<d1?p0.z:p1.z),0xff8787,16,5); beep(120,.25); end('Tabrakan!', 'Hindari batu, kumpulkan bintang.', orbit, '☄️', [['SKOR',score],['WAKTU',Math.round(time)+'s']], false, ['#ff4f9a','#845ef7']); return; } }
          planet.rotation.y+=dt*.2; hud(); fx.upd(dt);
        }
      }
    }
// Premium texture generators (Steam-grade visuals)
    const glowTexGen = (c, size=64) => mkTex(size, size, g => { const q=g.createRadialGradient(size/2,size/2,size*0.1,size/2,size/2,size/2); q.addColorStop(0,c); q.addColorStop(1,'rgba(0,0,0,0)'); g.fillStyle=q; g.fillRect(0,0,size,size); });
    const grainTexGen = (base, intensity=.08, size=256) => mkTex(size, size, g => { g.fillStyle=base; g.fillRect(0,0,size,size); for(let i=0;i<size*size*intensity;i++){g.fillStyle='rgba(0,0,0,'+(Math.random()*.15)+')';g.fillRect(Math.random()*size,Math.random()*size,1,1);g.fillStyle='rgba(255,255,255,'+(Math.random()*.15)+')';g.fillRect(Math.random()*size,Math.random()*size,1,1);} });const GAMES = [
{ s: 'k', n: 'Lari Estafet', d: 'Gantian lari & hindari rintangan', c: '#ff4fa3', f: relay, a: '<defs><linearGradient id="reSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ff8fba"/><stop offset="100%" stop-color="#ffd6ea"/></linearGradient><linearGradient id="reTrack" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#4a3f52"/><stop offset="100%" stop-color="#2b2230"/></linearGradient></defs><rect width="160" height="100" fill="url(#reSky)"/><circle cx="128" cy="22" r="14" fill="#fff3" /><circle cx="128" cy="22" r="9" fill="#ffe08a"/><path d="M0 58 L160 58 L160 100 L0 100 Z" fill="url(#reTrack)"/><path d="M18 100 L58 58 L72 58 L38 100 Z" fill="#ff5fa8" opacity=".35"/><path d="M62 100 L92 58 L106 58 L82 100 Z" fill="#ff5fa8" opacity=".35"/><path d="M106 100 L126 58 L140 58 L126 100 Z" fill="#ff5fa8" opacity=".35"/><rect x="10" y="72" width="140" height="4" rx="2" fill="#fff" opacity=".35"/><rect x="10" y="84" width="140" height="4" rx="2" fill="#fff" opacity=".2"/><g><ellipse cx="52" cy="90" rx="14" ry="4" fill="#000" opacity=".18"/><circle cx="52" cy="66" r="11" fill="#e03131"/><circle cx="55" cy="63" r="2.5" fill="#fff"/><circle cx="56" cy="63" r="1.2" fill="#2b2230"/><path d="M42 78 L48 70 L56 70 L62 78" stroke="#e03131" stroke-width="4" stroke-linecap="round"/><path d="M44 58 L52 52 L60 58" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/></g><g><ellipse cx="108" cy="90" rx="14" ry="4" fill="#000" opacity=".18"/><circle cx="108" cy="62" r="11" fill="#1c7ed6"/><circle cx="111" cy="59" r="2.5" fill="#fff"/><circle cx="112" cy="59" r="1.2" fill="#2b2230"/><path d="M98 74 L104 66 L112 66 L118 74" stroke="#1c7ed6" stroke-width="4" stroke-linecap="round"/><path d="M100 54 L108 48 L116 54" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/></g><rect x="74" y="60" width="12" height="4" rx="2" fill="#ffd43b" transform="rotate(-20 80 62)"/><path d="M84 56 L98 50" stroke="#ffd43b" stroke-width="2.5" stroke-linecap="round"/><path d="M95 46 L100 50 L94 54" fill="#ffd43b"/><path d="M18 34 L34 34 M22 40 L30 40" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".7"/><text x="80" y="22" text-anchor="middle" font-size="10" font-weight="800" fill="#fff" opacity=".9">RELAY</text>' },
{ s: 'k', n: 'Pemadam Api', d: 'Satu arahkan, satu pompa', c: '#e03131', f: fire, a: '<defs><linearGradient id="fiBg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#3a2a3f"/><stop offset="100%" stop-color="#1f1522"/></linearGradient><linearGradient id="fiFire" x1="0" y1="1" x2="0" y2="0"><stop offset="0%" stop-color="#ff6b2c"/><stop offset="100%" stop-color="#ffd43b"/></linearGradient></defs><rect width="160" height="100" fill="url(#fiBg)"/><rect x="92" y="18" width="54" height="72" rx="4" fill="#5a4a60" stroke="#7a6a80" stroke-width="2"/><rect x="100" y="26" width="10" height="10" rx="2" fill="#2b2230"/><rect x="116" y="26" width="10" height="10" rx="2" fill="#ffb86b" opacity=".7"/><rect x="132" y="26" width="8" height="10" rx="2" fill="#2b2230"/><rect x="100" y="42" width="10" height="10" rx="2" fill="#ffb86b" opacity=".6"/><rect x="116" y="42" width="10" height="10" rx="2" fill="#2b2230"/><rect x="132" y="42" width="8" height="10" rx="2" fill="#2b2230"/><rect x="108" y="62" width="16" height="28" rx="2" fill="#3a2f40"/><g><path d="M118 24 C112 14 122 10 120 2 C128 10 134 18 128 28 C124 34 112 32 118 24Z" fill="url(#fiFire)"/><path d="M122 24 C120 18 124 16 124 12 C128 16 130 20 127 26 C125 29 120 28 122 24Z" fill="#fff3a0"/></g><g><path d="M102 58 C98 50 106 46 104 40 C110 46 114 52 110 60 C108 64 98 62 102 58Z" fill="url(#fiFire)" opacity=".9"/></g><path d="M22 78 C48 70 70 62 100 50" stroke="#74c0fc" stroke-width="7" stroke-linecap="round" fill="none" opacity=".9"/><path d="M22 78 C48 70 70 62 100 50" stroke="#d0ebff" stroke-width="3" stroke-linecap="round" fill="none"/><circle cx="102" cy="48" r="5" fill="#a5d8ff" opacity=".8"/><circle cx="110" cy="42" r="4" fill="#d0ebff" opacity=".8"/><g><ellipse cx="30" cy="92" rx="14" ry="4" fill="#000" opacity=".2"/><circle cx="30" cy="72" r="10" fill="#1c7ed6"/><circle cx="33" cy="69" r="2.2" fill="#fff"/><circle cx="34" cy="69" r="1" fill="#2b2230"/><rect x="38" y="72" width="14" height="5" rx="2" fill="#868e96"/><path d="M22 62 L30 56 L38 62" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round"/></g><g><ellipse cx="58" cy="92" rx="12" ry="4" fill="#000" opacity=".2"/><circle cx="58" cy="74" r="9" fill="#e03131"/><circle cx="61" cy="71" r="2" fill="#fff"/><circle cx="62" cy="71" r="1" fill="#2b2230"/><path d="M50 66 L58 60 L66 66" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></g><text x="42" y="18" text-anchor="middle" font-size="9" font-weight="800" fill="#ff8fb8">RESCUE</text>' },
{ s: 'k', n: 'Labirin Laser', d: 'Gerakkan laser ke target', c: '#ff00ff', f: laser, a: '<defs><linearGradient id="lzBg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1a1030"/><stop offset="100%" stop-color="#3a1248"/></linearGradient><filter id="lzGlow"><feGaussianBlur stdDeviation="2" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><rect width="160" height="100" fill="url(#lzBg)"/><g opacity=".25" stroke="#ff7fba" stroke-width="1"><line x1="0" y1="20" x2="160" y2="20"/><line x1="0" y1="40" x2="160" y2="40"/><line x1="0" y1="60" x2="160" y2="60"/><line x1="0" y1="80" x2="160" y2="80"/><line x1="32" y1="0" x2="32" y2="100"/><line x1="64" y1="0" x2="64" y2="100"/><line x1="96" y1="0" x2="96" y2="100"/><line x1="128" y1="0" x2="128" y2="100"/></g><g filter="url(#lzGlow)"><path d="M28 72 L72 50 L108 66 L132 34" fill="none" stroke="#ff4fd8" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M28 72 L72 50 L108 66 L132 34" fill="none" stroke="#ffd6f5" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></g><circle cx="72" cy="50" r="4" fill="#fff" opacity=".9"/><circle cx="108" cy="66" r="4" fill="#fff" opacity=".9"/><g><circle cx="28" cy="72" r="11" fill="#e03131"/><circle cx="28" cy="72" r="15" fill="none" stroke="#ff6b6b" stroke-width="2" opacity=".7"/><circle cx="31" cy="69" r="2.2" fill="#fff"/></g><g><circle cx="132" cy="34" r="11" fill="#1c7ed6"/><circle cx="132" cy="34" r="15" fill="none" stroke="#74c0fc" stroke-width="2" opacity=".7"/><circle cx="135" cy="31" r="2.2" fill="#fff"/></g><g><circle cx="132" cy="34" r="22" fill="none" stroke="#ffd43b" stroke-width="2" opacity=".8"/><circle cx="132" cy="34" r="28" fill="none" stroke="#ffd43b" stroke-width="1" opacity=".35"/><circle cx="132" cy="34" r="4" fill="#ffd43b"/></g><path d="M58 84 L86 84 L86 92 L58 92 Z" fill="#ff5fa8" opacity=".18" rx="4"/><text x="72" y="91" text-anchor="middle" font-size="8" font-weight="800" fill="#ffb3d9">LINK BEAM</text>' },
{ s: 'k', n: 'Tukar Warna', d: 'Cocokkan warna platform', c: '#ff4fa3', f: colorswap, a: '<defs><linearGradient id="csBg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ff9ec9"/><stop offset="100%" stop-color="#7b5ea7"/></linearGradient></defs><rect width="160" height="100" fill="url(#csBg)"/><circle cx="24" cy="20" r="10" fill="#fff" opacity=".18"/><circle cx="140" cy="18" r="14" fill="#fff" opacity=".12"/><g><rect x="18" y="70" width="44" height="12" rx="6" fill="#ff4f86" stroke="#fff" stroke-width="2"/><rect x="98" y="48" width="44" height="12" rx="6" fill="#4dabff" stroke="#fff" stroke-width="2"/><rect x="58" y="26" width="44" height="12" rx="6" fill="#ff4f86" stroke="#fff" stroke-width="2"/></g><path d="M42 66 L60 40 L80 30" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="4 3" opacity=".7"/><path d="M84 30 L108 44" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="4 3" opacity=".7"/><g><ellipse cx="52" cy="86" rx="12" ry="3.5" fill="#000" opacity=".18"/><circle cx="52" cy="58" r="10" fill="#e03131"/><circle cx="55" cy="55" r="2.2" fill="#fff"/><circle cx="56" cy="55" r="1" fill="#2b2230"/><path d="M44 50 L52 44 L60 50" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M46 66 L50 72 M58 66 L54 72" stroke="#e03131" stroke-width="3" stroke-linecap="round"/></g><g transform="translate(108 74)"><circle cx="0" cy="0" r="13" fill="#fff" opacity=".22" stroke="#fff" stroke-width="2"/><path d="M-5 -2 A7 7 0 0 1 5 -2" fill="none" stroke="#4dabff" stroke-width="2.5" stroke-linecap="round"/><path d="M5 2 A7 7 0 0 1 -5 2" fill="none" stroke="#ff4f86" stroke-width="2.5" stroke-linecap="round"/><polygon points="5,-6 8,-2 2,-2" fill="#4dabff"/><polygon points="-5,6 -8,2 -2,2" fill="#ff4f86"/></g><text x="80" y="96" text-anchor="middle" font-size="9" font-weight="800" fill="#fff">SWAP!</text>' },
{ s: 'k', n: 'Orbit Kompak', d: 'Jaga jarak satelit', c: '#ffd43b', f: orbit, a: '<defs><radialGradient id="orBg" cx="50%" cy="45%" r="70%"><stop offset="0%" stop-color="#3a1f5c"/><stop offset="100%" stop-color="#120a24"/></radialGradient><radialGradient id="orPlanet" cx="35%" cy="35%" r="65%"><stop offset="0%" stop-color="#ffd87a"/><stop offset="100%" stop-color="#ff8a3d"/></radialGradient></defs><rect width="160" height="100" fill="url(#orBg)"/><circle cx="18" cy="16" r="1.5" fill="#fff"/><circle cx="42" cy="28" r="1" fill="#fff" opacity=".8"/><circle cx="146" cy="20" r="1.5" fill="#fff"/><circle cx="132" cy="78" r="1" fill="#fff" opacity=".7"/><circle cx="26" cy="82" r="1.2" fill="#fff" opacity=".8"/><circle cx="86" cy="14" r="1" fill="#fff" opacity=".6"/><ellipse cx="80" cy="52" rx="46" ry="20" fill="none" stroke="#ff7fba" stroke-width="1.5" opacity=".55"/><ellipse cx="80" cy="52" rx="46" ry="20" fill="none" stroke="#fff" stroke-width="3" opacity=".06"/><circle cx="80" cy="52" r="16" fill="url(#orPlanet)"/><circle cx="75" cy="47" r="5" fill="#fff" opacity=".25"/><path d="M64 56 C72 62 90 62 96 54" fill="none" stroke="#d96c2c" stroke-width="2" opacity=".5"/><g><circle cx="126" cy="52" r="8" fill="#1c7ed6"/><circle cx="128" cy="50" r="1.8" fill="#fff"/><circle cx="126" cy="52" r="12" fill="none" stroke="#74c0fc" stroke-width="1.5" opacity=".6"/></g><g><circle cx="34" cy="52" r="8" fill="#e03131"/><circle cx="36" cy="50" r="1.8" fill="#fff"/><circle cx="34" cy="52" r="12" fill="none" stroke="#ff8787" stroke-width="1.5" opacity=".6"/></g><path d="M112 40 C118 36 126 38 132 44" fill="none" stroke="#74c0fc" stroke-width="2" stroke-linecap="round"/><path d="M48 64 C42 68 34 66 28 60" fill="none" stroke="#ff8787" stroke-width="2" stroke-linecap="round"/><text x="80" y="92" text-anchor="middle" font-size="9" font-weight="800" fill="#ffb3d9">SYNC ORBIT</text>' },
      { s: 'k', n: 'Ping Pong Bersama', d: 'Rally, skor & 3 nyawa bersama', c: '#1e3557', f: pong, a: '<rect width="160" height="100" fill="#1b2d4a"/><ellipse cx="80" cy="52" rx="70" ry="38" fill="#2b4c7e" opacity=".45"/><path d="M24 82L46 22H114L136 82Z" fill="#1864ab" stroke="#fff" stroke-width="2.5"/><path d="M24 82L136 82V88L24 88Z" fill="#0f3f6e"/><path d="M80 22V82" stroke="#fff" stroke-width="1.5" stroke-dasharray="4 3" opacity=".8"/><path d="M35 50H125" stroke="#fff" stroke-width="2" opacity=".95"/><path d="M35 45H125v5H35Z" fill="#fff" opacity=".25"/><rect x="44" y="75" width="28" height="8" rx="4" fill="#e03131" stroke="#fff" stroke-width="1.2"/><rect x="56" y="83" width="4" height="7" rx="1.5" fill="#d9a066"/><rect x="88" y="16" width="24" height="7" rx="3.5" fill="#1c7ed6" stroke="#fff" stroke-width="1.2"/><rect x="98" y="10" width="4" height="6" rx="1.5" fill="#d9a066"/><path d="M58 72Q84 52 97 26" stroke="#ffd43b" stroke-width="2.5" stroke-dasharray="4 4" fill="none" opacity=".85"/><circle cx="88" cy="40" r="7" fill="url(#goldg)"/><circle cx="86" cy="38" r="2" fill="#fff" opacity=".8"/>' },
      { s: 'k', n: 'Koin Kompak', d: 'Tali, kombo & permata', c: '#0B4FA8', f: coins, a: '<rect width="160" height="100" fill="url(#skyg)"/><ellipse cx="80" cy="68" rx="64" ry="26" fill="#8c5a2b"/><ellipse cx="80" cy="62" rx="64" ry="24" fill="#40c057"/><ellipse cx="80" cy="60" rx="54" ry="18" fill="#51cf66"/><path d="M46 66Q80 82 114 66" stroke="#fff3bf" stroke-width="3" stroke-dasharray="5 3" fill="none"/><ellipse cx="80" cy="54" rx="11" ry="4" fill="#0003"/><circle cx="80" cy="38" r="13" fill="url(#goldg)" stroke="#fff" stroke-width="1.5"/><text x="80" y="43" text-anchor="middle" font-size="13" font-weight="900" fill="#9c5200">★</text><polygon points="122,22 130,30 122,38 114,30" fill="#ff7fba" stroke="#fff" stroke-width="1.5"/><circle cx="44" cy="58" r="12" fill="url(#p1g)"/><polygon points="44,37 39,47 49,47" fill="#fff"/><circle cx="40" cy="56" r="2" fill="#fff"/><circle cx="48" cy="56" r="2" fill="#fff"/><circle cx="116" cy="58" r="12" fill="url(#p2g)"/><polygon points="116,37 111,47 121,47" fill="#fff"/><circle cx="112" cy="56" r="2" fill="#fff"/><circle cx="120" cy="56" r="2" fill="#fff"/>' },
      { s: 'k', n: 'Dorong Kotak', d: 'Dorong kotak berat bersama', c: '#ffe8cc', f: crates, a: '<rect width="160" height="100" fill="#f8d7a4"/><path d="M0 64H160V100H0Z" fill="#e9c496"/><ellipse cx="128" cy="78" rx="18" ry="8" fill="#51cf66" stroke="#2b8a3e" stroke-width="2"/><ellipse cx="80" cy="80" rx="28" ry="8" fill="#0002"/><rect x="56" y="34" width="40" height="40" rx="3" fill="#c8883a" stroke="#7c4d18" stroke-width="2"/><path d="M56 34L70 22H110L96 34Z" fill="#e6ad63" stroke="#7c4d18" stroke-width="1.8"/><path d="M96 34L110 22V62L96 74Z" fill="#a46924" stroke="#7c4d18" stroke-width="1.8"/><path d="M60 38L92 70M92 38L60 70" stroke="#9c621e" stroke-width="3"/><circle cx="38" cy="60" r="13" fill="url(#p1g)"/><polygon points="38,38 33,48 43,48" fill="#fff"/><circle cx="42" cy="57" r="2" fill="#fff"/><path d="M18 54h8M16 62h10" stroke="#e03131" stroke-width="2.5" stroke-linecap="round"/><circle cx="122" cy="60" r="13" fill="url(#p2g)"/><polygon points="122,38 117,48 127,48" fill="#fff"/><circle cx="118" cy="57" r="2" fill="#fff"/>' },
      { s: 'k', n: 'Lompat Tebing', d: 'Terikat tali, saling jaga', c: '#0B4FA8', f: cliff, a: '<rect width="160" height="100" fill="url(#skyg)"/><circle cx="34" cy="20" r="10" fill="#fff" opacity=".8"/><circle cx="45" cy="22" r="8" fill="#fff" opacity=".8"/><circle cx="124" cy="18" r="9" fill="#fff" opacity=".75"/><path d="M0 58H50L58 100H0Z" fill="#8c6239"/><path d="M0 54H52V62H0Z" fill="#40c057"/><path d="M106 42H160V100H98Z" fill="#7a5230"/><path d="M104 38H160V46H104Z" fill="#51cf66"/><path d="M34 44Q68 78 102 36" stroke="#fff" stroke-width="3" fill="none" stroke-dasharray="5 3"/><circle cx="32" cy="42" r="11" fill="url(#p1g)"/><polygon points="32,22 27,31 37,31" fill="#fff"/><circle cx="35" cy="40" r="2" fill="#fff"/><circle cx="104" cy="30" r="11" fill="url(#p2g)"/><polygon points="104,10 99,19 109,19" fill="#fff"/><circle cx="107" cy="28" r="2" fill="#fff"/><path d="M84 42l8-6M88 48l8-6" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8"/>' },
      { s: 'k', n: 'Kapten & Navigator', d: 'Kemudi dan meriam', c: '#22b8cf', f: seaquest, a: '<rect width="160" height="100" fill="url(#skyg)"/><circle cx="132" cy="22" r="12" fill="#ffe066"/><path d="M0 68Q20 58 40 68T80 68T120 68T160 68V100H0Z" fill="#1098ad"/><path d="M42 58H116L104 76H52Z" fill="#9c622b" stroke="#5c3614" stroke-width="2"/><rect x="76" y="14" width="4" height="44" fill="#5c3614"/><path d="M80 16L114 52H80Z" fill="#fff" stroke="#dee2e6" stroke-width="1.5"/><path d="M80 30L100 30L106 38H80Z" fill="#e03131"/><circle cx="62" cy="52" r="8" fill="url(#p1g)"/><circle cx="94" cy="52" r="8" fill="url(#p2g)"/><rect x="108" y="50" width="14" height="7" rx="3" fill="#343a40"/><circle cx="134" cy="44" r="4.5" fill="#212529"/><path d="M124 49Q129 46 132 45" stroke="#fff" stroke-width="2" stroke-dasharray="3 2" fill="none"/><path d="M0 78Q20 70 40 78T80 78T120 78T160 78V100H0Z" fill="#0c8599" opacity=".85"/><path d="M130 76Q138 62 146 76" fill="#40c057" stroke="#2b8a3e" stroke-width="2"/>' },
      { s: 'd', n: 'Sepak Bola Mini', d: 'Gol, power-up & golden goal', c: '#2f9e44', f: soccer, a: '<rect width="160" height="100" fill="#2b8a3e"/><rect x="0" y="0" width="32" height="100" fill="#37b24d"/><rect x="64" y="0" width="32" height="100" fill="#37b24d"/><rect x="128" y="0" width="32" height="100" fill="#37b24d"/><rect x="10" y="10" width="140" height="80" rx="4" fill="none" stroke="#fff" stroke-width="2.5"/><path d="M80 10V90" stroke="#fff" stroke-width="2"/><circle cx="80" cy="50" r="16" fill="none" stroke="#fff" stroke-width="2"/><rect x="4" y="34" width="10" height="32" fill="#fff3" stroke="#fff" stroke-width="2.5"/><rect x="146" y="34" width="10" height="32" fill="#fff3" stroke="#fff" stroke-width="2.5"/><ellipse cx="48" cy="64" rx="11" ry="4" fill="#0004"/><circle cx="48" cy="54" r="12" fill="url(#p1g)"/><polygon points="48,34 44,43 52,43" fill="#fff"/><ellipse cx="114" cy="48" rx="11" ry="4" fill="#0004"/><circle cx="114" cy="38" r="12" fill="url(#p2g)"/><polygon points="114,18 110,27 118,27" fill="#fff"/><circle cx="80" cy="50" r="8.5" fill="#fff" stroke="#212529" stroke-width="2"/><polygon points="80,45 84,48 82,53 78,53 76,48" fill="#212529"/><path d="M62 52h7M64 47h5" stroke="#ffe066" stroke-width="2" stroke-linecap="round"/>' },
      { s: 'd', n: 'Air Hockey Neon', d: 'Puck makin cepat', c: '#0b0e2d', f: airhockey, a: '<rect width="160" height="100" fill="#090b22"/><rect x="12" y="10" width="136" height="80" rx="14" fill="#10163b" stroke="#ff7fba" stroke-width="3"/><path d="M80 10V90" stroke="#ff7fba" stroke-width="2" opacity=".7"/><circle cx="80" cy="50" r="16" fill="none" stroke="#ff7fba" stroke-width="2" opacity=".7"/><rect x="10" y="34" width="6" height="32" rx="2" fill="#ff4d6d"/><rect x="144" y="34" width="6" height="32" rx="2" fill="#38bdf8"/><circle cx="44" cy="54" r="13" fill="#ff4d6d" stroke="#fff" stroke-width="2"/><circle cx="44" cy="54" r="6" fill="#c9184a"/><circle cx="116" cy="46" r="13" fill="#38bdf8" stroke="#fff" stroke-width="2"/><circle cx="116" cy="46" r="6" fill="#0284c7"/><path d="M56 54L84 44" stroke="#67e8f9" stroke-width="4" stroke-linecap="round" opacity=".55"/><circle cx="86" cy="43" r="6.5" fill="#fff" stroke="#ff7fba" stroke-width="2"/>' },
      { s: 'd', n: 'Sumo Bola', d: 'Dorong lawan sampai jatuh', c: '#3b1840', f: sumo, a: '<rect width="160" height="100" fill="#35193d"/><ellipse cx="80" cy="70" rx="64" ry="22" fill="#868e96"/><ellipse cx="80" cy="62" rx="64" ry="22" fill="#dee2e6" stroke="#fff" stroke-width="2.5"/><ellipse cx="80" cy="62" rx="52" ry="16" fill="none" stroke="#adb5bd" stroke-width="2" stroke-dasharray="6 4"/><circle cx="58" cy="48" r="17" fill="url(#p1g)"/><circle cx="64" cy="44" r="2.5" fill="#fff"/><circle cx="102" cy="48" r="17" fill="url(#p2g)"/><circle cx="96" cy="44" r="2.5" fill="#fff"/><polygon points="80,26 84,38 96,35 86,44 95,54 83,50 80,62 77,50 65,54 74,44 64,35 76,38" fill="#ffd43b" stroke="#ff922b" stroke-width="1.5"/>' },
      { s: 'd', n: 'Tangkap Bintang', d: 'Tangkap bintang, hindari bom', c: '#15193b', f: catchstars, a: '<rect width="160" height="100" fill="#13173a"/><circle cx="20" cy="18" r="1.5" fill="#fff" opacity=".6"/><circle cx="140" cy="22" r="1.5" fill="#fff" opacity=".6"/><circle cx="76" cy="14" r="1.2" fill="#fff" opacity=".5"/><path d="M40 8L40 24" stroke="#ffd43b" stroke-width="2" opacity=".4"/><polygon points="40,14 44,24 54,25 46,32 48,42 40,36 32,42 34,32 26,25 36,24" fill="url(#goldg)" stroke="#fff3bf" stroke-width="1"/><path d="M120 4L120 18" stroke="#ffd43b" stroke-width="2" opacity=".4"/><polygon points="120,10 123,18 131,19 125,24 127,32 120,28 113,32 115,24 109,19 117,18" fill="url(#goldg)" stroke="#fff3bf" stroke-width="1"/><circle cx="82" cy="42" r="10" fill="#212529" stroke="#495057" stroke-width="1.5"/><path d="M82 32Q86 24 92 25" stroke="#ff922b" stroke-width="2.5" fill="none"/><circle cx="93" cy="25" r="3" fill="#ffd43b"/><circle cx="44" cy="78" r="12" fill="url(#p1g)"/><polygon points="44,58 40,67 48,67" fill="#fff"/><circle cx="116" cy="78" r="12" fill="url(#p2g)"/><polygon points="116,58 112,67 120,67" fill="#fff"/>' },
      { s: 'd', n: 'Panahan Duel', d: 'Bidik target bergerak', c: '#d0ebff', f: archery, a: '<rect width="160" height="100" fill="url(#skyg)"/><path d="M0 74Q40 60 80 72T160 70V100H0Z" fill="#51cf66"/><line x1="100" y1="78" x2="108" y2="54" stroke="#7a5230" stroke-width="4"/><line x1="120" y1="78" x2="112" y2="54" stroke="#7a5230" stroke-width="4"/><circle cx="110" cy="44" r="30" fill="#fff" stroke="#868e96" stroke-width="2"/><circle cx="110" cy="44" r="22" fill="#e03131"/><circle cx="110" cy="44" r="14" fill="#fff"/><circle cx="110" cy="44" r="7" fill="#1c7ed6"/><circle cx="110" cy="44" r="3" fill="#ffd43b"/><path d="M22 28Q38 52 22 76" stroke="#7a5230" stroke-width="4" fill="none" stroke-linecap="round"/><line x1="22" y1="28" x2="22" y2="76" stroke="#dee2e6" stroke-width="1.5"/><line x1="34" y1="68" x2="104" y2="46" stroke="#5c3614" stroke-width="3"/><polygon points="109,44 98,43 101,51" fill="#495057"/><polygon points="34,68 25,65 28,72" fill="#e03131"/><polygon points="34,68 30,75 38,73" fill="#1c7ed6"/><path d="M46 58L74 49" stroke="#fff" stroke-width="2" stroke-dasharray="4 3" opacity=".8"/>' }
    ];
    const HOW = `<div class="how">
      <div class="howHead">
        <div>
          <p class="howEyebrow">Mulai dalam 10 detik</p>
          <h2>Cara Main</h2>
        </div>
        <p class="howLead">Satu layar, dua pemain. Cocok dimainkan bareng di HP maupun desktop.</p>
      </div>
      <div class="howGrid">
        <div class="howCard">
          <div class="howStep">01</div>
          <b>Putar layar</b>
          <span>Gunakan mode <b>landscape</b> supaya area kontrol lebih lega dan nyaman.</span>
        </div>
        <div class="howCard">
          <div class="howStep">02</div>
          <b>Geser untuk bergerak</b>
          <span><span class="howP1">Merah</span> main di sisi kiri, <span class="howP2">Biru</span> di sisi kanan.</span>
        </div>
        <div class="howCard">
          <div class="howStep">03</div>
          <b>Tekan AKSI</b>
          <span>Pakailah tombol <b>AKSI</b> untuk dash, smash, tendang, lompat, atau tembak.</span>
        </div>
      </div>
      <div class="howNote"><span class="howNoteLabel">Tips</span><span>Keyboard juga bisa: <b>WASD</b> / <b>Panah</b> + <b>Spasi</b> / <b>Enter</b>.</span></div>
    </div>`;
    let paused = false, ended = false, curGame = null, curMeta = null;
    function clearInputs() { for (const k in K) delete K[k]; T[0].x = T[0].y = T[1].x = T[1].y = 0; DASH[0] = DASH[1] = 0; for (const id in ts) { if (ts[id].el) ts[id].el.remove(); delete ts[id] } }
    function start(f) {
      paused = false; ended = false; curGame = f; curMeta = GAMES.find(g => g.f === f) || null; clearInputs(); $('ov').style.display = 'none'; $('mb').style.display = $('fs').style.display = 'block'; $('zn').style.display = 'flex'; $('dashL').style.display = $('dashR').style.display = 'block'; $('fl').textContent = ''; if (!muted) { Sfx.init(); try { if (AC && AC.state === 'suspended') AC.resume() } catch (e) { } } G = f(); $('rb').style.display = G.reset ? 'block' : 'none';
      try { const d = document.documentElement; if (!document.fullscreenElement && d.requestFullscreen) d.requestFullscreen().then(() => screen.orientation.lock('landscape')).catch(() => { }) } catch (e) { }
      try { navigator.wakeLock.request('screen').catch(() => { }) } catch (e) { }
      if (innerHeight > innerWidth) flash('Putar HP ke landscape ya')
    }
    function pause() {
      if (!G || paused || ended) return; paused = true; clearInputs(); $('dashL').style.display = $('dashR').style.display = 'none'; const o = $('ov'); o.className = ''; o.style.display = 'flex';
      o.innerHTML = `<div class='pop'><div class='hd' style='--g1:#ff6fae;--g2:#ff4f9a'><div class='ic'>II</div><h1>Game Dijeda</h1></div><p class='sub'>${curMeta ? curMeta.n : 'Sedang bermain'}</p><div class='bt'><button id='res' class='pr'>Lanjutkan</button></div><div class='bt'><button id='rst' class='wn'>Ulangi</button><button id='mnu'>Menu</button></div><div class='pz-hint'>Tekan Esc untuk melanjutkan</div></div>`;
      $('res').onclick = resume; $('rst').onclick = () => { if (G && G.reset) { paused = false; $('ov').style.display = 'none'; G.reset() } else if (curGame) start(curGame) }; $('mnu').onclick = menu
    }
    function resume() { if (!paused) return; paused = false; $('ov').style.display = 'none'; $('dashL').style.display = $('dashR').style.display = 'block'; clearInputs() }
    function menu() {
      paused = false; ended = false; curGame = null; curMeta = null; G = null; clear(); pinkAccent(); clearInputs(); C.position.set(0, 6, 9); C.lookAt(0, 0, 0); S.background.set(0xf3a6c8); $('hud').textContent = ''; $('mb').style.display = $('fs').style.display = $('zn').style.display = $('rb').style.display = $('dashL').style.display = $('dashR').style.display = 'none'; window.__dpStarted = true;
      const o = $('ov'); o.className = 'm'; o.style.display = 'flex';
      const ready = GAMES.filter(g => g.f).length;
      const soon = GAMES.filter(g => !g.f).length;
      const tile = (g, i) => `<button class="t" data-i="${i}" style="--c:${g.c}"><div class="art"><svg viewBox="0 0 160 100">${g.a}</svg></div><div class="tMeta"><b>${g.n}</b><small>${g.d}</small></div><div class="tFoot"><span class="bd ${g.f ? 'on' : ''}">${g.f ? 'Main' : 'Segera'}</span><span class="tTag">${g.s === 'k' ? 'Co-op' : 'Duel'}</span></div></button>`;
      const sec = (k, t, sub) => `<section class="sec sec-${k}"><div class="secHeadWrap"><h2 class="secHead"><span class="secDot"></span>${t}</h2><p class="secSub">${sub}</p></div><div class="gr">${GAMES.map((g, i) => g.s === k ? tile(g, i) : '').join('')}</div></section>`;
      o.innerHTML = `<div class='mn'>
        <header class='hero heroSimple'>
          <img class='logoMark' src='DosPlays%20Crown%20Duel%20Logo.png' alt='Logo DosPlays'>
          <p class='heroLead'>Pilih game. Main berdua di satu layar.</p>
          <div class='heroTags'>
            <span class='heroTag'><span class='tagDot blue'></span>2 pemain</span>
            <span class='heroTag'><span class='tagDot pink'></span>1 layar</span>
            <span class='heroTag'><span class='tagDot white'></span>Pilih game lalu main</span>
          </div>
        </header>`
        + sec('k', 'Kerja Sama', 'Satu tim, satu layar.')
        + sec('d', 'Duel', 'Giliran menang ditentukan di sini.')
        + HOW
        + `<footer class='ft'>
          <div class='ftBrand'>DosPlays</div>
          <div class='ftText'>Koleksi mini game 2 pemain dalam satu layar. Main bareng, cepat, dan seru.</div>
          <div class='ftMeta'>© 2026 DosPlays · Dibuat untuk dimainkan berdua</div>
        </footer>
      </div>`;
      o.querySelectorAll('.t').forEach(b => b.onclick = () => { const g = GAMES[b.dataset.i]; g.f ? start(g.f) : flash('Segera hadir: ' + g.n) })
    }
    function end(t, s, f, ic = '★', st = [], nb = false, g = ['#ff922b', '#f06595']) {
      paused = false; ended = true; clearInputs(); $('dashL').style.display = $('dashR').style.display = 'none'; const o = $('ov'); o.className = ''; o.style.display = 'flex';
      o.innerHTML = `<div class='pop'><div class='hd' style='--g1:${g[0]};--g2:${g[1]}'><div class='ic'>${ic}</div><h1>${t}</h1></div>${nb ? "<div class='nb'>Rekor baru!</div>" : ''}<p class='sub'>${s}</p><div class='st'>${st.map(a => `<div><small>${a[0]}</small><b>${a[1]}</b></div>`).join('')}</div><div class='bt'><button id='a' class='pr'>Main lagi</button><button id='m'>Menu</button></div></div>`; $('a').onclick = () => start(f); $('m').onclick = menu
    }
    const bindDash = (id, p) => { const b = $(id); const go = e => { e.preventDefault(); e.stopPropagation(); DASH[p] = 1 }; b.addEventListener('pointerdown', go); };
    bindDash('dashL', 0); bindDash('dashR', 1);
    const syncSnd = () => { $('snd').textContent = muted ? 'Suara: OFF' : 'Suara: ON'; $('snd').setAttribute('aria-pressed', muted ? 'true' : 'false'); };
    try { muted = localStorage.getItem('dosplays-muted') === '1' } catch (e) { }
    syncSnd();
    $('snd').onclick = () => { muted = !muted; try { localStorage.setItem('dosplays-muted', muted ? '1' : '0') } catch (e) { } syncSnd(); if (!muted) Sfx.play(440, .05, 'sine', .04, 120); };
    const unlock = () => { if (!muted) { Sfx.init(); try { if (AC && AC.state === 'suspended') AC.resume() } catch (e) { } } window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock); };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    $('mb').onclick = () => paused ? resume() : pause(); $('rb').onclick = () => { if (G && G.reset) G.reset() }; $('fs').onclick = () => { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen() } catch (e) { } }; addEventListener('contextmenu', e => e.preventDefault());
    let last = 0; (function loop(t) { const dt = Math.min(.05, (t - last) / 1000); last = t; if (G && !paused) G.u(dt); if (!paused && fl > 0) { fl -= dt; if (fl <= 0) $('fl').textContent = '' } R.render(S, C); requestAnimationFrame(loop) })(0);
    menu();
