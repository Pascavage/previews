{
// One lock of hair that runs the length of the page. It crosses from side to side
// where sections meet, and Sophia's shears cut it off above the footer.
const root = document.documentElement, svg = document.getElementById('hair');
const NS = 'http://www.w3.org/2000/svg', still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const el = (n, a, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p.append(e); return e; };
document.getElementById('year').textContent = new Date().getFullYear();
// mark today's hours, going by the clock in Harrisburg
const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(new Date().toLocaleDateString('en-US', { weekday: 'short', timeZone: 'America/New_York' }));
document.querySelectorAll('[data-days]').forEach(d => d.classList.toggle('today', d.dataset.days.includes(day)));
let shears = [], cutAt = 0, footer = 1, snip = null, armed = true, trimmed = false, blades = 27, swinging = 0;

function spline(p) {                       // smooth curve through the points, every few pixels
  const out = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], d = p[i + 2] || c;
    const n = Math.max(4, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / 12));
    for (let k = 0; k < n; k++) {
      const t = k / n, f = q => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t);
      out.push([f(0), f(1)]);
    }
  }
  out.push(p[p.length - 1]);
  return out;
}

// ---- the hair itself ----
// Painted strand by strand, one canvas for each place the lock crosses the page, and only
// once that place is close. The strands gather in wisps that drift over each other.
const bed = document.getElementById('locks');
let locks = [], bedW = 0;
const seeded = n => () => (n = n * 16807 % 2147483647) / 2147483647;

function combOut(mid, half, W, tall) {
  bed.style.height = tall + 'px';
  if (bedW !== W) { locks.forEach(l => l.c.remove()); locks = []; bedW = W; }
  const runs = []; let run = null;
  mid.forEach((p, i) => {
    if (p[0] > -half * 3 && p[0] < W + half * 3) { if (!run) runs.push(run = []); run.push(p); } else run = null;
  });
  runs.forEach((pts, i) => {
    const ys = pts.map(p => p[1]), top = Math.min(...ys) - half * 2.4, h = Math.max(...ys) + half * 3.4 - top;
    const l = locks[i] || (locks[i] = { c: bed.appendChild(document.createElement('canvas')) });
    l.c.style.top = top + 'px';
    if (l.h && Math.abs(l.h - h) < 1) { l.top = top; return; }   // same shape, it only moved
    Object.assign(l, { top, h, half, W, i, drawn: false, ready: false, shown: false, done: false, job: null, end: i === runs.length - 1, pts: pts.map(p => [p[0], p[1] - top]) });
    l.c.style.height = h + 'px'; l.c.width = l.c.height = 1;
  });
  locks.splice(runs.length).forEach(l => l.c.remove());
}

// each crossing sweeps in along its own length once you reach it, and then stays
const swept = new Set();
function uncover(l, y, v) {
  if (!l.drawn && l.top < y + v * 2 && l.top + l.h > y - v) paint(l);
  if (!l.ready || l.shown) return;
  if (still || swept.has(l.i) || l.top + l.h < y) show(l);
  else if (l.end ? y + v > cutAt + footer * .45 : l.top + l.h * .5 < y + v * .86) sweep(l);
}
function show(l) {
  l.shown = true; swept.add(l.i);
  l.c.getContext('2d').drawImage(l.art, 0, 0); if (l.end && (still || trimmed)) trim(l); done(l);
}
function done(l) { l.art = null; l.done = true; tick(); }
function sweep(l) {
  l.shown = true; swept.add(l.i);
  const { pts, norm, half, art, scale } = l, x = l.c.getContext('2d'), n = pts.length, job = l.job, LANES = 46, ms = 1500 + Math.min(500, l.W * .25);
  // the mask is half the resolution of the hair and only ever grows, so each frame draws just the new bit
  const mask = document.createElement('canvas'), m = mask.getContext('2d'), z = scale / 2;
  mask.width = Math.ceil(art.width / 2); mask.height = Math.ceil(art.height / 2);
  m.scale(z, z); m.lineCap = m.lineJoin = 'round';
  // the lock is cut into lanes; the middle ones run ahead and every lane ends at its own spot, like a real tip.
  // each lane is drawn in three passes, thin ones first, so it narrows toward its end
  const lanes = [];
  for (let k = 0; k < LANES; k++) {
    const u = k / (LANES - 1) * 4.6 - 1.7, lag = Math.min(1, Math.abs(u) ** 1.4) * .13 + rnd(0, .09) + Math.max(0, u - 1) * .03;
    for (const [back, w] of [[0, .035], [.025, .08], [.06, .17]]) lanes.push({ u, lag: lag + back, w: half * w, at: 0 });
  }
  const spot = (q, u) => { const i = Math.min(n - 2, q | 0), f = q - i, a = pts[i], b = pts[i + 1], o = half * u, p = norm[i], r = norm[i + 1]; return [a[0] + p[0] * o + (b[0] + r[0] * o - a[0] - p[0] * o) * f, a[1] + p[1] * o + (b[1] + r[1] * o - a[1] - p[1] * o) * f]; };
  let t0 = 0;
  const go = now => {
    if (l.job !== job) return;
    t0 = t0 || now;
    const t = Math.min(1, (now - t0) / ms), head = (1 - (1 - t) ** 2.6) * 1.38;
    if (t < 1 && lanes.some(k => k.at < n - 1)) {
      for (const k of lanes) {
        const end = Math.min(n - 1, (head - k.lag) * (n - 1)); if (end <= k.at) continue;
        m.lineWidth = k.w; m.beginPath(); m.moveTo(...spot(k.at, k.u));
        for (let i = (k.at | 0) + 1; i < end; i++) m.lineTo(...spot(i, k.u));
        m.lineTo(...spot(end, k.u)); m.stroke(); k.at = end;
      }
      x.globalCompositeOperation = 'copy'; x.drawImage(mask, 0, 0, art.width, art.height);
      x.globalCompositeOperation = 'source-in'; x.drawImage(art, 0, 0);
      requestAnimationFrame(go);
    } else { x.globalCompositeOperation = 'copy'; x.drawImage(art, 0, 0); done(l); }
  };
  requestAnimationFrame(go);
}

