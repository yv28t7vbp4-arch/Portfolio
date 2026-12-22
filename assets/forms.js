/* Every shape on the site, built from the same 2,744 blocks (14 x 14 x 14).
   A form gives each block a position, size, rotation, colour and shade. Forms that move also have tick(), called 60 times a second.
   Nothing is drawn here: scene.js does that. */
export const N = 2744;
export const MAIN = 0, ACCENT = 1, BLUE = 2, GREEN = 3, RED = 4, DARK = 5, GOLD = 6, VELVET = 7, SKY = 8, SLATE = 9;

/* repeatable random numbers, so the page looks the same on every visit */
export function rng(seed) { let a = seed; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const { sin, cos, abs, min, max, floor, round, sqrt, hypot, PI } = Math, TAU = PI * 2;
const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
const spin = (x, y, z, a) => { const s = sin(a / 2); return [x * s, y * s, z * s, cos(a / 2)]; };
const times = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];

export class Form {
  constructor(w, h, extra = {}) { this.p = new Float32Array(N * 3); this.s = new Float32Array(N * 3); this.q = new Float32Array(N * 4); this.c = new Uint8Array(N); this.a = new Float32Array(N).fill(1); this.g = new Float32Array(N); this.n = 0; this.w = w; this.h = h; Object.assign(this, extra); }
  add(x, y, z, c, sx = 1, sy = sx, sz = sx, ry = 0, rx = 0, rz = 0) {
    if (this.n >= N) return -1; const i = this.n++; this.p.set([x, y, z], i * 3); this.s.set([sx, sy, sz], i * 3); this.c[i] = c;
    let q = [0, 0, 0, 1]; if (ry) q = spin(0, 1, 0, ry); if (rx) q = times(q, spin(1, 0, 0, rx)); if (rz) q = times(q, spin(0, 0, 1, rz)); this.q.set(q, i * 4); return i;
  }
  /* blocks left over become small floating dust behind the shape */
  dust(seed = 7, spread = 1, colours = [SKY, SLATE, DARK]) {
    this.used = this.n; const q = rng(seed);
    while (this.n < N) { const k = .12 + q() * q() * .42; this.add((q() - .5) * this.w * 2.5 * spread, .5 + q() * this.h * 1.5, -this.w * (.3 + q() * .9), colours[q() * colours.length | 0], k, k, k, q() * 6, q() * 6, q() * 6); }
    return this;
  }
  /* soft contact shading: the more neighbours a block has, the less light reaches it */
  shade(strength = .5) {
    const m = new Set(), key = (x, y, z) => round(x) + ',' + round(y) + ',' + round(z), n = this.used ?? this.n;
    for (let i = 0; i < n; i++) m.add(key(this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2]));
    for (let i = 0; i < n; i++) { let k = 0; const [x, y, z] = this.p.subarray(i * 3, i * 3 + 3); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) if ((a || b || c) && m.has(key(x + a, y + b, z + c))) k++; this.a[i] = 1 - strength * max(0, k - 5) / 21; }
    return this;
  }
}

/* ---------- words: letters are drawn on a canvas, then sampled into blocks ---------- */
const sheet = {};
function letter(ch, cap) {
  const id = ch + cap; if (sheet[id]) return sheet[id];
  const u = 14, c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }), font = px => `900 expanded ${px}px Anybody, "Arial Black", sans-serif`;
  x.font = font(100); const H = x.measureText('H').actualBoundingBoxAscent || 70, px = cap * u * 100 / H; x.font = font(px);
  const m = x.measureText(ch), left = m.actualBoundingBoxLeft, ink = left + m.actualBoundingBoxRight, w = max(1, round(ink / u)), over = Math.ceil(cap * .3);
  c.width = w * u; c.height = (cap + 2 * over) * u; x.font = font(px); x.setTransform(c.width / max(ink, 1), 0, 0, 1, 0, 0); x.fillText(ch, left, (cap + over) * u);
  const d = x.getImageData(0, 0, c.width, c.height).data, cells = [];
  for (let r = 0; r < cap + 2 * over; r++) for (let q = 0; q < w; q++) { let s = 0; for (let j = 1; j < u; j += 2) for (let i = 1; i < u; i += 2) s += d[((r * u + j) * c.width + q * u + i) * 4 + 3] > 127; if (s > 24) cells.push([q, cap + over - 1 - r]); }
  return sheet[id] = { w, cells };
}
function setType(lines, budget, max0 = 17) {
  let cap = max0, depth = 3, set;
  for (; cap > 5; cap--) { set = lines.map(l => [...l].map(ch => ch === ' ' ? null : letter(ch, cap))); const n = set.flat().reduce((s, g) => s + (g ? g.cells.length : 0), 0); depth = n * 3 <= budget ? 3 : 2; if (n * depth <= budget) break; }
  const gap = cap > 10 ? 2 : 1, sp = round(cap * .42), lead = cap + max(3, round(cap * .3)), wide = set.map(l => l.reduce((s, g) => s + (g ? g.w + gap : sp), -gap));
  return { set, cap, depth, gap, sp, lead, wide, w: max(...wide), h: lead * (lines.length - 1) + cap };
}
function pour(f, t, front, side) {
  t.set.forEach((l, li) => { let x = -t.wide[li] / 2 + .5; const y = (t.set.length - 1 - li) * t.lead + .5; for (const g of l) { if (!g) { x += t.sp; continue; } for (const [cx, cy] of g.cells) for (let z = 0; z < t.depth; z++) f.add(x + cx, y + cy, (t.depth - 1) / 2 - z, z ? side : front); x += g.w + t.gap; } });
}
export function word(lines, { front = MAIN, side = ACCENT, crowned = false } = {}) {
  const t = setType(lines, crowned ? N - 1190 : N, crowned ? 14 : 17), f = new Form(t.w, t.h + (crowned ? 9 : 0)); pour(f, t, front, side);
  if (crowned) placeCrown(f, -t.wide[0] / 2 + 5, t.h - 1.6, 0, .74, .2);
  return f.dust(3, .9).shade(.34);
}

