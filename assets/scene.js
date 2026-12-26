/* The mountain. Every section of the page owns a small 3D set; the same goats walk from one to the next.
   Sets are drawn straight over the section's flat colour, so the page itself is the sky. */
import * as T from './vendor/three-r188.js';
import { Goat, Breath, load, light, stand, walk, leap, blend } from './goat.js?v=9';

const root = document.documentElement, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => { t = clamp(t); return t * t * (3 - 2 * t); }, seg = (t, a, b) => ease((t - a) / (b - a));
const random = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const asked = new URLSearchParams(location.search).get('quality'), small = Math.min(innerWidth, innerHeight) < 560;
let level = asked === 'low' ? 0 : asked === 'mid' ? 1 : asked === 'high' ? 2 : small || (navigator.hardwareConcurrency || 8) < 5 ? 1 : 2;
const HAIRS = [22000, 46000, 96000], HERD = [3000, 7000, 11000], DPR = [1, 1.4, 1.75];

/* ---------- rock ---------- */
const rockMat = (tone = .5, wind = 0) => new T.ShaderMaterial({ uniforms: { ...light, uTone: { value: tone }, uW: { value: wind } }, side: wind ? T.DoubleSide : 0,
  vertexShader: `uniform float uTime,uW,uWind;varying vec3 vN,vP;varying float vR;void main(){vec4 p=vec4(position,1.);vec3 n=normal;vR=.5;
#ifdef USE_INSTANCING
p=instanceMatrix*p;n=mat3(instanceMatrix)*n;vR=fract(sin(dot(instanceMatrix[3].xyz,vec3(12.9,78.2,37.7)))*4375.5);
#endif
vec4 w=modelMatrix*p;w.xyz+=vec3(1.,.3,.4)*sin(uTime*1.6+w.x*2.+w.y*1.7+vR*4.)*uW*uWind;vN=normalize(mat3(modelMatrix)*n);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `uniform vec3 uInk,uRim,uKey,uKeyDir;uniform float uLit,uRimK,uTone;varying vec3 vN,vP;varying float vR;void main(){vec3 n=normalize(gl_FrontFacing?vN:-vN);float l=max(dot(n,uKeyDir),0.);float grain=.7+.3*sin(vP.y*23.+sin(vP.x*3.+vP.z*2.)*1.6)*sin(vP.y*7.3+vP.x);float up=smoothstep(.55,1.,n.y);gl_FragColor=vec4(uInk+uKey*(l*l*.32*grain*(.6+.8*vR)+up*.05)*uTone*(uLit+.10)+uRim*up*uRimK*.045,1.);
#include <colorspace_fragment>
}` });
const STONE = rockMat(.55), WOOD = rockMat(.35), LEAF = rockMat(.5, .012);
function slab(o, x, y, z, rx, rz, h, R) {
  const n = 9 + (R() * 5 | 0), a0 = R() * 6.28, top = [], bot = []; for (let i = 0; i < n; i++) { const a = a0 + i / n * 6.283, j = .86 + R() * .2, q = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), sq = mix(1, 1 / q, .45), k = .9 + R() * .12; top.push([x + Math.cos(a) * rx * j * sq, y - (R() * .03), z + Math.sin(a) * rz * j * sq]); bot.push([x + Math.cos(a) * rx * j * sq * k, y - h, z + Math.sin(a) * rz * j * sq * k]); }
  const tri = (a, b, c) => o.push(...a, ...b, ...c); for (let i = 0; i < n; i++) { const k = (i + 1) % n; tri([x, y, z], top[k], top[i]); tri(top[i], top[k], bot[i]); tri(top[k], bot[k], bot[i]); }
}
/* layered rock, like the Atlas: ledges come from slabs of different widths */
function cliff(o, x, y, z, w, d, depth, R, { grow = .1, first = .22, sway = .12 } = {}) { let cy = y, cx = x, cw = w, cd = d, h = first, i = 0; while (cy > y - depth) { slab(o, cx, cy, z + (i ? (R() - .5) * .12 : 0), cw, cd, h + .04, R); cy -= h; h = .10 + R() * .30; const j = i++ ? (R() - .5) * .3 : -.05; cw = Math.max(.12, w * (1 + grow * (y - cy)) + j * w * .55); cd = Math.max(.12, d * (1 + grow * (y - cy)) + j * d * .4); cx = x + (R() - .5) * sway; } }
const flat = a => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(a, 3)); g.computeVertexNormals(); g.boundingSphere = new T.Sphere(new T.Vector3(), 99); return g; };
const still3 = (sc, arr, m = STONE) => { const x = new T.Mesh(flat(arr), m); x.frustumCulled = false; sc.add(x); return x; };
const discMat = new T.MeshBasicMaterial({ color: '#fff', depthWrite: false, depthTest: false });
const disc = (sc, r, x, y, z) => { const m = new T.Mesh(new T.CircleGeometry(r, 96), discMat); m.position.set(x, y, z); m.renderOrder = -9; m.frustumCulled = false; sc.add(m); return m; };

/* ---------- camera ---------- */
const cam = new T.PerspectiveCamera(26, 1, .05, 90), TAN = Math.tan(13 * Math.PI / 180);
let W = 1, HH = 1, wide = true;
/* at: what to look at. vh, vw: how much of the world must fit, in goats. side: which half of the page is free */
function frame(at, vh, vw, side = 0, yaw = 0, tilt = 0, up = 0) {
  const asp = W / HH, free = wide ? (side ? .535 : 1) : 1, tall = wide ? 1 : side == null ? .8 : .52, h = Math.max(vh / tall, vw / (asp * free)), d = h / 2 / TAN;
  cam.aspect = asp; cam.position.set(at[0] + Math.sin(yaw) * Math.cos(tilt) * d, at[1] + Math.sin(tilt) * d, at[2] + Math.cos(yaw) * Math.cos(tilt) * d); cam.lookAt(at[0], at[1], at[2]);
  cam.setViewOffset(W, HH, wide ? -side * .205 * W : 0, (wide ? up : side == null ? up * .5 : .235) * HH, W, HH); light.uPx.value = 2 * TAN / HH;
}

/* ---------- what a goat does when nobody asks anything of it ---------- */
let time = 0; const ptr = { x: 0, y: 0, tx: 0, ty: 0, on: false };
function idle(p, s = 0) { const t = time + s * 7.3; p.y += Math.sin(t * 1.85) * .004; p.spine += Math.sin(t * 1.85) * .006; p.neck += Math.sin(t * .7) * .02; p.head += Math.sin(t * .9 + 1) * .02; p.wag += Math.sin(t * 9) * .35 * Math.max(0, Math.sin(t * .8)) ** 8; p.ear += .15 + .1 * Math.sin(t * .5); p.earL = -.7 * Math.max(0, Math.sin(t * 1.1 + 2)) ** 24; p.earR = -.7 * Math.max(0, Math.sin(t * .9)) ** 24; const chew = Math.max(0, Math.sin(t * .33 + s)); p.jaw = (p.jaw || 0) + (chew > .35 ? .055 * (1 + Math.sin(t * 7.5)) : 0); return p; }
const blink = s => { const q = (time * .31 + s * .37) % 1; return q > .965 ? Math.sin((q - .965) / .035 * Math.PI) : 0; };
/* turn the head to the pointer. dir: 1 faces right, -1 faces left */
function look(p, dir, k = 1, base = -.35) { const x = ptr.x * dir; p.yaw = (p.yaw || 0) + (x > 0 ? mix(base, .25, x) : mix(base, -1.12, -x)) * k; p.neck2 += -ptr.y * .12 * k; p.head += -ptr.y * .30 * k; p.roll = (p.roll || 0) + ptr.x * dir * .06 * k; return p; }

/* ---------- sets ---------- */
let G, G2, herd = [], ego = .5, egoNow = .5, butt = -1, onHit = null, born = 0;
const place = (g, sc, x, y, z, ry, s = 1) => { sc.add(g.root); g.root.visible = true; g.root.position.set(x, y, z); g.root.rotation.y = ry; g.root.scale.setScalar(s); };
const SETS = {
  /* sunrise: the head, then the ridiculous place it is standing on */
  head() {
    const sc = new T.Scene(), R = random(41), a = []; cliff(a, .0, 0, 0, .40, .34, 9, R, { grow: .10, first: .16, sway: .1 }); cliff(a, 2.6, -3.1, -1.6, .8, .6, 7, R, { grow: .1 }); still3(sc, a); const air = new Breath(sc);
    return { sc, rest: 0, draw(t) {
      const z = seg(t, .04, .82), p = idle(stand({ feet: { fL: [-.13, 0, 0], fR: [-.19, 0, 0], hL: [.13, 0, 0], hR: [.20, 0, 0] }, y: -.012, spine: -.02 }));
      const low = 1 - z; p.neck -= .30 * low; p.neck2 -= .16 * low; p.head -= .02 * low; p.ear += .55 * low; p.jaw *= 1 - low; look(p, 1, mix(1, .5, z), mix(-.06, -.3, z)); let push = 0;
      if (butt >= 0) { const b = butt, back = seg(b, 0, .30) * (1 - seg(b, .34, .44)), hit = seg(b, .32, .44) * (1 - seg(b, .55, 1)); p.neck += back * .34 - hit * .16; p.neck2 += back * .16 - hit * .20; p.head += back * .25 - hit * .66; p.x += -back * .07 + hit * .07; p.yaw = mix(p.yaw, .15, Math.max(back, hit)); push = hit; p.ear += hit * .8; }
      if (root.classList.contains('intro')) born = time; const rise = still ? 0 : 1 - ease(clamp((time - born) / 1.3)); place(G, sc, 0, 0, 0, mix(-1.02, -.12, z)); G.pose(p); G.blink(blink(1)); G.ego(egoNow); air.from(G, still ? 0 : .38 * (1 - z * .6));
      const big = Math.max(0, egoNow - .5); frame([mix(.36, .05, z) - push * .03, mix(1.20 + big * .10, .35, z), mix(.55, 0, z)], mix(1.16 + big * .35, 5, z), mix((wide ? 1.96 : 1.32) + big * .35, 4.4, z), null, 0, 0, 0);
      if (wide) cam.setViewOffset(W, HH, -mix(.225, .2, z) * W, (mix(.03, 0, z) - rise * 1.1) * HH, W, HH); else cam.setViewOffset(W, HH, -.24 * z * W, (mix(.125, .10, z) - rise * 1.1) * HH, W, HH);
    } };
  },
  /* the same stones, as a pile and as a pyramid */
  stones() {
    const sc = new T.Scene(), R = random(12), N = [], s = .46; [[7, 3], [5, 3], [3, 3], [2, 2]].forEach(([w, d], y) => { for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) N.push([(i - (w - 1) / 2) * s, (y + .5) * s, (j - (d - 1) / 2) * s]); });
    const o = []; { const n = 1; for (const [a, b, c] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) for (const e of [-1, 1]) { const q = (u, v) => { const r = [0, 0, 0]; r[a] = e * .5; r[b] = u * .46; r[c] = v * .46; return r; }; const [A, B, C, D] = [q(-1, -1), q(1, -1), q(1, 1), q(-1, 1)]; e > 0 ? o.push(...A, ...B, ...C, ...A, ...C, ...D) : o.push(...A, ...C, ...B, ...A, ...D, ...C); } const c = []; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) c.push([x, y, z]);
      const f = (p, ax) => p.map((v, i) => i === ax ? v * .5 : v * .46), T3 = (a, b, c2) => { const u = b.map((v, i) => v - a[i]), w = c2.map((v, i) => v - a[i]), m = a.map((v, i) => v + b[i] + c2[i]), x = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; x[0] * m[0] + x[1] * m[1] + x[2] * m[2] > 0 ? o.push(...a, ...b, ...c2) : o.push(...a, ...c2, ...b); };
      for (const p of c) { T3(f(p, 0), f(p, 1), f(p, 2)); for (let k = 0; k < 3; k++) if (p[k] < 0) { const q = [...p]; q[k] = 1; const [i, j] = [0, 1, 2].filter(v => v !== k); T3(f(p, i), f(q, i), f(p, j)); T3(f(q, i), f(q, j), f(p, j)); } } }
    const m = new T.InstancedMesh(flat(o), STONE, N.length); m.frustumCulled = false; sc.add(m); const ground = []; cliff(ground, 0, 0, 0, 2.5, 1.5, 5, random(5), { grow: .03, first: .3, sway: .3 }); still3(sc, ground); disc(sc, 1.55, 1.9, 3.1, -5);
    /* the pile: big ones low, leaning on each other, a few still in the air */
    const mess = N.map((n, i) => { const f = i / N.length, air = i % 7 === 3; return { p: air ? [(R() - .5) * 4.6, 1.2 + R() * 2.4, (R() - .5) * 1.6] : [(R() - .5) * mix(4.4, .7, f ** .8), .16 + f * 1.72, (R() - .5) * mix(1.7, .5, f)], r: [R() * 6, R() * 6, R() * 6], s: air ? .55 + R() * .5 : .8 + R() * .65, air, d: R() * .35 }; });
    const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), Sx = new T.Vector3();
    return { sc, rest: 1, draw(t) {
      const u = clamp((t - .36) / .3), top = 4 * s;
      N.forEach((n, i) => { const a = mess[i], k = ease((u - a.d) / .65), h = Math.sin(k * Math.PI) * .5, fl = a.air ? Math.sin(time * .8 + i) * .12 : Math.sin(time * 1.3 + i) * .006; P.set(mix(a.p[0], n[0], k), mix(a.p[1] + fl, n[1], k) + h, mix(a.p[2], n[2], k)); const w = (1 - k) * (a.air ? 1 + time * .10 : 1); E.set(a.r[0] * w, a.r[1] * w, a.r[2] * w); Q.setFromEuler(E); Sx.setScalar(mix(a.s, 1, k) * s * .985); m.setMatrixAt(i, M.compose(P, Q, Sx)); }); m.instanceMatrix.needsUpdate = true;
      const wob = (1 - u) * (still ? 0 : 1), hop = Math.sin(ease(clamp((u - .1) / .8)) * Math.PI), p = idle(stand({ feet: { fL: [-.05, 0, 0], fR: [-.12, 0, 0], hL: [.05, 0, 0], hR: [.13, 0, 0] } }), 2); p.lean = Math.sin(time * 2.1) * .05 * wob; p.pitch = Math.sin(time * 1.7) * .05 * wob; p.neck -= Math.sin(time * 1.7 + .4) * .08 * wob; if (hop > .02) { const q = leap(.52, 0, 0); q.x = 0; q.y = 0; q.pitch = .12; for (const f in q.feet) q.feet[f] = [f[0] === 'f' ? .06 : -.10, .13, f[0] === 'f' ? -.9 : -.5]; const b = blend(p, q, hop); Object.assign(p, b); } look(p, 1, .45);
      place(G, sc, .05, mix(top + .03, top, u) + hop * .65, 0, -.22, .92); G.pose(p); G.blink(blink(2)); frame([.1, 1.55, 0], 4.5, 4.5, 1, .12, .03);
    } };
  },
  /* noon: goats in an argan tree, one per service */
  tree() {
    const sc = new T.Scene(), R = random(77), o = [], tips = [], V = (...a) => new T.Vector3(...a);
    const limb = (pts, r0, r1, n = 14) => { const at = u => { const k = u * (pts.length - 1), i = Math.min(pts.length - 2, k | 0), f = k - i, p = j => pts[clamp(j, 0, pts.length - 1)], c = (a, b, c2, d) => .5 * (2 * b + (c2 - a) * f + (2 * a - 5 * b + 4 * c2 - d) * f * f + (3 * b - a - 3 * c2 + d) * f * f * f); return V(...[0, 1, 2].map(q => c(p(i - 1)[q], p(i)[q], p(i + 1)[q], p(i + 2)[q]))); }; let prev; const K = 7;
      for (let i = 0; i <= n; i++) { const u = i / n, c = at(u), d = at(Math.min(1, u + .02)).sub(at(Math.max(0, u - .02))).normalize(), s = V(0, 0, 1).cross(d).normalize(), b = d.clone().cross(s), r = mix(r0, r1, u ** .7) * (1 + (R() - .5) * .18), ring = [...Array(K)].map((_, k) => { const a = k / K * 6.283; return c.clone().addScaledVector(s, Math.cos(a) * r).addScaledVector(b, Math.sin(a) * r).toArray(); }); if (prev) for (let k = 0; k < K; k++) { const l = (k + 1) % K; o.push(...prev[k], ...prev[l], ...ring[k], ...prev[l], ...ring[l], ...ring[k]); } prev = ring; } return at; };
    limb([[.15, -.3, 0], [.0, .35, 0], [.16, .9, .05], [0, 1.45, 0]], .34, .22); limb([[-.3, -.3, .1], [-.12, .4, .05], [.02, .95, 0]], .2, .14); limb([[.5, -.3, -.1], [.25, .4, 0], [.1, 1, 0]], .2, .14);
    const PER = [[-1.52, 1.98, .35], [-.62, 3.05, -.25], [1.02, 2.12, .55], [1.75, 3.42, -.55]];
    PER.forEach(([x, y, z], i) => { const s = Math.sign(x), at = limb([[0, 1.3, 0], [x * .35, mix(1.4, y, .42), z * .5], [x - s * .62, y - .10, z], [x, y - .045, z], [x + s * .6, y + .02, z], [x + s * .88, y + .24, z]], .17, .03, 18); for (let k = 0; k < 9; k++) { const u = .3 + R() * .7, a = at(u), b = [a.x + (R() - .5) * 1.1, a.y - .12 - R() * .5 + (u > .93 ? .5 : 0), a.z + (R() - .5) * 1.4]; limb([a.toArray(), [(a.x + b[0]) / 2 + (R() - .5) * .2, (a.y + b[1]) / 2 + .08, (a.z + b[2]) / 2], b], .035, .008, 5); tips.push(b); } });
    for (let k = 0; k < 12; k++) { const a = [(R() - .5) * 1.2, 1.4 + R() * .5, (R() - .5) * .6], b = [a[0] * 3 + (R() - .5), 1.7 + R() * 1.1, a[2] * 2 - .5 - R()]; limb([[0, 1.35, 0], a, b], .06, .01, 7); tips.push(b); }
    still3(sc, o, WOOD); const n = level > 1 ? 9000 : 4200, g = flat([-.5, 0, 0, 0, -.18, .06, .5, 0, 0, -.5, 0, 0, .5, 0, 0, 0, .18, .06]), m = new T.InstancedMesh(g, LEAF, n), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler();
    for (let i = 0; i < n; i++) { const t = tips[i % tips.length], r = Math.pow(R(), .5) * .44, a = R() * 6.28, b = (R() - .5) * 2.2, y = Math.sin(b) * r * .62; let px = t[0] + Math.cos(a) * r * 1.15, py = t[1] + y, pz = t[2] + Math.sin(a) * r; for (const q of PER) if (Math.abs(px - q[0]) < .85 && py > q[1] - .03 && py < q[1] + 1.3 && pz > q[2] - .4) py = q[1] - .06 - R() * .4; E.set(R() * 6, R() * 6, R() * 6); Q.setFromEuler(E); m.setMatrixAt(i, M.compose(V(px, py, pz), Q, V(1, 1, 1).multiplyScalar(.10 + R() * .09))); } m.frustumCulled = false; sc.add(m);
    const ground = []; cliff(ground, .1, 0, -.2, 2.3, 1.7, 5, random(9), { grow: .03, first: .16, sway: .3 }); still3(sc, ground);
    return { sc, rest: .1, draw(t, sec) {
      const at = still ? -1 : +(sec.dataset.step ?? 0); let fx = 0, fy = 0; PER.forEach(([x, y, z], i) => { const g = herd[i], on = this.kk[i] = mix(this.kk[i], i === at ? 1 : 0, still ? 1 : .08), left = i === 0 || i === 2, dir = left ? 1 : -1; const p = idle(stand({ feet: { fL: [-.06, 0, 0], fR: [-.14, 0, 0], hL: [.10, 0, 0], hR: [.16, 0, 0] }, y: -.01 }), i * 3 + 1);
        const graze = 1 - on; const low = [.25, 1, .1, .55][i] * graze; p.neck += -.62 * low + .06 * on; p.neck2 += -.42 * low; p.head += -.15 * low + .12 * on; p.yaw = -.95 * on * dir; p.tail += .5 * on; place(g, sc, x + (left ? .02 : -.02), y, z, left ? -.1 : Math.PI + .1, .82); g.pose(p); g.ego([.42, .62, .3, .75][i]); fx += x * on; fy += y * on; });
      frame([.0 + fx * .10, 2.12 + (fy ? (fy - 2.6) * .10 : 0), 0], 5.1, 6.2, 1, fx * .03, .01);
    }, kk: [0, 0, 0, 0] };
  },
  /* afternoon: a crowd that learns to queue */
  line() {
    const sc = new T.Scene(), R = random(23), a = []; for (let i = 0; i < 6; i++) cliff(a, -1.68 + i * 1.5, -.0 - (i % 2) * .015, -.1, i ? 1.05 : .86, 1.5, 5, R, { grow: .02, first: .2, sway: .25 }); still3(sc, a); disc(sc, 1.45, .2, 1.5, -6);
    const from = [[-1.75, .5, 2.7, .95], [1.75, -.9, 3.4, 1], [-.45, -1.0, .5, .95], [.95, .75, -.8, 1]], slot = [1.62, .44, -.74, -1.92];
    const order = [1, 3, 2, 0];
    return { sc, rest: .99, draw(t) {
      const u = seg(t, .22, .60), end = seg(t, .82, .95);
      order.forEach((gi, s) => { const g = herd[gi], f = from[gi], k = ease(clamp((u - s * .05) / .8)), turn = Math.sin(clamp(k) * Math.PI), x = mix(f[0], slot[s], k), z = mix(f[1], 0, k); let ry = mix(f[2], 0, seg(k, .55, 1)); if (k > 0 && k < 1) ry = mix(ry, Math.atan2(-(0 - f[1]), slot[s] - f[0]), turn * .8);
        const dist = Math.hypot(slot[s] - f[0], f[1]) * k, march = still ? 0 : seg(t, .60, .66) * (1 - end), ph = dist / .66 + (this.m || 0) + s * .31, moving = Math.max(turn > .05 ? 1 : 0, march), w = walk(ph, .42), q = idle(stand(), gi); if (k < .5) { const gr = 1 - k * 2; q.neck -= .5 * gr * (gi % 2); q.neck2 -= .4 * gr * (gi % 2); } const p = blend(q, w, moving); if (s === 0) { p.yaw += -1.25 * end; p.neck += .1 * end; } place(g, sc, x, 0, z, ry, f[3]); g.pose(p); g.ego([.5, .8, .35, .55][gi] ?? .5); });
      this.m = (this.m || 0) + (still ? 0 : dt * .9 * seg(t, .60, .66) * (1 - end));
      { const g = herd[5], l = seg(t, .34, .56), p = l > 0 ? leap(l, 2.1, -3.4) : idle(stand(), 5); place(g, sc, -.35, 0, .85, -1.0, .8); g.root.visible = l < .99; g.pose(p); g.ego(0); }
      frame([-.04, .70, 0], 3.3, 5.1, 1, -.06, .05);
    } };
  },
  /* sunset: two sides find out they are a match */
  duel() {
    const sc = new T.Scene(), R = random(8), a = []; cliff(a, -1.45, 0, 0, 1.16, .9, 6, R, { grow: 0, first: .24, sway: .12 }); cliff(a, 1.75, 0, 0, 1.55, .9, 6, R, { grow: .02, first: .24, sway: .12 }); still3(sc, a); disc(sc, 1.5, 0, 1.12, -4);
    const D = new T.InstancedMesh(new T.IcosahedronGeometry(.018, 0), STONE, 46), M = new T.Matrix4(), dust = [...Array(46)].map(() => [(R() - .5) * 2.4, R() * 2.2 + .4, (R() - .5) * 1.6, .5 + R()]); D.frustumCulled = false; sc.add(D);
    return { sc, rest: .72, draw(t) {
      const near = seg(t, .02, .34), rear = seg(t, .30, .50), hit = seg(t, .54, .62), calm = seg(t, .80, .98);
      [[G, -1], [G2, 1]].forEach(([g, s]) => { const x = mix(2.45, 1.18, near), w = walk(near * 2.6 + (s > 0 ? .4 : 0), .42), base = blend(idle(stand(), s + 3), w, near > .01 && near < .99 ? 1 : 0), up = leap(.30, 0, .9); up.x = -.10; up.y = -.03; up.pitch = .62; up.neck = -.35; up.neck2 = -.3; up.head = -.45; for (const f of ['hL', 'hR']) up.feet[f] = base.feet[f];
        const c = stand({ x: .10, y: -.10, pitch: -.03, spine: -.02, neck: -.52, neck2: -.34, head: -.50, ear: .9, tail: .4, feet: { fL: [.10, 0, 0], fR: [-.02, 0, 0], hL: [-.16, 0, 0], hR: [.02, 0, 0] } }); let p = blend(base, up, rear); p = blend(p, c, hit); if (calm) p = blend(p, look(idle(stand(), s + 3), 1, 0), calm); const shove = hit * (1 - calm) * (still ? 0 : Math.sin(time * 2.6) * .025);
        place(g, sc, s * (x - hit * .02 + calm * .16) + shove, 0, 0, s < 0 ? -.02 : Math.PI + .02); g.pose(p); g.blink(hit * (1 - calm)); g.ego(s < 0 ? .5 : .62); });
      const e = clamp((t - .585) / .3); dust.forEach((d, i) => D.setMatrixAt(i, M.makeScale(...Array(3).fill(e > 0 && e < 1 ? d[3] * (1 - e) : 0)).setPosition(d[0] * ease(e * 1.4), 1.0 + d[1] * e - 2.6 * e * e, d[2] * e))); D.instanceMatrix.needsUpdate = true; const sh = still ? 0 : Math.max(0, 1 - Math.abs(t - .60) / .03) * .03;
      frame([Math.sin(time * 60) * sh, .92 + Math.cos(time * 47) * sh, 0], 3.2, 4.3, 1, 0, .01);
    } };
  },
  /* dusk: the Game of Life, in the stars */
  stars() {
    const sc = new T.Scene(), a = [], R = random(31); cliff(a, 0, 0, 0, .95, .7, 5, R, { grow: .12, first: .18 }); cliff(a, -1.9, -.75, -.3, 1.1, .8, 4, R, { grow: .08 }); cliff(a, 2.2, -1.1, -.5, 1.2, .8, 4, R, { grow: .08 }); still3(sc, a);
    const C = 144, L = 72, data = new Uint8Array(C * L); let g = new Uint8Array(C * L), old = new Float32Array(C * L); const tex = new T.DataTexture(data, C, L, T.RedFormat); tex.magFilter = tex.minFilter = T.NearestFilter;
    const put = (r, c, rows) => rows.forEach((s, i) => [...s].forEach((ch, j) => { if (ch === 'O') g[((r + i) % L) * C + (c + j) % C] = 1; })), Q = random(3); for (let i = 0; i < 34; i++) put(Q() * L | 0, Q() * C | 0, [['.OO', 'OO.', '.O.'], ['.O.....', '...O...', 'OO..OOO'], ['.O.', '..O', 'OOO'], ['OO', 'OO']][i % 4]);
    const step = () => { const n = new Uint8Array(C * L); let alive = 0; for (let r = 0; r < L; r++) { const u = (r ? r - 1 : L - 1) * C, m = r * C, d = (r < L - 1 ? r + 1 : 0) * C; for (let c = 0; c < C; c++) { const l = c ? c - 1 : C - 1, e = c < C - 1 ? c + 1 : 0, k = g[u + l] + g[u + c] + g[u + e] + g[m + l] + g[m + e] + g[d + l] + g[d + c] + g[d + e]; alive += n[m + c] = k === 3 || (k === 2 && g[m + c]) ? 1 : 0; } } g = n; if (alive < 460) put(Math.random() * L | 0, Math.random() * C | 0, ['.OO', 'OO.', '.O.']); }; for (let i = 0; i < 60; i++) step();
    const mt = new T.ShaderMaterial({ uniforms: { uT: { value: tex }, uC: { value: new T.Vector2(C, L) }, uTime: light.uTime, uCol: { value: new T.Color('#fff') }, uWords: { value: new T.Vector3() } }, transparent: true, depthWrite: false, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform sampler2D uT;uniform vec2 uC;uniform vec3 uCol,uWords;uniform float uTime;varying vec2 vU;void main(){vec2 q=vU*uC,i=floor(q),f=fract(q)-.5;float a=texture2D(uT,(i+.5)/uC).r,h=fract(sin(dot(i,vec2(12.98,78.23)))*43758.5);float r=length(f);float px=fwidth(q.x);float s=smoothstep(.30+px*.5,.30-px*.5,r)*a+smoothstep(.12+px*.5,.12-px*.5,r)*.14*(1.-a);s*=.72+.28*sin(uTime*2.+h*30.);float e=(gl_FragCoord.x-uWords.x)*uWords.y;s*=1.-uWords.z*smoothstep(0.,90.,e);gl_FragColor=vec4(uCol,s);
#include <colorspace_fragment>
}` }), sky = new T.Mesh(new T.PlaneGeometry(29, 14.5), mt); sky.position.set(0, 3.6, -6); sky.renderOrder = -8; sc.add(sky); let tick = 0;
    return { sc, rest: .5, col: mt.uniforms.uCol, draw(t, sec, side) {
      if (!still && time - tick > .13) { tick = time; step(); if (ptr.on && ptr.moved && sec.matches(':hover')) { const v = new T.Vector3(ptr.tx, -(ptr.cy - this.top) / HH * 2 + 1, .5); v.unproject(cam); const dz = (-6 - cam.position.z) / (v.z - cam.position.z), X = cam.position.x + (v.x - cam.position.x) * dz, Y = cam.position.y + (v.y - cam.position.y) * dz, c = Math.floor((X / 29 + .5) * C), r = Math.floor(((Y - 3.6) / 14.5 + .5) * L); if (r > 1 && r < L - 2 && c > 1 && c < C - 2) for (const [i, j] of [[0, 0], [0, 1], [1, 0], [1, -1], [-1, 0]]) g[(r + i) * C + c + j] = 1; ptr.moved = false; } }
      for (let i = 0; i < data.length; i++) { old[i] += (g[i] - old[i]) * (still ? 1 : .22); data[i] = old[i] * 255; } tex.needsUpdate = true;
      const p = idle(stand({ neck: .10, neck2: .16, head: .34, yaw: .2 }), 4); p.yaw += Math.sin(time * .4) * .25; place(G, sc, 0, 0, 0, side < 0 ? -.15 : Math.PI + .15); G.pose(p); G.blink(blink(3)); G.ego(egoNow); frame([0, 1.35, 0], 4.3, 3.8, side, 0, -.06); const px = R3.getPixelRatio(); mt.uniforms.uWords.value.set((side < 0 ? .53 : .47) * W * px, side < 0 ? 1 / px : -1 / px, wide ? .93 : 0);
    } };
  },
  /* night: six ledges. It starts as a kid and lands a little older every time */
  climb() {
    const sc = new T.Scene(), R = random(19), a = [], AGE = [1, .74, .50, .28, .10, 0], SIZE = [.46, .58, .70, .83, .95, 1.08], EGO = [0, .10, .22, .36, .52, .70], GX = [.98, 1.14, 1.32, 1.52, 1.72], GY = [.36, .46, .56, .66, .76], P = [[0, 0]]; GX.forEach((x, i) => P.push([P[i][0] + x, P[i][1] + GY[i]]));
    P.forEach(([x, y], i) => cliff(a, x - .03, y, 0, .30 + .43 * SIZE[i], .30 + .32 * SIZE[i], 5 + y, R, { grow: .015, first: .2, sway: .08 })); const [ex, ey] = P[5]; cliff(a, ex + 1.95, ey + .85, -.4, .9, .8, 9, R, { grow: .05 }); cliff(a, ex + 3.4, ey + 1.9, -.8, 1, .8, 9, R, { grow: .05 }); cliff(a, -1.3, -.7, -.4, .8, .7, 5, R, { grow: .05 }); still3(sc, a); disc(sc, .62, ex + 2.1, ey + 1.8, -7); const air = new Breath(sc);
    return { sc, rest: .99, draw(t) {
      let k = 0, u = 0; for (let i = 0; i < 5; i++) { const c = (i + 1) / 6; if (t > c - .065) { k = i; u = clamp((t - c + .065) / .13); } } const A = P[k], B = P[k + 1], q = u > 0 && u < 1, g = ease((u - .15) / .7), at = u >= 1 ? k + 1 : k + g, f = at - (at | 0), i0 = Math.min(5, at | 0), i1 = Math.min(5, i0 + 1), val = l => mix(l[i0], l[i1], f), size = val(SIZE), age = val(AGE); G.young(age); G.ego(val(EGO));
      const p = q ? leap(u, (B[0] - A[0]) / size, (B[1] - A[1]) / size, G) : idle(stand(), 6), o = u >= 1 ? B : A;
      if (!q) { const kid = clamp((age - .4) / .5); p.wag += Math.sin(time * 15) * .4 * kid; p.tail += .25 * kid; p.head += .06 * kid; if (kid > .3 && !still) { const c = (time * .42) % 1; if (c < .30) { const h = leap(c / .30, 0, 0, G); h.y *= .75; h.lean = Math.sin(c / .3 * Math.PI) * .10; Object.assign(p, h); } } look(p, 1, .5); if (age < .2) { p.neck -= .16; p.neck2 -= .08; p.ear += .4; } }
      place(G, sc, o[0], o[1], 0, -.05 - .15 * age, size); G.pose(p); G.blink(blink(4)); air.from(G, still ? 0 : .30 * (1 - age));
      const w = clamp((t - .06) / .84) * 5, i = Math.min(4, w | 0), h = w - i, cx = mix(P[i][0], P[i + 1][0], h), cy = mix(P[i][1], P[i + 1][1], h), z = mix(SIZE[i], SIZE[i + 1], h); frame([cx + .15 * z, cy + .42 + .24 * z, 0], mix(2.05, 3.95, (z - .46) / .62), mix(2.0, 3.5, (z - .46) / .62), 1, 0, .02);
    }, done() { G.young(0); } };
  },
  /* the summit, under the moon */
  summit() {
    const sc = new T.Scene(), R = random(64), a = []; cliff(a, 0, 0, 0, .55, .5, 6, R, { grow: .34, first: .16 }); cliff(a, -1.5, -1.25, -.5, .9, .7, 5, R, { grow: .3 }); cliff(a, 1.8, -1.7, -.6, .9, .7, 5, R, { grow: .3 }); still3(sc, a); disc(sc, 1.7, .12, 1.0, -4); const air = new Breath(sc);
    return { sc, rest: .5, draw() { const p = look(idle(stand({ feet: { fL: [-.02, 0, 0], fR: [-.10, 0, 0], hL: [.05, 0, 0], hR: [.14, 0, 0] }, neck: .06 }), 5), -1, .9, -.2); p.yaw *= -1; place(G, sc, 0, 0, 0, Math.PI + .2); p.neck -= .14; p.neck2 -= .08; p.ear += .4; G.pose(p); G.blink(blink(5)); G.ego(egoNow); air.from(G, still ? 0 : .4); frame([.0, .92, 0], 4.05, 3.6, 1, 0, -.02); } };
  }
};

