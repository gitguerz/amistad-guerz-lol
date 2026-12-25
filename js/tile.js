// La Amistad: paint one talavera tile, and the whole wall follows.
// How it works: every stroke is copied 8 times around the center of the tile (that's the symmetry
// in real talavera), then the finished tile is stamped across the wall in a ripple.

// ---------- pieces of the page ----------
const hero = document.querySelector('.hero');                          // the hero section, also holds the translated messages
const wall = document.getElementById('wall');                          // the big wall behind everything
const wctx = wall.getContext('2d');                                    // pen for the wall
const tile = document.getElementById('tile');                          // the one tile you paint
const tctx = tile.getContext('2d');                                    // pen for that tile
const hint = document.getElementById('hint');                          // the instruction line, read aloud when it changes
const say = hero.dataset;                                              // messages in the page's own language
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;  // visitor asked for less motion

// ---------- the glazes ----------
const GLAZE = {                                                        // fill color and its darker painted edge
  cobalt: ['#2450b8', '#12307e'], yolk: ['#f6b818', '#12307e'], green: ['#23875a', '#0f4a33'], brick: ['#cf4f22', '#12307e'], white: ['#f7fafa', '#f7fafa'] // white works like an eraser
};
const BASE = '#f7fafa';                                                // the bare white glaze

// ---------- the tile's memory ----------
const N = 640;                                                         // the tile is painted at 640 by 640
const done = Object.assign(document.createElement('canvas'), { width: N, height: N }); // finished strokes
const now = Object.assign(document.createElement('canvas'), { width: N, height: N });  // finished strokes plus the one in progress
const dctx = done.getContext('2d'), nctx = now.getContext('2d');       // pens for both
let current = null;                                                    // the stroke being painted right now
let color = 'cobalt';                                                  // chosen glaze

function clearTile() { dctx.fillStyle = BASE; dctx.fillRect(0, 0, N, N); nctx.drawImage(done, 0, 0); } // wipe back to white
function layStroke(ctx, s) {                                           // paint one stroke, mirrored 8 ways
  const [fill, edge] = GLAZE[s.color], w = s.width * N;                // its colors and thickness
  const path = new Path2D(), p = s.points;                             // the line itself
  path.moveTo(p[0][0] * N, p[0][1] * N);                               // start point
  if (p.length === 1) path.lineTo(p[0][0] * N + .01, p[0][1] * N);     // a tap makes a dot
  for (let i = 1; i < p.length; i++) {                                 // smooth curve through the rest
    const [ax, ay] = p[i - 1], [bx, by] = p[i];                        // this point and the one before
    path.quadraticCurveTo(ax * N, ay * N, (ax + bx) / 2 * N, (ay + by) / 2 * N); // bend toward the midpoint
  }
  if (p.length > 1) path.lineTo(p[p.length - 1][0] * N, p[p.length - 1][1] * N); // reach the last point
  for (const pass of [0, 1, 2]) {                                      // edge, then color, then a streak of shine
    ctx.lineCap = ctx.lineJoin = 'round';                              // brush-shaped ends
    ctx.strokeStyle = pass === 0 ? edge : pass === 1 ? fill : 'rgba(255,255,255,.2)'; // which layer
    ctx.lineWidth = pass === 0 ? w + 9 : pass === 1 ? w : w * .3;      // the edge peeks out from under the color
    if (pass === 2 && s.color === 'white') continue;                   // no shine on bare glaze
    for (let k = 0; k < 8; k++) {                                      // 4 turns, each with a mirror image
      ctx.save(); ctx.translate(N / 2, N / 2); ctx.rotate(Math.PI / 2 * (k >> 1)); if (k & 1) ctx.scale(-1, 1); ctx.translate(-N / 2, -N / 2); // turn and flip around the center
      ctx.stroke(path); ctx.restore();                                 // paint this copy
    }
  }
}
function repaint() { nctx.drawImage(done, 0, 0); if (current) layStroke(nctx, current); } // finished work plus the live stroke
function commit() { if (!current) return; layStroke(dctx, current); current = null; repaint(); wave(); drawFriezes(); } // keep the stroke and send it down the wall