/* a crown at any size, tilted by tz: band, eight spikes, jewels, velvet */
function placeCrown(f, cx, cy, cz, k, tz) {
  const K = 64, qz = spin(0, 0, 1, tz), ct = cos(tz), st = sin(tz);
  const at = (a, r, y, c, s = 1, sy = s, sz = s, lean = 0) => { const x = sin(a) * r * k, yy = y * k, i = f.add(cx + x * ct - yy * st, cy + x * st + yy * ct, cz + cos(a) * r * k, c, s * k, sy * k, sz * k, a, lean); if (i >= 0) f.q.set(times(qz, f.q.subarray(i * 4, i * 4 + 4)), i * 4); return i; };
  for (let j = 0; j < K; j++) {
    const a = j / K * TAU, t = abs((j % 8) - 4) / 4, h = round(5 + 8 * t ** 1.3), flare = y => 10.6 + max(0, y - 3) ** 1.25 * .17;
    for (let y = 0; y < h; y++) { at(a, flare(y), y + .5, GOLD, 1.05, 1, 1, max(0, y - 3) * .03); if (y < 4) at(a, 9.7, y + .5, GOLD, .98, 1, 1); }
    if (j % 8 === 0) for (const [x, y] of [[0, 0], [0, 1], [0, -1], [.09, 0], [-.09, 0]]) { const i = at(a + x, flare(12), 13.9 + y, MAIN, 1.12); if (i >= 0) f.g[i] = .5; }
    if (j % 8 === 4) for (let x = 0; x < 2; x++) for (let y = 0; y < 2; y++) { const i = at(a + (x - .5) * .095, 11.4, 1.6 + y, [RED, BLUE, GREEN][(j / 8 | 0) % 3], 1); if (i >= 0) f.g[i] = .7; }
  }
  for (let y = 0; y < 8; y++) { const r = sqrt(max(.2, 81 - y * y * 1.1)) - .5, n = max(1, floor(r * 4.6)); for (let j = 0; j < n; j++) at(j / n * TAU + y * .3, r, y + 1, VELVET, 1.32, 1.05, 1.2); }
}

/* ---------- today: everything, everywhere, moving ---------- */
export function storm() {
  const f = new Form(66, 46, { fly: 1.7 }), q = rng(11), col = [MAIN, SLATE, DARK, SKY, RED, ACCENT, SLATE, DARK], o = new Float32Array(N * 6);
  for (let i = 0; i < N; i++) { const skirt = i % 8 === 0, h = skirt ? q() * .05 : q() ** .85; o.set([h, q() * TAU, q() + q() - 1, .8 + q() * .5, q() * TAU, skirt ? 1 : 0], i * 6); const k = .42 + q() * .95; f.add(0, 0, 0, col[q() * 8 | 0], k, k, k); }
  f.used = N;
  f.tick = ({ T, still }) => {
    const t = still ? 3 : T;
    for (let i = 0, j = 0, k = 0; i < N; i++, j += 6, k += 3) {
      const h = o[j], a = o[j + 1] + t * 2.7 / (.42 + h * 1.15) * o[j + 3], r = o[j + 5] ? 12 + 24 * abs(o[j + 2]) : 2.4 + 27 * h ** 1.3 + o[j + 2] * (1.6 + 8 * h), sway = h * h;
      f.p[k] = cos(a) * r + sin(t * .8 + h * 3) * 7 * sway + sin(t * 1.7 + h * 7) * 1.2; f.p[k + 1] = 1 + h * 43 + sin(t * 1.9 + o[j + 4]) * 1.3 * (h + .1); f.p[k + 2] = sin(a) * r + cos(t * .6 + h * 2.4) * 6 * sway;
    }
  };
  f.tick({ T: 0 }); return f;
}

