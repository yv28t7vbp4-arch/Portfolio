/* Hamza Aboumlik, portfolio. Plain JavaScript, no dependencies. The 3D scene lives in scene.js. */
{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)').matches, hover = matchMedia('(hover: hover)').matches, phone = matchMedia('(max-width: 900px)').matches;
const fr = () => root.dataset.l === 'fr', nb = s => s.replace(/ ([?!:;»])/g, '\u00a0$1'), say = (en, f) => fr() ? nb(f) : en, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const onLang = [], onLook = [];
if (!still) root.classList.add('anim');

/* ---------- language ---------- */
function setLang(l) {
  root.dataset.l = l; root.lang = l; try { localStorage.setItem('lang', l); } catch {}
  $$('img[data-fr]').forEach(i => { i.dataset.en ??= i.alt; i.alt = i.dataset[l]; });
  $$('.lang').forEach(b => { b.textContent = l === 'fr' ? 'English' : 'Français'; b.lang = ''; });
  $$('option[data-fr]').forEach(o => { o.dataset.en ??= o.textContent; o.textContent = o.dataset[l]; });
  onLang.forEach(f => f());
}
$$('.lang').forEach(b => b.addEventListener('click', () => { const go = () => setLang(fr() ? 'en' : 'fr'); if (document.startViewTransition && !still) { root.dataset.vt = 'soft'; const v = document.startViewTransition(go), none = () => {}; v.ready.catch(none); v.finished.catch(none).finally(() => delete root.dataset.vt); } else go(); }));

/* ---------- lighting: five looks, spreading from where you clicked ---------- */
const BAR = { blackout: '#020204', studio: '#1a2046', gold: '#0a0603', blueprint: '#0a2f8c', daylight: '#dfe5f3' }, NAME = { blackout: ['Blackout', 'Blackout'], studio: ['Studio', 'Studio'], gold: ['Gold', 'Or'], blueprint: ['Blueprint', 'Plan'], daylight: ['Daylight', 'Plein jour'] };
let last = [innerWidth / 2, 60]; addEventListener('pointerdown', e => { last = [e.clientX, e.clientY]; }, { passive: true });
function setLook(n, x, y) {
  if (!BAR[n]) n = 'blackout'; root.dataset.look = n; try { localStorage.setItem('look', n); } catch {}
  $$('input[name=look]').forEach(r => { r.checked = r.value === n; }); $$('.look .sw').forEach(s => { s.className = 'sw ' + n; }); $('meta[name=theme-color]').content = BAR[n];
  if (x != null) window.blocks?.look(n, x, y); onLook.forEach(f => f(n));
}
$$('input[name=look]').forEach(r => r.addEventListener('change', e => { const b = r.nextElementSibling.getBoundingClientRect(), near = Math.hypot(last[0] - b.x, last[1] - b.y) < 460; setLook(r.value, ...(near ? last : [b.x + 38, b.y + 27])); }));

$('#menu')?.addEventListener('click', e => { if (e.target.closest('a')) e.currentTarget.hidePopover(); });

/* ---------- headlines, cut into letters ---------- */
const live = new Set(), heads = [];
function cut(h) {
  for (const s of h.children.length ? [...h.children] : [h]) {
    if (!s.getClientRects().length) continue; const t = s.dataset.t ??= s.textContent.trim(), w = s.clientWidth || h.clientWidth; if (s.w === w && s.done === t) continue;
    s.textContent = ''; const words = t.split(/ (?![?!:;»])/).map(x => { const e = el('span', '', x); e.style.display = 'inline-block'; e.style.whiteSpace = 'pre'; return e; }); words.forEach((e, i) => { if (i) s.append(' '); s.append(e); });
    const lines = []; let top = null; words.forEach(e => { if (top === null || Math.abs(e.offsetTop - top) > 6) { lines.push([]); top = e.offsetTop; } lines.at(-1).push(e.textContent); });
    s.textContent = ''; const box = el('span'); box.setAttribute('aria-hidden', 'true'); let n = 0; h.lines = h.lines || new Map(); const all = [];
    for (const l of lines) { const ln = el('span', 'ln'), row = []; for (const c of l.join(' ')) { if (c === ' ' || c === '\u00a0') { ln.append(c); continue; } const i = el('i', '', c); i.style.setProperty('--n', Math.round(Math.random() * 260 + n++ * 9)); i.style.setProperty('--r', (Math.random() * 50 - 25).toFixed() + 'deg'); ln.append(i); row.push(i); } box.append(ln); all.push(row); }
    s.append(el('span', 'sr', t), box); s.w = s.clientWidth || h.clientWidth; s.done = t; s.rows = all; h.rows = all; h.spots = null;
  }
}
const recut = () => heads.forEach(cut);
const watchHead = new IntersectionObserver(l => l.forEach(e => { const h = e.target; if (e.isIntersecting) { live.add(h); h.classList.add('on'); } else live.delete(h); }), { rootMargin: '-6% 0px -10%' });
function startHeads() { $$('.card h1,.card h2,.band h2,.next h2,.mini h2').forEach(h => { h.classList.add('cut'); heads.push(h); cut(h); watchHead.observe(h); }); let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(recut, 160); }); addEventListener('view', recut); onLang.push(recut); }
/* the letters near the pointer widen, the others give them the room */
let mx = -999, my = -999, busy = false; const pool = $('#pool');
function lean() {
  busy = false; pool.style.transform = `translate(${mx}px,${my}px)`;
  for (const h of live) {
    if (!h.rows) continue; const b = h.getBoundingClientRect(); if (!b.width) continue; const near = mx > b.x - 260 && mx < b.right + 260 && my > b.y - 220 && my < b.bottom + 220; if (!near && !h.bent) continue; h.bent = near;
    h.spots ??= h.rows.map(r => r.map(i => { const q = i.getBoundingClientRect(); return [q.x + q.width / 2 - b.x, q.y + q.height / 2 - b.y, q.width]; }));
    const R = Math.max(70, b.height / h.rows.length * 1.5);
    h.rows.forEach((r, k) => { let sw = 0, sg = 0; const g = r.map((_, i) => { const [x, y, w] = h.spots[k][i], dx = mx - b.x - x, dy = my - b.y - y, v = near ? Math.exp(-(dx * dx + dy * dy * 1.6) / (2 * R * R)) : 0; sw += w; sg += w * v; return v; }), m = sg / (sw || 1); r.forEach((i, j) => { i.style.fontStretch = near ? clamp(118 + 78 * (g[j] - m), 62, 150).toFixed(1) + '%' : ''; i.style.setProperty('--l', near ? g[j].toFixed(2) : 0); }); });
  }
}
if (hover) { addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; pool.classList.add('on'); if (!busy) { busy = true; requestAnimationFrame(lean); } }, { passive: true }); document.addEventListener('pointerleave', () => { pool.classList.remove('on'); mx = my = -9999; requestAnimationFrame(lean); }); if (still) pool.remove(); }