// ---------- the wall ----------
let W = 0, H = 0, dpr = 1, cell = 88;                                  // wall size, sharpness, tile size
let waves = [];                                                        // snapshots of the tile rippling outward, newest last
const px = () => Math.round(cell * dpr);                               // one wall tile in real pixels
function snapshot() {                                                  // a small copy of the tile for the wall
  const c = document.createElement('canvas'); c.width = c.height = px(); // wall-tile size
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';      // shrink it smoothly
  x.drawImage(now, 0, 0, c.width, c.height); return c;                 // done
}
function wave() {                                                      // start a ripple with the tile as it looks now
  waves.push({ img: snapshot(), t0: still ? -1e9 : performance.now() }); // with reduced motion it lands everywhere at once
  if (waves.length > 9) waves.splice(1, 1);                            // don't hoard old ones
  wake();                                                              // make sure we're drawing
}
const jitter = (i, j) => { const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5; return n - Math.floor(n); }; // same "random" number for the same tile every time
function drawWall(t) {                                                 // paint every wall tile, returns true while something moves
  let moving = false;                                                  // anything still rippling?
  const tb = tile.getBoundingClientRect(), hb = hero.getBoundingClientRect(); // where the painted tile sits
  const cx = tb.left - hb.left + tb.width / 2, cy = tb.top - hb.top + tb.height / 2; // ripple center
  wctx.setTransform(dpr, 0, 0, dpr, 0, 0); wctx.fillStyle = '#b9c7cf'; wctx.fillRect(0, 0, W, H); // grout
  const cols = Math.ceil(W / cell), rows = Math.ceil(H / cell);        // how many tiles fit
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {      // each tile
    const x = i * cell, y = j * cell, d = Math.hypot(x + cell / 2 - cx, y + cell / 2 - cy); // its spot, its distance from yours
    let img = waves[0].img, squash = 1;                                // oldest look by default, flat
    for (let k = waves.length - 1; k > 0; k--) {                       // find the newest ripple that reached it
      const age = (t - waves[k].t0) / 1000 * 900 - d;                  // ripples travel 900 pixels a second
      if (age < 0) { moving = true; continue; }                        // not here yet
      img = waves[k].img; if (age < 170) { squash = Math.abs(Math.cos(age / 170 * Math.PI)) * .9 + .1; if (age < 85) img = waves[k - 1].img; moving = true; } // flips over as the ripple passes
      break;                                                           // found it
    }
    const w = (cell - 2) * squash;                                     // width mid-flip
    wctx.drawImage(img, x + 1 + (cell - 2 - w) / 2, y + 1, w, cell - 2); // the tile, with a grout gap
    wctx.fillStyle = `rgba(18,48,126,${jitter(i, j) * .09})`; wctx.fillRect(x + 1, y + 1, cell - 2, cell - 2); // no two fired tiles match exactly
  }
  if (!moving && waves.length > 1) waves = waves.slice(-1);            // all settled: forget the old looks
  return moving;
}
function drawTile() {                                                  // your tile, big
  tctx.imageSmoothingQuality = 'high'; tctx.drawImage(now, 0, 0, tile.width, tile.height); // the painting
  const g = tctx.createLinearGradient(0, 0, tile.width, tile.height); g.addColorStop(0, 'rgba(255,255,255,.35)'); g.addColorStop(.3, 'rgba(255,255,255,0)'); // window light on the glaze
  tctx.fillStyle = g; tctx.fillRect(0, 0, tile.width, tile.height);    // lay it on
  if (brush) {                                                         // where the brush is
    const s = tile.width, [bx, by] = brush;                            // tile size and brush spot
    for (const [r, c, lw] of [[.036, '#ffffff', 7], [.036, '#0e1a3c', 3]]) { tctx.strokeStyle = c; tctx.lineWidth = lw * dpr / 1.5; tctx.beginPath(); tctx.arc(bx * s, by * s, r * s, 0, 7); tctx.stroke(); } // two-tone ring, visible on any color
  }
}