// painting is spread over many frames so scrolling stays smooth
function paint(l) {
  l.drawn = true;
  const job = l.job = strands(l), go = () => { if (l.job !== job) return; const t = performance.now(); for (let k = 0; k < 30 && performance.now() - t < 7; k++) if (job.next().done) { l.ready = true; uncover(l, scrollY, innerHeight); return; } requestAnimationFrame(go); };
  go();
}

function* strands(l) {
  const { pts, half, W, h } = l, dpr = Math.min(2, devicePixelRatio || 1, 3200 / W), art = l.art = document.createElement('canvas'), x = art.getContext('2d'), R = seeded(97 + l.i * 31);
  art.width = l.c.width = W * dpr; art.height = l.c.height = h * dpr; x.scale(dpr, dpr); l.scale = dpr; x.lineJoin = x.lineCap = 'round';
  const n = pts.length, G = () => (R() + R() + R()) / 1.5 - 1;
  const norm = pts.map((p, i) => { const a = pts[i - 1] || p, b = pts[i + 1] || p, dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1, s = dx < 0 ? -1 : 1; return [-dy / m * s, dx / m * s]; });
  l.norm = norm;
  const uncut = l.end ? pts.filter(p => (p[0] - l.cx) * l.dir >= 0).length : n;
  for (let i = uncut; i < n; i++) { const q = 1 - .68 * ((i - uncut + 1) / (n - uncut)) ** 1.3; norm[i][0] *= q; norm[i][1] *= q; }
  const trace = off => { x.beginPath(); for (let i = 0; i < off.n; i++) { const o = off(i); x[i ? 'lineTo' : 'moveTo'](pts[i][0] + norm[i][0] * o, pts[i][1] + norm[i][1] * o); } };
  const along = (f, len = n) => { f.n = len; trace(f); };
  // soft shadow on the page
  for (let k = 0; k < 14; k++) { along(() => half * .7, uncut); x.lineWidth = half * (3.7 - k * .16); x.strokeStyle = 'rgba(5,1,6,.055)'; x.stroke(); }

  // light catches the hair where it bends over the top of a wave
  const flat = pts.map((p, i) => { const a = pts[Math.max(0, i - 3)], b = pts[Math.min(n - 1, i + 3)]; return Math.atan2((b[1] - a[1]) * Math.sign(b[0] - a[0] || 1), Math.abs(b[0] - a[0]) || 1); });
  const x0 = Math.min(pts[0][0], pts[n - 1][0]), x1 = Math.max(pts[0][0], pts[n - 1][0]), at = new Array(41).fill(0);
  const byX = q => pts.reduce((b, p, i) => Math.abs(p[0] - q) < Math.abs(pts[b][0] - q) ? i : b, 0);
  const lit = at.map((_, k) => { const i = byX(x0 + (x1 - x0) * k / 40); return flat[i]; });
  const tones = [[26, 3, 15], [74, 8, 42], [150, 20, 84], [226, 44, 132], [255, 98, 170], [255, 188, 218], [255, 238, 244]];
  const tone = v => { const k = Math.max(0, Math.min(5.999, v)), i = k | 0, f = k - i; return tones[i].map((c, j) => c + (tones[i + 1][j] - c) * f); };
  const LV = 9, VAR = 7, dyes = [];
  for (let g = 0; g < LV; g++) for (let w = 0; w < VAR; w++) {
    const gr = x.createLinearGradient(x0, 0, x1, 0), base = .35 + g / (LV - 1) * 3.1, ph = R() * 6.3, lean = (w / (VAR - 1) - .5) * .12;
    lit.forEach((a, k) => {
      const shine = Math.exp(-(((a - .1 + lean) / .085) ** 2)) + .55 * Math.exp(-(((a + .2 + lean) / .06) ** 2));
      const v = base * (.86 + .14 * Math.sin(k * .5 + ph)) + shine * (.35 + g / (LV - 1) * 1.75);
      gr.addColorStop(k / 40, `rgb(${tone(v).map(c => c | 0)})`);
    });
    dyes.push(gr);
  }
  const strand = (f, level, width, alpha, len) => { x.strokeStyle = dyes[Math.max(0, Math.min(LV - 1, Math.round(level * (LV - 1)))) * VAR + (R() * VAR | 0)]; x.globalAlpha = alpha; x.lineWidth = width; along(f, len); x.stroke(); };
  const ends = () => n - (R() * (n - uncut) | 0);

  // a dark layer underneath, then the wisps from back to front
  const breathe = i => .9 + .13 * Math.sin(i * .062 + l.i * 2);
  for (let k = 0; k < half * 5; k++) { const u = G() * .98, p = R() * 6.3; strand(i => half * breathe(i) * (u + .05 * Math.sin(i * .06 + p)), .02 + R() * .12, 1.5, .9, ends()); yield; }
  const many = half > 20 ? 17 : 12, wisps = [...Array(many)].map((_, k) => ({ c: ((k * 7 % many) / (many - 1) * 2 - 1) * .72, w: .1 + R() * .19, p: R() * 6.3, q: R() * 6.3, s: .04 + R() * .035, z: k / many }));
  for (const m of wisps) {
    const count = Math.round(half * (1.1 + m.w * 7));
    const all = [...Array(count)].map(() => ({ v: Math.max(-1, Math.min(1, G() * 1.15)), p: R() * 6.3, j: R() })).sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
    for (const t of all) {
      const f = i => {
        const mid = m.c * (.9 + .1 * Math.sin(i * .05 + m.q)) + .25 * Math.sin(i * m.s + m.p) + .07 * Math.sin(i * m.s * 2.3 + m.q);
        const wide = m.w * (.75 + .42 * Math.sin(i * m.s * 1.6 + m.q));
        return half * breathe(i) * (mid * .93 + t.v * wide + .022 * Math.sin(i * .11 + t.p));
      };
      // each wisp is round: bright along the top, dark where it tucks under the next one
      const round = Math.sqrt(1 - t.v * t.v * .92) * (1 - Math.max(0, t.v) * .45), whole = 1 - Math.max(0, m.c) * .42 - Math.max(0, -m.c - .5) * .3;
      strand(f, (.12 + .88 * round) * whole * (.5 + m.z * .5) * (.62 + t.j * .5), .5 + t.j * .55, .55 + t.j * .4, ends()); yield;
    }
  }
  // a few loose hairs that never sit still
  for (let k = 0; k < half * .8; k++) {
    const u = G() * .95, p = R() * 6.3, q = .05 + R() * .07, a = .08 + R() * .2;
    strand(i => half * (u + a * Math.sin(i * q + p)), .35 + R() * .55, .45 + R() * .3, .35 + R() * .35, ends()); yield;
  }
  x.globalAlpha = 1;
}

