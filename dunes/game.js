(() => {
  const W = 360; let H = 640;
  const stage = document.getElementById('stage'), cv = document.getElementById('c'), ctx = cv.getContext('2d');
  const overBar = document.getElementById('overBar'), hint = document.getElementById('hint');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DISPLAY = '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif';
  const UI = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const C = { gold: '#d6b062', goldHi: '#f1d79a', goldLo: '#8a6a2c', ink: '#f2eee6', muted: '#a39d92', watch: '#e0533d', violet: '#8f6bff', violetHi: '#b9a6ff', teal: '#3fd0c9', orange: '#f29a3c' };

  let scale = 1;
  function resize() {
    const r = stage.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 3);
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); scale = cv.width / W;
    H = Math.max(560, Math.min(900, Math.round(W * r.height / r.width)));
  }
  new ResizeObserver(resize).observe(stage); resize();

  // ---------- sound: made by the game itself, nothing is downloaded
  const Snd = (() => {
    let ac = null, out = null, noise = null, eng = null, engG = null, engF = null;
    let on = true; try { on = localStorage.getItem('zdune-sound') !== 'off'; } catch (e) {}
    const btn = document.getElementById('sndBtn');
    const paint = () => { btn.setAttribute('aria-pressed', String(on)); btn.textContent = on ? 'Sound on' : 'Sound off'; };
    paint();
    btn.addEventListener('click', () => { on = !on; try { localStorage.setItem('zdune-sound', on ? 'on' : 'off'); } catch (e) {} paint(); btn.blur(); if (on) init(); if (out) out.gain.value = on ? 0.9 : 0; });
    document.addEventListener('visibilitychange', () => { if (ac) { if (document.hidden) ac.suspend(); else if (on) ac.resume(); } });
    function init() {
      if (!on) return;
      if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ac = new AC(); out = ac.createGain(); out.gain.value = 0.9; out.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      eng = ac.createOscillator(); eng.type = 'sawtooth'; engF = ac.createBiquadFilter(); engF.type = 'lowpass'; engF.frequency.value = 500; engG = ac.createGain(); engG.gain.value = 0;
      eng.connect(engF); engF.connect(engG); engG.connect(out); eng.start();
    }
    const ok = () => ac && on;
    function tone(type, f0, f1, dur, vol, when) {
      const t0 = ac.currentTime + (when || 0), o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.setValueAtTime(f0, t0); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + dur + 0.04);
    }
    function hiss(f0, f1, q, dur, vol, when) {
      const t0 = ac.currentTime + (when || 0), s = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = noise; bp.type = 'bandpass'; bp.Q.value = q; bp.frequency.setValueAtTime(f0, t0); bp.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      s.connect(bp); bp.connect(g); g.connect(out); s.start(t0, Math.random() * 0.5); s.stop(t0 + dur + 0.04);
    }
    const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
    return {
      init,
      engine(sp, live) { if (!ac) return; const t0 = ac.currentTime; engG.gain.setTargetAtTime(on && live ? 0.035 + sp * 0.03 : 0, t0, 0.08); eng.frequency.setTargetAtTime(55 + sp * 120, t0, 0.06); engF.frequency.setTargetAtTime(300 + sp * 900, t0, 0.1); },
      zat(n) { if (!ok()) return; const f = 587.33 * Math.pow(2, SCALE[Math.min(SCALE.length - 1, n % SCALE.length)] / 12); tone('triangle', f, f, 0.14, 0.13); },
      shield() { if (ok()) { tone('sine', 220, 660, 0.45, 0.14); tone('triangle', 440, 1320, 0.45, 0.05); } },
      max() { if (ok()) { tone('sine', 110, 41, 0.9, 0.34); hiss(400, 2600, 0.8, 0.8, 0.16); } },
      lock() { if (ok()) { hiss(2500, 2400, 2, 0.04, 0.2); tone('sine', 150, 90, 0.16, 0.26, 0.02); [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone('triangle', f, f, 0.22, 0.1, 0.06 + i * 0.07)); } },
      tunnel() { if (ok()) { hiss(2400, 400, 0.8, 0.6, 0.15); tone('sine', 660, 330, 0.5, 0.07); } },
      seen() { if (ok()) { tone('square', 880, 660, 0.14, 0.07); tone('square', 880, 660, 0.14, 0.07, 0.18); } },
      crash() { if (ok()) { hiss(500, 120, 0.7, 0.45, 0.32); tone('sawtooth', 200, 50, 0.4, 0.12); } },
      land() { if (ok()) { tone('sine', 120, 60, 0.14, 0.24); hiss(700, 300, 1, 0.12, 0.12); } },
      over() { if (ok()) { tone('sawtooth', 300, 55, 0.8, 0.12); } }
    };
  })();

  // ---------- the track: a long loop of short segments, each with a bend and a height
  const SEG = 200, ROADW = 2000, CAMH = 1000, DRAW = 170, CAMD = 1 / Math.tan(50 * Math.PI / 180), PLAYERZ = CAMH * CAMD;
  const MAXSPEED = SEG * 48, GRAV = 26000;
  const segs = [];
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const lastY = () => segs.length ? segs[segs.length - 1].y2 : 0;
  const easeIn = (a, b, p) => a + (b - a) * p * p, easeInOut = (a, b, p) => a + (b - a) * (0.5 - Math.cos(p * Math.PI) / 2);
  function addSeg(curve, y) { const n = segs.length; segs.push({ i: n, y1: lastY(), y2: y, curve, items: [], dark: Math.floor(n / 3) % 2 === 1, tunnel: false, scan: 0, gate: false, p1: {}, p2: {} }); }
  function addRoad(enter, hold, leave, curve, hill) {
    const sy = lastY(), ey = sy + hill * SEG, tot = enter + hold + leave;
    for (let n = 0; n < enter; n++) addSeg(easeIn(0, curve, n / enter), easeInOut(sy, ey, n / tot));
    for (let n = 0; n < hold; n++) addSeg(curve, easeInOut(sy, ey, (enter + n) / tot));
    for (let n = 0; n < leave; n++) addSeg(easeInOut(curve, 0, n / leave), easeInOut(sy, ey, (enter + hold + n) / tot));
  }
  addRoad(20, 20, 20, 0, 0);
  for (let k = 0; k < 34; k++) {
    const r = rnd();
    if (r < 0.26) { const up = 14 + Math.floor(rnd() * 14); addRoad(10, 6, 4, 0, up); addRoad(4, 4, 16, 0, -up * 0.75); }           // a dune to jump
    else { const curve = [0, 2, -2, 3.5, -3.5, 5, -5][Math.floor(rnd() * 7)], hill = [0, 0, 18, -18, 36, -36][Math.floor(rnd() * 6)], len = 18 + Math.floor(rnd() * 24); addRoad(len, len, len, curve, hill); }
  }
  addRoad(40, 40, 40, 0, -lastY() / SEG);
  const N = segs.length, TRACK = N * SEG;
  // what stands on the track: checkpoints, shielded tunnels, watcher scans, and things to pick up
  for (let i = 500; i < N - 60; i += 500) segs[i].gate = true;
  for (const start of [300, 860, 1380, 1930, 2480]) if (start + 90 < N) for (let i = start; i < start + 80; i++) segs[i].tunnel = true;
  for (let i = 150, k = 0; i < N - 60; i += 230, k++) if (!segs[i].tunnel && !segs[i + 36].tunnel) { const side = k % 2 ? 1 : -1; for (let j = i; j < i + 36; j++) { segs[j].scan = side; segs[j].zone = i; } segs[i].tower = true; }
  for (let i = 40; i < N - 20; i += 26) {
    const s = segs[i]; if (s.gate || s.tunnel) continue;
    const r = rnd();
    if (r < 0.5) { const x = (rnd() - 0.5) * 1.3; for (let j = 0; j < 4; j++) segs[(i + j * 4) % N].items.push({ kind: 'zat', x, w: 0.2 }); }
    else if (r < 0.57) s.items.push({ kind: 'shield', x: (rnd() - 0.5) * 1.2, w: 0.24 });
    else if (r < 0.62) s.items.push({ kind: 'max', x: (rnd() - 0.5) * 1.2, w: 0.24 });
    else if (r < 0.74 && i > 80) s.items.push({ kind: 'rock', x: (rnd() - 0.5) * 1.5, w: 0.2 });
  }
  for (let i = 4; i < N; i += 3) { const side = rnd() < 0.5 ? -1 : 1; segs[i].items.push({ kind: rnd() < 0.6 ? 'cactus' : 'boulder', x: side * (1.35 + rnd() * 2.6), scenery: true, v: rnd() }); }

  // ---------- state
  let state = 'menu', t = 0, pos, px, speed, steer, bikeY, bikeVy, air, airT, carried, locked, time, dist, shieldT, maxT, pops, flash, shake, msg, msgT, seenZone, inTunnel, gateN = 0, skyX, gates, dust, bestAir, best = 0;
  try { best = +localStorage.getItem('zdune-best') || 0; } catch (e) {}
  const keys = { left: false, right: false };
  const say = (text, secs) => { msg = text; msgT = secs || 2.2; };
  function pop(text, color) { pops.push({ text, color: color || C.goldHi, life: 1.1, y: 0 }); }
  const groundAt = z => { const s = segs[Math.floor(z / SEG) % N], p = (z % SEG) / SEG; return s.y1 + (s.y2 - s.y1) * p; };
  function newGame() {
    pos = 0; px = 0; speed = 0; steer = 0; bikeY = groundAt(PLAYERZ); bikeVy = 0; air = false; airT = 0; carried = 0; locked = 0; time = 45; dist = 0; shieldT = 0; maxT = 0;
    pops = []; flash = 0; shake = 0; msgT = 0; seenZone = -1; inTunnel = false; skyX = 0; gates = -1; gateN = 0; dust = []; bestAir = 0;
    for (const s of segs) for (const it of s.items) it.taken = false;
    state = 'play'; overBar.hidden = true; hint.hidden = true; say('Hold left or right to steer', 4);
  }

  function update(dt) {
    t += dt;
    if (flash > 0) flash -= dt; if (shake > 0) shake -= dt; if (msgT > 0) msgT -= dt;
    if (pops) { pops.forEach(p => { p.y += 34 * dt; p.life -= dt * 0.9; }); pops = pops.filter(p => p.life > 0); }
    if (dust) { dust.forEach(d => { d.x += d.vx * dt; d.y += d.vy * dt; d.life -= dt; }); dust = dust.filter(d => d.life > 0); }
    if (state !== 'play') { Snd.engine(0, false); return; }
    time -= dt; if (shieldT > 0) shieldT -= dt; if (maxT > 0) maxT -= dt;
    const top = MAXSPEED * (maxT > 0 ? 1.35 : 1), off = Math.abs(px) > 1.05 && !air;
    const goal = off ? top * 0.38 : top;
    speed += (goal - speed) * Math.min(1, dt * (speed > goal ? 2.2 : 0.75));
    const sp = speed / MAXSPEED, zPrev = pos + PLAYERZ;
    pos = (pos + speed * dt) % TRACK; dist += speed * dt;
    const z = pos + PLAYERZ, cur = segs[Math.floor(z / SEG) % N];
    const want = (keys.right ? 1 : 0) - (keys.left ? 1 : 0); steer += (want - steer) * Math.min(1, dt * 9);
    px += steer * dt * 2.1 * Math.min(1, sp + 0.25) * (air ? 0.45 : 1);
    if (!air) px -= cur.curve * sp * sp * dt * 0.42;                       // bends push the bike outward
    px = Math.max(-2.4, Math.min(2.4, px)); skyX += cur.curve * sp * dt * 14;
    // height: the bike follows the ground until the ground drops away faster than gravity, then it flies
    const g = groundAt(z), gPrev = groundAt(zPrev > z ? z : zPrev), slopeV = (g - gPrev) / dt;
    bikeVy -= GRAV * dt; bikeY += bikeVy * dt;
    if (bikeY <= g + 4) {
      if (air) { if (airT > 0.4) { const bonus = Math.round(airT * 5); carried += bonus; pop('Air +' + bonus); bestAir = Math.max(bestAir, airT); } if (airT > 0.2) { Snd.land(); shake = reduce ? 0 : 0.1; for (let i = 0; i < 10; i++) dust.push({ x: (Math.random() - 0.5) * 50, y: 0, vx: (Math.random() - 0.5) * 120, vy: -Math.random() * 60, life: 0.5 }); } }
      bikeY = g; bikeVy = Math.abs(zPrev - z) > TRACK / 2 ? 0 : slopeV; air = false; airT = 0;
    } else if (bikeY > g + 60) { air = true; airT += dt; }
    if (off && Math.random() < 0.5) dust.push({ x: (Math.random() - 0.5) * 30, y: 0, vx: (Math.random() - 0.5) * 60, vy: -30 - Math.random() * 40, life: 0.45 });
    // what the bike meets on this stretch
    const hidden = cur.tunnel;
    if (hidden && !inTunnel) { say('Shielded tunnel. Nobody sees you.'); Snd.tunnel(); flash = 0.1; }
    if (hidden && Math.floor(z / SEG) % 10 === 0 && Math.floor(zPrev / SEG) !== Math.floor(z / SEG)) { carried += 1; }
    inTunnel = hidden;
    if (cur.gate && cur.i !== gates) {
      gates = cur.i; const gain = carried * 2, extra = Math.max(4, 10 - Math.floor(gateN / 2)); gateN++;
      locked += gain; carried = 0; time += extra; flash = 0.18; pop(gain ? 'Locked. +' + gain + ' shielded' : 'Lock it'); pop('+' + extra + ' seconds', C.teal); Snd.lock();
    }
    if (cur.scan && seenZone !== cur.zone && px * cur.scan > 0.04 && Math.abs(px) < 1.1 && !air && shieldT <= 0 && maxT <= 0) {
      seenZone = cur.zone; if (carried > 0) { pop('Seen! ' + carried + ' zats lost', C.watch); carried = 0; } else pop('Seen!', C.watch); shake = reduce ? 0 : 0.18; Snd.seen();
    }
    if (!air) for (const it of cur.items) {
      if (it.taken || it.scenery || Math.abs(px - it.x) > it.w + 0.12) continue;
      it.taken = true;
      if (it.kind === 'zat') { carried++; Snd.zat(carried); }
      else if (it.kind === 'shield') { shieldT = 7; pop('Shielded!', C.violetHi); Snd.shield(); }
      else if (it.kind === 'max') { maxT = 4.5; flash = 0.14; pop('Go Max'); Snd.max(); }
      else if (it.kind === 'rock') { if (maxT > 0) { pop('Smashed through'); } else { speed *= 0.3; const lost = Math.min(carried, 3); carried -= lost; pop(lost ? 'Rock! ' + lost + ' zats dropped' : 'Rock!', C.watch); shake = reduce ? 0 : 0.3; Snd.crash(); } }
    }
    Snd.engine(sp, true);
    if (time <= 0) {
      time = 0; state = 'over'; t = 0; Snd.over(); Snd.engine(0, false);
      if (locked > best) { best = locked; try { localStorage.setItem('zdune-best', best); } catch (e) {} }
      setTimeout(() => { if (state === 'over') overBar.hidden = false; }, 700);
    }
  }

  // ---------- drawing
  let HORIZ = 280;
  function project(p, y, zw, camX, camY, camZ) { const cz = zw - camZ; p.cz = cz; p.sc = CAMD / cz; p.x = W / 2 + p.sc * -camX * W / 2; p.y = HORIZ - p.sc * (y - camY) * W / 2; p.w = p.sc * ROADW * W / 2; }
  function poly(x1, y1, x2, y2, x3, y3, x4, y4, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4); ctx.closePath(); ctx.fill(); }
  const hash = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

  function drawSky() {
    const g = ctx.createLinearGradient(0, 0, 0, HORIZ + 10); g.addColorStop(0, '#0b0d1c'); g.addColorStop(0.55, '#1c1838'); g.addColorStop(0.85, '#4a2c4a'); g.addColorStop(1, '#b0683a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, HORIZ + 12);
    for (let i = 0; i < 70; i++) { const x = ((i * 97 - skyX * 0.3) % W + W) % W, y = (i * 61) % (HORIZ - 30), tw = reduce ? 1 : 0.6 + 0.4 * Math.sin(t * (1.2 + (i % 5) * 0.4) + i); ctx.fillStyle = `rgba(241,215,154,${0.5 * tw})`; ctx.beginPath(); ctx.arc(x, y, i % 4 === 0 ? 1.3 : 0.8, 0, Math.PI * 2); ctx.fill(); }
    const mx = ((W * 0.7 - skyX * 0.6) % (W * 2) + W * 2) % (W * 2) - W * 0.4, my = HORIZ * 0.34;
    const halo = ctx.createRadialGradient(mx, my, 20, mx, my, 110); halo.addColorStop(0, 'rgba(241,215,154,0.28)'); halo.addColorStop(1, 'rgba(241,215,154,0)'); ctx.fillStyle = halo; ctx.fillRect(mx - 120, my - 120, 240, 240);
    const mg = ctx.createRadialGradient(mx - 10, my - 10, 4, mx, my, 34); mg.addColorStop(0, '#fff3cf'); mg.addColorStop(1, '#d6b062'); ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mx, my, 34, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(91,67,22,0.5)'; ctx.lineWidth = 4; ctx.lineJoin = 'miter'; ctx.beginPath(); ctx.moveTo(mx - 11, my - 11); ctx.lineTo(mx + 11, my - 11); ctx.lineTo(mx - 11, my + 11); ctx.lineTo(mx + 11, my + 11); ctx.stroke();   // a Z in the moon
    for (const [par, amp, col, k] of [[1.0, 46, '#3a2440', 0.013], [1.8, 30, '#2a1b2c', 0.021]]) {      // far dunes slide as the road bends
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, HORIZ + 12);
      for (let x = 0; x <= W; x += 6) { const wx = (x + skyX * par) * k; ctx.lineTo(x, HORIZ + 4 - (Math.sin(wx) * 0.5 + Math.sin(wx * 2.3 + 1.7) * 0.3 + Math.sin(wx * 5.1) * 0.2 + 1) * 0.5 * amp); }
      ctx.lineTo(W, HORIZ + 12); ctx.fill();
    }
  }

  function drawItem(it, p, clip, seg) {
    const sc = p.sc * W / 2, x = p.x + sc * it.x * ROADW, y = p.y;
    const U = sc * 100;                                     // one hundred world units, in pixels
    if (U < 0.25 || y - U * 12 > clip) return;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, clip); ctx.clip();
    if (it.kind === 'zat') {
      const r = U * 1.5, cy = y - r * 1.5, sq = Math.abs(Math.cos(t * 3 + seg.i)) * 0.8 + 0.2;
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(x, y, r * 0.8, r * 0.25, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C.gold; ctx.beginPath(); ctx.ellipse(x, cy, r * sq, r, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f6e2ac'; ctx.beginPath(); ctx.ellipse(x, cy, r * 0.72 * sq, r * 0.72, 0, 0, Math.PI * 2); ctx.fill();
    } else if (it.kind === 'shield' || it.kind === 'max') {
      const r = U * 2.3, cy = y - r * 1.5 + Math.sin(t * 4) * r * 0.1, col = it.kind === 'shield' ? C.violet : C.orange;
      ctx.fillStyle = it.kind === 'shield' ? 'rgba(143,107,255,0.3)' : 'rgba(242,154,60,0.3)'; ctx.beginPath(); ctx.arc(x, cy, r * 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, cy, r, 0, Math.PI * 2); ctx.fill();
      if (it.kind === 'shield') { ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1, r * 0.16); ctx.beginPath(); ctx.moveTo(x, cy - r * 0.55); ctx.quadraticCurveTo(x + r * 0.5, cy - r * 0.45, x + r * 0.5, cy - r * 0.25); ctx.quadraticCurveTo(x + r * 0.5, cy + r * 0.3, x, cy + r * 0.6); ctx.quadraticCurveTo(x - r * 0.5, cy + r * 0.3, x - r * 0.5, cy - r * 0.25); ctx.quadraticCurveTo(x - r * 0.5, cy - r * 0.45, x, cy - r * 0.55); ctx.stroke(); }
      else if (r > 5) { ctx.font = `800 ${r * 0.62}px ${UI}`; ctx.fillStyle = '#3d2c0c'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('MAX', x, cy + 0.5); }
    } else if (it.kind === 'rock' || it.kind === 'boulder') {
      const r = U * (it.kind === 'rock' ? 2.6 : 3 + it.v * 4);
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x, y, r * 1.2, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = it.kind === 'rock' ? '#6a5540' : '#3d2f33'; ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x - r * 0.7, y - r * 0.9); ctx.lineTo(x - r * 0.1, y - r * 1.3); ctx.lineTo(x + r * 0.7, y - r); ctx.lineTo(x + r, y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = it.kind === 'rock' ? '#8b7355' : '#52404a'; ctx.beginPath(); ctx.moveTo(x - r * 0.7, y - r * 0.9); ctx.lineTo(x - r * 0.1, y - r * 1.3); ctx.lineTo(x + r * 0.1, y - r * 0.6); ctx.lineTo(x - r * 0.5, y - r * 0.4); ctx.closePath(); ctx.fill();
      if (it.kind === 'rock') { ctx.strokeStyle = C.watch; ctx.lineWidth = Math.max(1, r * 0.08); ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x - r * 0.7, y - r * 0.9); ctx.lineTo(x - r * 0.1, y - r * 1.3); ctx.lineTo(x + r * 0.7, y - r); ctx.lineTo(x + r, y); ctx.stroke(); }
    } else if (it.kind === 'cactus') {
      const h = U * (7 + it.v * 6), w = h * 0.13;
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(x, y, w * 2.4, w * 0.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#1f3a2e'; ctx.lineCap = 'round'; ctx.lineWidth = w * 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h); ctx.stroke();
      ctx.lineWidth = w * 1.4; ctx.beginPath(); ctx.moveTo(x, y - h * 0.45); ctx.lineTo(x - w * 3, y - h * 0.45); ctx.lineTo(x - w * 3, y - h * 0.75); ctx.moveTo(x, y - h * 0.6); ctx.lineTo(x + w * 3, y - h * 0.6); ctx.lineTo(x + w * 3, y - h * 0.9); ctx.stroke();
      ctx.strokeStyle = 'rgba(214,176,98,0.35)'; ctx.lineWidth = Math.max(0.6, w * 0.3); ctx.beginPath(); ctx.moveTo(x - w * 0.6, y); ctx.lineTo(x - w * 0.6, y - h); ctx.stroke(); ctx.lineCap = 'butt';
    }
    ctx.restore();
  }
  function drawGate(p, clip) {                              // a Lock it checkpoint arching over the road
    const w = p.w * 1.25, h = p.sc * W / 2 * 1500, x = p.x, y = p.y, bar = h * 0.2;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, clip); ctx.clip();
    ctx.fillStyle = C.goldLo; ctx.fillRect(x - w - bar * 0.25, y - h, bar * 0.5, h); ctx.fillRect(x + w - bar * 0.25, y - h, bar * 0.5, h);
    ctx.fillStyle = '#17151c'; ctx.fillRect(x - w, y - h, w * 2, bar); ctx.strokeStyle = C.gold; ctx.lineWidth = Math.max(1, bar * 0.08); ctx.strokeRect(x - w, y - h, w * 2, bar);
    if (bar > 7) { ctx.font = `italic 600 ${bar * 0.62}px ${DISPLAY}`; ctx.fillStyle = C.goldHi; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('Lock it', x, y - h + bar * 0.52); }
    ctx.restore();
  }
  function drawArch(p, clip, near) {                        // one rib of a shielded tunnel
    const w = p.w * 1.3, h = p.sc * W / 2 * 1700, x = p.x, y = p.y, th = Math.min(16, Math.max(1.5, p.sc * W / 2 * 240));
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, clip); ctx.clip();
    ctx.strokeStyle = near ? 'rgba(143,107,255,0.9)' : 'rgba(143,107,255,0.75)'; ctx.lineWidth = th; ctx.beginPath(); ctx.moveTo(x - w, y); ctx.lineTo(x - w, y - h * 0.5); ctx.ellipse(x, y - h * 0.5, w, h * 0.5, 0, Math.PI, 0); ctx.lineTo(x + w, y); ctx.stroke();
    ctx.strokeStyle = 'rgba(200,185,255,0.8)'; ctx.lineWidth = Math.max(0.6, th * 0.2); ctx.stroke();
    ctx.restore();
  }
  function drawTower(p, side, clip) {                       // a watcher at the roadside
    const u = p.sc * W / 2 * 100, x = p.x + side * p.w * 1.3, y = p.y, h = u * 16;
    if (u < 0.2) return;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, clip); ctx.clip();
    ctx.fillStyle = '#1c1b21'; ctx.fillRect(x - u * 1.2, y - h, u * 2.4, h); ctx.fillStyle = '#34313d'; ctx.fillRect(x - u * 2.2, y - h - u * 2.6, u * 4.4, u * 3.2);
    ctx.fillStyle = 'rgba(224,83,61,0.3)'; ctx.beginPath(); ctx.arc(x, y - h - u, u * 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C.watch; ctx.beginPath(); ctx.arc(x, y - h - u, u * 0.9, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawWorld() {
    HORIZ = Math.round(H * 0.44);
    drawSky();
    const baseI = Math.floor(pos / SEG) % N, basePct = (pos % SEG) / SEG;
    const gHere = groundAt(pos + PLAYERZ), camY = gHere + CAMH + (bikeY - gHere) * 0.55;
    let x = 0, dx = -segs[baseI].curve * basePct, maxy = H;
    const vis = [];
    for (let n = 0; n < DRAW; n++) {
      const s = segs[(baseI + n) % N], loop = s.i < baseI ? TRACK : 0, camX = px * ROADW - x;
      project(s.p1, s.y1, s.i * SEG + loop, camX, camY, pos); project(s.p2, s.y2, (s.i + 1) * SEG + loop, camX - dx, camY, pos);
      x += dx; dx += s.curve; s.clip = maxy; vis.push(s);
      if (s.p1.cz <= CAMD || s.p2.y >= s.p1.y || s.p2.y >= maxy) continue;
      const a = s.p1, b = s.p2, fog = Math.min(1, Math.pow(n / DRAW, 2.2) * 1.1);
      ctx.fillStyle = s.dark ? '#3a2a1c' : '#422f1e'; ctx.fillRect(0, b.y, W, a.y - b.y + 1);                                                // sand
      poly(a.x - a.w * 1.1, a.y, a.x + a.w * 1.1, a.y, b.x + b.w * 1.1, b.y, b.x - b.w * 1.1, b.y, s.dark ? C.goldLo : '#2a2118');           // gold edge stripes
      poly(a.x - a.w, a.y, a.x + a.w, a.y, b.x + b.w, b.y, b.x - b.w, b.y, s.tunnel ? (s.dark ? '#2a2150' : '#2f265a') : (s.dark ? '#241d18' : '#2a221b'));   // the track
      if (s.dark) poly(a.x - a.w * 0.03, a.y, a.x + a.w * 0.03, a.y, b.x + b.w * 0.03, b.y, b.x - b.w * 0.03, b.y, 'rgba(214,176,98,0.35)');
      if (s.scan) { const k = s.scan, pulse = 0.28 + 0.14 * Math.sin(t * 9 + s.i * 0.8); poly(a.x, a.y, a.x + k * a.w, a.y, b.x + k * b.w, b.y, b.x, b.y, `rgba(224,83,61,${pulse})`); }   // the half of the road a watcher is scanning
      if (fog > 0.02) { ctx.fillStyle = `rgba(120,72,60,${fog * 0.85})`; ctx.fillRect(0, b.y, W, a.y - b.y + 1); }
      maxy = b.y;
    }
    for (let n = vis.length - 1; n > 0; n--) {               // things on the track, far to near
      const s = vis[n], p = s.p1; if (p.cz <= CAMD * 1.2) continue;
      if (s.tower) { drawTower(p, -1, s.clip); drawTower(p, 1, s.clip); }
      for (const it of s.items) if (!it.taken) drawItem(it, p, s.clip, s);
      if (s.gate) drawGate(p, s.clip);
      if (s.tunnel && s.i % 2 === 0 && n > 2) drawArch(p, s.clip, n < 6);
    }
    if (inTunnel) { const a = 0.22 + 0.05 * Math.sin(t * 6); ctx.fillStyle = `rgba(90,60,200,${a})`; ctx.fillRect(0, 0, W, H); }
  }

  function drawBike() {
    const gHere = groundAt(pos + PLAYERZ), lift = Math.min(130, (bikeY - gHere) * 0.45 * (W / 2) / CAMH), by = HORIZ + W / 2 - 4, y = by - lift;
    ctx.fillStyle = `rgba(0,0,0,${0.45 - Math.min(0.3, lift / 300)})`; ctx.beginPath(); ctx.ellipse(W / 2, by + 4, 30 - Math.min(14, lift / 8), 7, 0, 0, Math.PI * 2); ctx.fill();
    for (const d of dust) { ctx.fillStyle = `rgba(190,150,100,${d.life})`; ctx.beginPath(); ctx.arc(W / 2 + d.x, by + d.y, 3 + (0.5 - d.life) * 10, 0, Math.PI * 2); ctx.fill(); }
    if (inTunnel) { ctx.font = 'italic 600 15px ' + DISPLAY; ctx.fillStyle = C.violetHi; ctx.textAlign = 'center'; ctx.fillText('shielded', W / 2, by - 30); return; }   // nobody sees the rider in a tunnel
    ctx.save(); ctx.translate(W / 2, y); ctx.rotate(steer * 0.22 + (air ? Math.sin(t * 3) * 0.04 : 0)); const bob = air ? 0 : Math.sin(t * 40) * Math.min(1, speed / MAXSPEED) * 1.2; ctx.translate(0, bob);
    if (shieldT > 0 || maxT > 0) { const col = maxT > 0 ? '242,154,60' : '143,107,255', a = 0.5 + 0.25 * Math.sin(t * 10); ctx.strokeStyle = `rgba(${col},${a})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, -44, 44, 58, 0, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = `rgba(${col},${a * 0.12})`; ctx.fill(); }
    if (maxT > 0) for (let i = 0; i < 3; i++) { ctx.fillStyle = `rgba(242,154,60,${0.6 - i * 0.18})`; ctx.beginPath(); ctx.moveTo(-5, -4); ctx.lineTo(0, 14 + i * 9 + Math.random() * 8); ctx.lineTo(5, -4); ctx.fill(); }
    ctx.fillStyle = '#121116'; ctx.beginPath(); ctx.ellipse(0, -11, 9.5, 12, 0, 0, Math.PI * 2); ctx.fill();                       // rear tyre
    ctx.strokeStyle = '#2f2c36'; ctx.lineWidth = 1.5; for (let i = -2; i <= 2; i++) { const yy = -11 + i * 4.4 + ((t * speed / 300) % 4.4); ctx.beginPath(); ctx.moveTo(-8, yy); ctx.lineTo(8, yy); ctx.stroke(); }
    ctx.fillStyle = C.gold; ctx.beginPath(); ctx.moveTo(-9, -24); ctx.quadraticCurveTo(0, -31, 9, -24); ctx.lineTo(7, -19); ctx.quadraticCurveTo(0, -24, -7, -19); ctx.closePath(); ctx.fill();   // fender
    ctx.fillStyle = '#1c1a22'; ctx.beginPath(); ctx.moveTo(-11, -27); ctx.lineTo(11, -27); ctx.lineTo(8, -40); ctx.lineTo(-8, -40); ctx.closePath(); ctx.fill();                                  // seat
    ctx.strokeStyle = '#1c1a22'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-9, -36); ctx.lineTo(-16, -18); ctx.moveTo(9, -36); ctx.lineTo(16, -18); ctx.stroke();        // legs
    ctx.fillStyle = '#f2eee6'; ctx.beginPath(); ctx.ellipse(-17, -15, 4.5, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(17, -15, 4.5, 6, 0, 0, Math.PI * 2); ctx.fill();           // boots
    const tg = ctx.createLinearGradient(-15, -72, 15, -38); tg.addColorStop(0, '#2a2731'); tg.addColorStop(1, '#141218');
    ctx.fillStyle = tg; ctx.beginPath(); ctx.moveTo(-13, -40); ctx.lineTo(13, -40); ctx.lineTo(16, -66); ctx.quadraticCurveTo(0, -74, -16, -66); ctx.closePath(); ctx.fill();                      // jacket
    ctx.strokeStyle = C.gold; ctx.lineWidth = 2.6; ctx.lineJoin = 'miter'; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(-6, -62); ctx.lineTo(6, -62); ctx.lineTo(-6, -48); ctx.lineTo(6, -48); ctx.stroke();   // a Z on the back
    ctx.strokeStyle = '#1c1a22'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-14, -63); ctx.lineTo(-24, -52); ctx.moveTo(14, -63); ctx.lineTo(24, -52); ctx.stroke();      // arms
    ctx.strokeStyle = '#5b5866'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-28, -52); ctx.lineTo(28, -52); ctx.stroke(); ctx.lineCap = 'butt';                                               // handlebar
    const hg = ctx.createRadialGradient(-4, -84, 2, 0, -80, 13); hg.addColorStop(0, '#fbeec3'); hg.addColorStop(1, C.gold);
    ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(0, -79, 12, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#17151c'; ctx.fillRect(-12, -80, 24, 3);                                             // helmet
    ctx.restore();
  }

  function centerText(txt, y, font, color) { ctx.font = font; ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText(txt, W / 2, y); }
  function drawHud() {
    if (state === 'play' || state === 'over') {
      const tt = Math.ceil(time);
      centerText(String(tt), 70, '600 50px ' + DISPLAY, time < 8 ? C.watch : C.ink); centerText('SECONDS', 88, '600 10px ' + UI, C.gold);
      ctx.font = '600 13px ' + UI; ctx.textAlign = 'left'; ctx.fillStyle = C.goldHi; ctx.fillText(carried + ' carried', 18, 34); ctx.fillStyle = C.gold; ctx.fillText(locked + ' shielded', 18, 54);
      ctx.fillStyle = C.muted; ctx.font = '500 11px ' + UI; ctx.fillText(Math.round(speed / MAXSPEED * 140) + ' km/h  ·  ' + (dist / 247000).toFixed(1) + ' km', 18, 72);
      let y = 112; const tag = (txt, col) => { ctx.font = '600 12px ' + UI; ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.fillText(txt, W / 2, y); y += 16; };
      if (shieldT > 0) tag('Shield on · ' + Math.ceil(shieldT) + 's', C.violetHi); if (maxT > 0) tag('Go Max', C.orange);
      if (msgT > 0 && state === 'play') { ctx.globalAlpha = Math.min(1, msgT * 2); tag(msg, C.goldHi); ctx.globalAlpha = 1; }
      pops.forEach((p, i) => { ctx.globalAlpha = Math.min(1, p.life * 2); centerText(p.text, HORIZ + 60 - p.y - i * 0, 'italic 600 19px ' + DISPLAY, p.color); }); ctx.globalAlpha = 1;
    }
    if (state === 'menu') {
      ctx.fillStyle = 'rgba(13,13,18,0.6)'; ctx.fillRect(0, 0, W, H);
      centerText('Zcash', 130, 'italic 600 22px ' + DISPLAY, C.gold);
      centerText('Zecky Dunes', 184, '600 46px ' + DISPLAY, C.ink);
      centerText('Ride the night desert. Stack zats.', 220, '400 14px ' + UI, C.muted);
      centerText('Lock it gates shield them and add time.', 240, '400 14px ' + UI, C.muted);
      centerText('Stay off the red half: a watcher is scanning.', 260, '400 14px ' + UI, C.muted);
      centerText('In a shielded tunnel, nobody sees you.', 280, '400 14px ' + UI, C.violetHi);
      centerText('Steer: hold the left or right side · arrow keys', 322, '400 12.5px ' + UI, C.gold);
      const pulse = reduce ? 1 : 0.6 + 0.4 * Math.sin(t * 4);
      centerText('Tap or press Enter to ride', 372, '600 14px ' + UI, `rgba(241,215,154,${pulse})`);
      if (best) centerText('Best: ' + best + ' zats shielded', 394, '400 12px ' + UI, C.muted);
      centerText('Points only. No wallet, no real funds.', H - 30, '400 11.5px ' + UI, C.muted);
    }
    if (state === 'over') {
      const a = Math.min(1, t * 3); ctx.fillStyle = `rgba(13,13,18,${0.76 * a})`; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = a;
      centerText('Out of time', 210, '600 44px ' + DISPLAY, C.ink);
      centerText(locked + ' zats shielded', 248, '600 22px ' + DISPLAY, C.goldHi);
      centerText((dist / 247000).toFixed(1) + ' km' + (carried ? ' · ' + carried + ' carried zats lost' : '') + (bestAir > 0.4 ? ' · ' + bestAir.toFixed(1) + 's air' : ''), 272, '400 13px ' + UI, C.muted);
      centerText(locked >= best && locked > 0 ? 'New best' : 'Best: ' + best, 296, '600 13px ' + UI, C.gold);
      centerText('Out there, Zcash keeps you shielded.', 344, 'italic 500 17px ' + DISPLAY, C.goldHi);
      ctx.globalAlpha = 1;
    }
  }
  function draw() {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.save(); if (shake > 0) ctx.translate((Math.random() - 0.5) * 22 * shake, (Math.random() - 0.5) * 22 * shake);
    drawWorld(); if (state !== 'menu') drawBike(); ctx.restore();
    const vg = ctx.createRadialGradient(W / 2, H * 0.5, H * 0.3, W / 2, H * 0.5, H * 0.78); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.4)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    if (flash > 0) { ctx.fillStyle = `rgba(241,215,154,${flash})`; ctx.fillRect(0, 0, W, H); }
    drawHud();
  }
  pos = 0; px = 0; speed = 0; steer = 0; bikeY = groundAt(PLAYERZ); bikeVy = 0; air = false; carried = 0; locked = 0; time = 45; dist = 0; shieldT = 0; maxT = 0; pops = []; dust = []; flash = 0; shake = 0; msgT = 0; inTunnel = false; skyX = 0; bestAir = 0;
  let last = performance.now();
  function loop(now) { const dt = Math.max(0, Math.min(0.033, (now - last) / 1000)); last = now; if (state === 'menu') { pos = (pos + SEG * 14 * dt) % TRACK; bikeY = groundAt(pos + PLAYERZ); t += dt; } else update(dt); draw(); requestAnimationFrame(loop); }
  requestAnimationFrame(loop);

  // ---------- input: hold the left or right half of the screen to steer
  const touches = new Map();
  const sync = () => { const v = [...touches.values()]; keys.left = v.includes(-1) || kb.left; keys.right = v.includes(1) || kb.right; };
  const kb = { left: false, right: false };
  stage.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    e.preventDefault(); stage.focus({ preventScroll: true }); Snd.init();
    if (state === 'menu') { newGame(); return; }
    const r = stage.getBoundingClientRect(); touches.set(e.pointerId, e.clientX < r.left + r.width / 2 ? -1 : 1); sync();
  });
  const lift = e => { if (touches.delete(e.pointerId)) sync(); };
  window.addEventListener('pointerup', lift); window.addEventListener('pointercancel', lift);
  window.addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('button')) return;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') { kb.left = true; e.preventDefault(); Snd.init(); }
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') { kb.right = true; e.preventDefault(); Snd.init(); }
    else if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat) { e.preventDefault(); Snd.init(); if (state === 'menu' || (state === 'over' && t > 0.7)) newGame(); }
    sync();
  });
  window.addEventListener('keyup', e => { if (e.code === 'ArrowLeft' || e.code === 'KeyA') kb.left = false; else if (e.code === 'ArrowRight' || e.code === 'KeyD') kb.right = false; sync(); });
  window.addEventListener('blur', () => { kb.left = kb.right = false; touches.clear(); sync(); });
  document.getElementById('againBtn').addEventListener('click', e => { e.currentTarget.blur(); newGame(); stage.focus({ preventScroll: true }); });
  document.getElementById('copyBtn').addEventListener('click', e => {
    const btn = e.currentTarget, text = `${locked} zats shielded over ${(dist / 247000).toFixed(1)} km in Zecky Dunes. Zm! 🛡️ $ZEC`;
    const done = () => { btn.textContent = 'Copied'; setTimeout(() => { btn.textContent = 'Copy my score'; }, 1600); };
    const show = () => { hint.textContent = text; hint.hidden = false; };
    try { navigator.clipboard.writeText(text).then(done, show); } catch (err) { show(); }
  });
})();
