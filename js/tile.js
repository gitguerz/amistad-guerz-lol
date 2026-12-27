// La Amistad Bakery — 8-Way Symmetric Talavera Ceramic Tile Studio + 3D Glaze Splatter Sync
// Streamlined for instant mobile/desktop painting (zero camera permission prompts);
// every brushstroke and glaze selection triggers a color-matched 3D Gaussian Splatter burst.
(() => {
  const hero = document.querySelector('.hero');
  const wall = document.getElementById('wall');
  const tile = document.getElementById('tile');
  const hint = document.getElementById('hint');
  if (!hero || !wall || !tile || !hint) return;

  const wctx = wall.getContext('2d');
  const tctx = tile.getContext('2d');
  const say = hero.dataset;
  const reducedMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  const isCalm = () => reducedMQ.matches || Boolean(window.amistadMotion && window.amistadMotion.isPaused());

  const GLAZE = {
    cobalt: ['#2450b8', '#12307e'],
    yolk:   ['#f6b818', '#12307e'],
    green:  ['#23875a', '#0f4a33'],
    brick:  ['#cf4f22', '#12307e'],
    white:  ['#f7fafa', '#f7fafa']
  };
  const GLAZE_SPLAT = {
    cobalt: [[0.14, 0.34, 0.88], [0.96, 0.72, 0.14], [0.92, 0.96, 1.00]],
    yolk:   [[0.96, 0.72, 0.14], [0.84, 0.32, 0.14], [1.00, 0.95, 0.80]],
    green:  [[0.14, 0.62, 0.40], [0.96, 0.72, 0.14], [0.88, 0.98, 0.92]],
    brick:  [[0.84, 0.30, 0.14], [0.96, 0.70, 0.16], [0.98, 0.92, 0.84]],
    white:  [[0.94, 0.96, 1.00], [0.18, 0.40, 0.88], [0.96, 0.74, 0.22]]
  };

  function burstGlaze(g) {
    const pal = GLAZE_SPLAT[g] || GLAZE_SPLAT.cobalt;
    window.dispatchEvent(new CustomEvent('amistad:burst', { detail: { palette: pal } }));
  }

  const BASE = '#f7fafa';
  const N = 640;
  const done = Object.assign(document.createElement('canvas'), { width: N, height: N });
  const now = Object.assign(document.createElement('canvas'), { width: N, height: N });
  const dctx = done.getContext('2d');
  const nctx = now.getContext('2d');
  let current = null;
  let color = 'cobalt';

  function clearTile() {
    dctx.fillStyle = BASE;
    dctx.fillRect(0, 0, N, N);
    nctx.drawImage(done, 0, 0);
  }

  function layStroke(ctx, s) {
    const [fill, edge] = GLAZE[s.color];
    const w = s.width * N;
    const path = new Path2D();
    const p = s.points;
    path.moveTo(p[0][0] * N, p[0][1] * N);
    if (p.length === 1) path.lineTo(p[0][0] * N + 0.01, p[0][1] * N);
    for (let i = 1; i < p.length; i++) {
      const [ax, ay] = p[i - 1];
      const [bx, by] = p[i];
      path.quadraticCurveTo(ax * N, ay * N, ((ax + bx) / 2) * N, ((ay + by) / 2) * N);
    }
    if (p.length > 1) path.lineTo(p[p.length - 1][0] * N, p[p.length - 1][1] * N);
    for (const pass of [0, 1, 2]) {
      ctx.lineCap = ctx.lineJoin = 'round';
      ctx.strokeStyle = pass === 0 ? edge : pass === 1 ? fill : 'rgba(255,255,255,.2)';
      ctx.lineWidth = pass === 0 ? w + 9 : pass === 1 ? w : w * 0.3;
      if (pass === 2 && s.color === 'white') continue;
      for (let k = 0; k < 8; k++) {
        ctx.save();
        ctx.translate(N / 2, N / 2);
        ctx.rotate((Math.PI / 2) * (k >> 1));
        if (k & 1) ctx.scale(-1, 1);
        ctx.translate(-N / 2, -N / 2);
        ctx.stroke(path);
        ctx.restore();
      }
    }
  }

  function repaint() {
    nctx.drawImage(done, 0, 0);
    if (current) layStroke(nctx, current);
  }

  function commit() {
    if (!current) return;
    const c = current.color;
    layStroke(dctx, current);
    current = null;
    repaint();
    wave();
    drawFriezes();
    burstGlaze(c);
  }

  let W = 0, H = 0, dpr = 1, cell = 88;
  let waves = [];
  const px = () => Math.max(16, Math.round(cell * dpr));

  function snapshot() {
    const c = document.createElement('canvas');
    c.width = c.height = px();
    const x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.drawImage(now, 0, 0, c.width, c.height);
    return c;
  }

  function wave() {
    waves.push({ img: snapshot(), t0: isCalm() ? -1e9 : performance.now() });
    if (waves.length > 9) waves.splice(1, 1);
    wake();
  }

  const jitter = (i, j) => {
    const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5;
    return n - Math.floor(n);
  };

  function drawWall(t) {
    let moving = false;
    const tb = tile.getBoundingClientRect();
    const hb = hero.getBoundingClientRect();
    const cx = tb.left - hb.left + tb.width / 2;
    const cy = tb.top - hb.top + tb.height / 2;
    wctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    wctx.fillStyle = '#0f214f';
    wctx.fillRect(0, 0, W, H);
    const cols = Math.ceil(W / cell);
    const rows = Math.ceil(H / cell);
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const x = i * cell;
        const y = j * cell;
        const d = Math.hypot(x + cell / 2 - cx, y + cell / 2 - cy);
        let img = waves[0].img;
        let squash = 1;
        for (let k = waves.length - 1; k > 0; k--) {
          const age = ((t - waves[k].t0) / 1000) * 900 - d;
          if (age < 0) { moving = true; continue; }
          img = waves[k].img;
          if (age < 170) {
            squash = Math.abs(Math.cos((age / 170) * Math.PI)) * 0.9 + 0.1;
            if (age < 85) img = waves[k - 1].img;
            moving = true;
          }
          break;
        }
        const w = (cell - 2) * squash;
        wctx.drawImage(img, x + 1 + (cell - 2 - w) / 2, y + 1, w, cell - 2);
        wctx.fillStyle = `rgba(18,48,126,${jitter(i, j) * 0.12})`;
        wctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
      }
    }
    if (!moving && waves.length > 1) waves = waves.slice(-1);
    return moving;
  }

  let brush = null;

  function drawTile() {
    tctx.imageSmoothingQuality = 'high';
    tctx.drawImage(now, 0, 0, tile.width, tile.height);
    const g = tctx.createLinearGradient(0, 0, tile.width, tile.height);
    g.addColorStop(0, 'rgba(255,255,255,.32)');
    g.addColorStop(0.32, 'rgba(255,255,255,0)');
    tctx.fillStyle = g;
    tctx.fillRect(0, 0, tile.width, tile.height);
    if (brush) {
      const s = tile.width;
      const [bx, by] = brush;
      for (const [r, c, lw] of [[0.036, '#ffffff', 7], [0.036, '#0e1a3c', 3]]) {
        tctx.strokeStyle = c;
        tctx.lineWidth = (lw * dpr) / 1.5;
        tctx.beginPath();
        tctx.arc(bx * s, by * s, r * s, 0, 7);
        tctx.stroke();
      }
    }
  }

  function drawFriezes() {
    document.querySelectorAll('canvas.frieze').forEach((c) => {
      const b = c.getBoundingClientRect();
      if (!b.width) return;
      c.width = b.width * dpr;
      c.height = b.height * dpr;
      const want = Number(c.dataset.cell) * (window.innerWidth < 700 ? 0.72 : 1);
      const n = Math.max(1, Math.round(b.width / want));
      const m = Math.max(1, Math.round(b.height / want));
      const x = c.getContext('2d');
      const cw = c.width / n;
      const ch = c.height / m;
      x.imageSmoothingQuality = 'high';
      for (let j = 0; j < m; j++) {
        for (let i = 0; i < n; i++) {
          if ('frame' in c.dataset && i > 0 && j > 0 && i < n - 1 && j < m - 1) continue;
          x.fillStyle = '#b9c7cf';
          x.fillRect(i * cw, j * ch, cw + 1, ch + 1);
          x.drawImage(now, i * cw + dpr, j * ch + dpr, cw - 2 * dpr, ch - 2 * dpr);
        }
      }
    });
  }

  const arc = (x, y, r, a, b) => Array.from({ length: 9 }, (_, i) => {
    const t = a + ((b - a) * i) / 8;
    return [x + Math.cos(t) * r, y + Math.sin(t) * r];
  });
  const Q = Math.PI / 2;
  const PATTERNS = [
    [['cobalt', 0.035, arc(1, 0, 0.33, Q, 2 * Q)], ['yolk', 0.15, [[1, 0]]], ['cobalt', 0.045, [[0.5, 0.42], [0.6, 0.33], [0.6, 0.22], [0.5, 0.1]]], ['green', 0.055, [[0.6, 0.4], [0.68, 0.33], [0.73, 0.27]]], ['brick', 0.05, [[0.5, 0.27]]], ['yolk', 0.17, [[0.5, 0.5]]], ['cobalt', 0.05, [[0.5, 0.5]]]],
    [['cobalt', 0.06, [[0.5, 0], [0.63, 0.13], [0.77, 0.23], [1, 0.5]]], ['yolk', 0.07, arc(0.5, 0.5, 0.24, -Q, -Q / 2)], ['brick', 0.1, [[0.5, 0.5]]], ['green', 0.05, [[0.86, 0.02], [0.9, 0.1], [0.98, 0.14]]], ['cobalt', 0.035, [[0.5, 0.4], [0.53, 0.34]]], ['brick', 0.045, [[0.68, 0.32]]]],
    [['green', 0.07, [[0.5, 0.36], [0.62, 0.3], [0.72, 0.16], [0.86, 0.14]]], ['cobalt', 0.03, arc(0.5, 0.5, 0.42, -Q, -Q / 2)], ['brick', 0.09, [[0.5, 0.2]]], ['yolk', 0.06, [[0.56, 0.44], [0.6, 0.4]]], ['cobalt', 0.11, [[0.5, 0.5]]], ['yolk', 0.14, [[1, 0]]], ['yolk', 0.04, [[0.5, 0]]]],
    [['yolk', 0.1, arc(1, 0, 0.5, Q, 2 * Q)], ['cobalt', 0.035, arc(1, 0, 0.36, Q, 2 * Q)], ['brick', 0.16, [[1, 0]]], ['green', 0.06, [[0.5, 0.5], [0.56, 0.38], [0.63, 0.37]]], ['cobalt', 0.05, [[0.5, 0.33]]], ['cobalt', 0.06, [[0.5, 0.5]]]]
  ];

  let script = null;
  let turn = 0;

  function paintForMe() {
    current = null;
    brush = null;
    clearTile();
    const strokes = PATTERNS[turn++ % PATTERNS.length].map(([c, w, p]) => ({ color: c, width: w, points: p }));
    if (isCalm()) {
      strokes.forEach((s) => layStroke(dctx, s));
      repaint();
      wave();
      drawFriezes();
      wake();
      return;
    }
    wave();
    script = { strokes, i: 0, t0: performance.now() };
    wake();
  }

  function runScript(t) {
    if (!script) return;
    const s = script.strokes[script.i];
    const k = Math.min(1, (t - script.t0) / (s.points.length > 1 ? 420 : 200));
    const n = Math.max(1, Math.ceil(k * s.points.length));
    current = { ...s, points: s.points.slice(0, n) };
    brush = s.points[n - 1];
    repaint();
    if (k === 1) {
      commit();
      script.i++;
      script.t0 = t;
      if (script.i === script.strokes.length) {
        script = null;
        brush = null;
      }
    }
  }

  let lastLive = 0;
  const at = (e) => {
    const b = tile.getBoundingClientRect();
    return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height];
  };

  function begin(pt) {
    script = null;
    current = { color, width: color === 'white' ? 0.11 : 0.06, points: [pt] };
    brush = pt;
    repaint();
    wake();
  }

  function drag(pt) {
    brush = pt;
    if (current) {
      const l = current.points[current.points.length - 1];
      if (Math.hypot(pt[0] - l[0], pt[1] - l[1]) > 0.012) {
        current.points.push(pt);
        repaint();
      }
      const t = performance.now();
      if (!isCalm() && t - lastLive > 260) {
        lastLive = t;
        wave();
      }
    }
    wake();
  }

  tile.addEventListener('pointerdown', (e) => { tile.setPointerCapture(e.pointerId); begin(at(e)); });
  tile.addEventListener('pointermove', (e) => { if ((current && !script) || (e.pointerType === 'mouse' && !script)) drag(at(e)); });
  for (const ev of ['pointerup', 'pointercancel']) {
    tile.addEventListener(ev, () => { if (!script) { commit(); hint.textContent = say.again; } });
  }
  tile.addEventListener('pointerleave', () => { if (!current && !script) { brush = null; wake(); } });

  tile.addEventListener('focus', () => {
    if (tile.matches(':focus-visible')) {
      hint.textContent = say.keys;
      if (!script) brush = brush || [0.5, 0.3];
      wake();
    }
  });
  tile.addEventListener('blur', () => {
    if (current && !script) commit();
    if (!script) brush = null;
    wake();
  });
  tile.addEventListener('keydown', (e) => {
    const step = e.shiftKey ? 0.08 : 0.03;
    const move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (move) {
      e.preventDefault();
      script = null;
      const b = brush || [0.5, 0.3];
      drag([Math.min(1, Math.max(0, b[0] + move[0])), Math.min(1, Math.max(0, b[1] + move[1]))]);
    }
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (e.repeat) return;
      if (current && !script) { commit(); hint.textContent = say.up; }
      else { begin(brush || [0.5, 0.3]); hint.textContent = say.down; }
    }
  });

  document.querySelectorAll('input[name="glaze"]').forEach((r) => {
    r.addEventListener('change', () => {
      color = r.value;
      burstGlaze(color);
    });
  });

  const autoBtn = document.getElementById('auto');
  if (autoBtn) autoBtn.addEventListener('click', () => { paintForMe(); hint.textContent = say.auto; });

  const wipeBtn = document.getElementById('wipe');
  if (wipeBtn) {
    wipeBtn.addEventListener('click', () => {
      script = null;
      current = null;
      clearTile();
      wave();
      drawFriezes();
      burstGlaze('white');
      hint.textContent = say.wiped;
    });
  }

  let awake = false;
  function wake() { if (!awake) { awake = true; requestAnimationFrame(frame); } }
  function frame() {
    const t = performance.now();
    runScript(t);
    const moving = drawWall(t);
    drawTile();
    if (moving || script || current) requestAnimationFrame(frame);
    else awake = false;
  }

  function size() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const b = hero.getBoundingClientRect();
    W = b.width;
    H = b.height;
    cell = W < 700 ? W / 6 : W / Math.max(6, Math.round(W / 92));
    wall.width = W * dpr;
    wall.height = H * dpr;
    const s = tile.getBoundingClientRect().width;
    tile.width = tile.height = Math.max(120, Math.round(s * dpr));
    waves = [{ img: snapshot(), t0: -1e9 }];
    drawFriezes();
    wake();
  }

  // Verified Live Hours: Open Every Day 7 AM to 9 PM (America/New_York)
  const h = Number(new Date().toLocaleString('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' }));
  const isOpen = h >= 7 && h < 21;
  const openBadge = document.getElementById('open-badge');
  if (openBadge) openBadge.textContent = isOpen ? say.open : say.closed;

  const pill = document.getElementById('status-pill');
  const pillText = document.getElementById('status-text');
  if (pill && pillText) {
    pill.dataset.state = isOpen ? 'open' : 'closed';
    pillText.textContent = isOpen ? say.open : say.closed;
  }

  clearTile();
  size();
  window.addEventListener('resize', () => { if (hero.getBoundingClientRect().width !== W) size(); }, { passive: true });
  document.fonts.ready.then(size);
  paintForMe();
})();
