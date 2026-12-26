/* The goat. An original model: mesh, skeleton and fur fields come from goat.bin, everything that moves is here.
   Units: 1 = height at the withers. x is forward, y is up, z is the goat's left. */
import * as T from './vendor/three.js';

const S = 1.5, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
let DATA;
export async function load(base = 'assets/') {
  const [meta, buf] = await Promise.all([fetch(base + 'goat.json').then(r => r.json()), fetch(base + 'goat.bin').then(r => r.arrayBuffer())]);
  const read = m => ({ n: m.verts, pos: new Int16Array(buf, m.pos, m.verts * 3), nor: new Int8Array(buf, m.nor, m.verts * 3), comb: new Int8Array(buf, m.comb, m.verts * 3), fur: new Uint8Array(buf, m.fur, m.verts), shade: new Uint8Array(buf, m.shade, m.verts), si: new Uint8Array(buf, m.si, m.verts * 4), sw: new Uint8Array(buf, m.sw, m.verts * 4), idx: new Uint16Array(buf, m.idx, m.tris * 3) });
  DATA = { hi: read(meta.hi), lo: read(meta.lo), bones: meta.bones, head: meta.head };
  DATA.at = Object.fromEntries(meta.bones.map(b => [b[0], b[2]]));
  return DATA;
}