/* ---------- things that start when they come into view ---------- */
const seen = new IntersectionObserver(l => l.forEach(e => { if (!e.isIntersecting) return; const t = e.target; t.classList.add(t.classList.contains('card') ? 'on' : 'seen'); seen.unobserve(t); $$('[data-to]', t).forEach(d => { d.v = 0; glide(d, +d.dataset.to, v => Math.round(v), 1100); }); }), { threshold: .2 });
$$('.flow').forEach(f => { [...f.children].forEach((li, i) => li.style.setProperty('--i', i - 1)); if (f.firstElementChild) f.firstElementChild.style.animation = 'none'; seen.observe(f); }); $$('.card').forEach(c => seen.observe(c));
/* numbers glide to their new value */
function glide(e, to, fmt, ms = 420) { const from = e.v ?? to, t0 = performance.now(); e.v = to; cancelAnimationFrame(e.raf); if (still || from === to) { e.textContent = fmt(to); return; } const f = t => { const k = Math.min(1, (t - t0) / ms), q = 1 - (1 - k) ** 3; e.textContent = fmt(from + (to - from) * q); if (k < 1) e.raf = requestAnimationFrame(f); }; e.raf = requestAnimationFrame(f); }

/* ---------- pinned sections: scrolling plays the scene and moves through the steps ---------- */
const pins = $$('.pin').map(e => ({ e, items: $$('.run li', e), at: (e.dataset.at || '').split(',').filter(Boolean).map(Number), k: -1 })), low = $('.hero .low'), flat = () => still || root.classList.contains('no3d');
pins.forEach(p => p.items.forEach((li, i) => $('button', li).addEventListener('click', () => { if (flat()) return; const b = p.e.getBoundingClientRect(), a = i ? p.at[i - 1] : 0, z = p.at[i] ?? 1; scrollTo({ top: scrollY + b.top + (b.height - innerHeight) * (a + (z - a) * .45), behavior: 'smooth' }); })));
const marks = $$('.rail a').map(a => [a, $(a.getAttribute('href'))]); let here = null, due = false;
function track() {
  due = false; const vh = innerHeight;
  for (const p of pins) { const b = p.e.getBoundingClientRect(); if (!b.height) continue; const q = flat() ? 0 : clamp(-b.top / Math.max(1, b.height - vh), 0, 1); if (p.e.classList.contains('hero')) { if (p.q !== q) { low.style.setProperty('--p', p.q = q); low.inert = q > .2; } continue; } let k = p.at.findIndex(a => q < a); if (k < 0) k = p.at.length; if (k !== p.k) { p.k = k; p.e.dataset.step = k; p.items.forEach((li, i) => { li.classList.toggle('now', i === k); if (i === k) $('button', li).setAttribute('aria-current', 'step'); else $('button', li).removeAttribute('aria-current'); }); } }
  let now = null; for (const [a, s] of marks) if (s && s.getBoundingClientRect().top < vh * .5) now = a; if (now !== here) { here?.removeAttribute('aria-current'); now?.setAttribute('aria-current', 'true'); here = now; }
}
const ask = () => { if (!due) { due = true; requestAnimationFrame(track); } };
addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); addEventListener('view', track); track();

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