// ---- butterflies ----
// They rest on the hair opening and closing their wings, and now and then fly to a new spot.
// A finger or cursor coming close scares them off. First one matches the butterfly on Sophia's brush.
const kinds = ['brush', 'birdwing', 'morpho', 'brush', 'birdwing', 'pink', 'morpho'], flies = [];
const rnd = (a, b) => a + Math.random() * (b - a), turn = (a, b) => ((b - a + 540) % 360) - 180;
const inView = new IntersectionObserver(es => { es.forEach(e => e.target.fly.seen = e.isIntersecting); wake(); }, { rootMargin: '60px' });

function hatch(kind, size) {
  const e = document.createElement('div');
  e.className = 'fly'; e.setAttribute('aria-hidden', 'true');
  e.style.cssText = `--w:url(img/wing-${kind}.webp);--s:${size}`;
  const wings = '<b class="l"><i class="h"></i><i class="f"></i></b><b class="r"><i class="h"></i><i class="f"></i></b>';
  e.innerHTML = `<div class="shade">${wings}</div><div class="bug">${wings}<img src="img/body-${kind}.webp" alt=""></div>`;
  document.body.append(e);
  const f = { e, bug: e.children[1], shade: e.children[0], spots: [], at: 0, x: 0, y: 0, r: 0, beat: rnd(0, 6), breath: rnd(0, 6), seen: false, landed: still, next: 0 };
  f.parts = [...f.bug.querySelectorAll('i')]; f.dark = [...f.shade.querySelectorAll('i')]; f.size = f.parts[0].offsetWidth;
  e.fly = f; flies.push(f); return f;
}

function takeOff(f, now, from) {
  let to = f.at;
  if (!from) while (f.spots.length > 1 && to === f.at) to = Math.floor(rnd(0, f.spots.length));
  const a = from || f.spots[f.at], b = f.spots[to], far = Math.hypot(b.x - a.x, b.y - a.y), up = Math.min(150, 60 + far * .25);
  f.at = to; f.landed = false;
  f.trip = { a, b, t0: now, ms: 1500 + far * 5.5, c1: [a.x + (b.x - a.x) * .2 + rnd(-60, 60), a.y - up * rnd(.7, 1.3)], c2: [a.x + (b.x - a.x) * .8 + rnd(-60, 60), b.y - up * rnd(.8, 1.4)], w: rnd(0, 6) };
}