/* ---------- the page drives it ---------- */
let R3, dt = 0, before = 0, slow = 0, frames = 0; const parts = [], C1 = new T.Color();
function style(p) { const c = getComputedStyle(p.e), v = n => c.getPropertyValue(n).trim(); p.look = { rim: v('--rim') || '#fff', key: v('--key') || '#ffd9a8', disc: v('--disc') || '#fff', lit: +v('--lit') || 0, eye: v('--eye') || '#ffb347', glow: +v('--glare') || 1.15, rimk: +v('--rimk') || .4, ink: v('--goat') || '#0b0908' }; }
function size() { W = innerWidth; HH = $('#stage').clientHeight || innerHeight; wide = W / HH > .95 && W > 900; R3.setPixelRatio(Math.min(devicePixelRatio || 1, DPR[level])); R3.setSize(W, HH, false); }
let snap = still;
function render() {
  const now = performance.now();
  const vh = innerHeight, H = R3.domElement.clientHeight; let any = false; R3.setScissorTest(false); R3.clear();
  for (const p of parts) {
    const b = p.e.getBoundingClientRect(); if (b.bottom < 1 || b.top > vh || !b.height) continue; const hold = p.pin && !still ? H : Math.min(b.height, H * 1.0), top = p.pin && !still ? clamp(0, b.top, b.bottom - vh) : b.top + (wide ? Math.max(0, (b.height - hold) / 2) * clamp((-b.top + vh) / (b.height + vh) * 2, 0, 2) : 0);
    const y0 = Math.max(b.top, 0), y1 = Math.min(b.bottom, H); if (y1 <= y0) continue;
    const t = still ? p.s.rest : p.pin ? clamp(-b.top / Math.max(1, b.height - vh)) : p.e.matches('.case') ? clamp(.02 + (time - born) * .16 + Math.max(0, -b.top) / b.height * .3, 0, .78) : clamp((vh - b.top) / (vh + b.height));
    const smooth = p.t != null && !snap && now - p.seen < 400 && Math.abs(t - p.t) < .5; p.t = smooth ? p.t + (t - p.t) * (1 - Math.exp(-dt * 8)) : t; p.seen = now; HH = hold; const l = p.look; light.uRim.value.set(l.rim); light.uKey.value.set(l.key); light.uInk.value.set(l.ink); light.uLit.value = l.lit; light.uRimK.value = l.rimk; light.uEye.value.set(l.eye); light.uGlow.value = l.glow; discMat.color.set(l.disc); if (p.s.col) p.s.col.value.set(l.disc);
    p.s.top = top; if (G.y) G.young(0); p.s.draw(p.t, p.e, p.e.classList.contains('r') ? -1 : 1); cam.updateProjectionMatrix();
    R3.setViewport(0, H - top - hold, W, hold); R3.setScissor(0, H - y1, W, y1 - y0); R3.setScissorTest(true); R3.render(p.s.sc, cam); any = true;
  }
  HH = H; return any;
}
function loop(now) {
  if (!still) requestAnimationFrame(loop); if (document.hidden) { before = now; return; }
  dt = Math.min(.05, (now - before) / 1000 || 0); const raw = now - before; before = now; time += dt; light.uTime.value = time; ptr.x += (ptr.tx - ptr.x) * (1 - Math.exp(-dt * 5)); ptr.y += (ptr.ty - ptr.y) * (1 - Math.exp(-dt * 5)); egoNow += (ego - egoNow) * (1 - Math.exp(-dt * 7)); if (Math.abs(ego - egoNow) < .004) egoNow = ego;
  if (butt >= 0) { const b = butt; butt += dt / 1.35; if (b < .40 && butt >= .40) onHit?.(); if (butt >= 1) butt = -1; }
  const any = render();
  /* slow device: fewer hairs, fewer pixels */
  if (any && !asked && raw < 400) { frames++; slow = slow * .95 + raw * .05; if (frames > 70 && slow > 30 && level > 0) { level--; frames = 0; slow = 16; quality(); size(); } }
}
function quality() { const n = HAIRS[level]; G.fur.geometry.instanceCount = Math.min(G.fur.geometry.instanceCount, n); if (herd[0]) herd[0].fur.geometry.instanceCount = Math.min(herd[0].fur.geometry.instanceCount, HERD[level]); }