/* ---------- case study: three shards, one grid ---------- */
const lab = $('#lab');
if (lab) {
  const R = 100, C = 300, x = lab.getContext('2d'); let COL, G0, G1;
  const paint = () => { const c = getComputedStyle(root), v = n => c.getPropertyValue(n).trim(); COL = [v('--c0'), v('--c1'), v('--c2')]; G0 = v('--g0'); G1 = v('--g1'); };
  const pat = {
    glider: ['.O.', '..O', 'OOO'],
    ship: ['.O..O', 'O....', 'O...O', 'OOOO.'],
    pulsar: ['..OOO...OOO..', '.............', 'O....O.O....O', 'O....O.O....O', 'O....O.O....O', '..OOO...OOO..', '.............', '..OOO...OOO..', 'O....O.O....O', 'O....O.O....O', 'O....O.O....O', '.............', '..OOO...OOO..'],
    gun: ['........................O...........', '......................O.O...........', '............OO......OO............OO', '...........O...O....OO............OO', 'OO........O.....O...OO..............', 'OO........O...O.OO....O.O...........', '..........O.....O.......O...........', '...........O...O....................', '............OO......................'],
    rpent: ['.OO', 'OO.', '.O.'], acorn: ['.O.....', '...O...', 'OO..OOO']
  };
  let g, gen, s, dpr, on = false, tick = 0, visible = false, hold = 0;
  const add = (n, r, c) => pat[n].forEach((l, i) => [...l].forEach((ch, j) => { if (ch === 'O') g[((r + i) % R) * C + (c + j) % C] = 1; }));
  function seed() { g = new Uint8Array(R * C); gen = 0; add('gun', 8, 14); add('rpent', 48, 150); add('acorn', 62, 236); add('pulsar', 70, 40); add('ship', 20, 120); for (let i = 0; i < 160; i++) g = step(g, R, C); gen = 160; }
  const num = n => n.toLocaleString(fr() ? 'fr-FR' : 'en-US');
  function draw() {
    const k = s * dpr; x.fillStyle = G0; x.fillRect(0, 0, lab.width, lab.height);
    x.fillStyle = G1; x.fillRect(100 * k, 0, 100 * k, lab.height);
    const alive = [0, 0, 0], gap = k > 5 ? 1 : 0;
    for (let q = 0; q < 3; q++) { x.fillStyle = COL[q]; for (let r = 0; r < R; r++) for (let c = q * 100; c < q * 100 + 100; c++) if (g[r * C + c]) { alive[q]++; x.fillRect(Math.round(c * k), Math.round(r * k), Math.ceil(k) - gap, Math.ceil(k) - gap); } }
    alive.forEach((n, i) => { $('#live' + i).textContent = num(n); }); $('#gen').textContent = num(gen);
  }
  function size() { const w = Math.max(900, lab.parentElement.clientWidth); if (!lab.parentElement.clientWidth) return; s = w / C; dpr = Math.min(2, devicePixelRatio || 1); lab.width = Math.round(w * dpr); lab.height = Math.round(R * s * dpr); lab.style.width = w + 'px'; lab.style.height = R * s + 'px'; draw(); }
  const lbl = () => { $('#go').textContent = on ? 'Pause' : say('Play', 'Lancer'); };
  const speed = $('#speed');
  function loop(t) { if (on && visible && !hold && t - tick > 1000 / speed.value) { tick = t; g = step(g, R, C); gen++; draw(); } requestAnimationFrame(loop); }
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
  const at = e => { const b = lab.getBoundingClientRect(); return [clamp(Math.floor((e.clientY - b.top) / s), 0, 99), clamp(Math.floor((e.clientX - b.left) / s), 0, 299)]; };
  lab.addEventListener('pointermove', e => { spot = at(e); if (e.buttons && e.pointerType === 'mouse') { g[spot[0] * C + spot[1]] = 1; draw(); } addr(...spot); });
  lab.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { hold = 1; const i = at(e); g[i[0] * C + i[1]] ^= 1; draw(); } });
  lab.addEventListener('click', e => { if (e.pointerType !== 'mouse') { spot = at(e); for (const [a, b] of [[0, 0], [0, 1], [1, 0], [1, 1], [0, 2]]) g[((spot[0] + a) % R) * C + (spot[1] + b) % C] = 1; draw(); addr(...spot); } });
  addEventListener('pointerup', () => { hold = 0; });
  paint(); seed(); onLook.push(() => { paint(); if (s) draw(); });
  const io = new IntersectionObserver(e => { const v = e[0].isIntersecting; if (v && !visible && !still && !lab.dataset.met) { lab.dataset.met = 1; on = true; lbl(); } visible = v; }); io.observe(lab);
  const ro = new ResizeObserver(size); ro.observe(lab.parentElement);
  onLang.push(() => { lbl(); if (s) draw(); addr(...spot); }); requestAnimationFrame(loop);
}

/* ---------- case study: skill matching, same formula as the MongoDB pipeline ---------- */
const chips = $('#skills');
if (chips) {
  const jobs = [['Développeur Node.js / React', 'Atlas Tech', ['Node.js', 'React', 'MongoDB', 'Express']], ['Développeur React confirmé', 'Atlas Tech', ['React', 'TypeScript', 'CSS', 'Jest']], ['Data Engineer MongoDB', 'DataNomad', ['MongoDB', 'Python', 'Spark', 'SQL']], ['Data Analyst énergie', 'Oasis Energy', ['Python', 'SQL', 'Power BI']], ['Ingénieur DevOps', 'Medina Cloud', ['Docker', 'Kubernetes', 'Linux', 'CI/CD']], ['Consultant BI freelance', 'DataNomad', ['Power BI', 'SQL']]];
  const all = ['React', 'Node.js', 'MongoDB', 'Express', 'TypeScript', 'Python', 'SQL', 'Power BI', 'Spark', 'Docker', 'Linux'], mine = new Set(['React', 'Node.js', 'MongoDB']);
  const show = () => {
    const l = jobs.map(([t, c, s]) => { const hit = s.filter(k => mine.has(k)); return { t, c, s, hit, p: Math.round(hit.length / s.length * 100) }; }).filter(j => j.p).sort((a, b) => b.p - a.p || b.hit.length - a.hit.length);
    const box = $('#rank'), was = new Map([...box.children].map(li => [li.dataset.k, [li.offsetTop, +li.dataset.p]]));
    box.innerHTML = l.length ? l.map(j => `<li data-k="${j.t}" data-p="${j.p}"><span lang="">${j.t}, ${j.c}</span><b>${j.p}${fr() ? '\u202f' : ''}%</b><small>${j.hit.length}/${j.s.length} : ${j.hit.join(', ')}</small><span class="bar2"><i style="width:${j.p}%"></i></span></li>`).join('') : `<li>${say('No match yet. Pick a skill above.', 'Aucune correspondance. Choisissez une compétence.')}</li>`;
    if (!still) for (const li of box.children) { const o = was.get(li.dataset.k), ease = { duration: 420, easing: 'cubic-bezier(.3,.7,.2,1)' }, i = $('i', li); if (o) { if (o[0] !== li.offsetTop) li.animate([{ transform: `translateY(${o[0] - li.offsetTop}px)` }, { transform: 'none' }], ease); if (i) i.animate([{ width: o[1] + '%' }, { width: li.dataset.p + '%' }], ease); } else if (was.size) { li.animate([{ opacity: 0 }, { opacity: 1 }], ease); if (i) i.animate([{ width: 0 }, { width: li.dataset.p + '%' }], ease); } }
  };
  all.forEach(k => { const b = el('button', '', k); b.type = 'button'; b.setAttribute('aria-pressed', mine.has(k)); b.onclick = () => { mine.has(k) ? mine.delete(k) : mine.add(k); b.setAttribute('aria-pressed', mine.has(k)); show(); }; chips.append(b); });
  onLang.push(show);
}