/* ---------- after: a puzzle that solves itself ---------- */
export function cube() {
  const f = new Form(23, 18, { spin: .14, stiff: 8 }), G = 1.13, L = new Float32Array(N * 3), HOME = new Float32Array(N * 3);
  const band = y => y > 3 ? MAIN : y > -1 ? GREEN : y > -4 ? BLUE : DARK; let i = 0;
  for (let y = 0; y < 14; y++) for (let x = 0; x < 14; x++) for (let z = 0; z < 14; z++) { HOME.set([x - 6.5, y - 6.5, z - 6.5], i++ * 3); f.add(0, 0, 0, band(y - 6.5)); }
  f.used = N;
  const MESS = [[0, 1, 7, 1], [2, -7, -2, -1], [1, -1, 7, 1], [0, -7, -2, 1], [2, 2, 7, 1]], BANDS = [[3, 7], [-1, 3], [-4, -1], [-7, -4]];
  const swing = (v, k, ax, c, s) => { const a = (ax + 1) % 3, b = (ax + 2) % 3, u = v[k + a], w = v[k + b]; return [a, b, u * c - w * s, u * s + w * c]; };
  const quarter = ([ax, lo, hi, d]) => { for (let k = 0; k < N * 3; k += 3) if (L[k + ax] > lo && L[k + ax] < hi) { const [a, b, u, w] = swing(L, k, ax, 0, d); L[k + a] = u; L[k + b] = w; } };
  const lay = () => { for (let k = 0; k < N * 3; k += 3) { f.p[k] = L[k] * G; f.p[k + 1] = (L[k + 1] + 6.5) * G + .5; f.p[k + 2] = L[k + 2] * G; } };
  let queue, move, clock, solved, idle;
  f.enter = still => { L.set(HOME); f.q.fill(0); for (let j = 3; j < N * 4; j += 4) f.q[j] = 1; queue = []; move = null; clock = -1.15; solved = still; idle = 0; if (!still) { MESS.forEach(quarter); queue = MESS.slice().reverse().map(([a, l, h, d]) => [a, l, h, -d]); } lay(); };
  f.enter(true);
  f.tick = ({ dt, still, Q, H, turn, shock, shake, flash, spark }) => {
    if (still) return; clock += dt; if (clock < 0) return;
    if (!move) { if (queue.length) { move = queue.shift(); clock = 0; } else if (!solved) { solved = true; clock = -2.2; H.fill(1.25); shock(0, 9, 0, 1); shake(.8); flash(.35); spark(0, 10, 0, 260, 46); return; } else { const b = BANDS[idle % 4]; move = [1, b[0], b[1], idle++ % 2 ? -1 : 1]; clock = 0; } }
    const time = solved ? 1.1 : .44, u = min(1, clock / time), e = u < .5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2, [ax, lo, hi, d] = move, th = d * e * PI / 2, c = cos(th), s = sin(th), q = spin(ax === 0 ? 1 : 0, ax === 1 ? 1 : 0, ax === 2 ? 1 : 0, th);
    if (u < 1) { for (let n = 0, k = 0; n < N; n++, k += 3) if (L[k + ax] > lo && L[k + ax] < hi) { const [a, b, v, w] = swing(L, k, ax, c, s), o = [L[k], L[k + 1], L[k + 2]]; o[a] = v; o[b] = w; f.p[k] = o[0] * G; f.p[k + 1] = (o[1] + 6.5) * G + .5; f.p[k + 2] = o[2] * G; f.q.set(q, n * 4); if (!solved) H[n] = max(H[n], .5); } return; }
    /* a cube turned by 90 degrees looks the same, so its rotation can be forgotten */
    for (let n = 0, k = 0; n < N; n++, k += 3) if (L[k + ax] > lo && L[k + ax] < hi) { f.q.set([0, 0, 0, 1], n * 4); Q.set([0, sin(turn / 2), 0, cos(turn / 2)], n * 4); }
    quarter(move); lay(); move = null; clock = solved ? -1.5 : -.07; if (!solved) shake(.34);
  };
  return f;
}

