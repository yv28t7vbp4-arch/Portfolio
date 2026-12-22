/* Hamza Aboumlik, portfolio. Plain JavaScript, no dependencies. */
{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fr = () => root.dataset.l === 'fr';
const say = (en, f) => fr() ? f : en;
const onLang = [];

/* ---------- language switch ---------- */
function setLang(l) {
  root.dataset.l = l; root.lang = l;
  try { localStorage.setItem('lang', l); } catch {}
  $$('img[data-fr]').forEach(i => { i.dataset.en ??= i.alt; i.alt = i.dataset[l]; });
  $$('.lang').forEach(b => { b.textContent = l === 'fr' ? 'English' : 'Français'; b.lang = ''; });
  $$('option[data-fr]').forEach(o => { o.dataset.en ??= o.textContent; o.textContent = o.dataset[l]; });
  onLang.forEach(f => f());
}
$$('.lang').forEach(b => b.addEventListener('click', () => { const go = () => setLang(fr() ? 'en' : 'fr'); if (document.startViewTransition && !still) document.startViewTransition(go); else go(); }));

/* ---------- motion helpers ---------- */
if (!still) root.classList.add('anim');
/* remember where a link was clicked: the next page opens from that point (see the script in <head>) */
document.addEventListener('click', e => { const a = e.target.closest('a[href]'); if (a) try { sessionStorage.setItem('from', JSON.stringify([e.clientX || innerWidth / 2, e.clientY || innerHeight / 2])); } catch {} }, true);
const seen = new IntersectionObserver(l => l.forEach(e => { if (e.isIntersecting) { e.target.classList.add('seen'); seen.unobserve(e.target); } }), { threshold: .35 });
$$('.flow').forEach(f => { [...f.children].forEach((li, i) => li.style.setProperty('--i', i - 1)); if (f.firstElementChild) f.firstElementChild.style.animation = 'none'; seen.observe(f); });
/* numbers glide to their new value */
function glide(el, to, fmt) { const from = el.v ?? to, t0 = performance.now(); el.v = to; cancelAnimationFrame(el.raf); if (still || from === to) { el.textContent = fmt(to); return; } const f = t => { const k = Math.min(1, (t - t0) / 420), q = 1 - (1 - k) ** 3; el.textContent = fmt(from + (to - from) * q); if (k < 1) el.raf = requestAnimationFrame(f); }; el.raf = requestAnimationFrame(f); }

/* ---------- Game of Life, on a grid that wraps around ---------- */
function step(g, R, C) {
  const n = new Uint8Array(R * C);
  for (let r = 0; r < R; r++) {
    const u = (r ? r - 1 : R - 1) * C, m = r * C, d = (r < R - 1 ? r + 1 : 0) * C;
    for (let c = 0; c < C; c++) {
      const a = c ? c - 1 : C - 1, b = c < C - 1 ? c + 1 : 0;
      const k = g[u + a] + g[u + c] + g[u + b] + g[m + a] + g[m + b] + g[d + a] + g[d + c] + g[d + b];
      n[m + c] = k === 3 || (k === 2 && g[m + c]) ? 1 : 0;
    }
  }
  return n;
}

/* A living cell is an eight-point zellige star. Small cells fall back to squares. */
function sprite(color, s) {
  const c = document.createElement('canvas'), p = Math.max(1, Math.round(s)); c.width = c.height = p;
  const x = c.getContext('2d'); x.fillStyle = color;
  if (s < 9) { const g = s < 4 ? 0 : 1; x.fillRect(g / 2, g / 2, p - g, p - g); return c; }
  const o = p * .57, i = o * .72; x.beginPath();
  for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, r = k % 2 ? i : o; x.lineTo(p / 2 + r * Math.cos(a), p / 2 + r * Math.sin(a)); }
  x.fill(); return c;
}