/* ---------- case study: a small job offers pipeline that really runs ---------- */
if ($('#mini')) {
  /* invented offers: title, company, place, contract, pay, posted, skills */
  const RAW = [
    ['Data Engineer H/F', 'Atlas Tech', 'Casablanca', 'CDI', '15 000 DH', '2026-03-02', 'Python, SQL, Talend'],
    ['data engineer', 'ATLAS TECH', 'casa', 'cdi', '15000', '02/03/2026', 'SQL;Python;Talend'],
    ['Data Analyst', 'Oasis Energy', 'Rabat, Morocco', 'Permanent', '11k - 13k MAD', '5 mars 2026', 'SQL / Power BI'],
    ['Développeur React', 'Medina Cloud', 'CASABLANCA', 'CDI', '168 000 MAD per year', '2026-03-09', 'react, JavaScript'],
    ['BUY MY EXCEL COURSE', '', 'Worldwide', '', '99 DH !!!', '2026-03-09', 'Excel'],
    ['BI Consultant', 'DataNomad', 'Rabat', 'Freelance', '', '12/03/2026', 'PowerBI, SQL'],
    ['Stagiaire Data', 'DataNomad', 'rabat', 'Stage', '4000 dh', 'Mar 16, 2026', 'python, sql'],
    ['Data Scientist', 'Oasis Energy', 'Tanger', 'CDI', '18k MAD', '2026-04-01', 'Python, machine learning, SQL'],
    ['DevOps Engineer', 'Medina Cloud', 'Tangier', 'Full-time', '16 000 - 18 000 DH', '03/04/2026', 'Docker, Linux'],
    ['Data Engineer', 'DataNomad', 'Casablanca, Maroc', 'permanent', '204000 MAD / an', '7 avril 2026', 'Talend, SQL, Python'],
    ['Data Analyst', 'Atlas Tech', 'Rabat', 'CDI', '12 500 DH', '31/04/2026', 'SQL, Excel'],
    ['BI consultant', 'Data Nomad', 'RABAT', 'freelance', '', '2026-03-12', 'Power BI; SQL']
  ];
  const HEAD = [['Title', 'Intitulé'], ['Company', 'Entreprise'], ['Place', 'Lieu'], ['Contract', 'Contrat'], ['Pay', 'Salaire'], ['Posted', 'Publiée'], ['Skills', 'Compétences']];
  /* ---- transform: one small rule per column ---- */
  const CITY = [[/^casa/i, ['Casablanca', 'Casablanca']], [/^rabat/i, ['Rabat', 'Rabat']], [/^tang/i, ['Tangier', 'Tanger']]], CONTRACT = [[/cdi|permanent|full/i, ['Permanent', 'CDI']], [/stage|intern/i, ['Internship', 'Stage']], [/freelance/i, ['Freelance', 'Freelance']]];
  const SKILL = { python: 'Python', sql: 'SQL', talend: 'Talend', powerbi: 'Power BI', react: 'React', javascript: 'JavaScript', machinelearning: 'Machine learning', docker: 'Docker', linux: 'Linux', excel: 'Excel' }, MONTH = { jan: 1, fév: 2, feb: 2, mar: 3, avr: 4, apr: 4, mai: 5, may: 5 };
  const pick = (list, v) => list.find(([r]) => r.test(v))?.[1] || null;
  function date(v) { let m, y, mo, d; if ((m = v.match(/^(\d{4})-(\d\d)-(\d\d)$/))) [, y, mo, d] = m; else if ((m = v.match(/^(\d\d)\/(\d\d)\/(\d{4})$/))) [, d, mo, y] = m; else if ((m = v.match(/^(\d+) (\p{L}+) (\d{4})$/u))) { [, d, mo, y] = m; mo = MONTH[mo.slice(0, 3).toLowerCase()]; } else if ((m = v.match(/^(\p{L}+) (\d+), (\d{4})$/u))) { [, mo, d, y] = m; mo = MONTH[mo.slice(0, 3).toLowerCase()]; } const t = new Date(Date.UTC(+y, mo - 1, +d)); return t.getUTCMonth() === mo - 1 ? t.toISOString().slice(0, 10) : null; }
  function pay(v) { const n = [...v.replace(/(\d) (?=\d{3})/g, '$1').matchAll(/(\d+)(k?)/gi)].map(m => m[1] * (m[2] ? 1000 : 1)); if (!n.length) return null; const mid = n.reduce((a, b) => a + b, 0) / n.length; return Math.round(/year|an\b/i.test(v) ? mid / 12 : mid); }
  const nice = s => s.replace(/\s*H\/F/i, '').toLowerCase().replace(/^\p{L}/u, c => c.toUpperCase()).replace(/\b(bi|react)\b/gi, c => c.toLowerCase() === 'bi' ? 'BI' : 'React').replace(/devops/i, 'DevOps');
  const COMPANY = { atlastech: 'Atlas Tech', oasisenergy: 'Oasis Energy', medinacloud: 'Medina Cloud', datanomad: 'DataNomad' };
  function transform(raw) {
    const known = new Set();
    return raw.map(r => {
      const o = { raw: r, title: nice(r[0]), company: COMPANY[r[1].toLowerCase().replace(/\s/g, '')] || null, city: pick(CITY, r[2]), contract: pick(CONTRACT, r[3]), pay: pay(r[4]), date: date(r[5]), skills: r[6].split(/[,;/]/).map(s => SKILL[s.toLowerCase().replace(/\s/g, '')]) };
      if (!o.contract) o.why = ['Not a job offer', 'Pas une offre']; else if (!o.date) o.why = ['That day does not exist', 'Ce jour n’existe pas'];
      else { const key = [o.title, o.company, o.city[0], o.date].join('|'); if (known.has(key)) o.why = ['Already have it', 'Déjà reçue']; known.add(key); }
      return o;
    });
  }
  /* ---- load: every description gets a number, the facts keep only the numbers ---- */
  function load(rows) {
    const dim = {}, id = (n, v) => { const t = dim[n] ??= []; let i = t.findIndex(x => String(x) === String(v)); if (i < 0) i = t.push(v) - 1; return i; }, facts = [], bridge = [];
    rows.forEach((o, i) => { facts.push({ date: id('date', o.date), city: id('city', o.city), contract: id('contract', o.contract), company: id('company', o.company), pay: o.pay }); o.skills.forEach(s => bridge.push([i, id('skill', s)])); });
    return { dim, facts, bridge };
  }
  const L = v => Array.isArray(v) ? say(...v) : v, num = n => n.toLocaleString(fr() ? 'fr-FR' : 'en-US'), dh = n => num(n) + ' DH';
  const day = d => new Date(d + 'T00:00Z').toLocaleDateString(fr() ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }), month = m => new Date(m + '-01T00:00Z').toLocaleDateString(fr() ? 'fr-FR' : 'en-GB', { month: 'long', timeZone: 'UTC' });
  /* ---- ask: three questions, answered from the loaded tables ---- */
  const top = (map, order = (a, b) => b[1] - a[1]) => [...map].sort(order);
  const ASK = [
    { q: ['Which skills do offers ask for?', 'Quelles compétences sont demandées ?'], use: ['skill'], sql: 'SELECT s.skill, COUNT(*) AS offers\nFROM offer_skill o\nJOIN dim_skill s USING (skill_id)\nGROUP BY s.skill\nORDER BY offers DESC;', run({ dim, bridge }) { const m = new Map(); bridge.forEach(([, s]) => m.set(dim.skill[s], (m.get(dim.skill[s]) || 0) + 1)); return { bars: top(m), fmt: v => v + ' ' + (v > 1 ? say('offers', 'offres') : say('offer', 'offre')) }; } },
    { q: ['What does each city pay a month?', 'Combien paie chaque ville par mois ?'], use: ['city', 'contract'], sql: "SELECT c.city, ROUND(AVG(f.pay)) AS pay\nFROM fact_offer f\nJOIN dim_city c USING (city_id)\nJOIN dim_contract t USING (contract_id)\nWHERE t.contract = 'CDI'\nGROUP BY c.city\nORDER BY pay DESC;", run({ dim, facts }) { const m = new Map(); facts.filter(f => dim.contract[f.contract][1] === 'CDI').forEach(f => { const k = L(dim.city[f.city]), a = m.get(k) || []; a.push(f.pay); m.set(k, a); }); return { bars: top(new Map([...m].map(([k, a]) => [k, Math.round(a.reduce((x, y) => x + y, 0) / a.length)]))), fmt: dh, note: ['Average of permanent contracts. Invented numbers.', 'Moyenne des CDI. Chiffres inventés.'] }; } },
    { q: ['Contracts by month, with totals?', 'Contrats par mois, avec les totaux ?'], use: ['date', 'contract'], sql: 'SELECT d.month, t.contract, COUNT(*) AS offers\nFROM fact_offer f\nJOIN dim_date d USING (date_id)\nJOIN dim_contract t USING (contract_id)\nGROUP BY ROLLUP (d.month, t.contract);', run({ dim, facts }) { const rows = [], ms = [...new Set(facts.map(f => dim.date[f.date].slice(0, 7)))].sort(); for (const m of ms) { const of = facts.filter(f => dim.date[f.date].startsWith(m)), c = new Map(); of.forEach(f => { const k = L(dim.contract[f.contract]); c.set(k, (c.get(k) || 0) + 1); }); top(c).forEach(([k, v]) => rows.push([month(m), k, v])); rows.push([month(m), say('All contracts', 'Tous contrats'), of.length, 'sum']); } rows.push([say('All months', 'Tous les mois'), say('All contracts', 'Tous contrats'), facts.length, 'all']); return { roll: rows }; } }
  ];
  const bench = $('#bench'), next = $('#next'), again = $('#again'), note = $('#mini .said'), steps = $$('.track li'), wait = ms => new Promise(r => setTimeout(r, still ? 0 : ms));
  let at = 0, clean = null, star = null, asked = 0, run = 0;
  const NEXT = [['Extract the offers', 'Extraire les offres'], ['Clean them', 'Les nettoyer'], ['Load the star', 'Charger l’étoile']];
  function labels() {
    steps.forEach((li, i) => li.classList.toggle('did', i < at || (i === 3 && at === 3))); const kept = clean?.filter(o => !o.why).length, S = steps.map(li => $('small', li));
    S[0].textContent = at > 0 ? say(`${RAW.length} rows read`, `${RAW.length} lignes lues`) : ''; S[1].textContent = at > 1 ? say(`${kept} kept, ${RAW.length - kept} thrown out`, `${kept} gardées, ${RAW.length - kept} jetées`) : ''; S[2].textContent = at > 2 ? say(`${Object.keys(star.dim).length} dimensions, 1 fact table`, `${Object.keys(star.dim).length} dimensions, 1 table de faits`) : ''; S[3].textContent = at > 2 ? say('Your turn', 'À vous') : '';
    next.hidden = at > 2; if (at < 3) next.textContent = L(NEXT[at]); again.hidden = !at;
  }
  function table(rows, live) {
    const box = el('div', 'sheetbox'), t = el('table'), h = el('tr'); HEAD.forEach(c => h.append(el('th', '', L(c)))); const th = el('thead'); th.append(h); const tb = el('tbody');
    rows.forEach((o, i) => { const tr = el('tr'); (live ? cells(o) : o.raw || o).forEach((v, k) => { const td = el('td', '', live ? v[0] : v); if (live && v[1]) td.className = 'fix'; tr.append(td); }); if (live && o.why) { tr.className = 'out'; tr.lastChild.className = 'why'; tr.lastChild.textContent = L(o.why); } if (!live && !still) tr.animate([{ opacity: 0, transform: `translate(${(i % 2 ? 1 : -1) * 60}px,-26px) rotate(${i % 2 ? 2 : -2}deg)` }, { opacity: 1, transform: 'none' }], { duration: 420, delay: i * 55, easing: 'cubic-bezier(.3,1.35,.5,1)', fill: 'backwards' }); tb.append(tr); });
    t.append(th, tb); box.append(t); box.tabIndex = 0; box.setAttribute('role', 'region'); box.setAttribute('aria-label', say('Job offers', 'Offres d’emploi')); return box;
  }
  function cells(o) { const r = o.raw, d = o.date ? day(o.date) : r[5], v = [o.title, o.company || r[1], o.city ? L(o.city) : r[2], o.contract ? L(o.contract) : r[3], o.contract ? (o.pay ? dh(o.pay) : say('Not given', 'Non précisé')) : r[4], d, o.skills.join(', ')]; return v.map((x, i) => [x, !o.why && x !== r[i]]); }
  async function cleanUp(me) {
    const box = $('.sheetbox', bench), trs = $$('tbody tr', box), beam = el('div', 'beam'); box.append(beam);
    for (let i = 0; i < trs.length; i++) {
      if (me !== run) return; const tr = trs[i], o = clean[i], c = cells(o); beam.style.opacity = 1; beam.style.width = box.scrollWidth + 'px'; beam.style.transition = 'transform .13s linear'; beam.style.transform = `translateY(${tr.offsetTop + tr.offsetHeight - 46}px)`; await wait(125);
      if (o.why) { tr.className = 'out'; tr.lastChild.className = 'why'; tr.lastChild.textContent = L(o.why); if (!still) tr.animate([{ transform: 'none' }, { transform: 'translateX(-9px)' }, { transform: 'translateX(8px)' }, { transform: 'none' }], 260); }
      else c.forEach(([v, ch], k) => { const td = tr.children[k]; td.textContent = v; if (ch) { td.className = 'fix'; if (!still) td.animate([{ transform: 'rotateX(90deg)', opacity: .2 }, { transform: 'none', opacity: 1 }], { duration: 320, delay: k * 22, easing: 'cubic-bezier(.3,1.4,.5,1)', fill: 'backwards' }); } });
    }
    beam.style.opacity = 0; await wait(200); beam.remove();
  }
  /* where each table sits around the facts, in percent */
  const MID = phone ? 40 : 46, SPOT = phone ? { date: [22, 9], city: [78, 9], contract: [21, 68], company: [79, 68], skill: [50, 92] } : { date: [21, 12], city: [79, 12], contract: [15, 60], company: [85, 60], skill: [50, 91] }, WORD = { date: ['dim_date', 'days', 'jours'], city: ['dim_city', 'cities', 'villes'], contract: ['dim_contract', 'contract types', 'types de contrat'], company: ['dim_company', 'companies', 'entreprises'], skill: ['dim_skill', 'skills', 'compétences'] };
  function drawStar(land) {
    const wrap = el('div', 'star'), map = el('div', 'map'), side = el('div', 'ask'), NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('aria-hidden', 'true');
    Object.entries(SPOT).forEach(([k, [x, y]], i) => { const l = document.createElementNS(NS, 'line'); Object.entries({ x1: 50, y1: MID, x2: x, y2: y, 'vector-effect': 'non-scaling-stroke' }).forEach(a => l.setAttribute(...a)); l.dataset.k = k; svg.append(l); if (land) l.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, delay: 1050 + i * 90, fill: 'backwards', easing: 'ease-out' }); });
    map.append(svg); const put = (k, x, y, a, b) => { const d = el('div', k === 'core' ? 'core' : ''); d.dataset.k = k; d.style.left = x + '%'; d.style.top = y + '%'; d.append(el('b', '', a), b); map.append(d); return d; };
    const core = put('core', 50, MID, 'fact_offer', say(`${star.facts.length} rows, one per offer`, `${star.facts.length} lignes, une par offre`)); const dims = Object.entries(SPOT).map(([k, [x, y]]) => put(k, x, y, WORD[k][0], `${star.dim[k].length} ${say(WORD[k][1], WORD[k][2])}`));
    if (land) [core, ...dims].forEach((d, i) => d.animate([{ transform: 'scale(.2)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520, delay: i ? 900 + i * 90 : 760, easing: 'cubic-bezier(.3,1.5,.5,1)', fill: 'backwards' }));
    const q = el('div', 'chips'); ASK.forEach((a, i) => { const b = el('button', '', L(a.q)); b.type = 'button'; b.setAttribute('aria-pressed', i === asked); b.onclick = () => { asked = i; $$('button', q).forEach((x, j) => x.setAttribute('aria-pressed', j === i)); answer(true); }; q.append(b); });
    const pre = el('pre'), res = el('div'); res.setAttribute('aria-live', 'polite'); side.append(q, pre, res); wrap.append(map, side); bench.replaceChildren(wrap);
    function answer(move) {
      const a = ASK[asked], r = a.run(star); pre.textContent = ''; a.sql.split(/\b(SELECT|FROM|JOIN|USING|GROUP BY|ORDER BY|WHERE|COUNT|AVG|ROUND|ROLLUP|AS|DESC)\b/).forEach((s, i) => pre.append(i % 2 ? el('b', '', s) : s));
      $$('[data-k]', map).forEach(d => d.classList.toggle('use', a.use.includes(d.dataset.k))); res.textContent = '';
      if (r.bars) { const ol = el('ol', 'rank'), most = r.bars[0][1]; ol.style.gap = '9px'; r.bars.forEach(([k, v], i) => { const li = el('li'), bar = el('span', 'bar2'), f = el('i'); f.style.width = v / most * 100 + '%'; bar.append(f); li.append(el('span', '', k), el('b', '', r.fmt(v)), bar); ol.append(li); if (move && !still) f.animate([{ width: 0 }, { width: f.style.width }], { duration: 520, delay: i * 45, easing: 'cubic-bezier(.3,.8,.2,1)', fill: 'backwards' }); }); res.append(ol); if (r.note) { const p = el('p', '', L(r.note)); p.style.cssText = 'color:var(--soft);font-size:16px;margin-top:12px'; res.append(p); } }
      else { const t = el('table', 'roll'), h = el('tr'); [['Month', 'Mois'], ['Contract', 'Contrat'], ['Offers', 'Offres']].forEach(c => h.append(el('th', '', L(c)))); t.append(h); r.roll.forEach(([a1, b1, n, c], i) => { const tr = el('tr', c); [a1, b1, n].forEach(v => tr.append(el('td', '', v))); t.append(tr); if (move && !still) tr.animate([{ opacity: 0, transform: 'translateY(-10px)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: i * 60, fill: 'backwards' }); }); res.append(t); }
    }
    answer(land); return map;
  }
  /* rows turn into blocks and fly to the tables */
  async function fly(me) {
    const from = $$('tbody tr:not(.out)', bench).map(t => t.getBoundingClientRect()), b0 = bench.getBoundingClientRect(); bench.style.minHeight = b0.height + 'px'; const map = drawStar(!still); if (still) { bench.style.minHeight = ''; return; }
    bench.style.position = 'relative'; const b = bench.getBoundingClientRect(), to = $$('div', map).map(d => { const r = d.getBoundingClientRect(); return [r.x + r.width / 2 - b.x, r.y + r.height / 2 - b.y]; });
    from.forEach((r, i) => to.forEach(([x, y], j) => { const f = el('i', 'fly'), sx = Math.min(b.width - 20, 30 + (j + .5) * b.width / 6.4), sy = r.y + r.height / 2 - b.y; bench.append(f); f.animate([{ transform: `translate(${sx}px,${sy}px) scale(.3)`, opacity: 0 }, { transform: `translate(${sx}px,${sy}px) scale(1.1)`, opacity: 1, offset: .22 }, { transform: `translate(${(sx + x) / 2 + (j - 2.5) * 22}px,${Math.min(sy, y) - 50}px) rotate(200deg)`, opacity: 1, offset: .62 }, { transform: `translate(${x - 7}px,${y - 7}px) rotate(360deg) scale(.6)`, opacity: .9 }], { duration: 900, delay: i * 34 + j * 26, easing: 'cubic-bezier(.45,0,.35,1)', fill: 'both' }).finished.then(() => f.remove(), () => f.remove()); }));
    await wait(1500); if (me === run) bench.style.minHeight = '';
  }
  function show() { labels(); if (!at) { const w = el('div', 'sheetbox'); w.append(el('div', 'wait', say('Twelve offers are waiting outside.', 'Douze offres attendent dehors.'))); bench.replaceChildren(w); } else if (at === 1) bench.replaceChildren(table(RAW, false)); else if (at === 2) bench.replaceChildren(table(clean, true)); else drawStar(false); }
  next.onclick = async () => {
    const me = ++run, box = $('#mini .play'), y = box.getBoundingClientRect().top; next.disabled = true; if (y > 190 || y < 60) box.scrollIntoView({ behavior: still ? 'auto' : 'smooth' });
    if (at === 0) { at = 1; labels(); bench.replaceChildren(table(RAW, false)); note.textContent = ''; await wait(500); }
    else if (at === 1) { clean = transform(RAW); await cleanUp(me); if (me === run) { at = 2; labels(); } }
    else if (at === 2) { star = load(clean.filter(o => !o.why)); at = 3; labels(); await fly(me); }
    if (me === run) next.disabled = false;
  };
  again.onclick = () => { run++; at = 0; clean = star = null; asked = 0; next.disabled = false; bench.style.minHeight = ''; show(); next.focus(); };
  onLang.push(show);
}

/* ---------- hero desk: ego, your own word, and the button nobody can resist ---------- */
const desk = $('.desk'); let company = ''; try { company = sessionStorage.getItem('company') || ''; } catch {}
if (desk) {
  const out = $('.say span'), flip = $('.flip'), EGO = { modest: [['I CAN', 'HELP'], ['Fine. I’ll behave.', 'D’accord. Je me tiens bien.'], { front: 8, side: 2 }], honest: [null, ['This is the accurate setting.', 'C’est le réglage exact.']], max: [['YOU’RE', 'WELCOME'], ['You turned the dial, not me.', 'C’est vous qui avez tourné le bouton.'], { front: 6, side: 7, crowned: true }] };
  const SLOGAN = phone ? ['I MAKE', 'IT', 'HAPPEN'] : ['I MAKE IT', 'HAPPEN'], LIGHT = { blackout: [hover ? 'The lights are off. You’re holding the lamp.' : 'Lights off. Your finger is the lamp.', hover ? 'Lumières éteintes. C’est vous qui tenez la lampe.' : 'Votre doigt est la lampe.'], studio: ['Lights on. Nothing to hide.', 'Lumières allumées. Rien à cacher.'], gold: ['Subtle, I know.', 'Discret, je sais.'], blueprint: ['This is how I see everything.', 'Voilà comment je vois les choses.'], daylight: ['Suit and tie. I can do that too.', 'Costume-cravate. Je sais faire aussi.'] };
  let line = null, smashed = false; const tell = p => { line = p; out.textContent = p ? say(...p) : ''; flip.hidden = p !== LIGHT[root.dataset.look]; flip.textContent = root.dataset.look === 'blackout' ? say('Turn them on', 'Rallumer') : say('Turn them off', 'Tout éteindre'); };
  onLang.push(() => tell(line)); onLook.push(n => tell(LIGHT[n])); flip.onclick = () => { const b = flip.getBoundingClientRect(); setLook(root.dataset.look === 'blackout' ? 'studio' : 'blackout', b.x + b.width / 2, b.y + b.height / 2); };
  $$('input[name=ego]').forEach(r => r.addEventListener('change', () => { const [w, l, style] = EGO[r.value]; window.blocks?.write(w || SLOGAN, style); tell(l); }));
  const field = $('#yours'), ph = () => { field.placeholder = say('Type your company', 'Votre entreprise'); }; ph(); onLang.push(ph);
  $('form', desk).addEventListener('submit', e => { e.preventDefault(); field.blur(); if (window.blocks?.write(field.value, { front: 0, side: 3 })) { company = field.value.trim(); try { sessionStorage.setItem('company', company); } catch {} wear(); $$('input[name=ego]').forEach(r => { r.checked = false; }); tell(['Looks better already. Now imagine the product.', 'Ça a déjà plus d’allure. Imaginez le produit.']); } else tell(['Give me a word first.', 'Donnez-moi d’abord un mot.']); });
  const smash = () => { if (!window.blocks || still) return; smashed = true; window.blocks.smash(); tell(['Oh no.', 'Oh non.']); };
  $('#smash').addEventListener('click', smash); if (still) $('#smash').hidden = true;
  $('.hero .hold').addEventListener('click', e => { if (e.target === e.currentTarget && scrollY < innerHeight * .3) smash(); });
  root.addEventListener('rebuilt', () => { if (smashed) { smashed = false; tell(['Told you. I make it happen.', 'Je vous l’avais dit. I make it happen.']); } });
}
/* the crown at the end goes to whoever typed their name at the start */
function wear() {
  $$('.wear').forEach(h => { const [en, f] = h.children, a = company ? `Fine, ${company}. You can wear it.` : 'Fine. You can wear it.', b = company ? `D’accord, ${company}. Portez-la.` : 'D’accord. Portez-la.'; en.dataset.t = a; f.dataset.t = b; if (h.classList.contains('cut')) cut(h); else { en.textContent = a; f.textContent = b; } });
  const href = 'mailto:hamzaaboumlik37@gmail.com' + (company ? '?subject=' + encodeURIComponent(say('A project for ', 'Un projet pour ') + company) : ''); $$('.write').forEach(a => { a.href = href; }); if (window.blocks) window.blocks.client(company); else root.dataset.client = company;
}
onLang.push(wear);

/* ---------- copy email ---------- */
$$('.copy').forEach(b => b.addEventListener('click', async () => { const s = $('.said', b.parentElement); try { await navigator.clipboard.writeText('hamzaaboumlik37@gmail.com'); s.textContent = say('Address copied.', 'Adresse copiée.'); } catch { s.textContent = say('Copy it from the line above.', 'Copiez-la depuis la ligne ci-dessus.'); } }));

setLook(root.dataset.look || 'blackout'); setLang(root.dataset.l || 'en');
document.fonts.load('850 60px Anybody').finally(() => { startHeads(); track(); });
}