// ---------- borders further down the page use your tile too ----------
function drawFriezes() {                                               // repaint every border strip
  document.querySelectorAll('canvas.frieze').forEach(c => {            // each strip or frame
    const b = c.getBoundingClientRect(); if (!b.width) return;         // skip hidden ones
    c.width = b.width * dpr; c.height = b.height * dpr;                // match its size
    const want = Number(c.dataset.cell) * (innerWidth < 700 ? .72 : 1), n = Math.max(1, Math.round(b.width / want)), m = Math.max(1, Math.round(b.height / want)); // whole tiles only
    const x = c.getContext('2d'), cw = c.width / n, ch = c.height / m; x.imageSmoothingQuality = 'high'; // tile size here
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {          // each tile
      if ('frame' in c.dataset && i > 0 && j > 0 && i < n - 1 && j < m - 1) continue; // a frame keeps its middle empty
      x.fillStyle = '#b9c7cf'; x.fillRect(i * cw, j * ch, cw + 1, ch + 1); // grout
      x.drawImage(now, i * cw + dpr, j * ch + dpr, cw - 2 * dpr, ch - 2 * dpr); // your tile
    }
  });
}

// ---------- ready-made tiles ----------
const arc = (x, y, r, a, b) => Array.from({ length: 9 }, (_, i) => { const t = a + (b - a) * i / 8; return [x + Math.cos(t) * r, y + Math.sin(t) * r]; }); // points along a curve
const Q = Math.PI / 2;                                                 // a quarter turn
const PATTERNS = [                                                     // each stroke: glaze, thickness, points from 0 to 1
  [['cobalt', .035, arc(1, 0, .33, Q, 2 * Q)], ['yolk', .15, [[1, 0]]], ['cobalt', .045, [[.5, .42], [.6, .33], [.6, .22], [.5, .1]]], ['green', .055, [[.6, .4], [.68, .33], [.73, .27]]], ['brick', .05, [[.5, .27]]], ['yolk', .17, [[.5, .5]]], ['cobalt', .05, [[.5, .5]]]], // the star flower
  [['cobalt', .06, [[.5, 0], [.63, .13], [.77, .23], [1, .5]]], ['yolk', .07, arc(.5, .5, .24, -Q, -Q / 2)], ['brick', .1, [[.5, .5]]], ['green', .05, [[.86, .02], [.9, .1], [.98, .14]]], ['cobalt', .035, [[.5, .4], [.53, .34]]], ['brick', .045, [[.68, .32]]]], // diamonds and a sun
  [['green', .07, [[.5, .36], [.62, .3], [.72, .16], [.86, .14]]], ['cobalt', .03, arc(.5, .5, .42, -Q, -Q / 2)], ['brick', .09, [[.5, .2]]], ['yolk', .06, [[.56, .44], [.6, .4]]], ['cobalt', .11, [[.5, .5]]], ['yolk', .14, [[1, 0]]], ['yolk', .04, [[.5, 0]]]], // leafy vine
  [['yolk', .1, arc(1, 0, .5, Q, 2 * Q)], ['cobalt', .035, arc(1, 0, .36, Q, 2 * Q)], ['brick', .16, [[1, 0]]], ['green', .06, [[.5, .5], [.56, .38], [.63, .37]]], ['cobalt', .05, [[.5, .33]]], ['cobalt', .06, [[.5, .5]]]] // big yolk arches
];
let script = null, turn = 0;                                           // the pattern being painted for you, and which is next
function paintForMe() {                                                // paint a ready-made tile
  current = null; brush = null; clearTile();                           // fresh tile
  const strokes = PATTERNS[turn++ % PATTERNS.length].map(([c, w, p]) => ({ color: c, width: w, points: p })); // next pattern
  if (still) { strokes.forEach(s => layStroke(dctx, s)); repaint(); wave(); drawFriezes(); wake(); return; } // reduced motion: just show it
  wave(); script = { strokes, i: 0, t0: performance.now() }; wake();   // otherwise paint it stroke by stroke
}
function runScript(t) {                                                // move the painting along
  if (!script) return;
  const s = script.strokes[script.i], k = Math.min(1, (t - script.t0) / (s.points.length > 1 ? 420 : 200)); // how far into this stroke
  const n = Math.max(1, Math.ceil(k * s.points.length));               // points reached so far
  current = { ...s, points: s.points.slice(0, n) }; brush = s.points[n - 1]; repaint(); // show it
  if (k === 1) { commit(); script.i++; script.t0 = t; if (script.i === script.strokes.length) { script = null; brush = null; } } // next stroke, or finished
}