/* ---------- hero: chaos played backwards until it spells the name ---------- */
const GLYPH = { H: '10001100011000111111100011000110001', A: '01110100011000111111100011000110001', M: '10001110111010110101100011000110001', Z: '11111000010001000100010001000011111', B: '11110100011000111110100011000111110', O: '01110100011000110001100011000101110', U: '10001100011000110001100011000101110', L: '10000100001000010000100001000011111', I: '11111001000010000100001000010011111', K: '10001100101010011000101001001010001' };
const sky = $('.sky');
if (sky) {
  const x = sky.getContext('2d'), DEPTH = 64, COLORS = ['#ffffff', '#ffc02e', '#74e3c4'];
  let R, C, cell, ox, dpr, g, past = [], timer = 0, mode = 'rest', art = [], dot, cut = [0, 0], mouse = null, queued = false;
  const btn = $('#run');
  const label = () => { btn.textContent = mode === 'run' ? say('Pause', 'Pause') : say('Let it run', 'Lancer'); };
  function name(oneLine) {
    const lines = oneLine ? ['HAMZA ABOUMLIK'] : ['HAMZA', 'ABOUMLIK'], left = Math.floor(ox / cell);
    const h = lines.length * 7 + (lines.length - 1) * 3, top = Math.round((R - h) / 2), a = new Uint8Array(R * C);
    lines.forEach((t, li) => [...t].forEach((ch, i) => { const p = GLYPH[ch]; if (p) for (let k = 0; k < 35; k++) if (p[k] === '1') { const cc = left + i * 6 + k % 5, rr = top + li * 10 + (k / 5 | 0); if (cc < C) a[rr * C + cc] = 1; } }));
    return a;
  }
  function draw() {
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, sky.width, sky.height);
    const s = cell * dpr, o = (ox % cell) * dpr;
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      const px = o + c * s, py = r * s;
      const alive = g[r * C + c], pic = alive ? art[c < cut[0] ? 0 : c < cut[1] ? 1 : 2] : dot, near = mouse ? Math.max(0, 1 - Math.hypot(c + .5 - mouse[0], r + .5 - mouse[1]) / 6) : 0;
      if (near) { const z = alive ? 1 + near * .28 : 1 + near * 2.6; x.save(); x.translate(px + s / 2, py + s / 2); x.rotate(near * Math.PI / 4); x.scale(z, z); x.drawImage(pic, -pic.width / 2, -pic.height / 2); x.restore(); }
      else x.drawImage(pic, px + s / 2 - pic.width / 2, py + s / 2 - pic.height / 2);
    }
  }
  function setup() {
    const w = sky.clientWidth; if (!w) return;
    const gut = parseFloat(getComputedStyle($('.hero .in')).paddingLeft), content = Math.min(1240, w - 2 * gut), one = w >= 1000;
    dpr = Math.min(2, devicePixelRatio || 1); cell = content / (one ? 83 : 47); ox = (w - content) / 2;
    C = Math.floor((w - ox % cell) / cell); R = one ? 23 : 31;
    cut = (one ? [32, 59] : [17, 35]).map(n => Math.floor(ox / cell) + n);
    sky.width = Math.round(w * dpr); sky.height = Math.round(R * cell * dpr); sky.style.height = R * cell + 'px';
    art = COLORS.map(c => sprite(c, cell * dpr)); dot = sprite('#3556e0', Math.max(2, cell * dpr * .16));
    clearTimeout(timer); past = [name(one)];
    for (let i = 0; i < DEPTH; i++) past.push(step(past[i], R, C));
    g = past[0]; mode = 'rest'; label(); draw();
  }
  function rewind(ms = 52) {
    mode = 'back'; label();
    const t = () => { if (past.length > 1) past.pop(); g = past[past.length - 1]; draw(); if (past.length > 1) timer = setTimeout(t, ms + (past.length < 14 ? (14 - past.length) * 9 : 0)); else { mode = 'rest'; label(); } };
    clearTimeout(timer); t();
  }
  function run() {
    mode = 'run'; label();
    const t = () => { g = step(g, R, C); past.push(g); if (past.length > 500) past.splice(1, 1); draw(); timer = setTimeout(t, 95); };
    clearTimeout(timer); t();
  }
  btn.addEventListener('click', () => { if (mode === 'run') { clearTimeout(timer); mode = 'rest'; label(); } else run(); });
  $('#name').addEventListener('click', () => { if (past.length < 2 || still) setup(); else { if (past.length > 90) { past = [past[0], ...past.slice(-60)]; } rewind(); } });
  const soon = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; draw(); }); } };
  if (!still) { sky.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const b = sky.getBoundingClientRect(); mouse = [(e.clientX - b.left - ox % cell) / cell, (e.clientY - b.top) / cell]; soon(); }); sky.addEventListener('pointerleave', () => { mouse = null; soon(); }); }
  let paint = null;
  const at = e => { const b = sky.getBoundingClientRect(), c = Math.floor((e.clientX - b.left - ox % cell) / cell), r = Math.floor((e.clientY - b.top) / cell); return r >= 0 && r < R && c >= 0 && c < C ? r * C + c : -1; };
  const put = i => { if (i < 0) return; g = g.slice(); g[i] = paint; past.push(g); draw(); };
  sky.addEventListener('pointerdown', e => { if (mode === 'back') return; const i = at(e); if (i < 0) return; paint = g[i] ? 0 : 1; put(i); });
  sky.addEventListener('pointermove', e => { if (paint !== null && e.buttons) { const i = at(e); if (i >= 0 && g[i] !== paint) put(i); } });
  for (const v of ['pointerup', 'pointercancel']) addEventListener(v, () => { paint = null; });
  let seen = 0, first = true;
  const ro = new ResizeObserver(() => { const w = sky.clientWidth; if (!w || w === seen) return; seen = w; setup(); if (first && !still) { first = false; g = past[past.length - 1]; draw(); mode = 'back'; timer = setTimeout(rewind, 500); } });
  ro.observe(sky); onLang.push(label);
}