/* ---------- job portal: a dashboard that comes apart ---------- */
export function dashboard() {
  const f = new Form(56, 34), q = rng(31); f.screen = { name: 'job-dashboard', x: -1, y: 19.2, z: -9, w: 42 };
  for (let x = 0; x < 50; x++) for (let z = 0; z < 27; z++) f.add(x - 25.5, .2, z - 11, (x + z) % 2 ? DARK : SLATE, 1, .4, 1);
  for (let x = 0; x < 44; x++) for (const y of [0, 27.2]) f.add(x - 22.5, 5.6 + y, -9.3, DARK, 1, 1, 1.3);
  for (let y = 0; y < 26; y++) for (const x of [0, 43]) f.add(x - 22.5, 6.65 + y, -9.3, DARK, 1, 1.02, 1.3);
  /* bars that keep counting */
  const bars = [2, 3, 2, 4, 3, 5, 4, 6, 5, 8, 7, 9].map((h, i) => { const ids = []; for (let y = 0; y < 11; y++) for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) ids.push(f.add(-24 + i * 2.6 + a, y + .9, 11 + b, i > 8 ? ACCENT : MAIN)); return { h, now: h, ids }; });
  /* ring split like the demo data: 13 applications in 5 statuses */
  const ring = [], parts = [[5, BLUE], [3, GREEN], [2, ACCENT], [1, RED], [2, MAIN]]; let k = 0;
  for (const [n, c] of parts) for (let j = 0; j < n * 4; j++, k++) for (let r = 0; r < 3; r++) for (let z = 0; z < 2; z++) ring.push([f.add(0, 0, 0, c, .72 + r * .13, 1, 1), k / 52 * TAU, 5.4 + r * 1.02, z]);
  let next = 2;
  f.tick = ({ t, T, still, H }) => {
    if (!still && t > next) { next = t + .38; const b = bars[q() * 12 | 0], w = max(1, min(11, b.h + round(q() * 4 - 2))); if (w > b.now) for (let i = b.now * 4; i < w * 4; i++) H[b.ids[i]] = 1.1; b.now = w; }
    for (const b of bars) b.ids.forEach((i, j) => { const on = (j >> 2) < b.now; f.s.fill(on ? 1 : 0, i * 3, i * 3 + 3); f.p[i * 3 + 1] = on ? (j >> 2) + .9 : b.now + .4; });
    const a0 = still ? 0 : T * .22; for (const [i, a, r, z] of ring) { f.p.set([20 + sin(a + a0) * r, 8.4 + cos(a + a0) * r, 11.5 + z], i * 3); f.q.set(spin(0, 0, 1, -a - a0), i * 4); }
  };
  f.enter = () => { next = 2; bars.forEach(b => { b.now = b.h; }); f.tick({ t: 0, T: 0, still: true }); }; f.enter();
  return f.dust(5, 1).shade(.3);
}

/* ---------- Redis: three boards on three servers, running the real rules ---------- */
export function life() {
  const R = 24, C = 72, top = 13, LIVE = [MAIN, ACCENT, GREEN], f = new Form(78, 26), q = rng(99), rack = [], wire = [];
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) f.add(c - 35.5 + ((c / 24 | 0) - 1) * 4, top, r - 11.5, DARK, .9, .5, .9);
  for (let s = 0; s < 3; s++) for (let y = 0; y < 12; y++) for (let a = 0; a < 28; a++) { const e = a / 7 | 0, t = a % 7, x = [t, 7, 7 - t, 0][e], z = [0, t, 7, 7 - t][e], lamp = y % 4 === 3, i = f.add((s - 1) * 28 + x - 3.5, y + .5, z - 3.5, lamp ? LIVE[s] : SLATE); if (lamp) rack.push(i); }
  /* two cables: what one server tells the next */
  for (let s = 0; s < 2; s++) for (let i = 0; i < 4; i++) wire.push(f.add(-21.5 + s * 28 + i * 5, 0, 0, SKY, .8));
  f.tags = [0, 1, 2].map(s => ({ at: [(s - 1) * 28, 23, -6], en: 'Shard ' + s, fr: 'Shard ' + s }));
  let grid = new Uint8Array(R * C), tick = 0, age = 0;
  const seed = () => { for (let i = 0; i < grid.length; i++) grid[i] = q() < .27 ? 1 : 0; age = 0; };
  const paint = H => { for (let i = 0; i < grid.length; i++) { const on = grid[i], was = f.c[i] !== DARK; f.p[i * 3 + 1] = top + (on ? 1.5 : 0); f.s[i * 3 + 1] = on ? 1.7 : .5; f.c[i] = on ? LIVE[(i % C) / 24 | 0] : DARK; f.g[i] = on ? .42 : 0; if (H && on && !was) H[i] = 1; } };
  const next = H => { const n = new Uint8Array(R * C); let sum = 0; for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) { const u = (y + R - 1) % R * C, d = (y + 1) % R * C, m = y * C, a = (x + C - 1) % C, b = (x + 1) % C, k = grid[u + a] + grid[u + x] + grid[u + b] + grid[m + a] + grid[m + b] + grid[d + a] + grid[d + x] + grid[d + b]; sum += n[m + x] = k === 3 || (k === 2 && grid[m + x]) ? 1 : 0; } grid = n; if (sum < 60 || ++age > 260) seed(); paint(H); };
  seed(); for (let i = 0; i < 6; i++) next(); paint();
  f.tick = ({ dt, T, still, H }) => { if (still) return; if ((tick += dt) > .15) { tick = 0; next(H); H[rack[q() * rack.length | 0]] = 1.3; H[rack[q() * rack.length | 0]] = 1.3; } wire.forEach((i, j) => { const s = j / 4 | 0, u = ((j % 4) / 4 + T * .55 * (s ? -1 : 1) % 1 + 1) % 1; f.p.set([-23.5 + s * 28 + u * 19, 5 + sin(u * PI) * 3.4, 0], i * 3); f.g[i] = .9; }); };
  return f.dust(9, .8);
}