// ---------- painting by mouse, finger or pen ----------
let brush = null;                                                      // where the brush is, 0 to 1 across the tile
let lastLive = 0;                                                      // when the wall last got a mid-stroke update
const at = e => { const b = tile.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height]; }; // pointer to tile position
function begin(pt) { script = null; current = { color, width: color === 'white' ? .11 : .06, points: [pt] }; brush = pt; repaint(); wake(); } // put the brush down
function drag(pt) {                                                    // move the brush
  brush = pt;                                                          // follow
  if (current) { const l = current.points[current.points.length - 1]; if (Math.hypot(pt[0] - l[0], pt[1] - l[1]) > .012) { current.points.push(pt); repaint(); } // add to the line
    const t = performance.now(); if (!still && t - lastLive > 260) { lastLive = t; wave(); } } // ripple while you paint
  wake();
}
tile.addEventListener('pointerdown', e => { tile.setPointerCapture(e.pointerId); begin(at(e)); }); // press
tile.addEventListener('pointermove', e => { if (current && !script || e.pointerType === 'mouse' && !script) drag(at(e)); }); // move
for (const ev of ['pointerup', 'pointercancel']) tile.addEventListener(ev, () => { if (!script) { commit(); hint.textContent = say.again; } }); // lift
tile.addEventListener('pointerleave', () => { if (!current && !script) { brush = null; wake(); } }); // mouse left the tile

// ---------- painting by keyboard ----------
tile.addEventListener('focus', () => { if (tile.matches(':focus-visible')) { hint.textContent = say.keys; if (!script) brush = brush || [.5, .3]; wake(); } }); // explain the keys, show the brush
tile.addEventListener('blur', () => { if (current && !script) commit(); if (!script) brush = null; wake(); }); // leaving lifts the brush
tile.addEventListener('keydown', e => {                                // arrows move, Space puts the brush down or lifts it
  const step = e.shiftKey ? .08 : .03, move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key]; // Shift takes bigger steps
  if (move) { e.preventDefault(); script = null; const b = brush || [.5, .3]; drag([Math.min(1, Math.max(0, b[0] + move[0])), Math.min(1, Math.max(0, b[1] + move[1]))]); } // stay on the tile
  if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (e.repeat) return; if (current && !script) { commit(); hint.textContent = say.up; } else { begin(brush || [.5, .3]); hint.textContent = say.down; } } // toggle
});

// ---------- buttons ----------
document.querySelectorAll('input[name="glaze"]').forEach(r => r.addEventListener('change', () => { color = r.value; })); // pick a glaze
document.getElementById('auto').addEventListener('click', () => { paintForMe(); hint.textContent = say.auto; }); // paint one for me
document.getElementById('wipe').addEventListener('click', () => { script = null; current = null; clearTile(); wave(); drawFriezes(); hint.textContent = say.wiped; }); // start over