/* ---------- case study: three shards, one grid ---------- */
const lab = $('#lab');
if (lab) {
  const R = 100, C = 300, x = lab.getContext('2d'), COL = ['#ffffff', '#ffc02e', '#74e3c4'];
  const pat = {
    glider: ['.O.', '..O', 'OOO'],
    ship: ['.O..O', 'O....', 'O...O', 'OOOO.'],
    pulsar: ['..OOO...OOO..', '.............', 'O....O.O....O', 'O....O.O....O', 'O....O.O....O', '..OOO...OOO..', '.............', '..OOO...OOO..', 'O....O.O....O', 'O....O.O....O', 'O....O.O....O', '.............', '..OOO...OOO..'],
    gun: ['........................O...........', '......................O.O...........', '............OO......OO............OO', '...........O...O....OO............OO', 'OO........O.....O...OO..............', 'OO........O...O.OO....O.O...........', '..........O.....O.......O...........', '...........O...O....................', '............OO......................'],
    rpent: ['.OO', 'OO.', '.O.'], acorn: ['.O.....', '...O...', 'OO..OOO']
  };
  let g, gen, s, dpr, on = false, last = 0, visible = false, hold = 0;
  const add = (n, r, c) => pat[n].forEach((l, i) => [...l].forEach((ch, j) => { if (ch === 'O') g[((r + i) % R) * C + (c + j) % C] = 1; }));
  function seed() { g = new Uint8Array(R * C); gen = 0; add('gun', 8, 14); add('rpent', 48, 150); add('acorn', 62, 236); add('pulsar', 70, 40); add('ship', 20, 120); for (let i = 0; i < 160; i++) g = step(g, R, C); gen = 160; }
  const num = n => n.toLocaleString(fr() ? 'fr-FR' : 'en-US');
  function draw() {
    const k = s * dpr; x.fillStyle = '#0b1444'; x.fillRect(0, 0, lab.width, lab.height);
    x.fillStyle = '#141f5c'; x.fillRect(100 * k, 0, 100 * k, lab.height);
    const live = [0, 0, 0], gap = k > 5 ? 1 : 0;
    for (let q = 0; q < 3; q++) { x.fillStyle = COL[q]; for (let r = 0; r < R; r++) for (let c = q * 100; c < q * 100 + 100; c++) if (g[r * C + c]) { live[q]++; x.fillRect(Math.round(c * k), Math.round(r * k), Math.ceil(k) - gap, Math.ceil(k) - gap); } }
    live.forEach((n, i) => { $('#live' + i).textContent = num(n); }); $('#gen').textContent = num(gen);
  }
  function size() { const w = Math.max(900, lab.parentElement.clientWidth); if (!lab.parentElement.clientWidth) return; s = w / C; dpr = Math.min(2, devicePixelRatio || 1); lab.width = Math.round(w * dpr); lab.height = Math.round(R * s * dpr); lab.style.width = w + 'px'; lab.style.height = R * s + 'px'; draw(); }
  const lbl = () => { $('#go').textContent = on ? 'Pause' : say('Play', 'Lancer'); };
  const speed = $('#speed');
  function loop(t) { if (on && visible && !hold && t - last > 1000 / speed.value) { last = t; g = step(g, R, C); gen++; draw(); } requestAnimationFrame(loop); }
  $('#go').onclick = () => { on = !on; lbl(); };
  $('#one').onclick = () => { on = false; lbl(); g = step(g, R, C); gen++; draw(); };
  $('#clear').onclick = () => { g = new Uint8Array(R * C); gen = 0; draw(); };
  $('#add').onclick = () => { const n = $('#pat').value; add(n, 6 + Math.random() * 80 | 0, 4 + Math.random() * 250 | 0); draw(); };
  /* Same address function as redis_manager.py: _cell_addr(row, col) */
  function addr(row, col) {
    const shard = Math.floor(col / 100), local = col % 100, bit = row * 100 + local, byte = bit >> 3, off = bit % 8;
    const b = [...Array(8)].map((_, i) => { const n = byte * 8 + i; return g[Math.floor(n / 100) * C + shard * 100 + n % 100]; });
    $('#where').textContent = say(`Row ${row}, column ${col} is bit ${off} of byte ${num(byte)} in key grid:${shard}, on the Redis server at port ${6379 + shard}.`, `La ligne ${row}, colonne ${col} est le bit ${off} de l’octet ${num(byte)} de la clé grid:${shard}, sur le serveur Redis du port ${6379 + shard}.`);
    $('.bits').innerHTML = b.map((v, i) => `<i class="${i === off ? 'on' : ''}">${v}</i>`).join('');
  }
  let spot = [42, 137];
  const at = e => { const b = lab.getBoundingClientRect(); return [Math.min(99, Math.max(0, Math.floor((e.clientY - b.top) / s))), Math.min(299, Math.max(0, Math.floor((e.clientX - b.left) / s)))]; };
  lab.addEventListener('pointermove', e => { spot = at(e); if (e.buttons && e.pointerType === 'mouse') { g[spot[0] * C + spot[1]] = 1; draw(); } addr(...spot); });
  lab.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { hold = 1; const i = at(e); g[i[0] * C + i[1]] ^= 1; draw(); } });
  lab.addEventListener('click', e => { if (e.pointerType !== 'mouse') { spot = at(e); for (const [a, b] of [[0, 0], [0, 1], [1, 0], [1, 1], [0, 2]]) g[((spot[0] + a) % R) * C + (spot[1] + b) % C] = 1; draw(); addr(...spot); } });
  addEventListener('pointerup', () => { hold = 0; });
  seed();
  const io = new IntersectionObserver(e => { const v = e[0].isIntersecting; if (v && !visible && !still && !lab.dataset.met) { lab.dataset.met = 1; on = true; lbl(); } visible = v; }); io.observe(lab);
  const ro = new ResizeObserver(size); ro.observe(lab.parentElement);
  onLang.push(() => { lbl(); draw(); addr(...spot); }); requestAnimationFrame(loop);
}