function pose(f, open, lag, lift, pitch) {   // open: 0 flat, 90 shut above the back
  f.e.style.transform = `translate(${f.x.toFixed(1)}px,${f.y.toFixed(1)}px)`;
  f.bug.style.transform = `perspective(420px) rotate(${f.r.toFixed(1)}deg) rotateX(${pitch.toFixed(1)}deg) scale(${(1 + lift * .12).toFixed(3)})`;
  // the front wings bend a little as they push the air, and each side catches the light differently
  const bend = Math.max(-7, Math.min(7, (lag - open) * .22)), up = Math.abs(Math.sin(open / 57.3));
  // each wing is turned on its own and painted in a fixed order, so the front wing always covers the back one
  const turns = [`perspective(420px) rotateY(${(-lag).toFixed(2)}deg)`, `perspective(420px) rotateY(${(-open).toFixed(2)}deg) skewY(${bend.toFixed(2)}deg)`];
  f.parts.forEach((p, i) => {
    p.style.transform = turns[i % 2];
    p.style.filter = `brightness(${(1.08 - up * (i < 2 ? .24 : .34)).toFixed(3)})`;
  });
  // the shadow has the same wings. High up it is wide, faint and far off; on landing it tucks in underneath
  f.dark.forEach((p, i) => p.style.transform = `scaleX(${Math.max(.14, Math.cos((i % 2 ? open : lag) / 57.3)).toFixed(2)})`);
  const d = f.size;
  f.shade.style.transform = `translate(${(d * (.05 + up * .07 + lift * .3)).toFixed(1)}px,${(d * (.1 + up * .05 + lift * .75)).toFixed(1)}px) rotate(${f.r.toFixed(1)}deg) scale(${(1 + lift * .15).toFixed(2)})`;
  f.shade.style.filter = `brightness(0) blur(${(Math.round((d * .035 + lift * 6) * 2) / 2)}px)`;
  f.shade.style.opacity = (.5 - lift * .36).toFixed(2);
}

function step(f, now, dt) {
  if (f.landed) {
    if (now > f.next) return takeOff(f, now);
    // slow, uneven fanning with pauses, the way they sun themselves
    f.breath += dt * (1.1 + .7 * Math.sin(now / 2300 + f.at));
    const o = 14 + 58 * Math.pow(.5 + .5 * Math.sin(f.breath), 2.2);
    f.open += (o - f.open) * Math.min(1, dt * 7);
    return pose(f, f.open, f.open * .86 + 4, 0, 8);
  }
  if (!f.trip) return;
  const { a, b, t0, ms, c1, c2, w } = f.trip, t = Math.max(0, Math.min(1, (now - t0) / ms)), e = t * t * (3 - 2 * t), u = 1 - e, s = Math.sin(Math.PI * t);
  const q = (p, k) => u * u * u * p[0] + 3 * u * u * e * c1[k] + 3 * u * e * e * c2[k] + e * e * e * p[1];
  const glide = t > .15 && t < .85 && Math.sin(now / 330 + w) > .72;
  f.beat += dt * (glide ? 5 : 30 + 10 * Math.sin(now / 410 + w));
  // each downbeat lifts the body, and the path wobbles instead of running straight
  const x = q([a.x, b.x], 0) + s * (16 * Math.sin(now / 260 + w) + 9 * Math.sin(now / 143 + w * 2));
  const y = q([a.y, b.y], 1) + s * (13 * Math.sin(now / 310 + w * 3) - 7 * Math.sin(f.beat - .9));
  const vx = x - f.x, vy = y - f.y, sp = Math.hypot(vx, vy);
  const goal = t > .8 || sp < .3 ? b.r : Math.max(-75, Math.min(75, Math.atan2(vx, -vy) * 57.3));
  f.r += turn(f.r, goal) * Math.min(1, dt * (t > .8 ? 7 : 5));
  f.x = x; f.y = y;
  f.open = glide ? f.open + (12 - f.open) * Math.min(1, dt * 14) : 30 + 48 * Math.sin(f.beat);
  pose(f, f.open, glide ? f.open + 3 : 28 + 42 * Math.sin(f.beat - .55), s, 8 + 22 * s);
  if (t === 1) { f.landed = true; f.trip = null; f.breath = 1.4; f.next = now + rnd(6000, 15000); }
}

let flying = false, then = 0;
function wake() { if (!flying && !still && !document.hidden && flies.some(f => f.seen || f.trip)) { flying = true; then = performance.now(); requestAnimationFrame(frame); } }
function frame(now) {
  const dt = Math.min(.05, (now - then) / 1000); then = now;
  let any = false;
  for (const f of flies) if (f.seen || f.trip) { any = true; step(f, now, dt); }
  if (any && !document.hidden) requestAnimationFrame(frame); else flying = false;
}
document.addEventListener('visibilitychange', wake);
addEventListener('pointermove', scare, { passive: true });
addEventListener('pointerdown', scare, { passive: true });
function scare(ev) { for (const f of flies) if (f.seen && f.landed && !still && Math.hypot(f.x - ev.pageX, f.y - ev.pageY) < 70) takeOff(f, performance.now()); }