// ---------- painting in the air with the camera ----------
const camBtn = document.getElementById('cam-btn'), cam = document.getElementById('cam'); // button and hidden video
let landmarker = null, camOn = false;                                  // hand model and camera state
camBtn.addEventListener('click', async () => {                         // on or off
  if (camOn) { stopCam(); return; }                                    // pressing again turns it off
  hint.textContent = say.starting;                                     // working on it
  try {
    cam.srcObject = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 640, height: 480 } }); // front camera
    await cam.play();                                                  // start the feed
    if (!landmarker) {                                                 // load the hand model once
      const v = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs'); // MediaPipe
      const files = await v.FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'); // its engine
      landmarker = await v.HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task', delegate: 'GPU' }, runningMode: 'VIDEO', numHands: 1 }); // one hand
    }
    camOn = true; camBtn.textContent = say.camoff; hint.textContent = say.pinch; watch(); // on
  } catch (err) { stopCam(); hint.textContent = say.nocam; }           // no camera or no permission: say so, everything else still works
});
function watch() {                                                     // follow the hand, pinch to paint
  if (!camOn) return;
  const res = landmarker.detectForVideo(cam, performance.now()), h = res.landmarks && res.landmarks[0]; // find a hand
  if (h) {                                                             // got one
    const pt = [1 - (h[4].x + h[8].x) / 2, (h[4].y + h[8].y) / 2].map(v => Math.min(1, Math.max(0, (v - .2) / .6))); // between thumb and finger, middle of the frame covers the tile
    const pinched = Math.hypot(h[4].x - h[8].x, h[4].y - h[8].y) < (current ? .075 : .05); // touching? a little slack so lines don't break
    if (pinched && !current) begin(pt); else if (!pinched && current && !script) commit(); else drag(pt); // down, up, or move
  } else if (current && !script) commit();                             // hand left: lift the brush
  requestAnimationFrame(watch);                                        // next look
}
function stopCam() { camOn = false; if (current && !script) commit(); brush = null; if (cam.srcObject) cam.srcObject.getTracks().forEach(t => t.stop()); cam.srcObject = null; camBtn.textContent = say.camon; hint.textContent = say.start; wake(); } // release the camera

// ---------- drawing loop: runs only while something changes ----------
let awake = false;                                                     // are we drawing?
function wake() { if (!awake) { awake = true; requestAnimationFrame(frame); } } // start if asleep
function frame(t) { t = performance.now(); runScript(t); const moving = drawWall(t); drawTile(); if (moving || script || current) requestAnimationFrame(frame); else awake = false; } // draw, then rest when nothing moves
function size() {                                                      // fit everything to the screen
  dpr = Math.min(2, devicePixelRatio || 1); const b = hero.getBoundingClientRect(); // sharpness and size
  W = b.width; H = b.height; cell = W < 700 ? W / 6 : W / Math.round(W / 92); // whole tiles across
  wall.width = W * dpr; wall.height = H * dpr;                         // wall
  const s = tile.getBoundingClientRect().width; tile.width = tile.height = s * dpr; // your tile
  waves = [{ img: snapshot(), t0: -1e9 }]; drawFriezes(); wake();      // redraw at the new size
}

// ---------- open now? ----------
(function openState() {                                                // open 7 AM to 9 PM, every day
  const h = Number(new Date().toLocaleString('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' })); // the hour in Newburgh
  document.getElementById('open-badge').textContent = h >= 7 && h < 21 ? say.open : say.closed; // say which
})();

clearTile(); size();                                                   // start with bare glaze
addEventListener('resize', () => { if (hero.getBoundingClientRect().width !== W) size(); }); // refit when the width changes
document.fonts.ready.then(size);                                       // and once the lettering has loaded
paintForMe();                                                          // paint the first tile, about 3 seconds