/* ---------- case study: skill matching, same formula as the MongoDB pipeline ---------- */
const chips = $('#skills');
if (chips) {
  const jobs = [['Développeur Node.js / React', 'Atlas Tech', ['Node.js', 'React', 'MongoDB', 'Express']], ['Développeur React confirmé', 'Atlas Tech', ['React', 'TypeScript', 'CSS', 'Jest']], ['Data Engineer MongoDB', 'DataNomad', ['MongoDB', 'Python', 'Spark', 'SQL']], ['Data Analyst énergie', 'Oasis Energy', ['Python', 'SQL', 'Power BI']], ['Ingénieur DevOps', 'Medina Cloud', ['Docker', 'Kubernetes', 'Linux', 'CI/CD']], ['Consultant BI freelance', 'DataNomad', ['Power BI', 'SQL']]];
  const all = ['React', 'Node.js', 'MongoDB', 'Express', 'TypeScript', 'Python', 'SQL', 'Power BI', 'Spark', 'Docker', 'Linux'], mine = new Set(['React', 'Node.js', 'MongoDB']);
  const show = () => {
    const l = jobs.map(([t, c, s]) => { const hit = s.filter(k => mine.has(k)); return { t, c, s, hit, p: Math.round(hit.length / s.length * 100) }; }).filter(j => j.p).sort((a, b) => b.p - a.p || b.hit.length - a.hit.length);
    const box = $('#rank'), was = new Map([...box.children].map(li => [li.dataset.k, [li.offsetTop, +li.dataset.p]]));
    box.innerHTML = l.length ? l.map(j => `<li data-k="${j.t}" data-p="${j.p}"><span lang="">${j.t}, ${j.c}</span><b>${j.p}${fr() ? ' ' : ''}%</b><small>${j.hit.length}/${j.s.length} : ${j.hit.join(', ')}</small><span class="bar2"><i style="width:${j.p}%"></i></span></li>`).join('') : `<li>${say('No match yet. Pick a skill above.', 'Aucune correspondance. Choisissez une compétence.')}</li>`;
    if (!still) for (const li of box.children) { const o = was.get(li.dataset.k), ease = { duration: 420, easing: 'cubic-bezier(.3,.7,.2,1)' }, i = $('i', li); if (o) { if (o[0] !== li.offsetTop) li.animate([{ transform: `translateY(${o[0] - li.offsetTop}px)` }, { transform: 'none' }], ease); if (i) i.animate([{ width: o[1] + '%' }, { width: li.dataset.p + '%' }], ease); } else if (was.size) { li.animate([{ opacity: 0 }, { opacity: 1 }], ease); if (i) i.animate([{ width: 0 }, { width: li.dataset.p + '%' }], ease); } }
  };
  all.forEach(k => { const b = document.createElement('button'); b.type = 'button'; b.textContent = k; b.setAttribute('aria-pressed', mine.has(k)); b.onclick = () => { mine.has(k) ? mine.delete(k) : mine.add(k); b.setAttribute('aria-pressed', mine.has(k)); show(); }; chips.append(b); });
  onLang.push(show);
}

