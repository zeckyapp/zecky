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
    { from: 0,  name: 'Earth',       sky: ['#0e1424', '#0b0d14'], glow: 'rgba(90,140,220,0.16)', planet: 'earth' },
    { from: 10, name: 'To the Moon', sky: ['#14151b', '#0c0c10'], glow: 'rgba(210,210,220,0.12)', planet: 'moon' },
    { from: 25, name: 'Mars mode',   sky: ['#22120d', '#0f0a09'], glow: 'rgba(220,110,60,0.18)', planet: 'mars' },
    { from: 50, name: 'Beyond Mars', sky: ['#160f24', '#09080e'], glow: 'rgba(170,120,240,0.16)', planet: 'none' }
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
  let state, coin, watchers, items, sparks, pops, score, zats, locked, flips, speed, spawnT, t, shieldT, rockT, maxT, flipT, shake, travel, flash, zone, zoneT, firstFlap;
  function reset() {
    state = 'ready';
    coin = { x: 104, y: H * 0.52, vy: 0, r: 17, rot: 0 };
    watchers = []; items = []; sparks = []; pops = [];
    score = 0; zats = 0; locked = 0; flips = 0; speed = 150; spawnT = 0.6; t = 0; shieldT = 0; rockT = 0; maxT = 0; flipT = 0; shake = 0; travel = 0; flash = 0;
    zone = ZONES[0]; zoneT = 0; firstFlap = true;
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

  const GRAV = 1500, FLAP = -430;
  function pop(text, x, y, color, size) { pops.push({ text, x, y, color: color || C.goldHi, size: size || 16, life: 1 }); }

  function flap() {
    if (state === 'over') return;
    if (state === 'ready') {
      state = 'play'; readyBar.hidden = true; hint.hidden = true;
    }
    if (firstFlap) { firstFlap = false; pop('Zm!', coin.x + 30, coin.y - 30, C.goldHi, 22); }
    if (rockT > 0) return;
    coin.vy = FLAP;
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
    state = 'over'; t = 0; shake = reduce ? 0 : 0.35; flash = 0.25;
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
    if (shieldT > 0) shieldT -= dt;
    if (maxT > 0) { maxT -= dt; if (maxT <= 0) pop('Watchers are back', W / 2, 190, C.muted, 13); }
    if (flipT > 0) flipT -= dt;

    spawnT -= dt;
    if (spawnT <= 0) { spawn(); spawnT = (205 / speed + 0.55) / boost; }

    for (const w of watchers) {
      w.x -= speed * boost * dt;
      if (!w.passed && w.x + w.w < coin.x - coin.r) {
        w.passed = true; score += maxT > 0 ? 2 : 1;
        const z = zoneFor(score);
        if (z !== zone) { zone = z; zoneT = 0; flash = 0.12; }
        else if (score % 10 === 0 && maxT <= 0) pop(score + ' blocks shielded', W / 2, 170, C.goldHi, 15);
      }
      const inX = coin.x + coin.r * 0.82 > w.x && coin.x - coin.r * 0.82 < w.x + w.w;
      const inGap = coin.y - coin.r * 0.82 > w.top && coin.y + coin.r * 0.82 < w.top + w.gap;
      if (inX && !inGap && !w.hitOnce) {
        if (rockT > 0) { w.hitOnce = true; }
        else if (shieldT > 0) { w.hitOnce = true; shieldT = 0; flash = 0.18; pop('Shield saved you', coin.x + 50, coin.y - 30, C.goldHi, 14); }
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
          zats++;
          pop('+1 zat', it.x + 14, it.y - 12, C.gold, 12);
          if (zats % 10 === 0) pop('Stacking zats', coin.x + 60, coin.y - 44, C.goldHi, 17);
        } else if (it.kind === 'orange') {
          zats += 3; flips++;
          pop(flips === 1 ? 'Flipped to Zcash' : '+3 zats', it.x + 14, it.y - 12, flips === 1 ? C.goldHi : C.gold, flips === 1 ? 16 : 12);
        } else if (it.kind === 'shield') {
          shieldT = 5; pop('Shielded!', coin.x + 50, coin.y - 34, C.goldHi, 18);
        } else if (it.kind === 'lock') {
          if (zats > 0) { const gain = zats * 2; locked += gain; zats = 0; flash = 0.1; pop('Locked. +' + gain + ' shielded', coin.x + 60, coin.y - 34, C.goldHi, 17); }
          else pop('Lock it: stack zats first', coin.x + 60, coin.y - 34, C.muted, 13);
        } else if (it.kind === 'max') {
          maxT = 6; flash = 0.14; pop('Go Max. They see nothing.', W / 2, coin.y - 40, C.goldHi, 18);
        } else if (it.kind === 'flip') {
          flipT = 7; flips = 0; pop('Flip it', coin.x + 50, coin.y - 34, C.orange, 20);
          for (const o of items) if (o.kind === 'zat' && !o.taken) o.kind = 'orange';
        } else {
          rockT = 3; pop('Rock it. Your own node.', coin.x + 60, coin.y - 34, C.goldHi, 18);
        }
        const n = small ? 6 : 14;
        for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; sparks.push({ x: it.x, y: it.y, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140, life: 0.4, c: '241,215,154' }); }
      }
    }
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

  function drawPlanet(kind, alpha) {
    if (kind === 'none' || alpha <= 0) return;
    const px = W - 62 - (travel * 0.02) % 40, py = H * 0.63, pr = 58;
    ctx.save(); ctx.globalAlpha = alpha;
    const g = ctx.createRadialGradient(px - 25, py - 25, 8, px, py, pr);
    if (kind === 'earth') { g.addColorStop(0, '#5f8fd6'); g.addColorStop(0.7, '#21406f'); g.addColorStop(1, '#0f1d36'); }
    if (kind === 'moon')  { g.addColorStop(0, '#d9d7d2'); g.addColorStop(0.7, '#8d8b87'); g.addColorStop(1, '#3b3a38'); }
    if (kind === 'mars')  { g.addColorStop(0, '#e98a55'); g.addColorStop(0.7, '#a2482a'); g.addColorStop(1, '#4a1d12'); }
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = alpha * 0.35;
    if (kind === 'earth') { ctx.fillStyle = '#7fb27a'; [[-20, -10, 18], [15, 15, 14], [25, -25, 9]].forEach(([dx, dy, r]) => { ctx.beginPath(); ctx.ellipse(px + dx, py + dy, r, r * 0.6, 0.4, 0, Math.PI * 2); ctx.fill(); }); }
    if (kind === 'moon')  { ctx.fillStyle = '#55534f'; [[-18, -8, 11], [20, 18, 8], [12, -28, 6], [-26, 26, 7]].forEach(([dx, dy, r]) => { ctx.beginPath(); ctx.arc(px + dx, py + dy, r, 0, Math.PI * 2); ctx.fill(); }); }
    if (kind === 'mars')  { ctx.fillStyle = '#6e2a17'; [[-15, 10, 20], [22, -18, 10]].forEach(([dx, dy, r]) => { ctx.beginPath(); ctx.ellipse(px + dx, py + dy, r, r * 0.45, -0.3, 0, Math.PI * 2); ctx.fill(); }); ctx.fillStyle = '#f3e6dc'; ctx.beginPath(); ctx.ellipse(px, py - pr + 10, 16, 6, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = alpha; ctx.strokeStyle = 'rgba(214,176,98,0.5)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(px, py, pr + 10, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  function drawBackground() {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, zone.sky[0]); g.addColorStop(1, zone.sky[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const rg = ctx.createRadialGradient(W * 0.3, H * 0.5, 10, W * 0.3, H * 0.5, 340);
    rg.addColorStop(0, zone.glow); rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 40; i++) {
      const depth = i % 3 === 0 ? 0.3 : 0.12;
      const x = ((i * 97 - travel * depth) % (W + 20) + W + 20) % (W + 20) - 10;
      const y = (i * 61) % (H - GROUND - 40) + 20;
      ctx.fillStyle = `rgba(241,215,154,${i % 3 === 0 ? 0.35 : 0.16})`;
      ctx.beginPath(); ctx.arc(x, y, i % 3 === 0 ? 1.3 : 0.8, 0, Math.PI * 2); ctx.fill();
    }
    drawPlanet(zone.planet, Math.min(1, zoneT * 1.5) * 0.9);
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
    ctx.fillStyle = '#121117'; ctx.fillRect(0, y, W, GROUND);
    ctx.fillStyle = C.goldLo; ctx.fillRect(0, y, W, 1.5);
    const bw = 92, first = Math.floor(travel / bw);
    ctx.font = '500 10px ' + UI; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    for (let i = 0; i < 6; i++) {
      const n = first + i, x = n * bw - travel + 8;
      ctx.strokeStyle = '#2f2b24'; ctx.lineWidth = 1; roundRect(x, y + 14, bw - 16, 30, 6); ctx.stroke();
      ctx.fillStyle = C.muted; ctx.fillText((START_BLOCK + n).toLocaleString('en-US'), x + (bw - 16) / 2, y + 29);
      ctx.strokeStyle = '#3a342a'; ctx.beginPath(); ctx.moveTo(x + bw - 16, y + 29); ctx.lineTo(x + bw - 8, y + 29); ctx.stroke();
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

  function drawWatcher(w) {
    const bottomY = w.top + w.gap, bottomH = H - GROUND - bottomY;
    for (const [y, h, lensY] of [[0, w.top, w.top - 18], [bottomY, bottomH, bottomY + 18]]) {
      ctx.fillStyle = '#1c1b21'; ctx.fillRect(w.x, y, w.w, h);
      ctx.fillStyle = '#2c2a31'; ctx.fillRect(w.x, y, 2, h); ctx.fillRect(w.x + w.w - 2, y, 2, h);
      ctx.fillStyle = '#26242b'; roundRect(w.x - 4, lensY - 14, w.w + 8, 28, 7); ctx.fill();
      const ang = Math.atan2(coin.y - lensY, coin.x - (w.x + w.w / 2));
      const lx = w.x + w.w / 2 + Math.cos(ang) * 4, ly = lensY + Math.sin(ang) * 3;
      const near = Math.max(0, 1 - Math.abs(coin.x - (w.x + w.w / 2)) / 160);
      const blind = rockT > 0 || shieldT > 0 || maxT > 0;
      ctx.fillStyle = '#0b0b0d'; ctx.beginPath(); ctx.arc(w.x + w.w / 2, lensY, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = maxT > 0 ? 'rgba(60,60,68,0.6)' : blind ? 'rgba(160,160,170,0.5)' : `rgba(224,83,61,${0.45 + near * 0.55})`;
      ctx.beginPath(); ctx.arc(lx, ly, 4.2, 0, Math.PI * 2); ctx.fill();
      if (near > 0.2 && !blind) { ctx.fillStyle = `rgba(224,83,61,${near * 0.12})`; ctx.beginPath(); ctx.arc(lx, ly, 16, 0, Math.PI * 2); ctx.fill(); }
    }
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
    ctx.save(); ctx.translate(coin.x, coin.y); ctx.rotate(coin.rot);
    const r = coin.r;
    if (shieldT > 0) {
      const a = Math.min(1, shieldT) * (0.55 + 0.2 * Math.sin(t * 10));
      ctx.strokeStyle = `rgba(241,215,154,${a})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, r + 9, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = `rgba(241,215,154,${a * 0.12})`; ctx.fill();
    }
    if (rockT > 0) { ctx.save(); ctx.rotate(-coin.rot); nodeRing(r + 10, t * 5); ctx.restore(); }
    if (maxT > 0) {
      const a = Math.min(1, maxT) * 0.35;
      ctx.fillStyle = `rgba(241,215,154,${a * 0.5})`; ctx.beginPath(); ctx.arc(0, 0, r + 14, 0, Math.PI * 2); ctx.fill();
    }
    const rim = ctx.createLinearGradient(-r, -r, r, r);
    rim.addColorStop(0, C.goldHi); rim.addColorStop(0.5, C.gold); rim.addColorStop(1, C.goldLo);
    ctx.fillStyle = rim; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    const face = ctx.createRadialGradient(-5, -6, 2, 0, 0, r);
    face.addColorStop(0, '#f6e2ac'); face.addColorStop(0.7, '#d2a94f'); face.addColorStop(1, '#a9822f');
    ctx.fillStyle = face; ctx.beginPath(); ctx.arc(0, 0, r - 3, 0, Math.PI * 2); ctx.fill();
    zMark(1, '#5b4316', 3.2);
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
    if (shake > 0) ctx.translate((Math.random() - 0.5) * 8 * shake, (Math.random() - 0.5) * 8 * shake);
    drawBackground();
    items.forEach(drawItem);
    watchers.forEach(drawWatcher);
    sparks.forEach(s => { ctx.fillStyle = `rgba(${s.c},${Math.min(1, s.life * 2.5)})`; ctx.fillRect(s.x, s.y, 2.2, 2.2); });
    drawChain();
    drawCoin();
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