/* ---------- job offers pipeline: extract, transform, load, ask ---------- */
export function etl() {
  const f = new Form(122, 30), q = rng(77), LONG = 126, GATE = [-28, 0, 28], NC = 84, CELLS = 20, SPEED = 6.4, STAR = [50, 14.5, 0], n = new Float32Array(NC * 8).map(() => q() * 2 - 1);
  const HEAD = [BLUE, GREEN, ACCENT], raw = [SLATE, DARK, SKY, SLATE, RED, DARK], cell = [], reject = j => j % 9 === 4;
  for (let j = 0; j < NC; j++) for (let b = 0; b < CELLS; b++) { cell.push({ raw: raw[q() * 6 | 0], bad: b > 3 && q() < .2, slot: 0 }); f.add(0, 13, 0, MAIN); }
  /* the star: one table of facts, five dimensions around it, thin links between them */
  const star = [], solid = (cx, cy, r, c) => { for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) for (let z = -r; z <= r; z++) if (max(abs(x), abs(y), abs(z)) === r) star.push([f.add(0, 0, 0, max(abs(x), abs(y)) === r && (abs(x) === r && abs(y) === r || abs(z) === r && (abs(x) === r || abs(y) === r)) ? MAIN : c), cx + x, cy + y, z]); };
  solid(0, 0, 3, ACCENT); const facts = star.length;
  for (let d = 0; d < 5; d++) { const a = PI / 2 + d / 5 * TAU; solid(cos(a) * 13.5, sin(a) * 12.4, 2, [BLUE, GREEN, SKY, BLUE, GREEN][d]); }
  const body = star.length, link = [];
  for (let d = 0; d < 5; d++) { const a = PI / 2 + d / 5 * TAU; for (let k = 0; k < 6; k++) { const r = 4.9 + k * .95; star.push([f.add(0, 0, 0, MAIN, .46), cos(a) * r, sin(a) * r * .92, 0]); link.push(star.length - 1); } }
  cell.forEach(c => { c.slot = q() < .45 ? q() * facts | 0 : facts + (q() * (body - facts) | 0); });
  /* three gates, lit from the inside */
  GATE.forEach((gx, g) => { const c = [BLUE, ACCENT, GREEN][g]; for (let a = -6; a <= 6; a++) for (const y of [2, 24]) f.add(gx, y + .5, a * 1.02, a % 3 ? DARK : MAIN, 1.7, 1, 1); for (let y = 3; y < 24; y++) for (const z of [-6.12, 6.12]) { const i = f.add(gx, y + .5, z, y % 5 === 1 ? c : DARK, 1.7, 1, 1); if (y % 5 === 1) f.g[i] = .9; } });
  /* what did not make it */
  for (let i = 0; i < 46; i++) { const a = q() * TAU, r = 7 * sqrt(q()); f.add(7 + cos(a) * r, .5 + max(0, 2.6 - r * .5) * q(), 2 + sin(a) * r, i % 3 ? SLATE : RED, 1, 1, 1, q() * 6, i % 4 ? 0 : 1.57); }
  f.veils = GATE.map((x, i) => ({ x, y: 13.5, w: 11.4, h: 21, c: [BLUE, ACCENT, GREEN][i] }));
  f.tags = [{ at: [-28, 27.5, 0], en: 'Extract', fr: 'Extraire' }, { at: [0, 27.5, 0], en: 'Transform', fr: 'Transformer' }, { at: [28, 27.5, 0], en: 'Load', fr: 'Charger' }, { at: [50, 33.5, 0], en: 'Star schema', fr: 'Schéma en étoile' }];
  const zone = new Uint8Array(NC);
  f.tick = ({ T, still, H, P, V, spark, shock }) => {
    const t = still ? 11 : T, phi = still ? .5 : sin(t * .33) * .62 + .25, cp = cos(phi), sp = sin(phi);
    star.forEach(([i, x, y, z], k) => { f.p.set([STAR[0] + x * cp + z * sp, STAR[1] + y, -x * sp + z * cp], i * 3); f.q.set([0, sin(phi / 2), 0, cos(phi / 2)], i * 4); if (k >= body) f.g[i] = .25 + .75 * max(0, sin(t * 4 - (k - body) % 6 * .9)) ** 4; });
    for (let j = 0; j < NC; j++) {
      const s = ((j / 6 | 0) * 9 + t * SPEED + LONG * 9) % LONG, x = s - 63, m = j * 8, lane = 13.5 + (j % 3 - 1) * 6.5, deep = j % 6 > 2 ? 3 : -3, out = reject(j);
      const mess = ease((GATE[0] - 1 - x) / 24), now = x < GATE[0] ? 0 : x < GATE[1] ? 1 : x < GATE[2] ? 2 : 3, fresh = min(1, s / 5), gone = now === 3 ? (x - GATE[2]) / 30 : 0;
      if (now !== zone[j]) { zone[j] = now; if (H && !still) { for (let b = 0; b < CELLS; b++) H[j * CELLS + b] = [0, .85, 1, .55][now]; if (now) spark?.(GATE[now - 1], lane, deep, out && now === 2 ? 16 : 5, 16); } if (!now && P) for (let b = 0; b < CELLS; b++) { const k = (j * CELLS + b) * 3; P[k] = x; P[k + 1] = lane; P[k + 2] = deep; V[k] = V[k + 1] = V[k + 2] = 0; } }
      let cx = x + n[m + 2] * 5 * mess, cy = max(3.4, lane + (n[m] * 13 + sin(t * 1.1 + j) * 1.4) * mess), cz = deep + (n[m + 1] * 13 + cos(t * .9 + j * 2) * 1.4) * mess, qc = mess > .001 ? spin(...unit(n[m + 3], n[m + 4], n[m + 5]), mess * (2.4 + t * n[m + 6] * .7)) : [0, 0, 0, 1], size = fresh;
      if (out && now >= 2) { const d = x - GATE[1]; cy = lane - d * d * .16; cx = x - d * .35; cz = deep + d * .5; qc = spin(...unit(1, n[m + 3], 1), d * .32); size = cy < 1.5 ? max(0, 1 - (1.5 - cy) * .4) : 1; cy = max(cy, 1.2); }
      for (let b = 0; b < CELLS; b++) {
        const i = j * CELLS + b, k = i * 3, c = cell[i], lx = (b % 4 - 1.5) * 1.02, ly = (2 - (b >> 2)) * 1.02, v = rotate(qc, lx, ly, 0); let X = cx + v[0], Y = cy + v[1], Z = cz + v[2], sz = size;
        if (gone > 0 && !out) { const e = ease(min(1, max(0, gone * 1.55 - b / CELLS * .5))), [si, x0, y0, z0] = star[c.slot], tx = STAR[0] + x0 * cp + z0 * sp, ty = STAR[1] + y0, tz = -x0 * sp + z0 * cp, hump = sin(e * PI) * (3 + n[m + 7] * 5); X += (tx - X) * e; Y += (ty - Y) * e + hump; Z += (tz - Z) * e + hump * .6; if (e >= 1) { if (f.s[k] > 0 && H) H[si] = 1.2; sz = 0; } else sz = 1 - e * .35; }
        else if (gone > .8) sz = 0;
        f.p[k] = X; f.p[k + 1] = Y; f.p[k + 2] = Z; f.s[k] = f.s[k + 1] = sz; f.s[k + 2] = sz * (mess > .5 ? 1 : .8); f.q.set(qc, i * 4);
        f.c[i] = now === 0 ? c.raw : now === 1 ? b < 4 ? SLATE : c.bad ? RED : MAIN : out ? b < 4 ? RED : SLATE : b < 4 ? HEAD[j % 3] : MAIN; f.g[i] = now === 1 && c.bad ? .55 : now > 1 && b < 4 && !out ? .35 : 0;
      }
    }
  };
  f.tick({ T: 11, still: true }); return f.dust(6, .8);
}
const unit = (x, y, z) => { const l = hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
function rotate(q, x, y, z) { const [a, b, c, w] = q, u = 2 * (b * z - c * y), v = 2 * (c * x - a * z), t = 2 * (a * y - b * x); return [x + w * u + b * t - c * v, y + w * v + c * u - a * t, z + w * t + a * v - b * u]; }

/* ---------- the climb: five steps, one block that never stops ---------- */
export function stairs() {
  const f = new Form(54, 33), col = [SLATE, DARK, BLUE, GREEN, ACCENT], tread = [[], [], [], [], []];
  for (let s = 0; s < 5; s++) for (let y = 0; y < (s + 1) * 3; y++) for (let x = 0; x < 9; x++) for (let z = 0; z < 6; z++) { const topmost = y === s * 3 + 2, i = f.add((s - 2) * 10 + x - 4, y + .5, z - 2.5, topmost ? MAIN : col[s]); if (topmost) tread[s].push(i); }
  for (let y = 0; y < 14; y++) f.add(23, 15.5 + y, -2, MAIN, .6, 1, .6);
  const flag = []; for (let x = 0; x < 10; x++) for (let y = 0; y < 6; y++) flag.push([f.add(24 + x, 23.5 + y, -2, (x >> 1) + (y >> 1) & 1 ? ACCENT : RED, 1, 1, .5), x, y]);
  const hero = []; for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) { const i = f.add(0, 0, 0, GOLD); f.g[i] = .3; hero.push([i, x, y, z]); }
  const spot = s => [(s - 2) * 10, (s + 1) * 3 + 1.6, .6]; let at = 0, goal = 0, u = 1, from = 0, roll = 0, up = 0;
  f.enter = () => { at = from = goal = 0; u = 1; roll = 0; up = 0; };
  f.tick = ({ T, t, dt, q, still, H, shock, shake, spark }) => {
    const want = still ? 4 : min(4, max(0, floor((q - .16) * 7.4)));
    if (still) { at = 4; u = 1; up = 1; } else if (u >= 1 && t > 1.7 && want !== at) { from = at; goal = at + (want > at ? 1 : -1); u = 0; }
    if (u < 1) { u = min(1, u + dt / .46); if (u === 1) { at = goal; roll += goal > from ? 1 : -1; for (const i of tread[at]) H[i] = 1.2; const [x, y, z] = spot(at); shake(.3); spark(x, y - 1.4, z, 26, 17); if (at === 4) shock(x, y, z, .5); } }
    const a = spot(u < 1 ? from : at), b = spot(u < 1 ? goal : at), e = ease(u), hop = sin(u * PI) * (u < 1 ? 7 : 0), dir = goal > from ? 1 : -1, th = -(roll + (u < 1 ? e * dir : 0)) * PI / 2, wide = u < 1 ? 1 : 1 + .14 * Math.exp(-((t * 6) % 9)) * 0, c = cos(th), s = sin(th), q0 = spin(0, 0, 1, th);
    for (const [i, x, y, z] of hero) { f.p.set([a[0] + (b[0] - a[0]) * e + (x * c - y * s) * wide, a[1] + (b[1] - a[1]) * e + hop + x * s + y * c, .6 + z * wide], i * 3); f.q.set(q0, i * 4); }
    up += ((at === 4 ? 1 : 0) - up) * (still ? 1 : 1 - Math.exp(-3 * dt)); for (const [i, x, y] of flag) { f.p[i * 3 + 1] = 16.5 + y + up * 7; f.p[i * 3 + 2] = -2 + (still ? sin(-x * .7) : sin(T * 4.2 - x * .7)) * x * .17; }
  };
  f.tick({ T: 0, t: 0, dt: 0, q: 0, H: new Float32Array(N), shake() {}, spark() {}, shock() {} }); f.quick = hero.map(h => h[0]);
  return f.dust(12, .9).shade(.36);
}