function settle(i, spots, size) {
  const W = root.clientWidth;
  let f = flies[i];
  if (!f) {
    f = hatch(kinds[i], size); f.spots = spots; f.open = 30;
    const p = spots[0];
    if (still) { Object.assign(f, p); pose(f, 24, 26, 0, 8); return; }
    // wait just out of sight, then fly in the first time this part of the page shows
    Object.assign(f, p); f.e.style.visibility = 'hidden';
    f.arrive = () => {
      f.arrive = null;
      const land = f.spots[f.at], from = { x: land.x < root.clientWidth / 2 ? -70 : root.clientWidth + 70, y: land.y - 90, r: 0 };
      // move it off to the side before it is shown, or it flashes for a moment where it is about to land
      Object.assign(f, from); pose(f, 30, 30, 1, 8); f.e.style.visibility = '';
      takeOff(f, performance.now(), from); f.trip.ms = 2600; inView.observe(f.e); wake();
    };
  } else {
    f.spots = spots; f.at = Math.min(f.at, spots.length - 1);
    if (f.trip) {   // the page changed height mid-flight: carry on to the new spot, don't jump there
      const g = f.trip, n = spots[f.at], dx = n.x - g.b.x, dy = n.y - g.b.y;
      g.a = { ...g.a, x: g.a.x + dx, y: g.a.y + dy }; g.b = n;
      for (const c of [g.c1, g.c2]) { c[0] += dx; c[1] += dy; }
      f.x += dx; f.y += dy; return;
    }
    f.landed = true; f.next = performance.now() + rnd(5000, 12000); Object.assign(f, spots[f.at]);
    if (f.e.style.visibility !== 'hidden' || still) pose(f, 24, 26, 0, 8);
  }
}

