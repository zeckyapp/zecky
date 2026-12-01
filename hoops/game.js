(() => {
  const W = 640, H = 360, FLOOR = 300, R = 10, G = 1500;
  const cv = document.getElementById('c'), ctx = cv.getContext('2d'), stage = document.getElementById('stage');
  const menu = document.getElementById('menu'), over = document.getElementById('over');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DISPLAY = '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif';
  const UI = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const C = { gold: '#d6b062', goldHi: '#f1d79a', goldLo: '#8a6a2c', ink: '#f2eee6', muted: '#a39d92', night: '#0d0d12' };
  const MATCH = 90, BASE = 1.15;

  // Every team has a strength and a funny weakness, Zcash included. Original cartoon coins, plain letters, no logos.
  const TEAMS = {
    zec:  { name: 'Zcash',    tag: 'ZEC',  mark: 'Z', size: 1,    col: ['#f6e2ac', '#d6b062', '#8a6a2c'], ink: '#5b4316',
            speed: 190, jump: 480, err: [1, 1], wind: 0, stealP: 0.45, steal: 1.2, blockP: 0.55, react: 0.12, drive: 0.35, range: [90, 320] },
    btc:  { name: 'Bitcoin',  tag: 'BTC',  mark: 'B', size: 1.26, col: ['#ffc37a', '#ee8f2c', '#9a5410'], ink: '#6a3706',
            strong: 'The biggest blocker on the court.', weak: 'Slow. Every shot needs a confirmation first.',
            speed: 118, jump: 400, err: [0.7, 0.75], wind: 0.75, stealP: 0.3, steal: 0.6, blockP: 0.85, react: 0.08, drive: 0.2, range: [80, 240] },
    ltc:  { name: 'Litecoin', tag: 'LTC',  mark: 'L', size: 0.88, col: ['#eef2f6', '#b9c2cc', '#6c7783'], ink: '#3d4650',
            strong: 'Light and fast, quickest shot in the league.', weak: 'Weak from three-point range.',
            speed: 250, jump: 500, err: [1, 2.4], wind: 0.05, stealP: 0.4, steal: 1.4, blockP: 0.35, react: 0.2, drive: 0.45, range: [70, 300] },
    eth:  { name: 'Ethereum', tag: 'ETH',  mark: 'E', size: 1.05, col: ['#c9cdf7', '#8089e0', '#3f478f'], ink: '#262b63',
            strong: 'Gas-powered. Loves to fly in for the dunk.', weak: 'Runs out of gas and has to walk.',
            speed: 205, jump: 520, err: [1.1, 1.1], wind: 0.15, stealP: 0.35, steal: 0.9, blockP: 0.5, react: 0.15, drive: 0.7, range: [90, 260], gas: true },
    doge: { name: 'Dogecoin', tag: 'DOGE', mark: 'D', size: 0.98, col: ['#f7e3a3', '#d9b45a', '#8f6d22'], ink: '#5c4410',
            strong: 'Much bounce. Jumps high, ball goes everywhere.', weak: 'Nobody knows where the shot lands. Not even Doge.',
            speed: 185, jump: 560, err: [1.5, 1.5], wind: 0.1, stealP: 0.35, steal: 1.0, blockP: 0.45, react: 0.18, drive: 0.3, range: [60, 330], bouncy: true },
    xmr:  { name: 'Monero',   tag: 'XMR',  mark: 'M', size: 1,    col: ['#ffb38a', '#f26822', '#5a5a5f'], ink: '#3a3a3e',
            strong: 'Sunglasses indoors. Tries to hide the ball.', weak: 'Everyone can still see it. Only Zcash has the shielded shot.',
            speed: 195, jump: 480, err: [0.9, 0.9], wind: 0.12, stealP: 0.6, steal: 1.8, blockP: 0.6, react: 0.1, drive: 0.3, range: [100, 300], ghost: true }
  };
  const ORDER = ['btc', 'ltc', 'eth', 'doge', 'xmr'];
  const ADS = ['ZECKY', 'Lock it.', 'Rock it.', 'Zcash, with a wink ;)', 'zecky.app', 'Go Max', 'Your keys. Your node.'];

  //#phys  Ball flight, rim and backboard. Kept free of drawing so it can be tested on its own.
  const GB = 1100;
  const HR = { side: 1,  fx: 536, bx: 570, y: 150, board: 574, cx: 553 };
  const HL = { side: -1, fx: 104, bx: 70,  y: 150, board: 66,  cx: 87 };
  const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  function launch(from, hoop, e) {
    const dx = hoop.cx - from.x, dy = hoop.y - from.y, T = 0.8 + Math.abs(dx) / 800;
    return { x: from.x, y: from.y, vx: dx / T * (1 + gauss() * e), vy: (dy - 0.5 * GB * T * T) / T * (1 + gauss() * e * 0.7) };
  }
  function stepBall(b, dt, rest) {           // returns a list of events: 'R' or 'L' (scored), 'rim', 'floor'
    const ev = [], n = 4, h = dt / n;
    for (let i = 0; i < n; i++) {
      const py = b.y;
      b.vy += GB * h; b.x += b.vx * h; b.y += b.vy * h;
      for (const hp of [HR, HL]) {
        for (const lx of [hp.fx, hp.bx]) {
          const dx = b.x - lx, dy = b.y - hp.y, d = Math.hypot(dx, dy);
          if (d < R + 2.5 && d > 0) {
            const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny;
            b.x = lx + nx * (R + 2.5); b.y = hp.y + ny * (R + 2.5);
            if (vn < 0) { b.vx -= (1 + rest) * vn * nx; b.vy -= (1 + rest) * vn * ny; ev.push('rim'); }
          }
        }
        if (b.y > hp.y - 60 && b.y < hp.y + 12 && (b.x - hp.board) * hp.side > -R && (b.x - hp.board) * hp.side < 6 && b.vx * hp.side > 0) { b.x = hp.board - hp.side * R; b.vx = -b.vx * 0.55; ev.push('rim'); }
        const lo = Math.min(hp.fx, hp.bx) + 3, hi = Math.max(hp.fx, hp.bx) - 3;
        if (py < hp.y && b.y >= hp.y && b.vy > 0 && b.x > lo && b.x < hi) { ev.push(hp.side > 0 ? 'R' : 'L'); b.vx *= 0.25; }
      }
      if (b.y > FLOOR - R) { b.y = FLOOR - R; if (b.vy > 60) ev.push('floor'); b.vy = b.vy > 90 ? -b.vy * 0.58 : 0; b.vx *= 0.86; }
      if (b.x < R) { b.x = R; b.vx = Math.abs(b.vx) * 0.6; }
      if (b.x > W - R) { b.x = W - R; b.vx = -Math.abs(b.vx) * 0.6; }
    }
    return ev;
  }
  const shotError = (dist, mult) => (0.026 + dist * 0.0002) * mult;
  //#endphys

  let scale = 1;
  function resize() { const r = stage.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 3); cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); scale = cv.width / W; }
  new ResizeObserver(resize).observe(stage); resize();

  // Levels change only the computer opponent, plus a little help for your own shot on the easier ones.
  const LEVELS = {
    easy:   { name: 'Testnet',       steal: 0.3,  stealP: 0.55, blockP: 0.4,  react: 0.16, err: 1.6,  speed: 0.82, you: 0.6,  yourSteal: 0.2 },
    normal: { name: 'Mainnet',       steal: 0.6,  stealP: 0.8,  blockP: 0.7,  react: 0.07, err: 1.2,  speed: 0.92, you: 0.82, yourSteal: 0.1 },
    hard:   { name: 'Diamond hands', steal: 1,    stealP: 1,    blockP: 1,    react: 0,    err: 1,    speed: 1,    you: 1,    yourSteal: 0 }
  };
  let level = 'easy';
  try { const v = localStorage.getItem('zhoops-level'); if (LEVELS[v]) level = v; } catch (e) {}
  const L = () => LEVELS[level];
  let wins = {};
  try { wins = JSON.parse(localStorage.getItem('zhoops-wins') || '{}') || {}; } catch (e) {}

  // ---------- sound: live commentary and a crowd, from one packed file of short clips (loaded after the first tap)
  const Sound = (() => {
    let ac = null, pack = null, index = null, out = null, crowdG = null, ready = false, busyUntil = 0, q = [], bedBuf = null, chantIn = 9, intro = null;
    const cats = {}, last = {};
    let on = true; try { on = localStorage.getItem('zhoops-sound') !== 'off'; } catch (e) {}
    const btn = document.getElementById('sndBtn');
    const paint = () => { btn.setAttribute('aria-pressed', String(on)); btn.textContent = on ? 'Sound on' : 'Sound off'; };
    paint();
    btn.addEventListener('click', () => {
      on = !on; try { localStorage.setItem('zhoops-sound', on ? 'on' : 'off'); } catch (e) {}
      paint(); btn.blur(); q = [];
      if (on) init(); if (out) out.gain.value = on ? 1 : 0;
    });
    document.addEventListener('visibilitychange', () => { if (ac) { if (document.hidden) ac.suspend(); else if (on) ac.resume(); } });
    function init() {
      if (!on) return;
      if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ac = new AC(); out = ac.createGain(); out.connect(ac.destination);
      crowdG = ac.createGain(); crowdG.gain.value = 0.8; crowdG.connect(out);
      Promise.all([fetch('sound.json').then(r => r.json()), fetch('sound.bin').then(r => r.arrayBuffer())]).then(([j, b]) => {
        index = j; pack = b;
        for (const k of Object.keys(j)) { const c = k.split('.')[0]; (cats[c] = cats[c] || []).push(k); }
        ready = true; return decode('bed.0');
      }).then(b => { bedBuf = b; bed(); if (intro && performance.now() - intro.at < 6000) say(intro.names, 3); }).catch(() => {});
    }
    const decode = name => new Promise((res, rej) => { const [o, l] = index[name]; ac.decodeAudioData(pack.slice(o, o + l), res, rej); });
    function fire(buf, dest, vol) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf; g.gain.value = vol; s.connect(g); g.connect(dest); s.start(); return s; }
    function bed() {                               // the murmur: overlapping copies fade into each other, so there is no seam
      if (!ac || !bedBuf) return;
      const s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime, d = bedBuf.duration;
      s.buffer = bedBuf; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + 2); g.gain.setValueAtTime(0.5, t + d - 2); g.gain.linearRampToValueAtTime(0, t + d);
      s.connect(g); g.connect(crowdG); s.start(); setTimeout(bed, (d - 2) * 1000);
    }
    function pick(cat) { const a = cats[cat]; if (!a) return null; let n; do { n = a[Math.floor(Math.random() * a.length)]; } while (a.length > 1 && n === last[cat]); last[cat] = n; return n; }
    function crowd(cat, vol) { if (!ready || !on) return; const n = pick(cat); if (n) decode(n).then(b => fire(b, crowdG, vol)).catch(() => {}); }
    // One commentator line at a time. A new line waits for the current one and is dropped if it has gone stale.
    function say(list, prio) {
      if (!ready || !on) return;
      const now = ac.currentTime, items = list.map(c => ({ n: c.includes('.') ? c : pick(c), prio, exp: now + 2.4 })).filter(i => i.n && index[i.n]);
      if (busyUntil > now + 0.05) { if (prio === 0 || (q.length && q[0].prio > prio)) return; q = items; }
      else { q = items; pump(); }
    }
    function pump() {
      if (!ac) return;
      const it = q.shift();
      if (!it) { busyUntil = 0; crowdG.gain.setTargetAtTime(0.8, ac.currentTime, 0.25); return; }
      if (it.exp < ac.currentTime) return pump();
      busyUntil = ac.currentTime + 4;
      decode(it.n).then(b => {
        busyUntil = ac.currentTime + b.duration + 0.06; crowdG.gain.setTargetAtTime(0.42, ac.currentTime, 0.08);
        for (const x of q) x.exp = Math.max(x.exp, busyUntil + 1);
        fire(b, out, 1).onended = pump;
      }).catch(() => { busyUntil = 0; pump(); });
    }
    const num = n => 'n.' + Math.max(0, Math.min(70, n));
    return {
      say, crowd,
      start(key) { intro = { names: ['tip', 'opp_' + key + '.0'], at: performance.now() }; chantIn = 9; init(); if (ready) say(intro.names, 3); },
      score(team, pts, kind, was, zec, opp) {
        const mine = team === 'zec';
        crowd(mine ? (pts === 3 || kind === 'dunk' ? 'cheer' : 'cheer_s') : 'groan', mine ? 1 : 0.8);
        const line = mine ? (kind === 'dunk' ? 'zdunk' : pts === 3 ? 'z3' : kind === 'roll' ? 'zroll' : 'z2') : (kind === 'dunk' ? 'odunk' : pts === 3 ? 'o3' : 'o2');
        const now = Math.sign(zec - opp), seq = [line];
        if (now !== was) seq.push(now > 0 ? 'leadz' : now < 0 ? 'leado' : 'tied');
        else if (zec - opp >= 10 && Math.random() < 0.3) seq.push('away');
        else if (Math.random() < 0.45) seq.push(num(zec), num(opp));
        say(seq, 3);
      },
      end(won) { crowd('buzzer', 0.8); if (won) { crowd('cheer_xl', 1); setTimeout(() => crowd('chant_win', 0.9), 1800); } else crowd('groan', 0.9); q = []; say([won ? 'win' : 'lose'], 4); },
      tick(dt) { chantIn -= dt; if (chantIn <= 0) { chantIn = 13 + Math.random() * 10; crowd('chant', 0.75); } }
    };
  })();

  // ---------- state
  const WATCH = location.hash === '#watch';       // both sides played by the computer, for demos and testing
  let phase = 'menu', pt = 0, clock = 0, oppKey = 'btc';
  let z, c, ball, score = { zec: 0, opp: 0 }, time = MATCH, overtime = false, shield = 0, pops = [], hype = 0, giveTo = null;
  const inp = { left: false, right: false, jump: false, act: false };
  const rnd = (a, b) => a + Math.random() * (b - a);
  function pop(text, x, y, color, size) { pops.push({ text, x, y, color: color || C.goldHi, size: size || 15, life: 1.3 }); }
  const S = p => BASE * p.T.size;
  const other = p => p === z ? c : z;

  function mk(key, target) { return { key, T: TEAMS[key], target, x: 0, y: FLOOR, vx: 0, vy: 0, ground: true, dir: target.side, wind: 0, pending: false, cd: 0, swipe: 0, jumpId: 0, mood: 0, gas: 100, empty: 0, hang: 0, ai: { plan: null, hold: 0, jumpAt: null, seen: -1 } }; }

  function newGame(key) {
    oppKey = key; z = mk('zec', HR); c = mk(key, HL);
    score = { zec: 0, opp: 0 }; time = MATCH; overtime = false; shield = 0; pops = []; hype = 0;
    menu.hidden = true; over.hidden = true;
    setup(z); phase = 'tip'; pt = 0;
    pop('Tip-off', W / 2, 150, C.goldHi, 22);
    Sound.start(key);
  }
  function setup(owner) {
    z.x = owner === z ? 210 : 150; c.x = owner === c ? 430 : 490;
    for (const p of [z, c]) { p.y = FLOOR; p.vx = p.vy = 0; p.ground = true; p.wind = 0; p.pending = false; p.cd = 0.4; p.hang = 0; p.ai.plan = null; p.ai.hold = 0; p.ai.jumpAt = null; }
    ball = { state: 'held', owner, x: owner.x, y: FLOOR - 40, vx: 0, vy: 0, age: 0 };
  }
  const handUp = p => ({ x: p.x + p.dir * 12 * S(p), y: p.y - 88 * S(p) });

  // ---------- actions
  function release(p) {
    const from = handUp(p), hp = p.target, dist = Math.abs(hp.cx - from.x), pts = dist > 250 ? 3 : 2;
    const foe = other(p), contested = Math.abs(foe.x - p.x) < 60;
    const armed = p === z && shield >= 2;
    let mult = p.T.err[pts - 2] * (Math.abs(p.vx) > 60 ? 1.5 : 1) * (contested ? 1.3 : 1) * (armed ? 0.5 : 1) * (p === c ? L().err : L().you);
    const b = launch(from, hp, shotError(dist, mult));
    ball = { state: 'flight', owner: null, shooter: p, pts, age: 0, shielded: armed, ghost: p.T.ghost, rest: p.T.bouncy ? 0.86 : 0.5, ...b };
    p.pending = false;
    if (armed) { shield = 0; pop('Shielded shot', p.x, p.y - 130, C.goldHi, 18); Sound.say(['shield'], 2); }
    if (p.T.bouncy) { pop('Much bounce', p.x, p.y - 130, p.T.col[0], 14); if (Math.random() < 0.4) Sound.say(['doge'], 0); }
    if (p.T.ghost) { pop(['Tries to hide it', 'We can still see it', 'Nice try'][Math.floor(Math.random() * 3)], p.x, p.y - 130, C.muted, 13); if (Math.random() < 0.4) Sound.say(['ghost'], 0); }
  }
  function dunk(p) {
    const hp = p.target;
    ball = { state: 'dead', owner: null, x: hp.cx, y: hp.y + 4, vx: 0, vy: 260, age: 0, rest: 0.5 };
    p.pending = false; p.hang = 0.35; p.vx = 0; p.vy = 0; p.x = hp.cx - hp.side * 22;
    if (p.T.gas) p.gas -= 25;
    scored(p === z ? 'zec' : 'opp', 2, p === z ? 'Zlam!' : { btc: 'Block reward', ltc: 'Lite speed', eth: 'Gas-powered dunk', doge: 'Such dunk. Wow.', xmr: '...' }[p.key], 'dunk');
  }
  function steal(p) {
    p.cd = 0.55; p.swipe = 0.25;
    const foe = other(p);
    if (ball.owner !== foe || Math.abs(foe.x - p.x) > 52 * S(p) || Math.abs(foe.y - p.y) > 50) return;
    if (Math.random() > (p === c ? p.T.stealP * L().stealP : p.T.stealP + L().yourSteal)) return;
    ball.owner = p; foe.pending = false; foe.wind = 0; foe.cd = 0.9; foe.mood = -1; p.mood = 1; hype = 0.8;
    pop(p === z ? 'Stolen!' : { btc: 'Fee collected', ltc: 'Quick hands', eth: 'Front-run', doge: 'Much steal', xmr: 'Sneaky' }[p.key], p.x, p.y - 120, p === z ? C.goldHi : p.T.col[0], 17);
    Sound.crowd(p === z ? 'cheer_s' : 'groan', 0.8); Sound.say([p === z ? 'steal' : 'osteal'], 2);
    if (p === z) charge();
  }
  function charge() { if (shield < 2) { shield++; if (shield === 2) { pop('Shield charged', z.x, z.y - 145, C.gold, 13); Sound.say(['charged'], 0); } } }

  function scored(team, pts, word, kind) {
    const was = Math.sign(score.zec - score.opp);
    score[team] += pts; hype = 1.4;
    Sound.score(team, pts, kind, was, score.zec, score.opp);
    const p = team === 'zec' ? z : c, hp = p.target;
    p.mood = p.T.ghost ? 0 : 1.8; other(p).mood = -1.6;
    pop(word, hp.cx - hp.side * 70, hp.y - 40, team === 'zec' ? C.goldHi : p.T.col[0], 24);
    pop('+' + pts, hp.cx - hp.side * 70, hp.y - 12, team === 'zec' ? C.gold : p.T.col[1], 17);
    if (team === 'zec') charge();
    giveTo = other(p); phase = 'scored'; pt = 0;
  }

  // ---------- the computer player (also plays Zcash in watch mode)
  function ai(p, dt) {
    const T = p.T, a = p.ai, foe = other(p), out = { mx: 0, jump: false, act: false };
    const tgt = p.target, def = foe.target;
    const go = (x, tol) => { if (Math.abs(x - p.x) > tol) out.mx = Math.sign(x - p.x); };
    if (ball.owner === p) {
      a.hold += dt;
      if (!a.plan) { a.plan = Math.random() < T.drive ? 'drive' : 'shoot'; a.spot = tgt.cx - tgt.side * rnd(T.range[0], T.range[1]); a.patience = rnd(0.5, 2); }
      if (a.plan === 'drive') {
        const gx = tgt.cx - tgt.side * 44; go(gx, 8);
        if (Math.abs(p.x - gx) <= 24 && p.ground) out.jump = true;
        if (!p.ground && p.vy > -20) out.act = true;                 // no dunk happened: put the shot up
      } else { go(a.spot, 8); if ((Math.abs(p.x - a.spot) <= 10 || a.hold > a.patience + 1.5) && p.ground) out.act = true; }
    } else {
      a.plan = null; a.hold = 0;
      if (ball.owner === foe) {
        go(foe.x + Math.sign(def.cx - foe.x) * 44, 8);
        if (p.cd <= 0 && foe.ground && Math.abs(foe.x - p.x) < 50 && Math.random() < T.steal * (p === c ? L().steal : 1) * dt) out.act = true;
        if (!foe.ground && foe.jumpId !== a.seen) { a.seen = foe.jumpId; a.jumpAt = Math.random() < T.blockP * (p === c ? L().blockP : 1) ? T.react + (p === c ? L().react : 0) : null; }
        if (a.jumpAt !== null) { a.jumpAt -= dt; if (a.jumpAt <= 0) { out.jump = true; a.jumpAt = null; } }
      } else {
        let gx = ball.x + ball.vx * 0.25;
        if (ball.state === 'flight') { const hp = ball.vx > 0 ? HR : HL; gx = hp.cx - hp.side * 46; }
        go(gx, 6);
        if (ball.state === 'loose' && Math.abs(ball.x - p.x) < 30 && ball.y < p.y - 80 && ball.vy > 0 && p.ground) out.jump = true;
      }
    }
    return out;
  }

  function control(p, o, dt) {
    const T = p.T;
    if (p.cd > 0) p.cd -= dt; if (p.swipe > 0) p.swipe -= dt; if (p.land > 0) p.land -= dt;
    let k = p === c ? L().speed : 1;
    if (T.gas) {
      if (p.empty > 0) { p.empty -= dt; k *= 0.4; o.jump = false; if (p.empty <= 0) p.gas = 100; }
      else if (p.gas <= 0) { p.empty = 2.6; pop('Out of gas', p.x, p.y - 120, '#aab0ff', 16); p.mood = -1.2; Sound.say(['gas'], 1); }
    }
    if (p.hang > 0) { p.hang -= dt; return; }
    if (p.wind > 0) {                               // Bitcoin waits for a confirmation before every shot
      p.wind -= dt; p.vx = 0;
      if (p.wind <= 0 && ball.owner === p) jumpShot(p);
      return;
    }
    if (p.ground) p.vx = o.mx * T.speed * k; else p.vx += (o.mx * T.speed * k - p.vx) * Math.min(1, dt * 6);
    if (T.gas && p.empty <= 0) p.gas = Math.min(100, p.gas + (o.mx ? -13 : 9) * dt);
    if (o.jump && p.ground) { p.vy = -T.jump; p.ground = false; p.jumpId++; if (T.gas) p.gas -= 10; }
    if (o.act) {
      if (ball.owner === p) {
        if (!p.ground) release(p);
        else if (T.wind > 0.3) { p.wind = T.wind; pop('Confirming...', p.x, p.y - 130, T.col[0], 13); if (Math.random() < 0.35) Sound.say(['btcwait'], 0); }
        else jumpShot(p);
      } else if (p.cd <= 0 && ball.state === 'held') steal(p);
    }
  }
  function jumpShot(p) { p.vy = -p.T.jump * 0.88; p.ground = false; p.pending = true; p.jumpId++; }

  function physics(p, dt) {
    if (p.hang > 0) return;
    p.x += p.vx * dt; p.x = Math.max(22, Math.min(W - 22, p.x));
    if (!p.ground) {
      p.vy += G * dt; p.y += p.vy * dt;
      if (p.y >= FLOOR) { p.y = FLOOR; p.vy = 0; p.ground = true; p.pending = false; p.land = 0.16; }
    }
    const holder = ball.owner === p;
    p.dir = holder ? p.target.side : (Math.abs(ball.x - p.x) > 6 ? Math.sign(ball.x - p.x) : p.dir);
    if (holder && !p.ground) {
      const hp = p.target, hand = handUp(p);
      if (Math.abs(p.x - hp.cx) < 48 && hand.y <= hp.y + 6) { dunk(p); return; }
      if (p.pending && p.vy >= -40) release(p);
    }
  }

  function finish() {
    const won = score.zec > score.opp;
    phase = 'over';
    if (won && !WATCH) { wins[level + ':' + oppKey] = (wins[level + ':' + oppKey] || 0) + 1; try { localStorage.setItem('zhoops-wins', JSON.stringify(wins)); } catch (e) {} }
    document.getElementById('overKicker').textContent = won ? 'Zwish!' : 'Zidelined';
    document.getElementById('overTitle').textContent = won ? 'Zcash wins' : c.T.name + ' wins';
    document.getElementById('overLine').textContent = `Zcash ${score.zec} · ${score.opp} ${c.T.name} · ${L().name}`;
    document.getElementById('copyOut').hidden = true;
    Sound.end(won);
    setTimeout(() => { if (phase === 'over') { over.hidden = false; buildMenu(); } }, 900);
  }

  // ---------- update
  function update(dt) {
    clock += dt; pt += dt;
    if (hype > 0) hype -= dt;
    pops.forEach(p => { p.y -= 22 * dt; p.life -= dt * 0.8; }); pops = pops.filter(p => p.life > 0);
    if (phase === 'menu' || phase === 'over') { inp.jump = inp.act = false; return; }
    for (const p of [z, c]) p.mood = Math.abs(p.mood) < dt ? 0 : p.mood - Math.sign(p.mood) * dt;

    if (phase === 'tip') { if (pt > 0.9) phase = 'play'; inp.jump = inp.act = false; return; }
    if (phase === 'scored') {
      stepBall(ball, dt, 0.5);
      for (const p of [z, c]) { if (p.hang > 0) p.hang -= dt; else { p.vx = 0; physics(p, dt); } }
      if (pt > 1.25) {
        if (overtime || (time <= 0 && score.zec !== score.opp)) { finish(); return; }
        setup(giveTo); phase = 'play';
      }
      inp.jump = inp.act = false; return;
    }

    // play
    if (!overtime) {
      const t0 = time; time = Math.max(0, time - dt);
      if (t0 > 30 && time <= 30) Sound.say(['t30'], 1);
      if (t0 > 10 && time <= 10) Sound.say(['t10'], 2);
      if ((t0 > 64 && time <= 64) || (t0 > 22 && time <= 22)) Sound.say(['ad'], 0);          // a sponsor line, only if nobody is talking
    }
    Sound.tick(dt);
    const zo = WATCH ? ai(z, dt) : { mx: (inp.right ? 1 : 0) - (inp.left ? 1 : 0), jump: inp.jump, act: inp.act };
    inp.jump = inp.act = false;
    control(z, zo, dt); if (phase !== 'play') return;
    control(c, ai(c, dt), dt); if (phase !== 'play') return;
    physics(z, dt); if (phase !== 'play') return;
    physics(c, dt); if (phase !== 'play') return;
    if (z.ground && c.ground) {                     // players nudge each other apart instead of standing in the same spot
      const dx = c.x - z.x, min = 40;
      if (Math.abs(dx) < min) {                   // the player with the ball keeps their ground; the other one gives way
        const push = (min - Math.abs(dx)) * (dx >= 0 ? 1 : -1), wz = ball.owner === z ? 0 : ball.owner === c ? 1 : 0.5;
        z.x = Math.max(22, Math.min(W - 22, z.x - push * wz)); c.x = Math.max(22, Math.min(W - 22, c.x + push * (1 - wz)));
      }
    }

    ball.age += dt;
    if (ball.state === 'held') {
      const p = ball.owner, s = S(p);
      if (!p.ground || p.wind > 0) { const hnd = handUp(p); ball.x = hnd.x; ball.y = hnd.y - 4; }
      else { ball.x = p.x + p.dir * 24 * s; ball.y = FLOOR - R - Math.abs(Math.sin(clock * 9)) * 26 * s; }
    } else {
      const ev = stepBall(ball, dt, ball.rest || 0.5);
      if (ball.state === 'flight') {
        if (!ball.shielded && ball.age < 0.5) {
          for (const p of [z, c]) {
            if (p === ball.shooter || p.ground) continue;
            const hnd = handUp(p);
            if (Math.hypot(hnd.x - ball.x, hnd.y - ball.y) < R + 15 * S(p)) {
              ball.vx = -ball.vx * 0.45 + rnd(-40, 40); ball.vy = -240; ball.state = 'loose'; ball.age = 0; hype = 1;
              p.mood = 1.2; ball.shooter.mood = -1;
              pop(p === z ? 'Blocked!' : (p.key === 'btc' ? 'Rejected by the big block' : 'Blocked'), ball.x, ball.y - 22, p === z ? C.goldHi : p.T.col[0], 20);
              Sound.crowd(p === z ? 'cheer_s' : 'groan', 0.8); Sound.say([p === z ? 'block' : 'oblock'], 2);
              if (p === z) charge();
              break;
            }
          }
        }
      }
      for (const e of ev) {
        if (e === 'R' || e === 'L') {
          const team = e === 'R' ? 'zec' : 'opp', sh = ball.shooter, own = sh && (sh === z ? 'zec' : 'opp') === team;
          const pts = own ? ball.pts : 2, swish = !ball.touched;
          const word = team === 'zec' ? (swish ? 'Zwish!' : 'It rolls in') : { btc: '1 confirmation', ltc: 'Lite work', eth: 'Smart contract', doge: 'Wow', xmr: '...' }[c.key];
          ball.state = 'dead'; scored(team, pts, pts === 3 ? word + ' For three' : word, swish ? 'swish' : 'roll');
          return;
        }
        if (e === 'floor' && ball.shooter === z && !ball.called) { ball.called = true; if (Math.random() < 0.35) Sound.say(['miss'], 0); }
        if (e === 'rim' || e === 'floor') { ball.touched = true; if (ball.state === 'flight') { ball.state = 'loose'; ball.age = 0; if (e === 'floor' && ball.shielded) pop('Nobody saw that. Not even Zcash.', ball.x, ball.y - 30, C.muted, 13); ball.shielded = false; } }
      }
      if (ball.state === 'loose' && ball.age > 0.2) {
        let best = null, bd = 1e9;
        for (const p of [z, c]) { const d = Math.hypot(p.x - ball.x, (p.y - 40 * S(p)) - ball.y); if (d < 30 * S(p) + R && d < bd) { best = p; bd = d; } }
        if (best) { ball.state = 'held'; ball.owner = best; ball.age = 0; }
      }
    }
    if (time <= 0 && !overtime && ball.state !== 'flight') {
      if (score.zec !== score.opp) finish();
      else { overtime = true; pop('Tied. Next basket wins.', W / 2, 140, C.goldHi, 20); Sound.say(['ot'], 3); }
    }
  }

  // ---------- drawing
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function text(t, x, y, font, color, align) { ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align || 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText(t, x, y); }

  function drawArena() {
    const back = 262;
    const g = ctx.createLinearGradient(0, 0, 0, back); g.addColorStop(0, '#0e1220'); g.addColorStop(1, '#171420');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, back);
    for (const lx of [150, 320, 490]) { const sp = ctx.createRadialGradient(lx, 0, 4, lx, 60, 210); sp.addColorStop(0, 'rgba(241,215,154,0.13)'); sp.addColorStop(1, 'rgba(241,215,154,0)'); ctx.fillStyle = sp; ctx.fillRect(lx - 220, 0, 440, back); }
    for (let r = 0; r < 5; r++) {                          // the crowd hops when someone scores
      const y = back - 70 - r * 26, n = 25 - (r % 2);
      for (let i = 0; i < n; i++) {
        const seed = (r * 31 + i * 17) % 7, hop = hype > 0 && !reduce ? Math.abs(Math.sin(clock * 12 + seed)) * 5 * Math.min(1, hype) : 0;
        const x = 14 + i * (W - 28) / (n - 1);
        ctx.fillStyle = ['#2a2836', '#342b2b', '#2a3038', '#3a3324'][seed % 4];
        ctx.beginPath(); ctx.arc(x, y - hop, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(x - 9, y + 6 - hop, 18, 14);
      }
      ctx.fillStyle = 'rgba(13,13,18,0.35)'; ctx.fillRect(0, y + 16, W, 6);
    }
    // banners in the stands
    for (const [bx, t] of [[120, 'ZECKY · Lock it.'], [W - 120, 'ZECKY · Rock it.']]) {
      ctx.fillStyle = '#121117'; rr(bx - 76, 52, 152, 24, 6); ctx.fill(); ctx.strokeStyle = C.goldLo; ctx.lineWidth = 1; ctx.stroke();
      text(t, bx, 68, 'italic 600 13px ' + DISPLAY, C.gold);
    }
    // courtside LED board with scrolling Zecky lines
    const by = back - 30, bh = 28;
    ctx.fillStyle = '#08080b'; ctx.fillRect(0, by, W, bh);
    ctx.fillStyle = C.goldLo; ctx.fillRect(0, by, W, 1.5); ctx.fillRect(0, by + bh - 1.5, W, 1.5);
    ctx.save(); ctx.beginPath(); ctx.rect(0, by, W, bh); ctx.clip();
    ctx.font = 'italic 600 16px ' + DISPLAY; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const gap = 34, widths = ADS.map(a => ctx.measureText(a).width + gap), total = widths.reduce((a, b) => a + b, 0);
    let x = -((reduce ? 0 : clock * 34) % total);
    for (let k = 0; x < W; k++) {
      const i = k % ADS.length;
      ctx.fillStyle = i % 2 ? C.goldHi : C.gold; ctx.fillText(ADS[i], x, by + bh / 2 + 1);
      ctx.fillStyle = C.goldLo; ctx.beginPath(); ctx.arc(x + widths[i] - gap / 2, by + bh / 2, 2, 0, Math.PI * 2); ctx.fill();
      x += widths[i];
    }
    ctx.restore();
    // the floor
    const fg = ctx.createLinearGradient(0, back, 0, H); fg.addColorStop(0, '#2c2119'); fg.addColorStop(1, '#17120f');
    ctx.fillStyle = fg; ctx.fillRect(0, back, W, H - back);
    ctx.strokeStyle = 'rgba(214,176,98,0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, back + 1); ctx.lineTo(W, back + 1); ctx.stroke();
    ctx.strokeStyle = 'rgba(214,176,98,0.26)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(W / 2, back + 2); ctx.lineTo(W / 2, H); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(W / 2, 312, 62, 18, 0, 0, Math.PI * 2); ctx.stroke();
    for (const hp of [HL, HR]) { ctx.beginPath(); ctx.ellipse(hp.cx, 312, 250, 44, 0, hp.side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5, hp.side > 0 ? Math.PI * 1.5 : Math.PI * 0.5); ctx.stroke(); }
    text('ZECKY', W / 2, 322, '600 26px ' + DISPLAY, 'rgba(214,176,98,0.3)');
    text('Zcash, with a wink ;)', W / 2, 346, 'italic 600 12px ' + DISPLAY, 'rgba(214,176,98,0.34)');
  }

  function drawHoop(hp, front) {
    const s = hp.side;
    if (!front) {
      ctx.fillStyle = '#34313c'; ctx.fillRect(hp.board + s * 22 - 3, hp.y - 30, 6, FLOOR - hp.y + 30);
      ctx.fillRect(Math.min(hp.board, hp.board + s * 22), hp.y - 8, 22, 5);
      ctx.fillStyle = '#17151c'; rr(hp.board + s * 22 - 12, FLOOR - 62, 24, 62, 5); ctx.fill();        // stanchion pad with a sponsor mark
      ctx.save(); ctx.translate(hp.board + s * 22, FLOOR - 30); ctx.rotate(-Math.PI / 2); text(s > 0 ? 'Rock it.' : 'Lock it.', 0, 4, 'italic 600 11px ' + DISPLAY, C.gold); ctx.restore();
      ctx.fillStyle = 'rgba(242,238,230,0.92)'; rr(Math.min(hp.board, hp.board + s * 6), hp.y - 62, 6, 76, 2); ctx.fill();
      ctx.fillStyle = C.gold; ctx.fillRect(Math.min(hp.board, hp.board + s * 6), hp.y - 30, 6, 3);
      ctx.strokeStyle = '#b8472f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(hp.fx, hp.y); ctx.lineTo(hp.board, hp.y); ctx.stroke();
    } else {
      const a = Math.min(hp.fx, hp.bx), sway = hype > 0.9 ? Math.sin(clock * 30) * 2 : 0;
      ctx.strokeStyle = 'rgba(242,238,230,0.75)'; ctx.lineWidth = 1.2;
      for (let i = 0; i <= 5; i++) { ctx.beginPath(); ctx.moveTo(a + i * 6.8, hp.y + 1); ctx.lineTo(a + 6 + i * 4.4 + sway, hp.y + 32); ctx.stroke(); }
      for (let j = 1; j <= 2; j++) { ctx.beginPath(); ctx.moveTo(a + j * 2, hp.y + j * 10.5); ctx.lineTo(a + 34 - j * 2 + sway * 0.5, hp.y + j * 10.5); ctx.stroke(); }
      ctx.strokeStyle = '#e0533d'; ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(hp.fx - s * 1, hp.y); ctx.lineTo(hp.bx + s * 1, hp.y); ctx.stroke(); ctx.lineCap = 'butt';
    }
  }

  // Big-head cartoon players: a glossy coin for a head, on a small body in team kit, with gloves and chunky sneakers.
  const INK = '#0b0a0f';
  const KIT = {
    zec:  { jersey: '#1a1820', trim: '#d6b062', shorts: '#121117', shoe: '#d6b062', iris: '#8a6a2c' },
    btc:  { jersey: '#f2eee6', trim: '#ee8f2c', shorts: '#c96f14', shoe: '#f2eee6', iris: '#7a3d06' },
    ltc:  { jersey: '#2f5fa8', trim: '#eef2f6', shorts: '#234a86', shoe: '#eef2f6', iris: '#2f5fa8' },
    eth:  { jersey: '#3f478f', trim: '#c9cdf7', shorts: '#2c3270', shoe: '#c9cdf7', iris: '#5a63c8' },
    doge: { jersey: '#c0392b', trim: '#f7e3a3', shorts: '#8f2a20', shoe: '#f7e3a3', iris: '#5c4410' },
    xmr:  { jersey: '#2b2b30', trim: '#f26822', shorts: '#1b1b1f', shoe: '#f26822', iris: '#3a3a3e' }
  };
  function limb(x1, y1, qx, qy, x2, y2, col, w) {
    ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(qx, qy, x2, y2);
    ctx.strokeStyle = INK; ctx.lineWidth = w + 2.4; ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
  }
  function blob(col, lw) { ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = lw || 1.4; ctx.stroke(); }

  function drawGuy(p) {
    const T = p.T, K = KIT[p.key], key = p.key, s = S(p), d = p.dir, lift = FLOOR - p.y;
    const holder = ball.owner === p, m = p.mood, air = !p.ground;
    const running = p.ground && Math.abs(p.vx) > 20, run = running ? Math.sin(clock * 17) : 0;
    const armUp = p.swipe > 0 ? 0.6 : air ? 1 : p.wind > 0 ? 0.9 : holder ? 0.1 : (ball.owner === other(p) ? 0.5 : 0.12);
    const cheer = m > 0 && p.ground && !reduce && phase === 'scored' ? Math.abs(Math.sin(clock * 11)) * 8 * Math.min(1, m) : 0;
    const land = p.land > 0 ? p.land / 0.16 : 0;
    const sy = air ? 1 + Math.min(0.1, Math.abs(p.vy) / 5000) : 1 - land * 0.12 - (p.wind > 0 ? 0.06 : 0), sx = 2 - sy;
    // floor shadow and landing dust
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(p.x, FLOOR + 3, 24 * s * (1 - Math.min(0.55, lift / 240)), 5.5 * s, 0, 0, Math.PI * 2); ctx.fill();
    if (land > 0 && !reduce) { ctx.fillStyle = `rgba(242,238,230,${land * 0.25})`; for (const k of [-1, 1]) { ctx.beginPath(); ctx.arc(p.x + k * (16 + (1 - land) * 16) * s, FLOOR - 2 - (1 - land) * 5, 5 * s * land + 1, 0, Math.PI * 2); ctx.fill(); } }
    if (Math.abs(p.vx) > 215 && !reduce) { ctx.strokeStyle = 'rgba(238,242,246,0.4)'; ctx.lineWidth = 1.5; for (let i = 0; i < 3; i++) { const yy = p.y - (22 + i * 20) * s, xx = p.x - d * (26 + i * 3) * s; ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx - d * (16 + ((clock * 40 + i * 7) % 10)), yy); ctx.stroke(); } }

    ctx.save(); ctx.translate(p.x, p.y - cheer); ctx.scale(s * sx, s * sy);
    const lean = running ? d * 0.1 : 0;
    // legs and sneakers
    for (const k of [-1, 1]) {
      const stride = run * k, fx = air ? k * 6 - d * 3 : k * 7 + stride * 8, fy = air ? -6 - (k === d ? 3 : 0) : -Math.max(0, stride) * 5;
      limb(k * 5, -15, k * 7 + (air ? d * 5 : stride * 3), -8 + (air ? -2 : 0), fx, fy - 4, T.col[1], 5);
      ctx.beginPath(); ctx.moveTo(fx - 6 + d * 2, fy - 7); ctx.quadraticCurveTo(fx + d * 3, fy - 10, fx + d * 10, fy - 4); ctx.lineTo(fx + d * 10, fy); ctx.lineTo(fx - d * 6, fy); ctx.quadraticCurveTo(fx - d * 8, fy - 4, fx - 6 + d * 2, fy - 7); ctx.closePath(); blob(K.shoe, 1.3);
      ctx.fillStyle = '#f2eee6'; ctx.fillRect(Math.min(fx - d * 6, fx + d * 10), fy - 2, 16, 2);
    }
    ctx.rotate(lean);
    // back arm, shorts, jersey
    const arm = (k, up) => {
      const sx0 = k * 11, sy0 = -36;
      let hx = k * 15 + (running ? -run * k * 5 : 0), hy = -20;
      if (holder && p.ground && p.wind <= 0 && k === d) { hx = d * 21; hy = -24 + Math.abs(Math.sin(clock * 9)) * -8; }
      hx += (d * 9 + k * 5 - hx) * up; hy += (-86 - hy) * up;
      limb(sx0, sy0, sx0 + k * 9 * (1 - up) + d * 4 * up, sy0 - 14 * up + 6 * (1 - up), hx, hy, T.col[1], 4.6);
      ctx.strokeStyle = K.trim; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(hx - 3, hy + 5 * (up > 0.5 ? 1 : -1)); ctx.lineTo(hx + 3, hy + 5 * (up > 0.5 ? 1 : -1)); ctx.stroke();
      ctx.beginPath(); ctx.arc(hx, hy, 5.2, 0, Math.PI * 2); blob('#f6f2ea', 1.3);
    };
    arm(-d, armUp * 0.85);
    ctx.beginPath(); ctx.moveTo(-11, -26); ctx.lineTo(11, -26); ctx.lineTo(12, -13); ctx.lineTo(1, -13); ctx.lineTo(0, -17); ctx.lineTo(-1, -13); ctx.lineTo(-12, -13); ctx.closePath(); blob(K.shorts, 1.3);
    ctx.fillStyle = K.trim; ctx.fillRect(-12, -15.5, 24, 1.6);
    ctx.beginPath(); ctx.moveTo(-12, -40); ctx.quadraticCurveTo(0, -44, 12, -40); ctx.lineTo(11, -25); ctx.lineTo(-11, -25); ctx.closePath(); blob(K.jersey, 1.3);
    ctx.fillStyle = K.trim; ctx.fillRect(-11, -27.5, 22, 1.8);
    ctx.beginPath(); ctx.arc(0, -33, 4.2, 0, Math.PI * 2); ctx.fillStyle = K.trim; ctx.fill();
    ctx.font = '800 6px ' + UI; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = K.jersey; ctx.fillText(T.mark, 0, -32.6);

    // ----- the head: a coin, turned slightly so its thick edge shows
    const hx = d * 2, hy = -60, r = 22;
    if (key === 'xmr') { ctx.beginPath(); ctx.arc(hx - d * 3, hy - 1, r + 4, 0, Math.PI * 2); blob('#1d1d21', 1.4); }                      // hood
    if (key === 'doge') for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(hx + k * 9, hy - 18); ctx.quadraticCurveTo(hx + k * 26, hy - 36, hx + k * 25, hy - 8); ctx.quadraticCurveTo(hx + k * 18, hy - 12, hx + k * 9, hy - 18); ctx.closePath(); blob(k === d ? '#b98a36' : '#9a6f24', 1.4); }
    if (key === 'zec' || key === 'ltc') {                                                             // headband tails flutter behind
      const col = key === 'zec' ? C.gold : '#4f7fc4', w = Math.sin(clock * 9) * 3;
      for (const o of [0, 5]) limb(hx - d * 20, hy - 9, hx - d * 30, hy - 12 + o + w, hx - d * 38, hy - 4 + o - w, col, 2.6);
    }
    ctx.beginPath(); ctx.arc(hx - d * 3.5, hy, r, 0, Math.PI * 2); blob(T.col[2], 1.4);                // the coin's edge
    ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 0.9;
    for (let i = 0; i < 9; i++) { const a = (d > 0 ? Math.PI * 0.62 : Math.PI * -0.38) + i * 0.105 * Math.PI; ctx.beginPath(); ctx.moveTo(hx - d * 3.5 + Math.cos(a) * (r - 3), hy + Math.sin(a) * (r - 3)); ctx.lineTo(hx - d * 3.5 + Math.cos(a) * r, hy + Math.sin(a) * r); ctx.stroke(); }
    const rg = ctx.createLinearGradient(hx - r, hy - r, hx + r, hy + r); rg.addColorStop(0, T.col[0]); rg.addColorStop(0.55, T.col[1]); rg.addColorStop(1, T.col[2]);
    ctx.beginPath(); ctx.arc(hx, hy, r, 0, Math.PI * 2); blob(rg, 1.5);
    const fg = ctx.createRadialGradient(hx - 7, hy - 9, 2, hx, hy, r); fg.addColorStop(0, '#fff'); fg.addColorStop(0.18, T.col[0]); fg.addColorStop(1, T.col[1]);
    ctx.beginPath(); ctx.arc(hx, hy, r - 3.6, 0, Math.PI * 2); ctx.fillStyle = fg; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 0.9; ctx.stroke();
    if (key === 'eth') { ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 0.8; ctx.beginPath(); for (const [ax, ay] of [[-13, -12], [13, -12], [-17, 4], [17, 4], [0, 18]]) { ctx.moveTo(hx, hy - 17); ctx.lineTo(hx + ax, hy + ay); } ctx.stroke(); }   // gem facets
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(hx, hy, r - 6.5, Math.PI * 1.12, Math.PI * 1.42); ctx.stroke();   // gloss
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(hx - 11.5, hy - 4, 1.3, 0, Math.PI * 2); ctx.fill();

    // ----- face
    const fx = hx + d * 3, ey = hy - 2, happy = m > 0.2, sad = m < -0.2 || p.empty > 0, focus = holder && (air || p.wind > 0);
    const bx = ball.x - p.x, byy = ball.y - (p.y - 60 * s), bl = Math.hypot(bx, byy) || 1, lx = bx / bl * 1.9, ly = byy / bl * 1.9;
    if (key === 'xmr') {
      ctx.beginPath(); ctx.moveTo(fx - 15, ey - 6); ctx.lineTo(fx + 15, ey - 6); ctx.lineTo(fx + 13, ey + 3); ctx.quadraticCurveTo(fx + 7, ey + 6, fx + 1.5, ey + 1); ctx.lineTo(fx - 1.5, ey + 1); ctx.quadraticCurveTo(fx - 7, ey + 6, fx - 13, ey + 3); ctx.closePath(); blob('#101013', 1.2);
      ctx.strokeStyle = 'rgba(242,104,34,0.9)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(fx - 11, ey - 3); ctx.lineTo(fx - 5, ey - 3); ctx.moveTo(fx + 4, ey - 3); ctx.lineTo(fx + 10, ey - 3); ctx.stroke();
    } else {
      const wink = p === z && shield >= 2;
      for (const k of [-1, 1]) {
        const ex = fx + k * 7.6;
        if (happy || (wink && k === d)) { ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(ex, ey + 2, 4.6, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke(); continue; }
        ctx.beginPath(); ctx.ellipse(ex, ey, 5.4, 7, 0, 0, Math.PI * 2); blob('#fff', 1.3);
        ctx.fillStyle = K.iris; ctx.beginPath(); ctx.arc(ex + lx, ey + ly + 0.5, 3.3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0c0a08'; ctx.beginPath(); ctx.arc(ex + lx * 1.15, ey + ly * 1.15 + 0.5, 1.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex + lx - 1.3, ey + ly - 1.2, 1.1, 0, Math.PI * 2); ctx.fill();
        if (focus || key === 'btc') { ctx.fillStyle = T.col[1]; ctx.beginPath(); ctx.ellipse(ex, ey - 5.6, 6, 3.6, k * 0.25, 0, Math.PI * 2); ctx.fill(); }     // half-closed lid
      }
      ctx.strokeStyle = key === 'ltc' ? '#3d4650' : T.ink; ctx.lineWidth = key === 'btc' ? 3 : 2.2; ctx.lineCap = 'round';
      for (const k of [-1, 1]) { const t = sad ? -3 : (focus || key === 'btc') ? 3 : 0.6; ctx.beginPath(); ctx.moveTo(fx + k * 12.5, ey - 9.5 - (sad ? 0 : t * 0.3)); ctx.lineTo(fx + k * 3.5, ey - 9.5 + t); ctx.stroke(); }
    }
    const my = hy + 10.5;
    if (key === 'doge') { ctx.beginPath(); ctx.ellipse(fx, my - 1, 8.5, 6, 0, 0, Math.PI * 2); ctx.fillStyle = '#fbf1cf'; ctx.fill(); ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(fx, my - 4.5, 2.6, 1.9, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
    if (happy && key !== 'xmr') {
      ctx.beginPath(); ctx.moveTo(fx - 7.5, my - 2); ctx.quadraticCurveTo(fx, my + 0.5, fx + 7.5, my - 2); ctx.quadraticCurveTo(fx + 5, my + 8.5, fx, my + 8.5); ctx.quadraticCurveTo(fx - 5, my + 8.5, fx - 7.5, my - 2); ctx.closePath(); blob('#3a0f14', 1.5);
      ctx.fillStyle = '#ef7a7a'; ctx.beginPath(); ctx.ellipse(fx, my + 5.6, 3.4, 2.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(fx - 4.5, my - 1, 9, 1.8);
    } else if (sad) { ctx.beginPath(); ctx.arc(fx, my + 6.5, 5.5, Math.PI * 1.2, Math.PI * 1.8); ctx.stroke(); ctx.fillStyle = 'rgba(150,200,255,0.9)'; ctx.beginPath(); ctx.ellipse(fx + d * 15, hy - 12 + ((clock * 30) % 8), 1.6, 2.6, 0, 0, Math.PI * 2); ctx.fill(); }
    else if (focus) { ctx.beginPath(); ctx.ellipse(fx + d * 1.5, my + 1.5, 2.6, 3, 0, 0, Math.PI * 2); blob('#3a0f14', 1.4); }
    else if (key === 'doge') { ctx.beginPath(); ctx.moveTo(fx - 4, my + 0.5); ctx.quadraticCurveTo(fx, my + 3, fx + 4, my + 0.5); ctx.stroke(); ctx.beginPath(); ctx.ellipse(fx + 1.5, my + 4.6, 2.2, 3, 0, 0, Math.PI * 2); blob('#ef7a7a', 1.1); }
    else { ctx.beginPath(); ctx.moveTo(fx - 5.5, my + 1); ctx.quadraticCurveTo(fx + d * 1, my + 4.5, fx + d * 6.5, my - 0.5); ctx.stroke(); }                 // confident smirk
    if (!sad && key !== 'xmr') { ctx.fillStyle = 'rgba(230,110,90,0.28)'; for (const k of [-1, 1]) { ctx.beginPath(); ctx.ellipse(fx + k * 13, hy + 7, 3.2, 2, 0, 0, Math.PI * 2); ctx.fill(); } }

    // ----- headgear
    if (key === 'zec' || key === 'ltc') { const col = key === 'zec' ? C.gold : '#4f7fc4'; ctx.save(); ctx.beginPath(); ctx.arc(hx, hy, r - 0.8, 0, Math.PI * 2); ctx.clip(); ctx.fillStyle = col; ctx.fillRect(hx - r, hy - 16.5, r * 2, 5); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(hx - r, hy - 16.5, r * 2, 1.3); ctx.restore(); }
    if (key === 'btc') { ctx.beginPath(); ctx.moveTo(hx - 12, hy - 18); ctx.lineTo(hx - 14, hy - 31); ctx.lineTo(hx - 6.5, hy - 25); ctx.lineTo(hx, hy - 34); ctx.lineTo(hx + 6.5, hy - 25); ctx.lineTo(hx + 14, hy - 31); ctx.lineTo(hx + 12, hy - 18); ctx.closePath(); blob('#f4c95d', 1.4); ctx.fillStyle = '#e0533d'; ctx.beginPath(); ctx.arc(hx, hy - 23, 1.9, 0, Math.PI * 2); ctx.fill(); }
    if (key === 'eth') { ctx.beginPath(); ctx.moveTo(hx - 15, hy - 15); ctx.quadraticCurveTo(hx, hy - 25, hx + 15, hy - 15); ctx.lineTo(hx + 13, hy - 10); ctx.quadraticCurveTo(hx, hy - 19, hx - 13, hy - 10); ctx.closePath(); blob('#262b63', 1.2); for (const k of [-1, 1]) { ctx.beginPath(); ctx.ellipse(hx + k * 6, hy - 17, 4.4, 3, k * 0.25, 0, Math.PI * 2); blob('#9fe3ff', 1.1); } }   // flight goggles pushed up
    arm(d, armUp);
    ctx.restore();
    if (p === z && shield >= 2) { const a = 0.45 + 0.25 * Math.sin(clock * 8); ctx.strokeStyle = `rgba(241,215,154,${a})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y - 44 * s - cheer, 50 * s, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = `rgba(241,215,154,${a * 0.08})`; ctx.fill(); }
    if (T.gas) { const gy = p.y - 96 * s; ctx.fillStyle = 'rgba(13,13,18,0.75)'; rr(p.x - 18, gy, 36, 6, 3); ctx.fill(); ctx.fillStyle = p.empty > 0 ? '#e0533d' : '#9fe3ff'; rr(p.x - 17, gy + 1, 34 * Math.max(0.04, p.empty > 0 ? 1 - p.empty / 2.6 : p.gas / 100), 4, 2); ctx.fill(); }
  }

  function drawBall() {
    const b = ball;
    if (b.state === 'flight' && b.shielded) {      // the shielded shot: only a faint shimmer shows where it is
      ctx.strokeStyle = `rgba(241,215,154,${0.2 + 0.1 * Math.sin(clock * 30)})`; ctx.lineWidth = 1.2; ctx.setLineDash([2, 4]);
      ctx.beginPath(); ctx.arc(b.x, b.y, R + 1, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); return;
    }
    const ghost = (b.state === 'held' && b.owner.T.ghost) || (b.state === 'flight' && b.ghost);
    // Monero tries to hide the ball: it flickers under a dashed cloak, but stays plain to see
    ctx.globalAlpha = ghost ? 0.72 + 0.28 * Math.abs(Math.sin(clock * 13)) : 1;
    const g = ctx.createRadialGradient(b.x - 3, b.y - 3, 1, b.x, b.y, R); g.addColorStop(0, '#f0a05a'); g.addColorStop(1, '#b85a22');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, R, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5c2a0c'; ctx.lineWidth = 1.1;
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.x * 0.08);
    ctx.beginPath(); ctx.moveTo(-R, 0); ctx.lineTo(R, 0); ctx.moveTo(0, -R); ctx.lineTo(0, R); ctx.stroke();
    ctx.beginPath(); ctx.arc(-R, 0, 7.5, -1, 1); ctx.stroke(); ctx.beginPath(); ctx.arc(R, 0, 7.5, Math.PI - 1, Math.PI + 1); ctx.stroke();
    ctx.restore(); ctx.globalAlpha = 1;
    if (ghost) { ctx.strokeStyle = 'rgba(90,90,95,0.9)'; ctx.lineWidth = 1.4; ctx.setLineDash([3, 3]); ctx.lineDashOffset = -clock * 30; ctx.beginPath(); ctx.arc(b.x, b.y, R + 4, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); }
  }

  function drawHud() {
    if (phase === 'menu' || !z) return;
    ctx.fillStyle = 'rgba(13,13,18,0.84)'; rr(W / 2 - 118, 8, 236, 40, 12); ctx.fill(); ctx.strokeStyle = C.goldLo; ctx.lineWidth = 1; ctx.stroke();
    text('ZEC', W / 2 - 92, 33, '600 11px ' + UI, C.gold); text(String(score.zec), W / 2 - 54, 38, '600 26px ' + DISPLAY, C.ink);
    text(c.T.tag, W / 2 + 92, 33, '600 11px ' + UI, c.T.col[1]); text(String(score.opp), W / 2 + 54, 38, '600 26px ' + DISPLAY, C.ink);
    const t = Math.ceil(time);
    text(overtime ? 'NEXT' : Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'), W / 2, 32, '600 15px ' + UI, time < 10 && !overtime ? '#e0533d' : C.goldHi);
    text(overtime ? 'basket wins' : 'time', W / 2, 43, '400 8px ' + UI, C.muted);
    for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.arc(W / 2 - 142 + i * 13, 22, 4.5, 0, Math.PI * 2); ctx.fillStyle = i < shield ? C.gold : 'rgba(214,176,98,0.2)'; ctx.fill(); }
    text('shield', W / 2 - 136, 40, '400 8.5px ' + UI, C.muted);
    for (const p of pops) {
      ctx.globalAlpha = Math.min(1, p.life * 2); ctx.font = `italic 600 ${p.size}px ${DISPLAY}`;
      const w = ctx.measureText(p.text).width / 2 + 8;
      text(p.text, Math.min(W - w, Math.max(w, p.x)), Math.max(64, p.y), ctx.font, p.color);
    }
    ctx.globalAlpha = 1;
  }

  function draw() {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    drawArena(); drawHoop(HL, false); drawHoop(HR, false);
    if (z) {
      const first = ball.owner === z ? c : z;
      drawGuy(first); drawGuy(other(first)); drawBall();
    }
    drawHoop(HL, true); drawHoop(HR, true); drawHud();
  }

  let last = performance.now();
  function loop(now) { const dt = Math.min(0.033, (now - last) / 1000); last = now; update(dt); draw(); requestAnimationFrame(loop); }
  requestAnimationFrame(loop);

  // ---------- input
  const actBtn = document.getElementById('kA');
  function bind(id, down, up) {
    const el = document.getElementById(id);
    el.addEventListener('pointerdown', e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (err) {} el.classList.add('on'); down(); });
    const end = () => { el.classList.remove('on'); if (up) up(); };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('lostpointercapture', end);
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  bind('kL', () => { inp.left = true; }, () => { inp.left = false; });
  bind('kR', () => { inp.right = true; }, () => { inp.right = false; });
  bind('kJ', () => { inp.jump = true; });
  bind('kA', () => { inp.act = true; });
  setInterval(() => { if (z) actBtn.textContent = ball.owner === z ? 'Shoot' : 'Steal'; }, 120);
  const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  window.addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('button, a')) return;
    if (KEYS[e.code]) { inp[KEYS[e.code]] = true; e.preventDefault(); }
    else if (!e.repeat && (e.code === 'ArrowUp' || e.code === 'KeyW')) { inp.jump = true; e.preventDefault(); }
    else if (!e.repeat && (e.code === 'Space' || e.code === 'KeyX' || e.code === 'Enter')) { inp.act = true; e.preventDefault(); }
  });
  window.addEventListener('keyup', e => { if (KEYS[e.code]) inp[KEYS[e.code]] = false; });
  window.addEventListener('blur', () => { inp.left = inp.right = false; });

  // ---------- menus
  function buildMenu() {
    const box = document.getElementById('teams'); box.textContent = '';
    for (const k of ORDER) {
      const T = TEAMS[k], b = document.createElement('button');
      b.className = 'team'; b.type = 'button';
      const dot = document.createElement('span'); dot.className = 'dot'; dot.textContent = T.mark; dot.style.background = `linear-gradient(135deg, ${T.col[0]}, ${T.col[1]})`;
      const mid = document.createElement('span');
      const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = T.name;
      const ds = document.createElement('span'); ds.className = 'ds'; ds.textContent = T.strong + ' ' + T.weak;
      mid.append(nm, document.createElement('br'), ds);
      const won = document.createElement('span'); won.className = 'won'; const n = wins[level + ':' + k]; won.textContent = n ? 'Beaten ×' + n : '';
      b.append(dot, mid, won);
      b.addEventListener('click', () => { newGame(k); b.blur(); });
      box.append(b);
    }
  }
  function setLevel(v) {
    level = v; try { localStorage.setItem('zhoops-level', v); } catch (e) {}
    for (const b of document.querySelectorAll('.lvl')) b.setAttribute('aria-pressed', String(b.dataset.lvl === level));
    buildMenu();
  }
  for (const b of document.querySelectorAll('.lvl')) b.addEventListener('click', () => setLevel(b.dataset.lvl));
  setLevel(level);
  document.getElementById('againBtn').addEventListener('click', e => { e.currentTarget.blur(); newGame(oppKey); });
  document.getElementById('pickBtn').addEventListener('click', () => { over.hidden = true; menu.hidden = false; phase = 'menu'; });
  document.getElementById('copyBtn').addEventListener('click', e => {
    const btn = e.currentTarget, out = document.getElementById('copyOut'), won = score.zec > score.opp;
    const txt = `Zcash ${score.zec} · ${score.opp} ${c.T.name} in Zecky Hoops, on ${L().name}. ${won ? 'Zwish!' : 'Zidelined, rematch coming.'} 🏀 $ZEC`;
    const done = () => { btn.textContent = 'Copied'; setTimeout(() => { btn.textContent = 'Copy my score'; }, 1600); };
    const show = () => { out.textContent = txt; out.hidden = false; };
    try { navigator.clipboard.writeText(txt).then(done, show); } catch (err) { show(); }
  });
})();