/* ---------- services: one shape for each thing I can build ---------- */
export function bars() {
  const f = new Form(42, 30), H0 = [5, 9, 7, 13, 18]; for (let x = 0; x < 42; x++) for (let z = 0; z < 11; z++) f.add(x - 20.5, .2, z - 5, (x + z) % 2 ? DARK : SLATE, 1, .4, 1);
  H0.forEach((h, b) => { for (let y = 0; y < h; y++) for (let x = 0; x < 5; x++) for (let z = 0; z < 5; z++) if (x % 4 === 0 || z % 4 === 0 || y === h - 1) f.add(-18 + b * 8 + x, y + .9, z - 2, b === 4 ? ACCENT : y === h - 1 ? GREEN : MAIN); });
  /* the line that everybody asks for */
  const line = [], way = [[-16, 9], [-8, 14], [0, 12], [8, 19], [17, 27]]; for (let s = 0; s < 4; s++) for (let k = 0; k < 11; k++) { const u = k / 11, a = way[s], b = way[s + 1], an = Math.atan2(b[1] - a[1], b[0] - a[0]); for (let z = 0; z < 2; z++) line.push(f.add(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, 4.4 + z, RED, 1, .9, 1, 0, 0, an)); }
  for (let k = 0; k < 6; k++) for (let z = 0; z < 2; z++) { f.add(17 - k * .95, 27.4, 4.4 + z, RED, 1); f.add(17.4, 27 - k * .95, 4.4 + z, RED, 1); }
  f.tick = ({ T, still, H }) => { if (!still) line.forEach((i, j) => { if (abs((T * 26) % 130 - (j >> 1)) < 1.4) H[i] = 1.3; }); };
  return f.dust(41, 1).shade(.34);
}
export function base() {
  const f = new Form(30, 25), K = 66, ring = [], led = []; for (let d = 0; d < 3; d++) { const y0 = d * 7.6; for (let k = 0; k < K; k++) for (let y = 0; y < 5; y++) { const i = f.add(0, 0, 0, y === 2 ? k % 11 < 2 ? ACCENT : DARK : [BLUE, SKY, MAIN][d], 1.04, 1, 1); if (y === 2 && k % 11 < 2) { f.g[i] = .8; led.push(i); } ring.push([i, k / K * TAU, 11, y0 + y + .5, d]); }
    for (let r = 0; r < 11; r++) { const n = max(1, round(r * TAU / 1.04)); for (let k = 0; k < n; k++) ring.push([f.add(0, 0, 0, r % 3 === 1 ? DARK : [BLUE, SKY, MAIN][d], 1.02, 1, 1), k / n * TAU, r, y0 + 4.5, d]); } }
  f.tick = ({ T, still, H }) => { for (const [i, a, r, y, d] of ring) { const b = a + (still ? 0 : T * .45 * (d % 2 ? -1 : 1)); f.p.set([sin(b) * r, y + (still ? 0 : sin(T * 1.6 + d) * .3), cos(b) * r], i * 3); f.q.set([0, sin(b / 2), 0, cos(b / 2)], i * 4); } if (!still) H[led[floor(T * 9) % led.length]] = 1.4; };
  f.tick({ T: 0, still: true }); return f.dust(42, 1).shade(.3);
}
export function site() {
  const f = new Form(46, 32), box = (x0, y0, w, h, c, z, g = 0) => { const ids = []; for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) { const i = f.add(x0 + x - 21.5, 31 - y0 - y, z, c); if (i >= 0) { f.g[i] = g; ids.push(i); } } return ids; };
  box(0, 0, 44, 3, DARK, 0); box(0, 3, 44, 27, SLATE, 0); [RED, ACCENT, GREEN].forEach((c, i) => box(1 + i * 2, 1, 1, 1, c, 1, .7)); box(9, 1, 26, 1, SKY, 1);
  box(3, 6, 17, 3, MAIN, 1.2); box(3, 10, 12, 1, SKY, 1); box(3, 12, 14, 1, SKY, 1); const button = box(3, 15, 9, 3, ACCENT, 1.2, .3); box(24, 6, 17, 12, BLUE, 1.2);
  const cards = [0, 1, 2].map(i => box(3 + i * 13, 21, 12, 7, [GREEN, MAIN, RED][i], 1.2)); const sun = box(36, 8, 3, 3, ACCENT, 2.2, .5);
  /* a pointer that clicks */
  const arrow = ['X......', 'XX.....', 'XXX....', 'XXXX...', 'XXXXX..', 'XXXXXX.', 'XXXX...', 'X.XX...', '...XX..'], hand = []; arrow.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === 'X') for (let z = 0; z < 2; z++) hand.push([f.add(0, 0, 0, MAIN, 1), x, -y, z]); }));
  const way = [[-12, 14.5], [-9, 5.5], [4, 5.5], [16, 5.5], [12, 19]]; let last = -1;
  f.tick = ({ T, still, H, shock, shake }) => { const u = still ? 0 : (T * .62) % 5, s = floor(u), k = ease(min(1, (u - s) * 1.7)), a = way[s], b = way[(s + 1) % 5], press = still ? 0 : max(0, 1 - abs(u - s - .74) * 9); for (const [i, x, y, z] of hand) f.p.set([a[0] + (b[0] - a[0]) * k + x, a[1] + (b[1] - a[1]) * k + y, 7 + z - press * 3.4], i * 3);
    if (!still && u - s > .74 && last !== s) { last = s; const hit = [cards[0], cards[1], cards[2], sun, button][s]; for (const i of hit) H[i] = 1.4; } };
  f.tick({ T: 0, still: true }); f.quick = hand.map(h => h[0]); return f.dust(43, 1).shade(.3);
}
export function spark() {
  const f = new Form(40, 38), star = (cx, cy, cz, a, b, inner, c0, c1) => { for (let x = -a; x <= a; x++) for (let y = -a; y <= a; y++) for (let z = -b; z <= b; z++) { const v = (abs(x) / (a + .4)) ** .62 + (abs(y) / (a + .4)) ** .62 + (abs(z) / (b + .4)) ** .8; if (v > 1 || v < inner) continue; const i = f.add(cx + x, cy + y, cz + z, hypot(x, y) < a * .3 ? c0 : c1); if (i >= 0) f.g[i] = max(0, 1 - hypot(x, y) / a * 2.4) * .7; } };
  star(-2, 19, 0, 18, 8, .42, MAIN, VELVET); star(17, 34, 3, 8, 3, 0, MAIN, ACCENT); star(-18, 7, 4, 7, 3, 0, MAIN, BLUE); const base = f.p.slice(0, f.n * 3), n = f.n;
  f.tick = ({ T, still }) => { const t = still ? .6 : T, a = sin(t * .55) * .75, c = cos(a), s = sin(a), y = sin(t * 1.3) * .8; for (let i = 0; i < n; i++) { const k = i * 3, x = base[k], z = base[k + 2]; f.p[k] = x * c + z * s; f.p[k + 1] = base[k + 1] + y; f.p[k + 2] = -x * s + z * c; f.q.set([0, sin(a / 2), 0, cos(a / 2)], i * 4); } };
  f.tick({ T: 0, still: true }); return f.dust(44, 1, [VELVET, SKY, ACCENT]).shade(.26);
}

