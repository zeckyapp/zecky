(() => {
  const W = 360; let H = 640;
  // Stream mode (live.html): live Zcash price behind the game and a Zecky line under the blocks.
  const LIVE = document.documentElement.hasAttribute('data-live');
  const GROUND = LIVE ? 94 : 64;
  const stage = document.getElementById('stage');
  const cv = document.getElementById('c');
  const ctx = cv.getContext('2d');
  const readyBar = document.getElementById('readyBar');
  const overBar = document.getElementById('overBar');
  const hint = document.getElementById('hint');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DISPLAY = '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif';
  const UI = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const C = { gold: '#d6b062', goldHi: '#f1d79a', goldLo: '#8a6a2c', ink: '#f2eee6', muted: '#a39d92', watch: '#e0533d', orange: '#e8923c' };

  // Zones: the sky changes as you climb.
  const ZONES = [
    { from: 0,  name: 'Earth',       sky: ['#0e1424', '#0b0d14'], glow: 'rgba(90,140,220,0.16)', planet: 'earth', land: 'city',    far: '#0f1a31', near: '#0a1120', rim: 'rgba(110,160,240,0.5)' },
    { from: 10, name: 'To the Moon', sky: ['#14151b', '#0c0c10'], glow: 'rgba(210,210,220,0.12)', planet: 'moon', land: 'hills',   far: '#1d1e25', near: '#131319', rim: 'rgba(225,225,235,0.45)' },
    { from: 25, name: 'Mars mode',   sky: ['#22120d', '#0f0a09'], glow: 'rgba(220,110,60,0.18)', planet: 'mars', land: 'mesa',    far: '#2e1810', near: '#1b0d09', rim: 'rgba(240,130,80,0.5)' },
    { from: 50, name: 'Beyond Mars', sky: ['#160f24', '#09080e'], glow: 'rgba(170,120,240,0.16)', planet: 'none', land: 'crystal', far: '#1e1534', near: '#120c20', rim: 'rgba(190,150,255,0.5)' }
  ];
  const zoneFor = s => ZONES.reduce((z, x) => s >= x.from ? x : z, ZONES[0]);

  let scale = 1;
  function resize() {
    const r = stage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    cv.width = Math.round(r.width * dpr);
    cv.height = Math.round(r.height * dpr);
    scale = cv.width / W;
    H = Math.max(560, Math.min(900, Math.round(W * r.height / r.width)));
  }
  new ResizeObserver(resize).observe(stage);
  resize();

  // zats = carried (lost when Zidelined); locked = shielded with Lock it (safe).
  let best = 0, bestLocked = 0;
  try { best = +localStorage.getItem('zsr-best') || 0; bestLocked = +localStorage.getItem('zsr-best-shielded') || 0; } catch (e) {}

  const START_BLOCK = 3585402;
  let state, coin, watchers, items, sparks, pops, score, zats, locked, flips, speed, spawnT, t, shieldT, rockT, maxT, flipT, shake, travel, flash, zone, zoneT, firstFlap, streak, trail, rings;
  function reset() {
    state = 'ready';
    coin = { x: 104, y: H * 0.52, vy: 0, r: 17, rot: 0 };
    watchers = []; items = []; sparks = []; pops = [];
    score = 0; zats = 0; locked = 0; flips = 0; speed = 150; spawnT = 0.6; t = 0; shieldT = 0; rockT = 0; maxT = 0; flipT = 0; shake = 0; travel = 0; flash = 0;
    zone = ZONES[0]; zoneT = 0; firstFlap = true; streak = 0; trail = []; rings = [];
    readyBar.hidden = false; overBar.hidden = true; hint.hidden = true;
  }
  reset();

  // Live price: only in stream mode. No number is shown unless a fresh one arrived.
  let price = 0, priceAt = 0;
  const PRICE_SOURCES = [
    ['https://api.coinbase.com/v2/prices/ZEC-USD/spot', j => +j.data.amount],
    ['https://api.coingecko.com/api/v3/simple/price?ids=zcash&vs_currencies=usd', j => +j.zcash.usd]
  ];
  async function getPrice() {
    for (const [url, pick] of PRICE_SOURCES) {
      try {
        const r = await fetch(url, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' });
        if (!r.ok) continue;
        const v = pick(await r.json());
        if (v > 0 && isFinite(v)) { price = v; priceAt = performance.now(); return; }
      } catch (e) {}
    }
  }
  if (LIVE) { getPrice(); setInterval(getPrice, 60000); }
  const PROMO = [
    'zecky.app',
    'Zecky Lock it · a quiet, private Zcash wallet',
    'Your own Zcash node, optional · Go Max',
    'Free and open source',
    'Mac and Windows betas out now · zecky.app',
    'Your keys. Your node. Your Zcash.'
  ];

  // ---------- sound: effects are made by the game itself; a few short commentator lines come from one small file
  const Snd = (() => {
    let ac = null, out = null, noise = null, vpack = null, vindex = null, vbusy = 0;
    const cats = {};
    let on = true; try { on = localStorage.getItem('zsr-sound') !== 'off'; } catch (e) {}
    const btn = document.getElementById('sndBtn');
    const paint = () => { btn.setAttribute('aria-pressed', String(on)); btn.textContent = on ? 'Sound on' : 'Sound off'; };
    paint();
    btn.addEventListener('click', () => { on = !on; try { localStorage.setItem('zsr-sound', on ? 'on' : 'off'); } catch (e) {} paint(); btn.blur(); if (on) init(); if (out) out.gain.value = on ? 0.9 : 0; });
    document.addEventListener('visibilitychange', () => { if (ac) { if (document.hidden) ac.suspend(); else if (on) ac.resume(); } });
    function init() {
      if (!on) return;
      if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ac = new AC(); out = ac.createGain(); out.gain.value = 0.9; out.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      Promise.all([fetch('voice.json').then(r => r.json()), fetch('voice.mp3').then(r => r.arrayBuffer())]).then(([j, b]) => {
        vindex = j; vpack = b; for (const k of Object.keys(j)) { const c = k.split('.')[0]; (cats[c] = cats[c] || []).push(k); }
      }).catch(() => {});
    }
    const ok = () => ac && on;
    function tone(type, f0, f1, dur, vol, when) {
      const t0 = ac.currentTime + (when || 0), o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.setValueAtTime(f0, t0); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + dur + 0.04);
    }
    function hiss(f0, f1, q, dur, vol, when) {
      const t0 = ac.currentTime + (when || 0), s = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = noise; bp.type = 'bandpass'; bp.Q.value = q; bp.frequency.setValueAtTime(f0, t0); bp.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      s.connect(bp); bp.connect(g); g.connect(out); s.start(t0, Math.random() * 0.5); s.stop(t0 + dur + 0.04);
    }
    const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
    return {
      init,
      flap() { if (ok()) hiss(600, 1500, 1.1, 0.11, 0.09); },
      zat(n) { if (!ok()) return; const f = 587.33 * Math.pow(2, SCALE[Math.min(SCALE.length - 1, Math.max(0, n - 1))] / 12); tone('triangle', f, f, 0.16, 0.15); tone('sine', f * 2, f * 2, 0.1, 0.05); },
      orange() { if (ok()) tone('triangle', 440, 880, 0.18, 0.14); },
      shield() { if (ok()) { tone('sine', 220, 660, 0.45, 0.14); tone('triangle', 440, 1320, 0.45, 0.05); } },
      lock() { if (ok()) { hiss(2500, 2400, 2, 0.04, 0.22); tone('sine', 150, 90, 0.16, 0.28, 0.02); tone('triangle', 523.25, 523.25, 0.32, 0.08, 0.06); tone('triangle', 783.99, 783.99, 0.32, 0.07, 0.06); } },
      max() { if (ok()) { tone('sine', 110, 41, 0.9, 0.38); tone('triangle', 220, 82, 0.6, 0.08); } },
      flip() { if (ok()) { tone('square', 330, 660, 0.12, 0.045); tone('square', 660, 330, 0.12, 0.045, 0.12); } },
      rock() { if (ok()) [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone('triangle', f, f, 0.14, 0.11, i * 0.07)); },
      close() { if (ok()) tone('sine', 1200, 1900, 0.09, 0.08); },
      pass() { if (ok()) tone('sine', 196, 196, 0.06, 0.03); },
      zone() { if (ok()) [392, 493.88, 587.33, 783.99].forEach((f, i) => tone('triangle', f, f, 0.7, 0.07, i * 0.05)); },
      save() { if (ok()) { tone('triangle', 880, 440, 0.35, 0.14); hiss(4000, 2500, 3, 0.2, 0.09); } },
      die() { if (ok()) { hiss(320, 120, 0.7, 0.4, 0.32); tone('sawtooth', 320, 50, 0.6, 0.14); } },
      // One commentator line at a time; a new one is skipped while another is speaking, unless it must be heard.
      voice(cat, must) {
        if (!ok() || !vindex || !cats[cat]) return;
        if (ac.currentTime < vbusy && !must) return;
        const name = cats[cat][Math.floor(Math.random() * cats[cat].length)], [o, l] = vindex[name];
        vbusy = ac.currentTime + 1.2;
        ac.decodeAudioData(vpack.slice(o, o + l), b => { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; g.gain.value = 0.95; s.connect(g); g.connect(out); s.start(); vbusy = ac.currentTime + b.duration + 0.15; }, () => {});
      }
    };
  })();

  const GRAV = 1500, FLAP = -430;
  const mult = () => Math.min(4, 1 + Math.floor(streak / 5));      // catching zats in a row multiplies them
  const ring = (x, y, c) => rings.push({ x, y, t: 0, c: c || '241,215,154' });
  function pop(text, x, y, color, size) { pops.push({ text, x, y, color: color || C.goldHi, size: size || 16, life: 1 }); }

  function flap() {
    if (state === 'over') return;
    if (state === 'ready') {
      state = 'play'; readyBar.hidden = true; hint.hidden = true;
    }
    Snd.init();
    if (firstFlap) { firstFlap = false; pop('Zm!', coin.x + 30, coin.y - 30, C.goldHi, 22); setTimeout(() => Snd.voice('go'), 250); }
    if (rockT > 0) return;
    coin.vy = FLAP; Snd.flap();
    for (let i = 0; i < 5; i++) sparks.push({ x: coin.x - 10, y: coin.y + 8, vx: -60 - Math.random() * 80, vy: 40 + Math.random() * 80, life: 0.35, c: '241,215,154' });
  }

  function spawn() {
    const gap = Math.max(150, 190 - score * 1.4);
    const minY = 90, maxY = H - GROUND - 90 - gap;
    const top = minY + Math.random() * (maxY - minY);
    const w = { x: W + 30, w: 58, top, gap, passed: false };
    watchers.push(w);
    const cx = w.x + w.w / 2 + 110, cy = top + gap / 2;   // pickups float between watchers
    // The Zecky family: Rock it (own node steers), Go Max (watchers see nothing),
    // Flip it (orange coins flip to zats), Lock it (shield the zats you carry).
    const roll = Math.random();
    const one = kind => items.push({ kind, x: cx, y: cy, ph: Math.random() * 6 });
    const row = kind => {
      const n = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) items.push({ kind, x: cx + (i - (n - 1) / 2) * 26, y: cy + Math.sin(i) * 14, ph: Math.random() * 6 });
    };
    if (flipT > 0) row('orange');
    else if (score >= 8 && roll < 0.06) one('rock');
    else if (score >= 12 && maxT <= 0 && roll < 0.10) one('max');
    else if (score >= 5 && roll < 0.17) one('flip');
    else if (score >= 2 && roll < 0.31) one('shield');
    else if (zats >= 3 && roll < 0.47) one('lock');
    else if (roll < 0.90) row('zat');
  }

  function die() {
    if (state !== 'play') return;
    state = 'over'; t = 0; shake = reduce ? 0 : 0.35; flash = 0.25; streak = 0;
    const newBest = score > best && score > 0;
    Snd.die(); ring(coin.x, coin.y, '224,83,61'); setTimeout(() => Snd.voice(newBest ? 'best' : 'over', true), 450);
    if (score > best) { best = score; try { localStorage.setItem('zsr-best', best); } catch (e) {} }
    if (locked > bestLocked) { bestLocked = locked; try { localStorage.setItem('zsr-best-shielded', bestLocked); } catch (e) {} }
    setTimeout(() => { if (state === 'over') { overBar.hidden = false; } }, 600);
  }

  function nextGapCenter() {
    const w = watchers.find(w => w.x + w.w > coin.x - 10);
    return w ? w.top + w.gap / 2 : H * 0.45;
  }

  function update(dt) {
    t += dt; zoneT += dt;
    if (shake > 0) shake -= dt;
    if (flash > 0) flash -= dt;
    sparks.forEach(s => { s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; });
    sparks = sparks.filter(s => s.life > 0);
    pops.forEach(p => { p.y -= 34 * dt; p.life -= dt * 0.9; });
    pops = pops.filter(p => p.life > 0);
    rings.forEach(r => { r.t += dt; if (state === 'play') r.x -= speed * dt; }); rings = rings.filter(r => r.t < 0.5);

    if (state === 'ready') {
      coin.y = H * 0.52 + Math.sin(t * 3) * 8;
      coin.rot = Math.sin(t * 1.5) * 0.15;
      travel += 40 * dt;
      return;
    }
    if (state === 'over') {
      if (coin.y < H - GROUND - coin.r) { coin.vy += GRAV * dt; coin.y += coin.vy * dt; coin.rot += dt * 6; }
      return;
    }

    const boost = rockT > 0 ? 1.6 : 1;
    speed = Math.min(260, 150 + score * 3);
    travel += speed * boost * dt;

    if (rockT > 0) {
      rockT -= dt;
      const target = nextGapCenter();
      coin.y += (target - coin.y) * Math.min(1, dt * 6);
      coin.vy = 0; coin.rot = -0.15;
      for (let i = 0; i < 2; i++) sparks.push({ x: coin.x - 18, y: coin.y + (Math.random() - 0.5) * 10, vx: -220 - Math.random() * 120, vy: (Math.random() - 0.5) * 60, life: 0.3, c: Math.random() < 0.5 ? '214,176,98' : '241,215,154' });
      if (rockT <= 0) { coin.vy = FLAP * 0.6; pop('Back to flying', coin.x + 40, coin.y - 30, C.muted, 13); }
    } else {
      coin.vy += GRAV * dt;
      coin.y += coin.vy * dt;
      coin.rot = Math.max(-0.5, Math.min(1.1, coin.vy / 650));
    }
    trail.unshift(coin.y); if (trail.length > 12) trail.pop();
    if (shieldT > 0) shieldT -= dt;
    if (maxT > 0) { maxT -= dt; if (maxT <= 0) pop('Watchers are back', W / 2, 190, C.muted, 13); }
    if (flipT > 0) flipT -= dt;

    spawnT -= dt;
    if (spawnT <= 0) { spawn(); spawnT = (205 / speed + 0.55) / boost; }

    for (const w of watchers) {
      w.x -= speed * boost * dt;
      if (!w.passed && w.x + w.w < coin.x - coin.r) {
        w.passed = true; score += maxT > 0 ? 2 : 1; Snd.pass();
        if (w.edge < 11 && !w.hitOnce && rockT <= 0) {            // slipped through with almost no room
          zats += 2; pop('Close call +2', coin.x + 56, coin.y - 34, C.goldHi, 16); ring(coin.x, coin.y); Snd.close(); if (Math.random() < 0.5) Snd.voice('close');
        }
        const z = zoneFor(score);
        if (z !== zone) { zone = z; zoneT = 0; flash = 0.16; shake = reduce ? 0 : 0.12; Snd.zone(); Snd.voice({ moon: 'moon', mars: 'mars', none: 'beyond' }[z.planet], true); }
        else if (score % 10 === 0 && maxT <= 0) pop(score + ' blocks shielded', W / 2, 170, C.goldHi, 15);
      }
      const inX = coin.x + coin.r * 0.82 > w.x && coin.x - coin.r * 0.82 < w.x + w.w;
      const inGap = coin.y - coin.r * 0.82 > w.top && coin.y + coin.r * 0.82 < w.top + w.gap;
      if (inX && inGap) w.edge = Math.min(w.edge === undefined ? 99 : w.edge, coin.y - coin.r - w.top, w.top + w.gap - coin.y - coin.r);
      if (inX && !inGap && !w.hitOnce) {
        if (rockT > 0) { w.hitOnce = true; }
        else if (shieldT > 0) { w.hitOnce = true; shieldT = 0; flash = 0.18; shake = reduce ? 0 : 0.15; pop('Shield saved you', coin.x + 50, coin.y - 30, C.goldHi, 14); ring(coin.x, coin.y); Snd.save(); Snd.voice('saved', true); }
        else die();
      }
    }
    watchers = watchers.filter(w => w.x > -80);

    for (const it of items) {
      it.x -= speed * boost * dt;
      const small = it.kind === 'zat' || it.kind === 'orange';
      if (!it.taken && Math.hypot(it.x - coin.x, it.y - coin.y) < coin.r + (small ? 9 : 13)) {
        it.taken = true;
        if (it.kind === 'zat') {
          const before = mult(); streak++; const m = mult(), was = zats; zats += m; Snd.zat(streak);
          pop('+' + m + (m > 1 ? ' zats' : ' zat'), it.x + 14, it.y - 12, C.gold, 12);
          if (m > before) { pop('Streak ×' + m, coin.x + 60, coin.y - 44, C.goldHi, 18); Snd.voice('streak'); }
          else if (Math.floor(zats / 10) > Math.floor(was / 10)) { pop('Stacking zats', coin.x + 60, coin.y - 44, C.goldHi, 17); Snd.voice('stack'); }
        } else if (it.kind === 'orange') {
          zats += 3; flips++; streak++; Snd.orange();
          pop(flips === 1 ? 'Flipped to Zcash' : '+3 zats', it.x + 14, it.y - 12, flips === 1 ? C.goldHi : C.gold, flips === 1 ? 16 : 12);
        } else if (it.kind === 'shield') {
          shieldT = 5; pop('Shielded!', coin.x + 50, coin.y - 34, C.goldHi, 18); Snd.shield(); Snd.voice('shielded', true);
        } else if (it.kind === 'lock') {
          if (zats > 0) { const gain = zats * 2; locked += gain; zats = 0; flash = 0.1; pop('Locked. +' + gain + ' shielded', coin.x + 60, coin.y - 34, C.goldHi, 17); Snd.lock(); Snd.voice('locked', true); }
          else pop('Lock it: stack zats first', coin.x + 60, coin.y - 34, C.muted, 13);
        } else if (it.kind === 'max') {
          maxT = 6; flash = 0.14; shake = reduce ? 0 : 0.14; pop('Go Max. They see nothing.', W / 2, coin.y - 40, C.goldHi, 18); Snd.max(); Snd.voice('max', true);
        } else if (it.kind === 'flip') {
          flipT = 7; flips = 0; pop('Flip it', coin.x + 50, coin.y - 34, C.orange, 20); Snd.flip(); Snd.voice('flip', true);
          for (const o of items) if (o.kind === 'zat' && !o.taken) o.kind = 'orange';
        } else {
          rockT = 3; pop('Rock it. Your own node.', coin.x + 60, coin.y - 34, C.goldHi, 18); Snd.rock(); Snd.voice('rock', true);
        }
        ring(it.x, it.y, it.kind === 'orange' || it.kind === 'flip' ? '232,146,60' : '241,215,154');
        const n = small ? 6 : 14;
        for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; sparks.push({ x: it.x, y: it.y, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140, life: 0.4, c: '241,215,154' }); }
      }
    }
    for (const it of items) if (it.x <= -40 && !it.taken && (it.kind === 'zat' || it.kind === 'orange')) streak = 0;   // a missed zat ends the streak
    items = items.filter(it => it.x > -40 && !it.taken);

    if (coin.y + coin.r > H - GROUND) { coin.y = H - GROUND - coin.r; if (rockT <= 0) die(); }
    if (coin.y - coin.r < 0) { coin.y = coin.r; coin.vy = 0; }
  }

  // ---------- drawing
  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  // Deterministic "random" by position, so the scenery is the same every frame.
  const hash = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

  function drawPlanet(kind, alpha) {
    if (kind === 'none' || alpha <= 0) return;
    const px = W - 62 - (travel * 0.02) % 40, py = H * 0.6, pr = 58;
    ctx.save(); ctx.globalAlpha = alpha;
    const halo = ctx.createRadialGradient(px, py, pr * 0.8, px, py, pr * 1.9);
    halo.addColorStop(0, zone.glow); halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(px, py, pr * 1.9, 0, Math.PI * 2); ctx.fill();
    const g = ctx.createRadialGradient(px - 25, py - 25, 8, px, py, pr);
    if (kind === 'earth') { g.addColorStop(0, '#6fa0e6'); g.addColorStop(0.7, '#21406f'); g.addColorStop(1, '#0b1528'); }
    if (kind === 'moon')  { g.addColorStop(0, '#e6e4de'); g.addColorStop(0.7, '#8d8b87'); g.addColorStop(1, '#2b2a28'); }
    if (kind === 'mars')  { g.addColorStop(0, '#f39a63'); g.addColorStop(0.7, '#a2482a'); g.addColorStop(1, '#3a150c'); }
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.clip();
    ctx.globalAlpha = alpha * 0.35;
    if (kind === 'earth') { ctx.fillStyle = '#7fb27a'; [[-20, -10, 18], [15, 15, 14], [25, -25, 9]].forEach(([dx, dy, r]) => { ctx.beginPath(); ctx.ellipse(px + dx, py + dy, r, r * 0.6, 0.4, 0, Math.PI * 2); ctx.fill(); }); }
    if (kind === 'moon')  { ctx.fillStyle = '#55534f'; [[-18, -8, 11], [20, 18, 8], [12, -28, 6], [-26, 26, 7]].forEach(([dx, dy, r]) => { ctx.beginPath(); ctx.arc(px + dx, py + dy, r, 0, Math.PI * 2); ctx.fill(); }); }
    if (kind === 'mars')  { ctx.fillStyle = '#6e2a17'; [[-15, 10, 20], [22, -18, 10]].forEach(([dx, dy, r]) => { ctx.beginPath(); ctx.ellipse(px + dx, py + dy, r, r * 0.45, -0.3, 0, Math.PI * 2); ctx.fill(); }); ctx.fillStyle = '#f3e6dc'; ctx.beginPath(); ctx.ellipse(px, py - pr + 10, 16, 6, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = alpha;                                  // the night side, for a round, lit look
    const sh = ctx.createRadialGradient(px - 30, py - 30, pr * 0.5, px + 10, py + 10, pr * 1.25);
    sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.6)');
    ctx.fillStyle = sh; ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
    ctx.restore(); ctx.restore();
  }

  // Scenery between the sky and the ground: two layers that slide at different speeds, which gives the depth.
  function drawLayer(par, amp, color, near) {
    const base = H - GROUND, off = travel * par, kind = zone.land;
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, base);
    if (kind === 'city') {
      const bw = near ? 30 : 22, first = Math.floor(off / bw);
      for (let i = 0; i <= W / bw + 1; i++) {
        const n = first + i, x = n * bw - off, h = (0.25 + hash(n + (near ? 50 : 900)) * 0.75) * amp;
        ctx.lineTo(x, base - h); ctx.lineTo(x + bw - 2, base - h); ctx.lineTo(x + bw - 2, base);
      }
      ctx.lineTo(W, base); ctx.fill();
      if (near) {                                            // a few lit windows
        for (let i = 0; i <= W / bw + 1; i++) {
          const n = first + i, x = n * bw - off, h = (0.25 + hash(n + 50) * 0.75) * amp;
          for (let k = 0; k < 4; k++) if (hash(n * 7 + k) > 0.55 && 10 + k * 11 < h - 4) { ctx.fillStyle = `rgba(241,215,154,${0.16 + hash(n + k) * 0.2})`; ctx.fillRect(x + 5 + (k % 2) * 11, base - h + 8 + k * 11, 5, 4); }
        }
      }
      return;
    }
    for (let x = 0; x <= W; x += 6) {
      const wx = (x + off) * (near ? 0.016 : 0.01);
      let h = (Math.sin(wx) * 0.5 + Math.sin(wx * 2.3 + 1.7) * 0.3 + Math.sin(wx * 5.1 + 0.4) * 0.2) * 0.5 + 0.5;
      if (kind === 'mesa') h = Math.round(h * 4) / 4;
      if (kind === 'crystal') h = Math.abs(((x + off) * (near ? 0.03 : 0.02)) % 2 - 1) * (0.4 + hash(Math.floor((x + off) * (near ? 0.015 : 0.01))) * 0.6);
      ctx.lineTo(x, base - 8 - h * amp);
    }
    ctx.lineTo(W, base); ctx.fill();
  }

  function drawBackground() {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, zone.sky[0]); g.addColorStop(1, zone.sky[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const rg = ctx.createRadialGradient(W * 0.3, H * 0.5, 10, W * 0.3, H * 0.5, 340);
    rg.addColorStop(0, zone.glow); rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) {                           // three depths of stars, the near ones move fastest
      const d = i % 3, depth = [0.04, 0.12, 0.3][d];
      const x = ((i * 97 - travel * depth) % (W + 20) + W + 20) % (W + 20) - 10;
      const y = (i * 61) % (H - GROUND - 40) + 12;
      const tw = reduce ? 1 : 0.7 + 0.3 * Math.sin(t * (1.5 + (i % 5) * 0.4) + i);
      ctx.fillStyle = `rgba(241,215,154,${[0.14, 0.22, 0.42][d] * tw})`;
      ctx.beginPath(); ctx.arc(x, y, [0.7, 1, 1.5][d], 0, Math.PI * 2); ctx.fill();
    }
    drawPlanet(zone.planet, Math.min(1, zoneT * 1.5) * 0.9);
    drawLayer(0.1, 78, zone.far, false);
    drawLayer(0.28, 48, zone.near, true);
    const haze = ctx.createLinearGradient(0, H - GROUND - 70, 0, H - GROUND);
    haze.addColorStop(0, 'rgba(0,0,0,0)'); haze.addColorStop(1, zone.glow);
    ctx.fillStyle = haze; ctx.fillRect(0, H - GROUND - 70, W, 70);
    if (LIVE && price && performance.now() - priceAt < 300000) {
      const y = H * 0.56;
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.font = '600 68px ' + DISPLAY; ctx.fillStyle = 'rgba(241,215,154,0.2)';
      ctx.fillText('$' + price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), W / 2, y);
      ctx.font = '600 11px ' + UI; ctx.fillStyle = 'rgba(214,176,98,0.42)';
      ctx.fillText('ZCASH · LIVE PRICE IN USD', W / 2, y + 22);
    }
  }

  function drawChain() {
    const y = H - GROUND;
    const gg = ctx.createLinearGradient(0, y, 0, H); gg.addColorStop(0, '#1b1921'); gg.addColorStop(0.12, '#121117'); gg.addColorStop(1, '#0a090d');
    ctx.fillStyle = gg; ctx.fillRect(0, y, W, GROUND);
    ctx.fillStyle = C.goldLo; ctx.fillRect(0, y, W, 1.5);
    ctx.fillStyle = 'rgba(241,215,154,0.12)'; ctx.fillRect(0, y + 1.5, W, 3);
    const bw = 92, first = Math.floor(travel / bw);
    ctx.font = '500 10px ' + UI; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    for (let i = 0; i < 6; i++) {
      const n = first + i, x = n * bw - travel + 8, done = state !== 'ready' && x + (bw - 16) / 2 < coin.x;   // blocks behind the coin are shielded
      roundRect(x, y + 14, bw - 16, 30, 6);
      const bg = ctx.createLinearGradient(0, y + 14, 0, y + 44);
      bg.addColorStop(0, done ? 'rgba(214,176,98,0.2)' : 'rgba(255,255,255,0.05)'); bg.addColorStop(1, done ? 'rgba(214,176,98,0.05)' : 'rgba(255,255,255,0)');
      ctx.fillStyle = bg; ctx.fill();
      ctx.strokeStyle = done ? C.goldLo : '#2f2b24'; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = done ? C.gold : C.muted; ctx.fillText((START_BLOCK + n).toLocaleString('en-US'), x + (bw - 16) / 2, y + 29);
      ctx.strokeStyle = done ? C.goldLo : '#3a342a'; ctx.beginPath(); ctx.moveTo(x + bw - 16, y + 29); ctx.lineTo(x + bw - 8, y + 29); ctx.stroke();
    }
    if (LIVE) {
      const clock = performance.now() / 1000, slot = 4.5, k = clock % slot;
      const a = reduce ? 1 : Math.min(1, k * 2.5, (slot - k) * 2.5);
      ctx.globalAlpha = Math.max(0, a);
      ctx.font = '600 13px ' + UI; ctx.fillStyle = C.goldHi; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(PROMO[Math.floor(clock / slot) % PROMO.length], W / 2, y + 70);
      ctx.globalAlpha = 1;
    }
  }

  // Watchers: rounded, lit towers. Each eye throws a red beam toward the coin unless it has been blinded.
  function drawWatcher(w) {
    const bottomY = w.top + w.gap, bottomH = H - GROUND - bottomY, cx = w.x + w.w / 2;
    const blind = rockT > 0 || shieldT > 0 || maxT > 0;
    const near = Math.max(0, 1 - Math.abs(coin.x - cx) / 190);
    for (const [y, h, lensY, up] of [[0, w.top, w.top - 21, true], [bottomY, bottomH, bottomY + 21, false]]) {
      const g = ctx.createLinearGradient(w.x, 0, w.x + w.w, 0);
      g.addColorStop(0, '#0d0c11'); g.addColorStop(0.26, '#34313d'); g.addColorStop(0.5, '#25232c'); g.addColorStop(1, '#09080c');
      ctx.fillStyle = g; ctx.fillRect(w.x, y, w.w, h);
      ctx.fillStyle = zone.rim; ctx.fillRect(w.x, y, 1.6, h);
      ctx.strokeStyle = 'rgba(0,0,0,0.38)'; ctx.lineWidth = 1;
      for (let k = 1; k < 30; k++) { const sy = up ? w.top - 40 - k * 36 : bottomY + 40 + k * 36; if (sy < y || sy > y + h) break; ctx.beginPath(); ctx.moveTo(w.x, sy); ctx.lineTo(w.x + w.w, sy); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(w.x + 3, sy + 1, w.w - 6, 1); }
      const hg = ctx.createLinearGradient(0, lensY - 19, 0, lensY + 19); hg.addColorStop(0, '#3b3844'); hg.addColorStop(1, '#17161c');
      roundRect(w.x - 7, lensY - 19, w.w + 14, 38, 10); ctx.fillStyle = hg; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.1)'; roundRect(w.x - 4, lensY - 17, w.w + 8, 3, 1.5); ctx.fill();
      const ang = Math.atan2(coin.y - lensY, coin.x - cx), lx = cx + Math.cos(ang) * 4.5, ly = lensY + Math.sin(ang) * 3.5;
      if (!blind && near > 0.05) {                           // the searching beam
        const len = 150, sp = 0.2;
        const bg = ctx.createRadialGradient(lx, ly, 2, lx, ly, len); bg.addColorStop(0, `rgba(224,83,61,${0.3 * near})`); bg.addColorStop(1, 'rgba(224,83,61,0)');
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(lx, ly); ctx.arc(lx, ly, len, ang - sp, ang + sp); ctx.closePath(); ctx.fill(); ctx.restore();
      }
      ctx.fillStyle = '#050506'; ctx.beginPath(); ctx.arc(cx, lensY, 10.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#4a4753'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = maxT > 0 ? 'rgba(60,60,68,0.6)' : blind ? 'rgba(160,160,170,0.5)' : `rgba(224,83,61,${0.5 + near * 0.5})`;
      ctx.beginPath(); ctx.arc(lx, ly, 4.6, 0, Math.PI * 2); ctx.fill();
      if (!blind) { ctx.fillStyle = `rgba(255,170,150,${0.5 + near * 0.4})`; ctx.beginPath(); ctx.arc(lx - 1.3, ly - 1.3, 1.3, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = `rgba(224,83,61,${0.1 + near * 0.14})`; ctx.beginPath(); ctx.arc(lx, ly, 15, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.fillStyle = 'rgba(214,176,98,0.5)'; ctx.fillRect(w.x - 7, w.top - 2.5, w.w + 14, 1.2); ctx.fillRect(w.x - 7, bottomY + 1.3, w.w + 14, 1.2);
  }

  function zMark(s, color, lw) {
    ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineJoin = 'miter'; ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(-6.5 * s, -6.5 * s); ctx.lineTo(6.5 * s, -6.5 * s); ctx.lineTo(-6.5 * s, 6.5 * s); ctx.lineTo(6.5 * s, 6.5 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -10.5 * s); ctx.lineTo(0, -6.5 * s); ctx.moveTo(0, 6.5 * s); ctx.lineTo(0, 10.5 * s); ctx.stroke();
  }

  function padlock(k) {
    ctx.strokeStyle = C.goldHi; ctx.lineWidth = 2.4 * k; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-5.5 * k, -2 * k); ctx.lineTo(-5.5 * k, -6 * k); ctx.arc(0, -6 * k, 5.5 * k, Math.PI, 0); ctx.lineTo(5.5 * k, -2 * k); ctx.stroke();
    ctx.fillStyle = C.gold; roundRect(-9 * k, -2 * k, 18 * k, 14 * k, 3 * k); ctx.fill();
    ctx.fillStyle = '#5b4316'; ctx.beginPath(); ctx.arc(0, 4 * k, 2 * k, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(-0.8 * k, 4 * k, 1.6 * k, 4.5 * k);
    ctx.lineCap = 'butt';
  }
  function nodeRing(r, a) {
    ctx.strokeStyle = C.gold; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = C.goldHi;
    for (let i = 0; i < 3; i++) { const q = a + i * Math.PI * 2 / 3; ctx.beginPath(); ctx.arc(Math.cos(q) * r, Math.sin(q) * r, 2.6, 0, Math.PI * 2); ctx.fill(); }
  }

  function drawItem(it) {
    const bob = Math.sin(t * 4 + it.ph);
    ctx.save(); ctx.translate(it.x, it.y + bob * 3);
    if (it.kind === 'zat') {
      ctx.scale(Math.abs(Math.cos(t * 3 + it.ph)) * 0.8 + 0.2, 1);
      ctx.fillStyle = C.gold; ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e8c97d'; ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
      zMark(0.42, '#6b4f1a', 1.6);
    } else if (it.kind === 'shield') {
      const p = 1 + bob * 0.06; ctx.scale(p, p);
      ctx.fillStyle = 'rgba(241,215,154,0.15)'; ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = C.goldHi; ctx.lineWidth = 2.2; ctx.beginPath();
      ctx.moveTo(0, -12); ctx.quadraticCurveTo(9, -9, 10, -7); ctx.quadraticCurveTo(10, 6, 0, 12);
      ctx.quadraticCurveTo(-10, 6, -10, -7); ctx.quadraticCurveTo(-9, -9, 0, -12); ctx.closePath(); ctx.stroke();
    } else if (it.kind === 'orange') {
      ctx.scale(Math.abs(Math.cos(t * 3 + it.ph)) * 0.8 + 0.2, 1);
      ctx.fillStyle = '#b96a22'; ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C.orange; ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#7a4212'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, Math.PI * 2); ctx.stroke();
    } else if (it.kind === 'lock') {
      const p = 1 + bob * 0.06; ctx.scale(p, p);
      ctx.fillStyle = 'rgba(241,215,154,0.15)'; ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
      padlock(1);
    } else if (it.kind === 'max') {
      const p = 1 + bob * 0.08; ctx.scale(p, p);
      ctx.fillStyle = 'rgba(241,215,154,0.2)'; ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill();
      const g = ctx.createLinearGradient(0, -13, 0, 13); g.addColorStop(0, C.goldHi); g.addColorStop(1, C.gold);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = C.goldLo; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, 0, 10.5, 0, Math.PI * 2); ctx.stroke();
      ctx.font = '800 7.5px ' + UI; ctx.fillStyle = '#3d2c0c'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('MAX', 0, 0.5);
    } else if (it.kind === 'flip') {
      ctx.fillStyle = 'rgba(232,146,60,0.16)'; ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
      const c = Math.cos(t * 4 + it.ph);
      ctx.scale(Math.abs(c) * 0.85 + 0.15, 1);
      ctx.fillStyle = c > 0 ? C.orange : C.gold; ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = c > 0 ? '#f0a85c' : '#e8c97d'; ctx.beginPath(); ctx.arc(0, 0, 9.5, 0, Math.PI * 2); ctx.fill();
      if (c > 0) { ctx.strokeStyle = '#7a4212'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.stroke(); }
      else zMark(0.6, '#6b4f1a', 2);
    } else {
      // Rock it: the node ring with three peer dots
      ctx.fillStyle = 'rgba(241,215,154,0.15)'; ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
      nodeRing(12, t * 1.2 + it.ph);
      zMark(0.55, C.goldHi, 1.8);
    }
    ctx.restore();
  }

  function drawCoin() {
    const r = coin.r;
    if (state === 'play' && !reduce) {                       // a soft glow trail behind the coin
      for (let i = 0; i < trail.length; i++) { const a = (1 - i / trail.length) * 0.16; ctx.fillStyle = `rgba(241,215,154,${a})`; ctx.beginPath(); ctx.arc(coin.x - 5 - i * 6, trail[i], r * (0.8 - i * 0.045), 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.save(); ctx.translate(coin.x, coin.y); ctx.rotate(coin.rot);
    if (shieldT > 0) {
      const a = Math.min(1, shieldT) * (0.55 + 0.2 * Math.sin(t * 10));
      ctx.strokeStyle = `rgba(241,215,154,${a})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, r + 9, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = `rgba(241,215,154,${a * 0.12})`; ctx.fill();
      ctx.strokeStyle = `rgba(241,215,154,${a * 0.5})`; ctx.lineWidth = 1; ctx.setLineDash([4, 6]); ctx.lineDashOffset = -t * 30;
      ctx.beginPath(); ctx.arc(0, 0, r + 14, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    }
    if (rockT > 0) { ctx.save(); ctx.rotate(-coin.rot); nodeRing(r + 10, t * 5); ctx.restore(); }
    if (maxT > 0) {
      const a = Math.min(1, maxT) * 0.35;
      ctx.fillStyle = `rgba(241,215,154,${a * 0.5})`; ctx.beginPath(); ctx.arc(0, 0, r + 14, 0, Math.PI * 2); ctx.fill();
    }
    const glow = ctx.createRadialGradient(0, 0, r * 0.6, 0, 0, r * 2.1); glow.addColorStop(0, 'rgba(241,215,154,0.22)'); glow.addColorStop(1, 'rgba(241,215,154,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, r * 2.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6f531f'; ctx.beginPath(); ctx.arc(-2.6, 1.8, r, 0, Math.PI * 2); ctx.fill();      // the coin's thick edge
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 0.9;
    for (let i = 0; i < 9; i++) { const a = Math.PI * 0.62 + i * 0.1 * Math.PI; ctx.beginPath(); ctx.moveTo(-2.6 + Math.cos(a) * (r - 2.5), 1.8 + Math.sin(a) * (r - 2.5)); ctx.lineTo(-2.6 + Math.cos(a) * r, 1.8 + Math.sin(a) * r); ctx.stroke(); }
    const rim = ctx.createLinearGradient(-r, -r, r, r);
    rim.addColorStop(0, C.goldHi); rim.addColorStop(0.5, C.gold); rim.addColorStop(1, C.goldLo);
    ctx.fillStyle = rim; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    const face = ctx.createRadialGradient(-5, -6, 2, 0, 0, r);
    face.addColorStop(0, '#fbeec3'); face.addColorStop(0.7, '#d2a94f'); face.addColorStop(1, '#a9822f');
    ctx.fillStyle = face; ctx.beginPath(); ctx.arc(0, 0, r - 3, 0, Math.PI * 2); ctx.fill();
    zMark(1, '#5b4316', 3.2);
    ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r - 3, 0, Math.PI * 2); ctx.clip();                       // a band of light sweeps across the face
    const sx = reduce ? -6 : ((t * 38) % 110) - 55;
    ctx.rotate(0.5); ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(sx, -r, 5, r * 2); ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(sx + 8, -r, 2.5, r * 2);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 0, r - 1.2, Math.PI * 1.12, Math.PI * 1.45); ctx.stroke(); ctx.lineCap = 'butt';
    ctx.restore();
  }

  function centerText(txt, y, font, color, x) {
    ctx.font = font; ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(txt, x == null ? W / 2 : x, y);
  }

  function drawHud() {
    if (state === 'play') {
      centerText(String(score), 92, '600 54px ' + DISPLAY, C.ink);
      centerText('BLOCKS SHIELDED', 112, '600 10px ' + UI, C.gold);
      // zats stack, top-left
      ctx.save(); ctx.translate(28, 34);
      const stack = Math.min(8, Math.ceil(zats / 5));
      for (let i = 0; i < stack; i++) { ctx.fillStyle = i % 2 ? '#b99446' : C.gold; ctx.beginPath(); ctx.ellipse(0, -i * 3.2, 10, 3.6, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
      ctx.font = '600 13px ' + UI; ctx.fillStyle = C.goldHi; ctx.textAlign = 'left';
      ctx.fillText(zats + ' carried', 44, 39);
      ctx.save(); ctx.translate(28, 60); padlock(0.62); ctx.restore();
      ctx.font = '600 13px ' + UI; ctx.fillStyle = C.gold; ctx.textAlign = 'left';
      ctx.fillText(locked + ' shielded', 44, 65);
      if (mult() > 1) { ctx.font = 'italic 600 14px ' + DISPLAY; ctx.fillStyle = C.goldHi; ctx.fillText('Streak ×' + mult(), 22, 90); }
      const on = [];
      if (shieldT > 0) on.push(['Shield on', C.goldHi]);
      if (rockT > 0) on.push(['Rock it · your own node', C.goldHi]);
      if (maxT > 0) on.push(['Go Max · double blocks', C.goldHi]);
      if (flipT > 0) on.push(['Flip it · catch the orange coins', C.orange]);
      on.forEach(([txt, col], i) => centerText(txt, 134 + i * 16, '600 12px ' + UI, col));
      if (zoneT < 1.8 && score > 0) {
        const a = Math.min(1, zoneT * 4) * Math.min(1, (1.8 - zoneT) * 2);
        ctx.globalAlpha = a; centerText(zone.name, H * 0.32, 'italic 600 34px ' + DISPLAY, C.goldHi); ctx.globalAlpha = 1;
      }
    }
    if (state === 'ready') {
      ctx.fillStyle = 'rgba(13,13,18,0.55)'; ctx.fillRect(0, 0, W, H - GROUND);
      centerText('Zm!', 140, 'italic 600 24px ' + DISPLAY, C.gold);
      centerText('Shield Run', 196, '600 50px ' + DISPLAY, C.ink);
      centerText('Slip past the watchers.', 232, '400 14px ' + UI, C.muted);
      centerText('Stack zats, then Lock it to shield them.', 252, '400 14px ' + UI, C.muted);
      centerText('Rock it. Flip it. Go Max.', 272, '400 14px ' + UI, C.muted);
      centerText('Close calls and zat streaks pay extra.', 292, '400 13px ' + UI, C.gold);
      const pulse = reduce ? 1 : 0.6 + 0.4 * Math.sin(t * 4);
      centerText('Tap or press space to fly', H - GROUND - 160, '600 13px ' + UI, `rgba(241,215,154,${pulse})`);
      if (best) centerText(`Best: ${best} blocks · ${bestLocked} zats shielded`, H - GROUND - 140, '400 12px ' + UI, C.muted);
    }
    if (state === 'over') {
      const a = Math.min(1, t * 3);
      ctx.fillStyle = `rgba(13,13,18,${0.72 * a})`; ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = a;
      centerText('Zidelined', 176, '600 48px ' + DISPLAY, C.ink);
      centerText(`${score} ${score === 1 ? 'block' : 'blocks'} · ${locked} ${locked === 1 ? 'zat' : 'zats'} shielded`, 210, '400 14px ' + UI, C.muted);
      centerText(zats > 0 ? `${zats} carried ${zats === 1 ? 'zat' : 'zats'} lost · reached ${zone.name}` : `Reached: ${zone.name}`, 232, '400 13px ' + UI, C.muted);
      centerText(score >= best && score > 0 ? 'New best' : 'Best: ' + best + ' blocks', 260, '600 13px ' + UI, C.gold);
      centerText('Out there, Zcash keeps you shielded.', 320, 'italic 500 18px ' + DISPLAY, C.goldHi);
      ctx.globalAlpha = 1;
    }
    for (const p of pops) {
      ctx.globalAlpha = Math.min(1, p.life * 2);
      ctx.font = `italic 600 ${p.size}px ${DISPLAY}`; ctx.fillStyle = p.color; ctx.textAlign = 'center';
      ctx.fillText(p.text, Math.min(W - 60, Math.max(60, p.x)), p.y);
    }
    ctx.globalAlpha = 1;
  }

  function draw() {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (shake > 0) ctx.translate((Math.random() - 0.5) * 22 * shake, (Math.random() - 0.5) * 22 * shake);
    drawBackground();
    items.forEach(drawItem);
    watchers.forEach(drawWatcher);
    sparks.forEach(s => { ctx.fillStyle = `rgba(${s.c},${Math.min(1, s.life * 2.5)})`; ctx.fillRect(s.x, s.y, 2.2, 2.2); });
    for (const r of rings) { const k = r.t / 0.5; ctx.strokeStyle = `rgba(${r.c},${(1 - k) * 0.7})`; ctx.lineWidth = 2.5 * (1 - k) + 0.5; ctx.beginPath(); ctx.arc(r.x, r.y, 12 + k * 46, 0, Math.PI * 2); ctx.stroke(); }
    drawChain();
    drawCoin();
    const vg = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.28, W / 2, H * 0.45, H * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);                // darker corners pull the eye to the middle
    if (flash > 0) { ctx.fillStyle = `rgba(241,215,154,${flash})`; ctx.fillRect(0, 0, W, H); }
    drawHud();
  }

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    update(dt); draw();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // ---------- input
  stage.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    e.preventDefault(); stage.focus({ preventScroll: true }); flap();
  });
  window.addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('button')) return;
    if (e.code === 'Space' || e.code === 'ArrowUp') { e.preventDefault(); if (state === 'over') { if (t > 0.6) reset(); } else flap(); }
  });
  document.getElementById('againBtn').addEventListener('click', () => { reset(); stage.focus({ preventScroll: true }); });
  document.getElementById('copyBtn').addEventListener('click', e => {
    const btn = e.currentTarget;
    const text = `Zidelined after ${score} ${score === 1 ? 'block' : 'blocks'}, with ${locked} ${locked === 1 ? 'zat' : 'zats'} shielded. Reached ${zone.name} in Zecky Shield Run. Zm! 🛡️ $ZEC`;
    const done = () => { btn.textContent = 'Copied'; setTimeout(() => { btn.textContent = 'Copy my score'; }, 1600); };
    try {
      navigator.clipboard.writeText(text).then(done, () => { hint.textContent = text; hint.hidden = false; });
    } catch (err) { hint.textContent = text; hint.hidden = false; }
  });

  // ---------- add to home screen (works when served from your own site)
  let installEvt = null;
  const installBtn = document.getElementById('installBtn');
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; installBtn.hidden = false; });
  if (!standalone && isIOS && document.querySelector('link[rel="manifest"]')) installBtn.hidden = false;
  installBtn.addEventListener('click', async () => {
    if (installEvt) { installEvt.prompt(); try { await installEvt.userChoice; } catch (e) {} installEvt = null; installBtn.hidden = true; }
    else { hint.textContent = 'On iPhone: tap the Share button in Safari, then "Add to Home Screen".'; hint.hidden = !hint.hidden; }
  });
  if ('serviceWorker' in navigator && document.querySelector('link[rel="manifest"]')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