/* ---------- case study: median and IQR filter on the 122 collected listings ---------- */
const strip = $('.strip');
if (strip) {
  const D = { phones: [2749,2849,3099,3149,3149,3699,4699,4700,4999,5499,5750,5800,5975,6475,6475,6475,6599,6875,6999,7599,7875,7975,7975,7975,7999,8575,8975,8975,8975,9175,9800,9999,10175,10175,10175,10199,10249,10400,10675,10700,10875,10875,10875,10975,10975,10975,11275,11275,11355,11355,11399,11675,11959,12399,13099,13099,13099,13999,14675,14675,14675,14775,14775,14775,14975,15975,15975,15975,15999,15999,15999,16549,16549,16549,16975,16975,16975,19275,19275,19275,19375,19375,19375,19499], laptops: [3400,4099,4700,5500,5599,5999,7799,7900,8275,8299,9000,10800,12175,13100,14999,15300,16400,16500,17000,17500,21633], tablets: [2609,4753,4999,5399,6599,8175,8750,8750,8766,10999,13999], consoles: [4890,5599,6999,7199,7499,8555] };
  const FAKE = 90000, MAX = 24000, mean = a => a.reduce((s, v) => s + v, 0) / a.length;
  const median = a => a.length % 2 ? a[a.length >> 1] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2;
  /* Python's statistics.quantiles(data, n=4), exclusive method */
  const quart = (a, i) => { const m = a.length + 1, j = Math.min(a.length - 1, Math.max(1, Math.floor(i * m / 4))), d = i * m - j * 4; return (a[j - 1] * (4 - d) + a[j] * d) / 4; };
  const dh = v => Math.round(v).toLocaleString(fr() ? 'fr-FR' : 'en-US') + ' DH';
  let drop = '', lastMed = 0;
  function show() {
    const W = strip.clientWidth; if (!W) return;
    const a = [...D[$('#cat').value], ...($('#fake').checked ? [FAKE] : [])].sort((p, q) => p - q), q1 = quart(a, 1), q3 = quart(a, 3), lo = q1 - 1.5 * (q3 - q1), hi = q3 + 1.5 * (q3 - q1);
    const keep = a.filter(v => v >= lo && v <= hi), med = median(keep), X = v => 10 + Math.min(v, MAX) / MAX * (W - 20), rad = W < 500 ? 4 : 6.5, bins = {}, base = 176;
    let o = `<rect x="${X(q1)}" y="22" width="${X(q3) - X(q1)}" height="${base - 14}" fill="#fff"/><text x="${X(q1) < 110 ? X(q3) + 7 : X(q1) - 7}" y="36" text-anchor="${X(q1) < 110 ? 'start' : 'end'}" font-size="14" fill="#46507d">${say('middle half', 'moitié centrale')}</text>`;
    for (const v of a) { const b = Math.round(X(v) / (rad * 2.1)), n = bins[b] = (bins[b] || 0) + 1, out = v < lo || v > hi, cx = v === FAKE ? W - 14 : b * rad * 2.1, cy = base - rad - (n - 1) * rad * 2.1; o += `<circle cx="${cx}" cy="${cy}" r="${rad - (out ? 1 : 0)}" fill="${out ? 'none' : '#1c3fd1'}" stroke="${out ? '#c2185b' : 'none'}" stroke-width="2"/>`; if (v === FAKE) o += `<text x="${W}" y="${base - 32}" text-anchor="end" font-size="14" font-weight="650" fill="#a3124b">${dh(FAKE)}, ${say('ignored', 'ignoré')}</text>`; }
    o += `<line x1="${X(med)}" x2="${X(med)}" y1="8" y2="${base + 6}" stroke="#0b1444" stroke-width="2.5"/><text x="${X(med) + 7}" y="16" font-size="15" font-weight="650" fill="#0b1444">${say('median', 'médiane')}</text><line x1="0" x2="${W}" y1="${base + 6}" y2="${base + 6}" stroke="#0b1444"/>`;
    for (const t of W < 500 ? [0, 10000, 20000] : [0, 5000, 10000, 15000, 20000]) o += `<text x="${X(t)}" y="${base + 26}" font-size="14" text-anchor="${t ? 'middle' : 'start'}" fill="#46507d">${dh(t)}</text>`;
    strip.innerHTML = o; glide($('#avg'), mean(a), dh); glide($('#med'), med, dh); glide($('#ask'), med * $('#state').value, dh);
    if (!still && drop) { $$('circle', strip).forEach((c, i) => { if (drop === 'all' || c.getAttribute('fill') === 'none') c.animate([{ transform: 'translateY(-190px)', opacity: 0 }, { opacity: 1, offset: .4 }, { transform: 'none' }], { duration: 480, delay: drop === 'all' ? i * 5 : 0, easing: 'cubic-bezier(.3,.9,.4,1)', fill: 'backwards' }); }); if (lastMed) $$('line', strip)[0].animate([{ transform: `translateX(${X(lastMed) - X(med)}px)` }, { transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.3,.7,.2,1)' }); }
    lastMed = med; drop = '';
  }
  for (const i of ['cat', 'state', 'fake']) $('#' + i).addEventListener('change', () => { drop = i === 'cat' ? 'all' : i === 'fake' ? 'one' : ''; show(); });
  const first = new IntersectionObserver(e => { if (e[0].isIntersecting) { first.disconnect(); drop = 'all'; show(); } }, { threshold: .6 }); first.observe(strip);
  const ro = new ResizeObserver(show); ro.observe(strip); onLang.push(show);
}

/* ---------- copy email ---------- */
$$('.copy').forEach(b => b.addEventListener('click', async () => { const s = $('.said', b.parentElement); try { await navigator.clipboard.writeText('hamzaaboumlik37@gmail.com'); s.textContent = say('Address copied.', 'Adresse copiée.'); } catch { s.textContent = say('Copy it from the line above.', 'Copiez-la depuis la ligne ci-dessus.'); } }));

setLang(root.dataset.l || 'en');
}