/* ---------- light: one ink colour, a rim from the sky, a key light that can be turned up ---------- */
export const light = { uInk: { value: new T.Color('#0b0908') }, uRim: { value: new T.Color('#ffffff') }, uKey: { value: new T.Color('#ffd9a8') }, uKeyDir: { value: new T.Vector3(.4, .7, .6).normalize() }, uRimDir: { value: new T.Vector3(-.5, .6, -.6).normalize() }, uLit: { value: .12 }, uRimK: { value: .5 }, uTime: { value: 0 }, uPx: { value: .001 }, uWind: { value: 1 } };
const LIGHT = `uniform vec3 uInk,uRim,uKey,uKeyDir,uRimDir;uniform float uLit,uRimK;
vec3 shadeIt(vec3 n,vec3 v,vec3 base,float occ){float l=max(dot(n,uKeyDir)*.62+.38,0.);float r=pow(1.-max(dot(n,v),0.),3.2)*smoothstep(-.35,.75,dot(n,uRimDir));return uInk+base*uKey*l*l*uLit*occ+uRim*r*uRimK*occ;}`;
const SKIN = '#include <skinning_pars_vertex>\n';
const bodyMat = () => new T.ShaderMaterial({
  uniforms: light,
  vertexShader: `${SKIN} attribute float aShade;varying vec3 vN,vV;varying float vS;void main(){vec3 objectNormal=normal;
#include <skinbase_vertex>
#include <skinnormal_vertex>
vec3 transformed=position*${S.toFixed(1)};
#include <skinning_vertex>
vN=normalize(mat3(modelMatrix)*objectNormal);vec4 w=modelMatrix*vec4(transformed,1.);vV=cameraPosition-w.xyz;vS=aShade;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `${LIGHT} varying vec3 vN,vV;varying float vS;void main(){gl_FragColor=vec4(shadeIt(normalize(vN),normalize(vV),mix(vec3(.05,.04,.035),vec3(.5,.36,.24),vS),.55),1.);
#include <colorspace_fragment>
}` });
const furMat = () => new T.ShaderMaterial({
  uniforms: light, side: T.DoubleSide,
  vertexShader: `${SKIN} attribute vec4 aPos,aNor,aComb;uniform float uTime,uPx,uWind;varying vec3 vN,vV,vD;varying float vS,vT;
void main(){float t=position.y,side=position.x,len=aComb.w*.2,rnd=aNor.w;vec3 n=normalize(aNor.xyz),c=normalize(aComb.xyz);
float r2=fract(rnd*57.31+.5)-.5,r3=fract(rnd*91.7+.5)-.5;vec3 s=cross(n,c);vec3 cc=normalize(c+s*r2*.55+n*(r3*.25+.05));len*=.72+abs(r3)*1.1;
vec3 objectNormal=n;vec3 transformed=aPos.xyz*${S.toFixed(1)}+(n*(.42*t-.12*t*t)+cc*(.35*t+.62*t*t))*len;vec3 dir=normalize(n*(.42-.24*t)+cc*(.35+1.24*t));
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <skinning_vertex>
#ifdef USE_SKINNING
dir=(skinMatrix*vec4(dir,0.)).xyz;
#endif
vec4 w=modelMatrix*vec4(transformed,1.);vec3 d=normalize(mat3(modelMatrix)*dir);vN=normalize(mat3(modelMatrix)*objectNormal);
float g=sin(uTime*1.7+w.x*5.+w.y*3.)+.5*sin(uTime*3.9+w.x*11.+rnd*3.);w.xyz+=vec3(-1.,-.15,.25)*g*uWind*len*len*t*t*1.3;w.y-=len*len*t*t*1.6;
vV=cameraPosition-w.xyz;float dist=length(vV);float wd=max(.0011+len*.013,uPx*dist*.62)*(1.-t*.86);w.xyz+=normalize(cross(d,vV))*side*wd;vD=d;vS=aPos.w;vT=t;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `${LIGHT} varying vec3 vN,vV,vD;varying float vS,vT;void main(){vec3 v=normalize(vV),d=normalize(vD);vec3 n=normalize(vN);float k=dot(d,uKeyDir);float sp=sqrt(max(0.,1.-k*k));vec3 base=mix(vec3(.06,.045,.04),vec3(.72,.5,.32),vS)*(.55+.75*vT);vec3 c=shadeIt(n,v,base*(.45+.75*sp),.35+.65*vT);gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}` });
const hornMat = () => new T.ShaderMaterial({ uniforms: light, vertexShader: `varying vec3 vN,vV;varying float vS;attribute float aShade;void main(){vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vV=cameraPosition-w.xyz;vS=aShade;gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: `${LIGHT} varying vec3 vN,vV;varying float vS;void main(){vec3 n=normalize(vN),v=normalize(vV);vec3 c=shadeIt(n,v,mix(vec3(.10,.08,.07),vec3(.62,.5,.38),vS),mix(.35,1.,vS));float h=pow(max(dot(n,normalize(uKeyDir+v)),0.),26.);gl_FragColor=vec4(c+uKey*h*uLit*.35*vS,1.);
#include <colorspace_fragment>
}` });
const eyeMat = side => new T.ShaderMaterial({ uniforms: { ...light, uSide: { value: side }, uBlink: { value: 0 }, uGlow: light.uGlow ??= { value: .55 } }, vertexShader: `varying vec3 vP,vN,vV;void main(){vP=normalize(position);vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vV=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: `${LIGHT} uniform float uSide,uBlink,uGlow;varying vec3 vP,vN,vV;void main(){vec2 q=vP.xy;float out_=vP.z*uSide;float iris=smoothstep(.86,.78,length(q))*step(0.,out_);float slot=smoothstep(.06,.0,max(abs(q.x)-.46,abs(q.y)-.17));vec3 c=mix(vec3(.02),mix(vec3(.95,.58,.12),vec3(.45,.2,.04),smoothstep(.2,.8,length(q))),iris*(1.-slot));float lid=step(abs(q.y+.05),.86*(1.-uBlink));vec3 h=normalize(uKeyDir+normalize(vV));float sp=pow(max(dot(normalize(vN),h),0.),90.);c=c*uGlow+vec3(1.)*sp*.9;gl_FragColor=vec4(mix(uInk,c,lid),1.);
#include <colorspace_fragment>
}` });
const MAT = {}, mat = (k, f) => MAT[k] ??= f();

function bodyGeo(d) {
  const g = new T.BufferGeometry(), a = (n, v, s, z = true) => g.setAttribute(n, new T.BufferAttribute(v, s, z));
  a('position', d.pos, 3); a('normal', d.nor, 3); a('aShade', d.shade, 1); a('skinIndex', d.si, 4, false); a('skinWeight', d.sw, 4); g.setIndex(new T.BufferAttribute(d.idx, 1)); return g;
}
/* hairs are scattered over the mesh, more of them where the coat is short */
function furGeo(d, count) {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, n = d.idx.length / 3, cum = new Float32Array(n); let sum = 0; const p = d.pos;
  for (let i = 0; i < n; i++) {
    const a = d.idx[i * 3], b = d.idx[i * 3 + 1], c = d.idx[i * 3 + 2], len = (d.fur[a] + d.fur[b] + d.fur[c]) / 765 * .2, ux = p[b * 3] - p[a * 3], uy = p[b * 3 + 1] - p[a * 3 + 1], uz = p[b * 3 + 2] - p[a * 3 + 2], vx = p[c * 3] - p[a * 3], vy = p[c * 3 + 1] - p[a * 3 + 1], vz = p[c * 3 + 2] - p[a * 3 + 2];
    const ar = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) * 1e-6; sum += len < .002 ? 0 : ar * (.35 + Math.min(4, .035 / len) + (len > .1 ? 5 : 0)); cum[i] = sum;
  }
  const P = new Int16Array(count * 4), N = new Int8Array(count * 4), C = new Int8Array(count * 4), I = new Uint8Array(count * 4), W = new Uint8Array(count * 4);
  for (let k = 0; k < count; k++) {
    const r = rnd() * sum; let lo = 0, hi = n - 1; while (lo < hi) { const m = lo + hi >> 1; if (cum[m] < r) lo = m + 1; else hi = m; }
    let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const t = [d.idx[lo * 3], d.idx[lo * 3 + 1], d.idx[lo * 3 + 2]], w = [1 - u - v, u, v], top = t[w.indexOf(Math.max(...w))];
    for (let j = 0; j < 3; j++) { P[k * 4 + j] = p[t[0] * 3 + j] * w[0] + p[t[1] * 3 + j] * w[1] + p[t[2] * 3 + j] * w[2]; N[k * 4 + j] = d.nor[t[0] * 3 + j] * w[0] + d.nor[t[1] * 3 + j] * w[1] + d.nor[t[2] * 3 + j] * w[2]; C[k * 4 + j] = d.comb[t[0] * 3 + j] * w[0] + d.comb[t[1] * 3 + j] * w[1] + d.comb[t[2] * 3 + j] * w[2]; }
    P[k * 4 + 3] = (d.shade[t[0]] * w[0] + d.shade[t[1]] * w[1] + d.shade[t[2]] * w[2]) * (.75 + rnd() * .5) / 255 * 32767 * .8; N[k * 4 + 3] = rnd() * 254 - 127; C[k * 4 + 3] = (d.fur[t[0]] * w[0] + d.fur[t[1]] * w[1] + d.fur[t[2]] * w[2]) / 255 * 127;
    for (let j = 0; j < 4; j++) { I[k * 4 + j] = d.si[top * 4 + j]; W[k * 4 + j] = d.sw[top * 4 + j]; }
  }
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, .5, 0, 1, .5, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
  const a = (n, v, z = true) => g.setAttribute(n, new T.InstancedBufferAttribute(v, 4, z)); a('aPos', P); a('aNor', N); a('aComb', C); a('skinIndex', I, false); a('skinWeight', W); g.instanceCount = count; return g;
}
/* horns are drawn from one number: the ego */
function hornGeo(ego, side, lo) {
  const R = lo ? 26 : 90, K = lo ? 7 : 14, g = new T.BufferGeometry(), pos = new Float32Array((R + 1) * K * 3), sh = new Float32Array((R + 1) * K), idx = [];
  const L = ego < .5 ? mix(.09, .60, ego * 2) : mix(.60, 1.30, ego * 2 - 1), turn = ego < .5 ? mix(.35, 2.35, ego * 2) : mix(2.35, 6.3, ego * 2 - 1), r0 = mix(.022, .041, Math.min(1, ego * 1.5)), rings = Math.round(L * 34);
  let x = 0, y = -.02, z = 0; const dl = L / R;
  for (let i = 0; i <= R; i++) {
    const u = i / R, h = 1.62 + turn * Math.pow(u, .92), out = .20 + .55 * u * (ego > .5 ? 1 + (ego - .5) * 1.4 : 1); const dx = Math.cos(h), dy = Math.sin(h);
    const f = (u * rings) % 1, rid = u < .84 ? Math.pow(Math.sin(f * Math.PI), .6) : .8, taper = Math.pow(1 - u, .62) * .93 + .07 * (1 - u), r = r0 * taper * (.86 + .16 * rid);
    for (let k = 0; k < K; k++) { const a = k / K * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = (i * K + k) * 3, n = 1 + .10 * Math.cos(2 * a); pos[q] = x - dy * c * r * 1.22 * n; pos[q + 1] = y + dx * c * r * 1.22 * n; pos[q + 2] = (z + s * r * .8 * n) * side; sh[i * K + k] = clamp(rid * .8 + .1) * (.55 + .45 * u); }
    const m = Math.hypot(1, out * .42); x += dx * dl / m; y += dy * dl / m; z += out * .42 * dl / m;
    if (i < R) for (let k = 0; k < K; k++) { const a = i * K + k, b = i * K + (k + 1) % K, c = a + K, d = b + K; side > 0 ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c); }
  }
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('aShade', new T.BufferAttribute(sh, 1)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const GEO = {};
/* ---------- a goat ---------- */
export class Goat {
  constructor({ hairs = 60000, lo = false, ego = .5, eyes = !lo } = {}) {
    const D = DATA, m = lo ? D.lo : D.hi, key = (lo ? 'lo' : 'hi'); this.root = new T.Group(); this.lo = lo; this.b = {}; this.a = {};
    const bones = D.bones.map(([n, p, r]) => { const b = new T.Bone(); b.name = n; const q = p < 0 ? [0, 0, 0] : D.bones[p][2]; b.position.set(r[0] - q[0], r[1] - q[1], r[2] - q[2]); this.b[n] = b; b.rest = b.position.clone(); return b; });
    D.bones.forEach(([, p], i) => (p < 0 ? this.root : bones[p]).add(bones[i])); this.root.updateMatrixWorld(true);
    const inv = D.bones.map(([, , r]) => new T.Matrix4().makeTranslation(-r[0], -r[1], -r[2])), sk = this.skeleton = new T.Skeleton(bones, inv);
    const add = (g, mt) => { const s = new T.SkinnedMesh(g, mt); s.boundingSphere = new T.Sphere(); s.frustumCulled = false; s.bindMode = 'attached'; s.bind(sk, new T.Matrix4()); this.root.add(s); return s; };
    this.body = add(GEO[key] ??= bodyGeo(m), mat('body', bodyMat)); if (hairs) this.fur = add(GEO[key + hairs] ??= furGeo(m, hairs), mat('fur', furMat));
    this.horn = [1, -1].map(s => { const h = new T.Mesh(new T.BufferGeometry(), mat('horn', hornMat)), q = D.head.horn, o = D.at.head; h.position.set(q[0] - o[0], q[1] - o[1], q[2] * s); h.rotation.z = D.head.angle * .75; h.frustumCulled = false; this.b.head.add(h); return h; }); this.ego(ego);
    if (eyes) this.eye = [1, -1].map(s => { const e = new T.Mesh(GEO.eye ??= new T.SphereGeometry(.0148, 24, 16), eyeMat(s)), q = D.head.eye[0], o = D.at.head; e.position.set(q[0] - o[0], q[1] - o[1], q[2] * s); e.rotation.z = D.head.angle * .4; e.frustumCulled = false; this.b.head.add(e); return e; });
    this.pose(stand());
  }
  ego(v) { const q = Math.round(clamp(v) * 60); if (this.q === q) return; this.q = q; this.horn.forEach((h, i) => { const k = `h${q}${i}${this.lo}`; h.geometry = GEO[k] ??= hornGeo(q / 60, i ? -1 : 1, this.lo); }); }
  blink(v) { this.eye?.forEach(e => { e.material.uniforms.uBlink.value = v; }); }
  /* p: x,y,pitch of the hips; spine,neck,neck2,head,jaw,tail,ear bends; yaw,roll,tilt of the head; feet as [x, y, angle] on the ground plane */
  pose(p) {
    const b = this.b, at = DATA.at, rot = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)], G = {};
    const chain = (n, par, a) => { const q = G[par], r = rot(at[n][0] - at[par][0], at[n][1] - at[par][1], q.a); G[n] = { x: q.x + r[0], y: q.y + r[1], a: q.a + a }; b[n].rotation.z = a; };
    G.hips = { x: at.hips[0] + p.x, y: at.hips[1] + p.y, a: p.pitch }; b.hips.position.set(G.hips.x, G.hips.y, 0); b.hips.rotation.set(p.lean || 0, 0, p.pitch);
    chain('spine', 'hips', p.spine); chain('chest', 'spine', p.spine2 ?? p.spine); chain('neck', 'chest', p.neck); chain('neck2', 'neck', p.neck2);
    const y = p.yaw || 0; b.neck.rotation.set(0, y * .28, p.neck, 'YZX'); b.neck2.rotation.set(0, y * .32, p.neck2, 'YZX'); b.head.rotation.set(p.roll || 0, y * .40, p.head, 'YZX'); b.jaw.rotation.z = -(p.jaw || 0); b.tail.rotation.set(p.wag || 0, 0, p.tail || 0); b.earL.rotation.set(0, (p.ear || 0) + (p.earL || 0), 0); b.earR.rotation.set(0, -(p.ear || 0) - (p.earR || 0), 0);
    const ik = (ax, ay, tx, ty, l1, l2, bend) => { let dx = tx - ax, dy = ty - ay, d = Math.hypot(dx, dy); const m = (l1 + l2) * .9995; if (d > m) d = m; if (d < Math.abs(l1 - l2) + .02) d = Math.abs(l1 - l2) + .02; const base = Math.atan2(dy, dx), c = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)); const a1 = base + bend * c, kx = ax + Math.cos(a1) * l1, ky = ay + Math.sin(a1) * l1; return [a1, Math.atan2(ay + Math.sin(base) * d - ky, ax + Math.cos(base) * d - kx), kx, ky]; };
    const seg = (m, n) => [at[n][0] - at[m][0], at[n][1] - at[m][1]], ang = v => Math.atan2(v[1], v[0]), len = v => Math.hypot(v[0], v[1]);
    for (const s of ['L', 'R']) {
      { const f = p.feet['f' + s], sh = 'fsh' + s, el = 'fel' + s, kn = 'fkn' + s, fe = 'ffe' + s, q = rot(at[fe][0] - .305, at[fe][1], f[2]), Fx = f[0] + .305 + q[0], Fy = f[1] + q[1];
        const g = G.chest, r = rot(at[sh][0] - at.chest[0], at[sh][1] - at.chest[1], g.a), X = g.x + r[0], Y = g.y + r[1], A0 = rot(at[fe][0] - at[sh][0], at[fe][1] - at[sh][1], 0), dx = Fx - X, dy = Fy - Y, far = Math.hypot(dx, dy) / len(A0), sw = Math.atan2(dx, -dy) - Math.atan2(A0[0], -A0[1]);
        const a = sw * .55 + clamp(1 - far, -.1, .6) * -1.15 + clamp(far - 1, 0, .2) * 2.2, e = rot(...seg(sh, el), a), Ex = X + e[0], Ey = Y + e[1], u = seg(el, kn), v = seg(kn, fe), k = ik(Ex, Ey, Fx, Fy, len(u), len(v), 1), a1 = k[0] - ang(u), a2 = k[1] - ang(v);
        b[sh].rotation.z = a - g.a; b[el].rotation.z = a1 - a; b[kn].rotation.z = a2 - a1; b[fe].rotation.z = f[2] - a2; }
      { const f = p.feet['h' + s], hi = 'hhi' + s, st = 'hst' + s, ho = 'hho' + s, fe = 'hfe' + s, q = rot(at[fe][0] + .442, at[fe][1], f[2]), Fx = f[0] - .442 + q[0], Fy = f[1] + q[1];
        const g = G.hips, r = rot(at[hi][0] - at.hips[0], at[hi][1] - at.hips[1], g.a), X = g.x + r[0], Y = g.y + r[1], A0 = [at[fe][0] - at[hi][0], at[fe][1] - at[hi][1]], dx = Fx - X, dy = Fy - Y, far = Math.hypot(dx, dy) / len(A0), sw = Math.atan2(dx, -dy) - Math.atan2(A0[0], -A0[1]);
        const m = sw * .75 - clamp(1 - far, -.12, .6) * 1.5, c = seg(ho, fe), w = rot(c[0], c[1], m), u = seg(hi, st), v = seg(st, ho), k = ik(X, Y, Fx - w[0], Fy - w[1], len(u), len(v), 1), a1 = k[0] - ang(u), a2 = k[1] - ang(v);
        b[hi].rotation.z = a1 - g.a; b[st].rotation.z = a2 - a1; b[ho].rotation.z = m - a2; b[fe].rotation.z = f[2] - m; }
    }
  }
}