function draw() {
  svg.textContent = '';
  const W = root.clientWidth, foot = document.querySelector('footer').offsetTop, small = W < 800;
  svg.style.height = foot + Math.min(150, document.querySelector('footer').offsetHeight) + 'px';   // room for the handles, wide open
  const tail = small ? 34 : 66, half = small ? 17 : 34, lean = small ? 26 : 54, off = small ? 70 : 90;
  const edges = [...document.querySelectorAll('main>section')].map(s => s.offsetTop);
  const pts = []; let right = true;
  edges.forEach(y => {
    const x = t => right ? W * (1 - t) : W * t;
    const a = right ? W + off : -off, b = right ? -off : W + off, far = off * (right ? 1 : -1);
    pts.push([a + far, y - lean * 4.5], [a, y - lean * 1.5], [x(.12), y - lean * .7], [x(.36), y + lean * .55], [x(.64), y - lean * .55], [x(.88), y + lean * .7], [b, y + lean * 1.5], [b - far, y + lean * 4.5]);
    right = !right;
  });
  const cutX = W * (small ? .56 : .5), cutY = foot - (small ? 4 : 6);
  pts.push([right ? W + off * 3 : -off * 3, cutY - lean * 2.9], [right ? W + off : -off, cutY - lean * 1.9], [right ? W * .82 : W * .18, cutY - lean * .2], [cutX, cutY], [cutX - (right ? tail : -tail), cutY + 2]);
  const mid = spline(pts);
  combOut(mid, half, W, foot + Math.min(150, document.querySelector('footer').offsetHeight));
  Object.assign(locks[locks.length - 1], { cx: cutX, dir: right ? 1 : -1, tail });
  const size = small ? '62px' : 'clamp(60px,5.6vw,88px)';
  edges.forEach((y, i) => {
    const near = x => mid.reduce((a, b) => Math.hypot(b[0] - x, (b[1] - y) * .3) < Math.hypot(a[0] - x, (a[1] - y) * .3) ? b : a);
    settle(i, [[.32, .64, .4, .7, .36, .62][i], .2, .5, .8].map((t, k) => { const m = near(W * t); return { x: m[0], y: m[1] - 4, r: [-24, 28, 14, -34][(k + i) % 4] }; }), size); flies[i].lock = i;
  });
  // one more lands beside the headline, and sometimes on the wallpaper in the photo
  const hero = document.querySelector('.hero').offsetHeight, words = document.createRange();
  words.selectNodeContents(document.querySelector('h1'));
  const end = [...words.getClientRects()].pop();
  settle(edges.length, [{ x: end.right + (small ? 46 : 78), y: end.top + scrollY + end.height * (small ? .62 : .72), r: 24 }, { x: W * (small ? .9 : .075), y: small ? W * .62 : hero * .45, r: -20 }], small ? '38px' : 'clamp(52px,4.6vw,72px)');

  // shears, pointing at the cut end: steel blades, rainbow titanium handles, a pink stone in the screw
  const k = small ? .66 : 1.22, dir = right ? 1 : -1;
  const s = el('g', { transform: `translate(${cutX - dir * 6} ${cutY}) scale(${dir * k} ${k})` }, svg);
  const stops = l => l.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('');
  s.innerHTML = `<defs>
<linearGradient id="steel" gradientUnits="userSpaceOnUse" x1="0" y1="-13" x2="0" y2="6">${stops([[0, '#6d6a78'], [.1, '#f6f4fb'], [.24, '#bdb9c9'], [.42, '#6f6b7d'], [.56, '#dedbe8'], [.7, '#fff'], [1, '#8d899c']])}</linearGradient>
<linearGradient id="steel2" gradientUnits="userSpaceOnUse" x1="0" y1="-13" x2="0" y2="6">${stops([[0, '#3e3b49'], [.16, '#a7a3b4'], [.36, '#4b4857'], [.6, '#8f8b9d'], [.78, '#d9d6e4'], [1, '#5a5767']])}</linearGradient>
<linearGradient id="glint" gradientUnits="userSpaceOnUse" x1="4" y1="0" x2="124" y2="0">${stops([[0, '#b06bff'], [.12, '#ff5fb0'], [.24, '#fff'], [.4, '#8a8698'], [.52, '#fff'], [.7, '#a19dae'], [.86, '#fff'], [1, '#d5d2de']])}</linearGradient>
<linearGradient id="tint" gradientUnits="userSpaceOnUse" x1="-10" y1="0" x2="52" y2="0"><stop offset="0" stop-color="#a03cff" stop-opacity=".85"/><stop offset=".45" stop-color="#ff3f9c" stop-opacity=".5"/><stop offset="1" stop-color="#ffb04a" stop-opacity="0"/></linearGradient>
<linearGradient id="oil" gradientUnits="userSpaceOnUse" x1="-104" y1="44" x2="4" y2="-6">${stops([[0, '#35d0ff'], [.17, '#5a6bff'], [.34, '#a03cff'], [.52, '#ff3f9c'], [.68, '#ff9a3d'], [.8, '#ffd76a'], [.9, '#ff5fb0'], [1, '#9b45ff']])}</linearGradient>
<radialGradient id="gold" cx=".35" cy=".3" r=".8">${stops([[0, '#fff6d8'], [.35, '#e6b75c'], [.75, '#8a5a18'], [1, '#4f310a']])}</radialGradient>
<radialGradient id="gem" cx=".36" cy=".3" r=".8">${stops([[0, '#fff'], [.25, '#ff9ccd'], [.65, '#f0288a'], [1, '#7a0645']])}</radialGradient></defs>`;
  // one half, drawn around the screw at 0,0: blade to the right, finger ring to the lower left
  const SHANK = 'M2 -6.5C-10 -7.5 -21 .5 -34 9C-43 15 -50 16.500 -59 17L-55 28C-43 27 -33 21 -25 16C-15 10 -6 6.500 2 5.500C6 4 6 -5 2 -6.500Z', RING = 'cx="-77" cy="29" rx="23" ry="15.5" transform="rotate(-17 -77 29)"';
  const half2 = f => {
    const b = el('g', {}, s), rest = f < 0 ? '<path d="M-97 38C-106 43 -113 44 -121 40" stroke="#1b0a2c" stroke-width="7.5"/><path d="M-97 38C-106 43 -113 44 -121 40" stroke="#4fb4ff" stroke-width="5"/><path d="M-99 37.500C-107 41.500 -113 42 -119.500 39" stroke="#d8f4ff" stroke-width="1.300"/>' : '';
    b.innerHTML = `<g transform="translate(-72 1) scale(1 ${f})">
<g transform="translate(2 ${5 * f})" opacity=".3" fill="none" stroke="#030104"><path d="${SHANK}" fill="#030104"/><path d="M-12 -7C14 -13.500 66 -11 126 1.500L-6 5Z" fill="#030104"/><ellipse ${RING} stroke-width="9"/></g>
<path d="M-12 -7.500C14 -14 66 -11.500 126 1.600C127 2.200 126.500 2.900 125 2.900C80 3.600 34 4.500 -6 5.500Z" fill="url(#${f > 0 ? 'steel' : 'steel2'})" stroke="#24202d" stroke-width=".7"/>
<path d="M14 -2.500C54 -4.500 92 -2 125.500 2L125 2.900C80 3.600 40 4.300 14 4.800Z" fill="url(#glint)" opacity="${f > 0 ? .95 : .6}"/>
<path d="M14 -2.500C54 -4.500 92 -2 125.500 2" fill="none" stroke="#3b3746" stroke-width=".6"/>
<path d="M-12 -7.500C6 -12 30 -12.600 52 -11L52 4L-6 5.500Z" fill="url(#tint)"/>
<path d="M-6 -8.300C24 -13 70 -9.800 116 -.6" fill="none" stroke="#fff" stroke-width=".9" stroke-linecap="round" opacity=".9"/>
<g fill="none" stroke-linecap="round">${rest}<path d="${SHANK}" stroke="#1b0a2c" stroke-width="2.200"/><ellipse ${RING} stroke="#1b0a2c" stroke-width="10.500"/><path d="${SHANK}" fill="url(#oil)"/><ellipse ${RING} stroke="url(#oil)" stroke-width="8.200"/></g>
<g fill="none" stroke-linecap="round"><ellipse cx="-77" cy="29" rx="19.600" ry="12.100" transform="rotate(-17 -77 29)" stroke="#1b0a2c" stroke-width="1.600" opacity=".75"/>
<ellipse cx="-77" cy="29" rx="24.300" ry="16.800" transform="rotate(-17 -77 29)" stroke="#fff" stroke-width="1.700" opacity=".9" stroke-dasharray="${f > 0 ? '34 14 7 200' : '20 200'}" stroke-dashoffset="${f > 0 ? -66 : -8}"/>
<path d="M4 -4.600C-9 -6 -20 2.500 -33 11C-40 15.500 -45 17.500 -50 18.500" stroke="#fff" stroke-width="1.500" opacity=".75"/><path d="M4 3.500C-8 4.500 -17 8.500 -27 14.500" stroke="#3a0a55" stroke-width="1.600" opacity=".5"/></g></g>`;
    return b;
  };
  el('rect', { x: -196, y: -52, width: 254, height: 104, fill: 'none' }, s);
  s.setAttribute('class', 'shears'); s.addEventListener('click', cut);
  shears = [half2(-1), half2(1)].reverse();
  const screw = el('g', { transform: 'translate(-72 1)' }, s);
  screw.innerHTML = `<circle r="8.200" cy="1.500" fill="#0006"/><circle r="7.600" fill="url(#gold)" stroke="#3b2407" stroke-width=".7"/>${[...Array(12)].map((_, i) => `<path d="M0 -7.300V-5.700" stroke="#5e3b0d" stroke-width="1" transform="rotate(${i * 30})"/>`).join('')}<circle r="4.700" fill="#4f310a"/><circle r="4.100" fill="url(#gem)"/><path d="M-2.200 -1.400L-.4 -2.800M-1.400 1.600L1.800 1.900" stroke="#fff" stroke-width=".9" stroke-linecap="round" opacity=".9"/>`;
  const bits = el('g', { fill: 'none', 'stroke-linecap': 'round' }, svg);
  snip = () => clippings(bits, cutX, cutY, half, dir, small ? .7 : 1, tail);
  footer = document.querySelector('footer').offsetHeight;
  cutAt = cutY; hold(blades); tick();
}

