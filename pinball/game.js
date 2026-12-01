(() => {
  const W = 360; let H = 640;
  const TW = 400, TH = 720, R = 9;                     // the table, in its own flat coordinates
  const stage = document.getElementById('stage'), cv = document.getElementById('c'), ctx = cv.getContext('2d');
  const overBar = document.getElementById('overBar'), hint = document.getElementById('hint');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DISPLAY = '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif';
  const UI = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const C = { gold: '#d6b062', goldHi: '#f1d79a', goldLo: '#8a6a2c', ink: '#f2eee6', muted: '#a39d92', watch: '#e0533d', night: '#0d0d12', teal: '#3fd0c9', pink: '#e85aa0', violet: '#8f6bff', orange: '#f29a3c' };
  const BUMP = [['#3fd0c9', '#1c6e6a', '63,208,201'], ['#e85aa0', '#7a2550', '232,90,160'], ['#8f6bff', '#3f2c8a', '143,107,255']];
  const POOL = 176;                                     // everything above this line is the shielded pool: the ball cannot be seen there

  let scale = 1;
  function resize() {
    const r = stage.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 3);
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); scale = cv.width / W;
    H = Math.max(560, Math.min(900, Math.round(W * r.height / r.width)));
  }
  new ResizeObserver(resize).observe(stage); resize();

  // ---------- sound: every effect is made by the game itself, nothing is downloaded
  const Snd = (() => {
    let ac = null, out = null, noise = null;
    let on = true; try { on = localStorage.getItem('zpin-sound') !== 'off'; } catch (e) {}
    const btn = document.getElementById('sndBtn');
    const paint = () => { btn.setAttribute('aria-pressed', String(on)); btn.textContent = on ? 'Sound on' : 'Sound off'; };
    paint();
    btn.addEventListener('click', () => { on = !on; try { localStorage.setItem('zpin-sound', on ? 'on' : 'off'); } catch (e) {} paint(); btn.blur(); if (on) init(); if (out) out.gain.value = on ? 0.9 : 0; });
    document.addEventListener('visibilitychange', () => { if (ac) { if (document.hidden) ac.suspend(); else if (on) ac.resume(); } });
    function init() {
      if (!on) return;
      if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ac = new AC(); out = ac.createGain(); out.gain.value = 0.9; out.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const ok = () => ac && on;
    function tone(type, f0, f1, dur, vol, when) {
      const t0 = ac.currentTime + (when || 0), o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.setValueAtTime(f0, t0); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + dur + 0.04);
    }
    function hiss(f0, f1, q, dur, vol, when) {
      const t0 = ac.currentTime + (when || 0), s = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = noise; bp.type = 'bandpass'; bp.Q.value = q; bp.frequency.setValueAtTime(f0, t0); bp.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      s.connect(bp); bp.connect(g); g.connect(out); s.start(t0, Math.random() * 0.5); s.stop(t0 + dur + 0.04);
    }
    return {
      init,
      flip() { if (ok()) { hiss(1800, 900, 1.5, 0.05, 0.2); tone('sine', 150, 90, 0.07, 0.16); } },
      bumper(i) { if (ok()) { tone('triangle', [392, 493.88, 587.33][i % 3], [784, 987.77, 1174.66][i % 3], 0.13, 0.16); hiss(2500, 1200, 2, 0.05, 0.1); } },
      sling() { if (ok()) { tone('square', 220, 440, 0.07, 0.05); hiss(1500, 700, 1.5, 0.05, 0.12); } },
      target() { if (ok()) { tone('triangle', 880, 880, 0.2, 0.13); tone('sine', 1760, 1760, 0.12, 0.05); } },
      lane() { if (ok()) tone('sine', 1046.5, 1568, 0.14, 0.1); },
      wall(v) { if (ok() && v > 260) hiss(900, 500, 1, 0.04, Math.min(0.14, v / 6000)); },
      launch(p) { if (ok()) { hiss(300, 1600 + p * 1200, 0.9, 0.45, 0.22); tone('sine', 80, 160 + p * 120, 0.3, 0.18); } },
      fanfare() { if (ok()) [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => tone('triangle', f, f, 0.2, 0.12, i * 0.08)); },
      max() { if (ok()) { tone('sine', 110, 41, 0.9, 0.36); [392, 587.33, 783.99].forEach((f, i) => tone('triangle', f, f, 0.5, 0.07, 0.1 + i * 0.06)); } },
      save() { if (ok()) { tone('triangle', 440, 880, 0.35, 0.14); tone('sine', 660, 1320, 0.35, 0.06); } },
      pool() { if (ok()) { hiss(2400, 500, 0.8, 0.5, 0.14); tone('sine', 660, 330, 0.5, 0.08); } },
      drain() { if (ok()) { tone('sawtooth', 300, 55, 0.7, 0.13); hiss(400, 120, 0.7, 0.5, 0.2); } }
    };
  })();

  // ---------- the table
  const segs = [], posts = [];
  const seg = (x1, y1, x2, y2, o) => { const s = Object.assign({ x1, y1, x2, y2, e: 0.42, h: 16 }, o || {}); segs.push(s); return s; };
  const post = (x, y, r) => posts.push({ x, y, r: r || 4 });
  const MX = x => 370 - x;                             // mirror across the playfield's centre line
  seg(20, 165, 20, 745, { long: true }); seg(385, 165, 385, 700, { long: true }); seg(350, 205, 350, 745, { long: true }); seg(350, 700, 385, 700, { e: 0.15, h: 0 });
  const arcPts = [];
  { const cx = 202.5, cy = 165, rr = 182.5, n = 20; for (let i = 0; i <= n; i++) { const a = Math.PI + i * Math.PI / n; arcPts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); } for (let i = 0; i < n; i++) { const a = Math.PI + i * Math.PI / n, b = Math.PI + (i + 1) * Math.PI / n; seg(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, cx + Math.cos(b) * rr, cy + Math.sin(b) * rr, { e: 0.25, long: true, h: 18 }); } }
  const gate = seg(350, 205, 366, 86, { e: 0.3, gate: true, h: 12 });
  for (const x of [157, 213]) { seg(x, 116, x, 156, { h: 12 }); post(x, 116, 3); post(x, 156, 3); }
  for (const m of [x => x, MX]) {
    seg(m(46), 520, m(46), 600, { h: 12 }); seg(m(46), 600, m(104), 633, { h: 12 }); post(m(46), 520);
    seg(m(78), 505, m(78), 580, { h: 14 }); seg(m(78), 580, m(122), 603, { h: 14 });
    seg(m(78), 505, m(122), 603, { kick: true, e: 0.3, h: 14, side: m(0) === 0 ? 0 : 1 });
    post(m(78), 505); post(m(78), 580); post(m(122), 603);
  }
  const bumpers = [{ x: 125, y: 262, r: 22 }, { x: 245, y: 262, r: 22 }, { x: 185, y: 342, r: 22 }].map((b, i) => Object.assign(b, { i, lit: 0 }));
  const eye = { x: 185, y: 200, r: 13, lit: 0 };       // the watcher: hit it to blind it
  const targets = [];
  'LOCK'.split('').forEach((ch, i) => targets.push({ bank: 'lock', ch, x: 36, y: 300 + i * 36, nx: 1, on: false }));
  'MAX'.split('').forEach((ch, i) => targets.push({ bank: 'max', ch, x: 334, y: 318 + i * 36, nx: -1, on: false }));
  const lanes = 'ZEC'.split('').map((ch, i) => ({ ch, x: 129 + i * 56, y: 138, on: false, cool: false }));
  const flippers = [
    { px: 112, py: 640, len: 56, rest: 0.48, act: -0.54, ang: 0.48, w: 0, on: false },
    { px: 258, py: 640, len: 56, rest: Math.PI - 0.48, act: Math.PI + 0.54, ang: Math.PI - 0.48, w: 0, on: false }
  ];

  // ---------- state
  let state = 'menu', t = 0, ball, score, balls, mult, shieldT, maxT, msg, msgT, charge, charging, live, stuck, pops, flash, shake, lockCount, poolPulse = 0, best = 0;
  try { best = +localStorage.getItem('zpin-best') || 0; } catch (e) {}
  const say = (text, secs) => { msg = text; msgT = secs || 2.4; };
  function pop(text, x, y, color) { pops.push({ text, x, y, color: color || C.goldHi, life: 1 }); }
  function add(n, x, y) { const v = n * mult * (maxT > 0 ? 2 : 1); score += v; if (x !== undefined) pop('+' + v, x, y); }

  function newBall(saved) { ball = { x: 367.5, y: 700 - R, vx: 0, vy: 0, saved: !!saved }; live = false; charge = 0; charging = false; stuck = 0; gate.open = true; shieldT = 0; }
  function newGame() {
    score = 0; balls = 3; mult = 1; maxT = 0; lockCount = 0; pops = []; flash = 0; shake = 0;
    for (const o of targets) o.on = false; for (const l of lanes) l.on = false;
    newBall(); state = 'play'; overBar.hidden = true; hint.hidden = true;
    say('Hold to pull the plunger, release to launch', 5);
  }
  function drain() {
    if (shieldT > 0) { say('Shield saved you. Ball returned.'); Snd.save(); newBall(true); return; }
    Snd.drain(); balls--; shake = reduce ? 0 : 0.25;
    if (balls <= 0) {
      state = 'over'; t = 0;
      if (score > best) { best = score; try { localStorage.setItem('zpin-best', best); } catch (e) {} }
      setTimeout(() => { if (state === 'over') overBar.hidden = false; }, 700);
    } else { newBall(); say(balls === 1 ? 'Last ball. Stay shielded.' : 'Ball ' + (4 - balls) + ' of 3'); }
  }

  // ---------- physics
  function hitSeg(s, rad) {
    const dx = s.x2 - s.x1, dy = s.y2 - s.y1, l2 = dx * dx + dy * dy;
    let u = ((ball.x - s.x1) * dx + (ball.y - s.y1) * dy) / l2; u = Math.max(0, Math.min(1, u));
    const px = s.x1 + dx * u, py = s.y1 + dy * u; let nx = ball.x - px, ny = ball.y - py; const d = Math.hypot(nx, ny);
    if (d >= rad || d === 0) return null;
    nx /= d; ny /= d; ball.x = px + nx * rad; ball.y = py + ny * rad; return { nx, ny, px, py };
  }
  function bounce(n, e, svx, svy) {
    const rvx = ball.vx - (svx || 0), rvy = ball.vy - (svy || 0), vn = rvx * n.nx + rvy * n.ny;
    if (vn < 0) { ball.vx -= (1 + e) * vn * n.nx; ball.vy -= (1 + e) * vn * n.ny; }
    return -vn;
  }
  function bankDone(bank) {
    for (const o of targets) if (o.bank === bank) o.on = false;
    flash = 0.2;
    if (bank === 'lock') { lockCount++; add(5000); shieldT = 20; say('Lock it! Jackpot locked, shield on'); Snd.fanfare(); }
    else { maxT = 20; add(2500); say('Go Max! Double scoring'); Snd.max(); }
  }
  function step(h) {
    for (const f of flippers) { const goal = f.on ? f.act : f.rest, prev = f.ang; f.ang += Math.max(-24 * h, Math.min(24 * h, goal - f.ang)); f.w = (f.ang - prev) / h; }
    if (!live) {                                          // waiting on the plunger
      ball.vy += 1000 * h; ball.y += ball.vy * h; ball.x = 367.5; ball.vx = 0;
      if (ball.y > 700 - R) { ball.y = 700 - R; ball.vy = 0; }
      if (ball.y < 640) live = true; else return;
    }
    ball.vy += 1000 * h; ball.vx *= 1 - 0.06 * h; ball.vy *= 1 - 0.06 * h;
    const sp = Math.hypot(ball.vx, ball.vy); if (sp > 1700) { ball.vx *= 1700 / sp; ball.vy *= 1700 / sp; }
    ball.x += ball.vx * h; ball.y += ball.vy * h;
    if (gate.open && ball.x < 338 && ball.y < 400) gate.open = false;      // the lane closes behind the ball
    const inPool = ball.y < POOL - R && ball.x < 350;
    if (inPool && !ball.pool) { add(150); poolPulse = 0.6; say('Ball shielded. Nobody sees it.'); Snd.pool(); }
    ball.pool = inPool;
    for (const s of segs) {
      if (s.gate && s.open) continue;
      const n = hitSeg(s, R); if (!n) continue;
      const v = bounce(n, s.e);
      if (s.kick && v > 60) { ball.vx += n.nx * 430; ball.vy += n.ny * 430; s.lit = 0.18; add(20); Snd.sling(); } else Snd.wall(v);
    }
    for (const p of posts) { const dx = ball.x - p.x, dy = ball.y - p.y, d = Math.hypot(dx, dy); if (d < R + p.r && d > 0) { const n = { nx: dx / d, ny: dy / d }; ball.x = p.x + n.nx * (R + p.r); ball.y = p.y + n.ny * (R + p.r); bounce(n, 0.4); } }
    for (const b of bumpers.concat([eye])) {
      const dx = ball.x - b.x, dy = ball.y - b.y, d = Math.hypot(dx, dy);
      if (d < R + b.r && d > 0) {
        const nx = dx / d, ny = dy / d, vn = ball.vx * nx + ball.vy * ny, tx = ball.vx - vn * nx, ty = ball.vy - vn * ny, k = Math.max(b === eye ? 300 : 440, -vn * 1.05);
        ball.x = b.x + nx * (R + b.r); ball.y = b.y + ny * (R + b.r); ball.vx = tx * 0.6 + nx * k; ball.vy = ty * 0.6 + ny * k; b.lit = 0.22;
        if (b === eye) { add(250, b.x, b.y - 20); say('Watcher blinded'); Snd.target(); } else { add(100, b.x, b.y - 26); Snd.bumper(b.i); }
      }
    }
    for (const o of targets) {
      const n = hitSeg({ x1: o.x, y1: o.y - 13, x2: o.x, y2: o.y + 13 }, R + 2); if (!n) continue;
      const v = bounce(n, 0.5);
      if (v > 40) { add(500, o.x + o.nx * 26, o.y); Snd.target(); if (!o.on) { o.on = true; if (targets.every(q => q.bank !== o.bank || q.on)) bankDone(o.bank); } }
    }
    for (const l of lanes) {
      const inside = Math.abs(ball.x - l.x) < 12 && Math.abs(ball.y - l.y) < 12;
      if (inside && !l.cool) { l.cool = true; add(300, l.x, l.y - 18); Snd.lane(); l.on = true; if (lanes.every(q => q.on)) { for (const q of lanes) q.on = false; mult = Math.min(5, mult + 1); flash = 0.15; say('ZEC lit! Multiplier ×' + mult); Snd.fanfare(); } }
      if (!inside) l.cool = false;
    }
    for (const f of flippers) {
      const s = { x1: f.px, y1: f.py, x2: f.px + Math.cos(f.ang) * f.len, y2: f.py + Math.sin(f.ang) * f.len };
      const n = hitSeg(s, R + 6); if (!n) continue;
      bounce(n, 0.32, -f.w * (n.py - f.py), f.w * (n.px - f.px));
    }
    if (ball.y > 740) drain();
    else if (ball.x < 0 || ball.x > TW || ball.y < -40) newBall();
  }

  function update(dt) {
    t += dt;
    if (flash > 0) flash -= dt; if (shake > 0) shake -= dt; if (msgT > 0) msgT -= dt; if (poolPulse > 0) poolPulse -= dt;
    if (pops) { pops.forEach(p => { p.y -= 30 * dt; p.life -= dt * 1.1; }); pops = pops.filter(p => p.life > 0); }
    for (const b of bumpers.concat([eye])) if (b.lit > 0) b.lit -= dt;
    for (const s of segs) if (s.lit > 0) s.lit -= dt;
    if (state !== 'play') { for (const f of flippers) f.ang += (f.rest - f.ang) * Math.min(1, dt * 20); return; }
    if (shieldT > 0) shieldT -= dt;
    if (maxT > 0) { maxT -= dt; if (maxT <= 0) say('Go Max is over'); }
    if (charging && !live) charge = Math.min(1, charge + dt * 0.9);
    const n = 10; for (let i = 0; i < n && state === 'play'; i++) step(dt / n);
    if (state === 'play' && live) {                       // a ball that stops dead gets a small nudge
      if (Math.hypot(ball.vx, ball.vy) < 6) { stuck += dt; if (stuck > 2.5) { ball.vx = (Math.random() - 0.5) * 300; ball.vy = -260; stuck = 0; } } else stuck = 0;
    }
  }
  function launch() {
    if (live || state !== 'play') return;
    const p = Math.max(0.12, charge); ball.vy = -(1190 + 560 * p); live = true; charge = 0; charging = false;
    if (!ball.saved) shieldT = 8;                         // a short shield at the start of every ball, once
    Snd.launch(p); say(ball.saved ? 'No shield this time. Keep it alive.' : 'Shielded for a moment. Light Z, E and C up top.');
  }

  // ---------- drawing: the flat table is shown in perspective, far end narrower, with raised walls
  let TOP = 96, THs = 480;
  function P(x, y) { const d = y / TH, s = 0.72 + 0.28 * d; return [W / 2 + (x - TW / 2) * s * (W - 8) / TW, TOP + THs * (0.72 * d + 0.14 * d * d) / 0.86, s * (W - 8) / TW]; }
  function quad(a, b, c, d2, fill) { ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d2[0], d2[1]); ctx.closePath(); ctx.fill(); }
  function wall(s) {
    const a = P(s.x1, s.y1), b = P(s.x2, s.y2), h = s.h; if (!h) return;
    const lit = s.lit > 0;
    quad(a, b, [b[0], b[1] - h * b[2]], [a[0], a[1] - h * a[2]], lit ? '#ffd6ea' : s.kick ? '#7a2550' : '#24222b');
    ctx.lineCap = 'round';
    if (s.long) { ctx.strokeStyle = '#2b2833'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(a[0], a[1] - h * a[2]); ctx.lineTo(b[0], b[1] - h * b[2]); ctx.stroke(); }   // the cabinet rail
    ctx.strokeStyle = lit ? '#fff' : s.gate ? 'rgba(143,107,255,0.8)' : s.kick ? C.pink : C.gold; ctx.lineWidth = s.long ? 2 : 2.4;
    ctx.beginPath(); ctx.moveTo(a[0], a[1] - h * a[2]); ctx.lineTo(b[0], b[1] - h * b[2]); ctx.stroke(); ctx.lineCap = 'butt';
  }
  function cyl(x, y, r, h, side, top, glow) {
    const p = P(x, y), rx = r * p[2], ry = rx * 0.74, hh = h * p[2];
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(p[0] + 3, p[1] + 3, rx * 1.05, ry * 1.05, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = side; ctx.beginPath(); ctx.ellipse(p[0], p[1], rx, ry, 0, 0, Math.PI); ctx.lineTo(p[0] - rx, p[1] - hh); ctx.ellipse(p[0], p[1] - hh, rx, ry, 0, Math.PI, 0, true); ctx.closePath(); ctx.fill();
    if (glow) { ctx.fillStyle = glow; ctx.beginPath(); ctx.ellipse(p[0], p[1] - hh, rx * 1.5, ry * 1.5, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = top; ctx.beginPath(); ctx.ellipse(p[0], p[1] - hh, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    return [p[0], p[1] - hh, rx, ry];
  }
  function label(txt, x, y, size, color, font) { ctx.font = (font || '700 ') + size + 'px ' + UI; ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, x, y); }

  function drawFloor() {
    const tl = P(20, 0), tr = P(385, 0), bl = P(20, TH), br = P(385, TH);
    const g = ctx.createLinearGradient(0, tl[1], 0, bl[1]); g.addColorStop(0, '#221a55'); g.addColorStop(0.35, '#131c3d'); g.addColorStop(0.7, '#15122a'); g.addColorStop(1, '#0c0b12');
    ctx.save(); ctx.beginPath(); ctx.moveTo(bl[0], bl[1]); for (const q of arcPts) { const a = P(q[0], q[1]); ctx.lineTo(a[0], a[1]); } ctx.lineTo(br[0], br[1]); ctx.closePath(); ctx.fillStyle = g; ctx.fill(); ctx.clip();   // the floor follows the curved top of the table
    for (const [nx, ny, nr, col] of [[70, 330, 190, '63,208,201'], [300, 480, 200, '232,90,160'], [185, 620, 170, '143,107,255']]) {      // soft clouds of colour under the glass
      const q = P(nx, ny), neb = ctx.createRadialGradient(q[0], q[1], 4, q[0], q[1], nr * q[2]); neb.addColorStop(0, `rgba(${col},0.2)`); neb.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = neb; ctx.fillRect(0, 0, W, H);
    }
    const STAR = ['241,215,154', '63,208,201', '232,90,160', '143,107,255'];
    for (let i = 0; i < 60; i++) { const p = P(24 + (i * 97) % 350, 20 + (i * 151) % 690), tw = reduce ? 1 : 0.6 + 0.4 * Math.sin(t * 2 + i); ctx.fillStyle = `rgba(${STAR[i % 4]},${0.3 * tw})`; ctx.beginPath(); ctx.arc(p[0], p[1], 1 * p[2] + 0.3, 0, Math.PI * 2); ctx.fill(); }
    for (const b of bumpers) { const q = P(b.x, b.y), lit = b.lit > 0, gl = ctx.createRadialGradient(q[0], q[1], 2, q[0], q[1], 52 * q[2]); gl.addColorStop(0, `rgba(${BUMP[b.i][2]},${lit ? 0.6 : 0.26})`); gl.addColorStop(1, `rgba(${BUMP[b.i][2]},0)`); ctx.fillStyle = gl; ctx.beginPath(); ctx.ellipse(q[0], q[1], 52 * q[2], 40 * q[2], 0, 0, Math.PI * 2); ctx.fill(); }
    // painted arrows on the floor point at the three goals
    const arrow = (x, y, ang, col, on) => { const q = P(x, y); ctx.save(); ctx.translate(q[0], q[1]); ctx.scale(q[2], q[2] * 0.74); ctx.rotate(ang); ctx.fillStyle = col; ctx.globalAlpha = on ? 0.55 + 0.35 * Math.sin(t * 6) : 0.4; ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(9, 7); ctx.lineTo(0, 3); ctx.lineTo(-9, 7); ctx.closePath(); ctx.fill(); ctx.restore(); };
    for (let i = 0; i < 3; i++) { arrow(96 - i * 16, 378 - i * 4, -1.4, C.gold, (Math.floor(t * 4) % 3) === i); arrow(274 + i * 16, 378 - i * 4, 1.4, C.teal, (Math.floor(t * 4) % 3) === i); arrow(185, 240 - i * 0 - (i - 1) * 0 + (i === 0 ? 0 : 0) - i * 0, 0, C.violet, false); }
    arrow(100, 215, -0.5, C.violet, Math.floor(t * 3) % 2 === 0); arrow(270, 215, 0.5, C.violet, Math.floor(t * 3) % 2 === 1);
    // the big Z inlay in the middle of the table
    const zc = P(185, 455); ctx.save(); ctx.translate(zc[0], zc[1]); ctx.scale(zc[2], zc[2] * 0.74);
    ctx.strokeStyle = 'rgba(143,107,255,0.3)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 74, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(214,176,98,0.3)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, 62, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 10; ctx.lineJoin = 'miter'; ctx.beginPath(); ctx.moveTo(-28, -28); ctx.lineTo(28, -28); ctx.lineTo(-28, 28); ctx.lineTo(28, 28); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -44); ctx.lineTo(0, -28); ctx.moveTo(0, 28); ctx.lineTo(0, 44); ctx.stroke(); ctx.restore();
    const pz = P(185, 690); label('ZECKY', pz[0], pz[1], 15 * pz[2] + 2, 'rgba(214,176,98,0.5)', 'italic 600 ');
    const pl = P(185, 560); label('Lock it.   Rock it.', pl[0], pl[1], 9 * pl[2] + 2, 'rgba(214,176,98,0.34)', 'italic 600 ');
    // status lights near the flippers
    const sh = P(185, 618); ctx.fillStyle = shieldT > 0 ? `rgba(170,140,255,${0.7 + 0.25 * Math.sin(t * 8)})` : 'rgba(143,107,255,0.16)'; ctx.beginPath(); ctx.ellipse(sh[0], sh[1], 20 * sh[2], 11 * sh[2], 0, 0, Math.PI * 2); ctx.fill(); label('SHIELD', sh[0], sh[1], 7.5 * sh[2] + 1, shieldT > 0 ? '#1d1640' : 'rgba(170,140,255,0.6)');
    if (maxT > 0) { const a = 0.08 + 0.05 * Math.sin(t * 10); ctx.fillStyle = `rgba(241,215,154,${a})`; ctx.fillRect(0, 0, W, H); }
    ctx.restore();
    // shooter lane floor and plunger
    quad(P(350, 205), P(385, 205), P(385, 745), P(350, 745), '#0a090d');
    const pp = P(367.5, 702 + charge * 30), pe = P(367.5, 745); ctx.strokeStyle = C.goldLo; ctx.lineWidth = 6 * pp[2]; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(pp[0], pp[1]); ctx.lineTo(pe[0], pe[1]); ctx.stroke(); ctx.lineCap = 'butt';
    ctx.fillStyle = C.gold; ctx.beginPath(); ctx.ellipse(pp[0], pp[1], 9 * pp[2], 5 * pp[2], 0, 0, Math.PI * 2); ctx.fill();
  }

  function drawFlipper(f) {
    const a = P(f.px, f.py), tip = P(f.px + Math.cos(f.ang) * f.len, f.py + Math.sin(f.ang) * f.len), h = 9 * a[2];
    const dx = tip[0] - a[0], dy = tip[1] - a[1], l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l, w1 = 9 * a[2], w2 = 5.5 * tip[2];
    const body = off => { ctx.beginPath(); ctx.moveTo(a[0] + nx * w1, a[1] + ny * w1 - off); ctx.lineTo(tip[0] + nx * w2, tip[1] + ny * w2 - off); ctx.arc(tip[0], tip[1] - off, w2, Math.atan2(ny, nx), Math.atan2(-ny, -nx), true); ctx.lineTo(a[0] - nx * w1, a[1] - ny * w1 - off); ctx.arc(a[0], a[1] - off, w1, Math.atan2(-ny, -nx), Math.atan2(ny, nx), true); ctx.closePath(); };
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; body(-4); ctx.fill();
    ctx.fillStyle = C.goldLo; body(0); ctx.fill(); for (let o = 1; o < h; o += 1.5) { body(o); ctx.fill(); }
    const g = ctx.createLinearGradient(a[0], a[1] - h - 8, a[0], a[1] - h + 10); g.addColorStop(0, C.goldHi); g.addColorStop(1, C.gold);
    ctx.fillStyle = g; body(h); ctx.fill();
    ctx.strokeStyle = C.teal; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(a[0] + dx * 0.22, a[1] + dy * 0.22 - h); ctx.lineTo(a[0] + dx * 0.9, a[1] + dy * 0.9 - h); ctx.stroke(); ctx.lineCap = 'butt';
    ctx.fillStyle = '#5b4316'; ctx.beginPath(); ctx.arc(a[0], a[1] - h, 3 * a[2], 0, Math.PI * 2); ctx.fill();
  }
  function drawBall() {
    const p = P(ball.x, ball.y), r = R * p[2], cy = p[1] - r * 0.75;
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.ellipse(p[0] + 2.5, p[1] + 2, r * 1.05, r * 0.7, 0, 0, Math.PI * 2); ctx.fill();
    if (shieldT > 0) { ctx.strokeStyle = `rgba(241,215,154,${0.5 + 0.25 * Math.sin(t * 10)})`; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(p[0], cy, r + 5, 0, Math.PI * 2); ctx.stroke(); }
    const g = ctx.createRadialGradient(p[0] - r * 0.4, cy - r * 0.45, r * 0.1, p[0], cy, r); g.addColorStop(0, '#fff7dc'); g.addColorStop(0.35, C.goldHi); g.addColorStop(0.8, C.gold); g.addColorStop(1, '#7a5a1e');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p[0], cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.ellipse(p[0] - r * 0.35, cy - r * 0.4, r * 0.28, r * 0.18, -0.6, 0, Math.PI * 2); ctx.fill();
  }
  function drawTarget(o) {                              // a small block against the wall; its top lights up when hit
    const h = 13, d = -9 * o.nx;
    const a = P(o.x, o.y - 12), b = P(o.x, o.y + 12), c = P(o.x + d, o.y + 12), e = P(o.x + d, o.y - 12);
    const up = q => [q[0], q[1] - h * q[2]];
    const lock = o.bank === 'lock', hi = lock ? C.goldHi : '#9ff0ea', mid = lock ? '#b8944a' : '#2a9a94', lo = lock ? '#8a6a2c' : '#1c6e6a', dim = lock ? '#5a4a26' : '#1e4f4c';
    quad(a, b, up(b), up(a), o.on ? mid : '#2a2731');
    quad(b, c, up(c), up(b), o.on ? lo : '#1c1a21');
    quad(up(a), up(b), up(c), up(e), o.on ? hi : dim);
    ctx.strokeStyle = o.on ? '#ffffff' : lock ? C.gold : C.teal; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(up(a)[0], up(a)[1]); ctx.lineTo(up(b)[0], up(b)[1]); ctx.lineTo(up(c)[0], up(c)[1]); ctx.lineTo(up(e)[0], up(e)[1]); ctx.closePath(); ctx.stroke();
    if (o.on) { const m0 = P(o.x + d / 2, o.y); ctx.fillStyle = lock ? 'rgba(241,215,154,0.25)' : 'rgba(63,208,201,0.28)'; ctx.beginPath(); ctx.ellipse(m0[0], m0[1] - h * m0[2], 16 * m0[2], 12 * m0[2], 0, 0, Math.PI * 2); ctx.fill(); }
    const m = P(o.x + o.nx * 17, o.y); label(o.ch, m[0], m[1], 11 * m[2] + 1, o.on ? hi : lock ? 'rgba(214,176,98,0.6)' : 'rgba(63,208,201,0.65)');
  }

  // The shielded pool: a raised roof of violet glass over the top of the table. What happens under it stays private.
  function drawPool() {
    const hgt = 20, up = q => [q[0], q[1] - hgt * q[2]];
    const l = P(20, POOL), r = P(350, POOL), pts = arcPts.filter(q => q[0] <= 352).map(q => P(q[0], q[1]));
    quad(l, r, up(r), up(l), '#2a1f63');                                       // the front edge of the roof
    ctx.beginPath(); ctx.moveTo(up(l)[0], up(l)[1]); for (const q of pts) ctx.lineTo(up(q)[0], up(q)[1]); ctx.lineTo(up(r)[0], up(r)[1]); ctx.closePath();
    const top = up(P(185, -17))[1], g = ctx.createLinearGradient(0, top, 0, up(l)[1]); g.addColorStop(0, '#2b1f6e'); g.addColorStop(0.6, '#4a36a8'); g.addColorStop(1, '#6a52d6');
    ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = 1;                // a honeycomb of shields in the glass
    for (let row = 0; row < 9; row++) for (let col = 0; col < 12; col++) { const q = P(30 + col * 30 + (row % 2) * 15, 4 + row * 22); ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; ctx.lineTo(q[0] + Math.cos(a) * 9 * q[2], q[1] - hgt * q[2] + Math.sin(a) * 8 * q[2]); } ctx.closePath(); ctx.stroke(); }
    const sx = W * 0.2 + ((t * 26) % (W * 1.2)); ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.beginPath(); ctx.moveTo(sx, top); ctx.lineTo(sx + 26, top); ctx.lineTo(sx - 30, up(l)[1]); ctx.lineTo(sx - 56, up(l)[1]); ctx.closePath(); ctx.fill();   // a sheen drifting over the glass
    if (poolPulse > 0) { ctx.fillStyle = `rgba(200,180,255,${poolPulse * 0.5})`; ctx.fillRect(0, top - 10, W, up(l)[1] - top + 20); }
    ctx.restore();
    ctx.strokeStyle = '#b9a6ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(up(l)[0], up(l)[1]); ctx.lineTo(up(r)[0], up(r)[1]); ctx.stroke();
    const c = up(P(185, 78)), k = P(185, 78)[2];
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(c[0], c[1] - 13 * k); ctx.quadraticCurveTo(c[0] + 10 * k, c[1] - 10 * k, c[0] + 11 * k, c[1] - 7 * k); ctx.quadraticCurveTo(c[0] + 11 * k, c[1] + 6 * k, c[0], c[1] + 12 * k); ctx.quadraticCurveTo(c[0] - 11 * k, c[1] + 6 * k, c[0] - 11 * k, c[1] - 7 * k); ctx.quadraticCurveTo(c[0] - 10 * k, c[1] - 10 * k, c[0], c[1] - 13 * k); ctx.stroke();
    const n = up(P(185, 108)); label('SHIELDED POOL', n[0], n[1], 9.5 * k + 1, 'rgba(255,255,255,0.8)', '700 ');
    for (const ln of lanes) { const q = up(P(ln.x, 146)), kk = P(ln.x, 146)[2]; ctx.fillStyle = ln.on ? '#ffffff' : 'rgba(13,13,18,0.5)'; ctx.beginPath(); ctx.ellipse(q[0], q[1], 11 * kk, 8.5 * kk, 0, 0, Math.PI * 2); ctx.fill(); if (ln.on) { ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.ellipse(q[0], q[1], 18 * kk, 14 * kk, 0, 0, Math.PI * 2); ctx.fill(); } label(ln.ch, q[0], q[1] + 0.5, 11 * kk + 1, ln.on ? '#2b1f6e' : 'rgba(255,255,255,0.7)'); }
  }

  function drawTable() {
    TOP = 96; THs = H - TOP - 26;
    drawFloor();
    for (const s of segs) if (s.long) wall(s);
    if (!gate.open) wall(gate);
    const LAMP = [C.gold, C.teal, C.pink, C.violet];                          // lights chase along both rails
    for (const x of [20, 350]) for (let i = 0; i < 12; i++) {
      const y = 215 + i * 44, q = P(x, y), on = reduce ? i % 2 === 0 : (i + Math.floor(t * 7)) % 4 === 0, yy = q[1] - 16 * q[2];
      if (on) { ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.arc(q[0], yy, 6 * q[2], 0, Math.PI * 2); ctx.fill(); }
      ctx.globalAlpha = on ? 1 : 0.35; ctx.fillStyle = LAMP[i % 4]; ctx.beginPath(); ctx.arc(q[0], yy, 2.6 * q[2] + 0.4, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    }
    const list = [];
    for (const s of segs) if (!s.long && !s.gate && Math.max(s.y1, s.y2) > POOL) list.push([Math.max(s.y1, s.y2), () => wall(s)]);
    for (const p of posts) if (p.y > POOL) list.push([p.y, () => cyl(p.x, p.y, p.r, 16, '#3a3542', C.gold)]);
    list.push([POOL, drawPool]);
    for (const b of bumpers) list.push([b.y, () => { const lit = b.lit > 0, col = BUMP[b.i], c = cyl(b.x, b.y, b.r, 20, lit ? '#ffffff' : col[1], lit ? '#ffffff' : col[0], lit ? `rgba(${col[2]},0.5)` : null); ctx.strokeStyle = C.goldHi; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(c[0], c[1], c[2] * 0.94, c[3] * 0.94, 0, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = 'rgba(13,13,18,0.82)'; ctx.beginPath(); ctx.ellipse(c[0], c[1], c[2] * 0.62, c[3] * 0.62, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.beginPath(); ctx.ellipse(c[0] - c[2] * 0.3, c[1] - c[3] * 0.55, c[2] * 0.4, c[3] * 0.16, -0.3, 0, Math.PI * 2); ctx.fill(); label('Z', c[0], c[1] + 0.5, c[2] * 0.8, C.goldHi, '800 '); }]);
    list.push([eye.y, () => { const lit = eye.lit > 0, c = cyl(eye.x, eye.y, eye.r, 18, '#24222b', '#0b0b0d', lit ? 'rgba(160,160,170,0.3)' : 'rgba(224,83,61,0.22)'); ctx.fillStyle = lit ? 'rgba(160,160,170,0.7)' : C.watch; ctx.beginPath(); ctx.ellipse(c[0] + (ball.x - eye.x) * 0.012, c[1] + 1, c[2] * 0.42, c[3] * 0.42, 0, 0, Math.PI * 2); ctx.fill(); }]);
    for (const o of targets) list.push([o.y, () => drawTarget(o)]);
    for (const f of flippers) list.push([f.py + 20, () => drawFlipper(f)]);
    if (state !== 'menu' && !(ball.y < POOL - 2 && ball.x < 350)) list.push([ball.y, drawBall]);
    list.sort((a, b) => a[0] - b[0]); for (const it of list) it[1]();
    for (const p of pops) { const q = P(p.x, p.y); ctx.globalAlpha = Math.min(1, p.life * 2); label(p.text, q[0], q[1] - 16, 11, p.color, 'italic 600 '); }
    ctx.globalAlpha = 1;
  }

  function centerText(txt, y, font, color) { ctx.font = font; ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText(txt, W / 2, y); }
  function drawHud() {
    // the score display at the head of the cabinet
    ctx.fillStyle = '#08080b'; ctx.fillRect(0, 0, W, 88); ctx.fillStyle = C.goldLo; ctx.fillRect(0, 87, W, 1.5);
    if (state !== 'menu') {
      ctx.font = '600 34px ' + DISPLAY; ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText(score.toLocaleString('en-US'), 18, 46);
      ctx.font = '600 10px ' + UI; ctx.fillStyle = C.gold; ctx.fillText('ZATS', 18, 62);
      ctx.textAlign = 'left'; ctx.fillStyle = C.muted; ctx.fillText('BALL ' + Math.min(3, 4 - balls) + ' OF 3', 62, 62);
      let hx = 136; const chip = (txt, col) => { ctx.font = '700 10px ' + UI; const w = ctx.measureText(txt).width + 12; ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(hx + 7, 52); ctx.arcTo(hx + w, 52, hx + w, 66, 7); ctx.arcTo(hx + w, 66, hx, 66, 7); ctx.arcTo(hx, 66, hx, 52, 7); ctx.arcTo(hx, 52, hx + w, 52, 7); ctx.fill(); ctx.fillStyle = '#0d0d12'; ctx.fillText(txt, hx + 6, 62.5); hx += w + 5; };
      chip('×' + mult, C.teal); if (shieldT > 0) chip('SHIELD ' + Math.ceil(shieldT) + 's', '#b9a6ff'); if (maxT > 0) chip('GO MAX ' + Math.ceil(maxT) + 's', C.orange);
      if (msgT > 0) { ctx.globalAlpha = Math.min(1, msgT * 2); ctx.font = 'italic 600 13px ' + DISPLAY; ctx.fillStyle = C.goldHi; ctx.textAlign = 'left'; ctx.fillText(msg, 18, 80); ctx.globalAlpha = 1; }
    }
    if (state === 'menu') {
      ctx.fillStyle = 'rgba(13,13,18,0.72)'; ctx.fillRect(0, 88, W, H - 88);
      centerText('Zcash', 60, 'italic 600 22px ' + DISPLAY, C.gold);
      centerText('Zecky Pinball', 200, '600 44px ' + DISPLAY, C.ink);
      centerText('Light Z, E and C for a multiplier.', 236, '400 14px ' + UI, C.muted);
      centerText('Spell LOCK to lock a jackpot and get a shield.', 256, '400 14px ' + UI, C.muted);
      centerText('Spell MAX to Go Max: double scoring.', 276, '400 14px ' + UI, C.muted);
      centerText('Under the shielded pool, nobody sees the ball.', 296, '400 14px ' + UI, '#b9a6ff');
      centerText('Flippers: tap left or right side · Z and / keys', 334, '400 12.5px ' + UI, C.gold);
      centerText('Plunger: hold and release · Space', 352, '400 12.5px ' + UI, C.gold);
      const pulse = reduce ? 1 : 0.6 + 0.4 * Math.sin(t * 4);
      centerText('Tap or press Enter to play', 402, '600 14px ' + UI, `rgba(241,215,154,${pulse})`);
      if (best) centerText('Best: ' + best.toLocaleString('en-US') + ' zats', 424, '400 12px ' + UI, C.muted);
      centerText('Points only. No wallet, no real funds.', H - 40, '400 11.5px ' + UI, C.muted);
    }
    if (state === 'play' && !live) {
      const a = reduce ? 1 : 0.7 + 0.3 * Math.sin(t * 5);
      ctx.fillStyle = 'rgba(13,13,18,0.7)'; ctx.fillRect(W - 54, H - 150, 14, 104); ctx.fillStyle = C.gold; ctx.fillRect(W - 52, H - 48 - charge * 100, 10, charge * 100);
      ctx.globalAlpha = a; ctx.font = '600 12px ' + UI; ctx.fillStyle = C.goldHi; ctx.textAlign = 'right'; ctx.fillText(charging ? 'Release to launch' : 'Hold to pull the plunger', W - 62, H - 60); ctx.globalAlpha = 1;
    }
    if (state === 'over') {
      const a = Math.min(1, t * 3);
      ctx.fillStyle = `rgba(13,13,18,${0.78 * a})`; ctx.fillRect(0, 88, W, H - 88); ctx.globalAlpha = a;
      centerText('Zidelined', 230, '600 46px ' + DISPLAY, C.ink);
      centerText(score.toLocaleString('en-US') + ' zats', 268, '600 22px ' + DISPLAY, C.goldHi);
      centerText(lockCount + (lockCount === 1 ? ' jackpot' : ' jackpots') + ' locked · multiplier ×' + mult, 292, '400 13px ' + UI, C.muted);
      centerText(score >= best && score > 0 ? 'New best' : 'Best: ' + best.toLocaleString('en-US'), 316, '600 13px ' + UI, C.gold);
      centerText('Out there, Zcash keeps you shielded.', 364, 'italic 500 17px ' + DISPLAY, C.goldHi);
      ctx.globalAlpha = 1;
    }
  }
  function draw() {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.fillStyle = '#060608'; ctx.fillRect(0, 0, W, H);
    const bgl = ctx.createRadialGradient(W / 2, 150, 20, W / 2, 150, 300); bgl.addColorStop(0, 'rgba(110,80,220,0.3)'); bgl.addColorStop(1, 'rgba(110,80,220,0)'); ctx.fillStyle = bgl; ctx.fillRect(0, 0, W, H);
    ctx.save(); if (shake > 0) ctx.translate((Math.random() - 0.5) * 20 * shake, (Math.random() - 0.5) * 20 * shake);
    drawTable(); ctx.restore();
    if (flash > 0) { ctx.fillStyle = `rgba(241,215,154,${flash})`; ctx.fillRect(0, 0, W, H); }
    drawHud();
  }
  score = 0; balls = 3; mult = 1; shieldT = 0; maxT = 0; msgT = 0; charge = 0; pops = []; flash = 0; shake = 0; lockCount = 0; newBall();
  let last = performance.now();
  function loop(now) { const dt = Math.min(0.033, (now - last) / 1000); last = now; update(dt); draw(); requestAnimationFrame(loop); }
  requestAnimationFrame(loop);

  // ---------- input: left and right halves of the screen are the flippers; holding anywhere pulls the plunger
  function flipper(i, down) { const f = flippers[i]; if (down && !f.on && state === 'play') Snd.flip(); f.on = down; }
  function press() { Snd.init(); if (state === 'menu') { newGame(); return true; } if (state === 'play' && !live) charging = true; return false; }
  const touches = new Map();
  stage.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    e.preventDefault(); stage.focus({ preventScroll: true });
    if (press()) return;
    const r = stage.getBoundingClientRect(), side = e.clientX < r.left + r.width / 2 ? 0 : 1;
    touches.set(e.pointerId, side); flipper(side, true);
  });
  const lift = e => { if (!touches.has(e.pointerId)) return; const side = touches.get(e.pointerId); touches.delete(e.pointerId); if (![...touches.values()].includes(side)) flipper(side, false); if (charging) launch(); };
  window.addEventListener('pointerup', lift); window.addEventListener('pointercancel', lift);
  const LEFT = ['ArrowLeft', 'KeyZ', 'KeyA', 'ShiftLeft'], RIGHT = ['ArrowRight', 'Slash', 'KeyL', 'ShiftRight'], PLUNGE = ['Space', 'ArrowDown'];
  window.addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('button')) return;
    if (e.repeat) { if (LEFT.concat(RIGHT, PLUNGE).includes(e.code)) e.preventDefault(); return; }
    if (e.code === 'Enter') { e.preventDefault(); Snd.init(); if (state === 'menu' || (state === 'over' && t > 0.7)) newGame(); }
    else if (LEFT.includes(e.code)) { e.preventDefault(); Snd.init(); flipper(0, true); }
    else if (RIGHT.includes(e.code)) { e.preventDefault(); Snd.init(); flipper(1, true); }
    else if (PLUNGE.includes(e.code)) { e.preventDefault(); press(); }
  });
  window.addEventListener('keyup', e => { if (LEFT.includes(e.code)) flipper(0, false); else if (RIGHT.includes(e.code)) flipper(1, false); else if (PLUNGE.includes(e.code) && charging) launch(); });
  window.addEventListener('blur', () => { flipper(0, false); flipper(1, false); });
  document.getElementById('againBtn').addEventListener('click', e => { e.currentTarget.blur(); newGame(); stage.focus({ preventScroll: true }); });
  document.getElementById('copyBtn').addEventListener('click', e => {
    const btn = e.currentTarget, text = `${score.toLocaleString('en-US')} zats on Zecky Pinball, ${lockCount} ${lockCount === 1 ? 'jackpot' : 'jackpots'} locked. Zm! 🛡️ $ZEC`;
    const done = () => { btn.textContent = 'Copied'; setTimeout(() => { btn.textContent = 'Copy my score'; }, 1600); };
    const show = () => { hint.textContent = text; hint.hidden = false; };
    try { navigator.clipboard.writeText(text).then(done, show); } catch (err) { show(); }
  });
})();