/* ---------- the end: the crown goes to the client ---------- */
export function crown(lines) {
  const t = setType(lines, N - 1420, 15), f = new Form(max(t.w, 34), t.h + 13); pour(f, t, MAIN, ACCENT); placeCrown(f, lines.length > 1 || t.w > 60 ? 0 : -1, t.h + .3, 0, t.w > 60 ? 1 : .92, .13);
  f.used = f.n; f.shade(.3); const q = rng(15), fall = []; while (f.n < N) { const k = .3 + q() * .45; fall.push([f.add(0, 0, 0, [GOLD, ACCENT, RED, GREEN, BLUE, MAIN][q() * 6 | 0], k, k, k * .35), (q() - .5) * f.w * 2.1, q() * f.h * 2, (q() - .62) * 46, q() * TAU, .7 + q()]); }
  f.tick = ({ T, still }) => { const top = f.h * 1.9, t2 = still ? 4 : T; for (const [i, x, y, z, a, v] of fall) { const h = ((y - t2 * 5.5 * v) % top + top) % top; f.p.set([x + sin(t2 * v + a) * 2.4, h + .3, z], i * 3); f.q.set(spin(...unit(sin(a), 1, cos(a)), t2 * 2.6 * v + a), i * 4); } };
  f.loop = fall.map(e => e[0]); f.tick({ T: 0, still: true }); return f;
}