/* ---------- poses and gaits ---------- */
const FEET = ['fL', 'fR', 'hL', 'hR'];
export const stand = (o = {}) => ({ x: 0, y: 0, pitch: 0, spine: 0, neck: 0, neck2: 0, head: 0, jaw: 0, tail: 0, wag: 0, ear: 0, yaw: 0, roll: 0, lean: 0, feet: { fL: [.03, 0, 0], fR: [-.03, 0, 0], hL: [-.05, 0, 0], hR: [.04, 0, 0] }, ...o });
export function blend(a, b, t) { if (t <= 0) return a; if (t >= 1) return b; const o = { feet: {} }; for (const k in a) if (k !== 'feet') o[k] = mix(a[k] || 0, b[k] || 0, t); for (const k in b) if (!(k in o) && k !== 'feet') o[k] = mix(0, b[k], t); for (const f of FEET) o.feet[f] = a.feet[f].map((v, i) => mix(v, b.feet[f][i], t)); return o; }
const ease = t => t * t * (3 - 2 * t);
export function walk(ph, st = .42, o = {}) {
  const p = stand(o), off = { hL: 0, fL: .24, hR: .5, fR: .74 }, duty = .64;
  for (const f of FEET) { const q = ((ph + off[f]) % 1 + 1) % 1; let x, y = 0, a = 0; if (q < duty) { const u = q / duty; x = mix(st / 2, -st / 2, u); a = u > .82 ? -(u - .82) / .18 * .55 : 0; if (a) y = -a * .03; } else { const u = (q - duty) / (1 - duty), e = ease(u); x = mix(-st / 2, st / 2, e); y = Math.sin(u * Math.PI) * (f[0] === 'f' ? .115 : .085) + .016 * (1 - u); a = mix(-.75, .12, ease(clamp(u * 1.15))) - Math.sin(u * Math.PI) * .5; } p.feet[f] = [x, y, a]; }
  const w = ph * Math.PI * 4; p.y += Math.sin(w + .4) * .008 - .012; p.pitch += Math.sin(w) * .010; p.spine += Math.cos(w) * .008; p.neck += Math.sin(w - .8) * .035; p.neck2 += Math.sin(w - 1) * .02; p.head -= Math.sin(w - .9) * .045; p.lean = Math.sin(ph * Math.PI * 2) * .018; p.wag = Math.sin(ph * Math.PI * 2 + 1) * .15; return p;
}
/* from one ledge to the next. dx, dy: how far. Returns a pose measured from the first ledge */
export function leap(t, dx, dy) {
  t = clamp(t); const K = (ks, i) => { let a = ks[0], b = ks.at(-1); for (let j = 1; j < ks.length; j++) if (t <= ks[j][0]) { a = ks[j - 1]; b = ks[j]; break; } const u = b === a ? 1 : ease((t - a[0]) / (b[0] - a[0])); return mix(a[i], b[i], u); };
  const top = Math.max(dy, 0) + .22 + Math.max(0, -dy) * .1, fly = clamp((t - .30) / .44), arc = 4 * fly * (1 - fly) * (top - dy * .5) * .62;
  const X = t < .30 ? K([[0, 0], [.16, -.05], [.30, .10]], 1) : t > .74 ? K([[.74, dx - .10], [1, dx]], 1) : mix(.10, dx - .10, fly), Y = t < .30 ? K([[0, 0], [.16, -.15], [.30, .06]], 1) : t > .74 ? K([[.74, dy + .02], [.84, dy - .10], [1, dy]], 1) : mix(.06, dy + .02, fly) + arc;
  const up = clamp(.5 + dy * .35, .25, .95), pitch = K([[0, 0, 0], [.14, -.04, 0], [.30, up, 0], [.48, up * .55, 0], [.72, -.22, 0], [.84, -.10, 0], [1, 0, 0]], 1);
  const p = stand({ x: X, y: Y, pitch, spine: K([[0, 0], [.16, .10], [.34, -.10], [.52, -.06], [.72, .12], [1, 0]], 1), neck: K([[0, 0], [.16, -.28], [.32, -.12], [.55, -.22], [.74, .22], [1, 0]], 1), neck2: K([[0, 0], [.2, -.1], [.6, 0], [.78, .1], [1, 0]], 1), head: K([[0, 0], [.16, .28], [.36, -.18], [.7, -.05], [1, 0]], 1), tail: K([[0, 0], [.3, -.3], [.6, .4], [1, 0]], 1), ear: K([[0, 0], [.35, .5], [.7, .3], [1, 0]], 1) });
  const c = Math.cos(pitch), s = Math.sin(pitch), loc = (x, y, px, py) => { const a = x - px, b = y - py; return [X + px + a * c - b * s, Y + py + a * s + b * c]; }; // tucked feet ride with the body
  const put = (f, i, off, on, tx, ty, ta, ex, ey, ea) => { const g = p.feet[f], base = g[0], u = ease(clamp((t - off) / .16)), e = ease(clamp((t - on + .20) / .17)), root = i ? [-.34, .84] : [-.34, .84], sx = i ? .305 : -.442, q = loc(mix(tx, ex, e) + sx, mix(ty, ey, e), ...root); q[0] -= sx; const a = mix(ta, ea, e) + pitch; const land = ease(clamp((t - on + .09) / .09)); const ax = mix(q[0], dx + base, land), ay = mix(q[1], dy, land); p.feet[f] = [mix(base, ax, u), mix(0, ay, u), mix(0, mix(a, 0, land), u)]; };
  put('fL', 1, .15, .74, .10, .34, -1.5, .26, .06, -.2); put('fR', 1, .18, .77, .03, .30, -1.6, .20, .05, -.25); put('hL', 0, .30, .87, -.42, .10, -1.1, .22, .22, -.5); put('hR', 0, .31, .90, -.36, .08, -1.1, .28, .24, -.5); return p;
}