// ---- each time the shears close, snippets of hair spring off the cut end and flutter down ----
function trim(l) {                         // take the end off the hair; hands back the piece that was cut
  trimmed = true;
  const z = l.scale, c = l.c, w = (l.tail + 14) * z, cx = l.cx * z, x0 = l.dir > 0 ? cx - w : cx, piece = document.createElement('canvas');
  piece.width = w; piece.height = c.height; piece.getContext('2d').drawImage(c, -x0, 0);
  piece.style.cssText = `left:${x0 / z}px;top:${l.top}px;width:${w / z}px;height:${l.h}px;transform-origin:50% ${l.pts[l.pts.length - 1][1]}px`;
  const x = c.getContext('2d');
  for (let q = 0; q < c.height; q += z) { const j = rnd(-2.5, 2.5) * z; x.clearRect(l.dir > 0 ? cx - w - 9 * z : cx + j, q, w + 9 * z + (l.dir > 0 ? j : 0), z); }
  return piece;
}
const ramp = (from, to, ms, ease, then) => {
  const id = ++swinging; let t0 = 0;
  requestAnimationFrame(function go(now) {
    if (id !== swinging) return;
    t0 = t0 || now; const t = Math.min(1, (now - t0) / ms);
    hold(from + (to - from) * ease(t));
    if (t < 1) requestAnimationFrame(go); else if (then) then();
  });
};
const hold = a => { blades = a; shears.forEach((b, i) => b.setAttribute('transform', `rotate(${i ? a : -a} -72 1)`)); };
const soft = t => 1 - (1 - t) ** 2;
// one snip: open a touch wider, snap shut, and the hair lets go the moment the blades meet
let cutting = 0;
// ---- the © opens up to say who made the site; it gives a little spin whenever the scissors snip ----
const by = document.querySelector('.by'), mark = by.firstElementChild, slot = by.querySelector('.slot');
let opened = 0;
const credit = on => {
  if (on === by.classList.contains('open')) return;
  slot.style.width = slot.offsetWidth + 'px'; slot.offsetWidth;     // start from the width it has now
  by.classList.toggle('open', on); mark.setAttribute('aria-expanded', on);
  slot.style.width = slot.querySelector(on ? '.mine' : '.own').offsetWidth + 'px'; opened = performance.now();
};
for (const e of [mark, slot]) e.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') credit(true); });
by.addEventListener('click', e => { if (!e.target.closest('a') && performance.now() - opened > 400) credit(!by.classList.contains('open')); });
by.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') credit(false); });
by.addEventListener('focusout', e => { if (!by.contains(e.relatedTarget) && !by.matches(':hover')) credit(false); });
by.addEventListener('keydown', e => { if (e.key === 'Escape') { credit(false); mark.focus(); } });
document.addEventListener('pointerdown', e => { if (!by.contains(e.target)) credit(false); });
const wink = () => { if (!still) mark.animate([{ transform: 'none', color: '#ffeaf3' }, { transform: 'rotate(200deg) scale(1.45)', color: '#ff4fa3' }, { transform: 'rotate(360deg)', color: '#ffeaf3' }], { duration: 900, delay: 350, easing: 'ease-in-out' }); };
function cut() {
  if (performance.now() - cutting < 280) return;   // let one snip finish before the next
  cutting = performance.now();
  ramp(blades, 31, 130, soft, () => ramp(31, 1, 120, t => t * t, () => {
    const l = locks[locks.length - 1];
    if (!trimmed && l.done) {
      const fallen = bed.appendChild(trim(l));
      fallen.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${-l.dir * 10}px,26px) rotate(${-l.dir * 12}deg)`, opacity: 1, offset: .35 }, { transform: `translate(${-l.dir * 24}px,105px) rotate(${-l.dir * 38}deg)`, opacity: 0 }], { duration: 900, easing: 'cubic-bezier(.45,.1,.8,.7)' }).onfinish = () => fallen.remove();
    }
    if (l.done && !still) snip();
    wink();
    ramp(1, 4, 90, soft, () => ramp(4, 1, 160, soft));
  }));
}
function clippings(g, x, y, half, dir, k, tail) {
  const DYE = ['#ff4fa3', '#e0217f', '#ff86c4', '#b3125f', '#ffb3da'], bits = [];
  for (let i = 0; i < 26; i++) {
    const wisp = i % 4 === 0, len = rnd(12, wisp ? 34 : 46) * k, bend = rnd(-.35, .35) * len, e = el('g', {}, g);
    for (let j = 0; j < (wisp ? 5 : 1); j++) {
      const o = wisp ? (j - 2) * 1.3 * k : 0;
      el('path', { d: `M${-len / 2} ${o * .5}Q${rnd(-3, 3)} ${bend + o} ${len / 2 + rnd(-4, 4)} ${o * 1.6}`, stroke: DYE[(i + j) % 5], 'stroke-width': (rnd(.9, 1.7) * Math.sqrt(k)).toFixed(2) }, e);
    }
    bits.push({ e, x: x - rnd(-6, tail * .6) * dir, y: y + rnd(-.85, .85) * half, vx: -dir * rnd(-90, 260) * k, vy: -rnd(90, 400) * k, r: rnd(-20, 20), vr: rnd(-420, 420), sway: rnd(0, 6), life: rnd(1.5, 2.5) });
  }
  const t0 = performance.now(); let was = t0;
  requestAnimationFrame(function fall(now) {
    const dt = Math.min(.04, Math.max(0, now - was) / 1000), t = Math.max(0, now - t0) / 1000; was = now;
    let left = 0;
    for (const b of bits) {
      if (t > b.life) { b.e.remove(); continue; }
      left++;
      b.vy += 620 * k * dt; if (b.vy > 105 * k) b.vy = 105 * k;           // hair is light, so it drifts rather than drops
      b.vx *= 1 - 1.7 * dt; b.vr *= 1 - 1.1 * dt;
      b.x += (b.vx + Math.sin(t * 5 + b.sway) * 26 * k) * dt; b.y += b.vy * dt; b.r += b.vr * dt;
      b.e.setAttribute('transform', `translate(${b.x.toFixed(1)} ${b.y.toFixed(1)}) rotate(${b.r.toFixed(1)})`);
      b.e.setAttribute('opacity', Math.min(1, (b.life - t) / .5).toFixed(2));
    }
    if (left && g.isConnected) requestAnimationFrame(fall);
  });
}

let busy = false;
const bigBook = document.querySelector('.hello .book');
function tick() {
  busy = false;
  const v = innerHeight, y = scrollY;
  document.querySelector('header').classList.toggle('stuck', y > 24);
  root.classList.toggle('past', bigBook.getBoundingClientRect().bottom < 60);
  for (const f of flies) if (f.arrive && (f.lock == null || locks[f.lock]?.done) && f.y > y && f.y < y + v * .88) f.arrive();
  for (const l of locks) uncover(l, y, v);
  const seen = y + v - cutAt, l = locks[locks.length - 1];
  if (still) hold(1);
  else if (!armed && seen < -20) { armed = true; ramp(blades, 27, 300, soft); }
  else if (armed && l?.done && seen > footer * .45) { armed = false; cut(); }
}
addEventListener('scroll', () => { if (!busy) { busy = true; requestAnimationFrame(tick); } }, { passive: true });
let last = 0;
const size = new ResizeObserver(() => { const k = root.clientWidth + document.querySelector('footer').offsetTop * 1e5; if (k !== last) { last = k; draw(); } });
size.observe(document.body);

// ---- logo shimmer: a band of light with glitter in it, at uneven intervals ----
if (!still) document.querySelectorAll('.logo,.foot').forEach(m => {
  let timer;
  const shine = () => { m.classList.add('on'); timer = setTimeout(() => { m.classList.remove('on'); timer = setTimeout(shine, rnd(4500, 10000)); }, 2600); };
  new IntersectionObserver(es => { clearTimeout(timer); m.classList.remove('on'); if (es[es.length - 1].isIntersecting) { m.classList.add('seen'); timer = setTimeout(shine, 2400); } }).observe(m);
});

// ---- reviews: arrows move the row about a screen at a time ----
const said = document.querySelector('.said'), go = [...document.querySelectorAll('.go button')];
const ends = () => { go[0].disabled = said.scrollLeft < 8; go[1].disabled = said.scrollLeft > said.scrollWidth - said.clientWidth - 8; };
go.forEach(b => b.addEventListener('click', () => said.scrollBy({ left: b.dataset.go * said.clientWidth * .7, behavior: still ? 'auto' : 'smooth' })));
said.addEventListener('scroll', ends, { passive: true }); addEventListener('resize', ends); ends();

// ---- phone menu: close it once a link is tapped ----
const menu = document.getElementById('menu');
menu.addEventListener('click', e => { if (e.target.closest('a') && menu.matches(':popover-open')) menu.hidePopover(); });
}