async function start() {
  const canvas = $('#stage'); try { R3 = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch { root.classList.add('no3d'); return; }
  R3.autoClear = false; R3.setClearColor(0, 0); await load(new URL('.', import.meta.url).href);
  const need = new Set($$('[data-stage]').map(e => e.dataset.stage)); G = new Goat({ hairs: HAIRS[level] }); if (need.has('duel')) G2 = new Goat({ hairs: HAIRS[level] }); if (need.has('tree') || need.has('line')) herd = [...Array(6)].map(() => new Goat({ hairs: HERD[level], lo: true, eyes: false }));
  $$('[data-stage]').forEach(e => { const f = SETS[e.dataset.stage]; if (!f) return; const p = { e, pin: e.classList.contains('pin'), s: f.call({}) }; style(p); parts.push(p); });
  size(); addEventListener('resize', () => { size(); if (still) render(); }); window.goat = { ego(v) { ego = v; if (still) { egoNow = v; render(); } }, butt(f) { if (butt >= 0) return; onHit = f; butt = 0; }, restyle() { parts.forEach(style); if (still) render(); } };
  addEventListener('pointermove', e => { ptr.tx = e.clientX / innerWidth * 2 - 1; ptr.ty = e.clientY / innerHeight * 2 - 1; ptr.cy = e.clientY; ptr.on = e.pointerType === 'mouse'; ptr.moved = true; }, { passive: true }); document.addEventListener('pointerleave', () => { ptr.tx = 0; ptr.ty = 0; ptr.on = false; });
  canvas.addEventListener('webglcontextlost', () => { root.classList.add('no3d'); dispatchEvent(new Event('view')); });
  root.classList.add('ready'); dispatchEvent(new Event('view')); before = performance.now(); born = 0; if (still) { render(); addEventListener('scroll', () => requestAnimationFrame(render), { passive: true }); } else requestAnimationFrame(loop);
}
window.stageTest = { set(o) { if ('time' in o) { time = o.time; light.uTime.value = time; } if ('ego' in o) ego = egoNow = o.ego; if ('butt' in o) butt = o.butt; if (o.ptr) [ptr.x, ptr.y] = [ptr.tx, ptr.ty] = o.ptr; snap = true; render(); snap = still; } };
start().catch(e => { console.error(e); root.classList.add('no3d'); dispatchEvent(new Event('view')); });
