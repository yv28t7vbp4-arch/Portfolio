/* The goat. An original model: mesh, skeleton and fur fields come from goat.bin, everything that moves is here.
   Units: 1 = height at the withers. x is forward, y is up, z is the goat's left. */
import * as T from './vendor/three-r188.js';

const S = 1.5, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
let DATA;
export async function load(base = 'assets/') {
  const [meta, buf] = await Promise.all([fetch(base + 'goat.json?v=7').then(r => r.json()), fetch(base + 'goat.bin?v=7').then(r => r.arrayBuffer())]);
  const read = m => ({ n: m.verts, pos: new Int16Array(buf, m.pos, m.verts * 3), nor: new Int8Array(buf, m.nor, m.verts * 3), comb: new Int8Array(buf, m.comb, m.verts * 3), fur: new Uint8Array(buf, m.fur, m.verts), shade: new Uint8Array(buf, m.shade, m.verts), ao: new Uint8Array(buf, m.ao, m.verts), mark: new Uint8Array(buf, m.mark, m.verts), si: new Uint8Array(buf, m.si, m.verts * 4), sw: new Uint8Array(buf, m.sw, m.verts * 4), idx: new Uint16Array(buf, m.idx, m.tris * 3) });
  DATA = { hi: read(meta.hi), lo: read(meta.lo), bones: meta.bones, head: meta.head };
  DATA.at = Object.fromEntries(meta.bones.map(b => [b[0], b[2]])); DATA.kid = kidBones(); kidMesh(DATA.hi); kidMesh(DATA.lo);
  return DATA;
}

/* ---------- the same goat, a few days old: big head and ears, short body, long legs ---------- */
const GROW = { torso: [.68, .72, .80], neck: [.70, .70, .74], head: [1.34, 1.34, 1.34], ear: [2.0, 1.9, 1.9], leg: [.86, 1, .84] };
/* a kid's skull: the muzzle has not grown out yet and the forehead is a dome. Works around the head joint, along the nose */
function skull(x, y, z, k = 1) { const a = DATA.head.angle, c = Math.cos(a), s = Math.sin(a); let u = x * c + y * s, v = -x * s + y * c; const m = clamp((u - .07) / .2); u = u < .07 ? u : .07 + (u - .07) * .56; const top = clamp(v / .06) * (1 - m); v = v * (1 - .16 * m) + top * .020 + m * .010; z *= 1 + .10 * (1 - m) + .10 * m; u += top * .006; return [(u * c - v * s) * k, (u * s + v * c) * k, z * k]; }
function kidBones() {
  const out = {}, kind = n => n === 'head' || n === 'jaw' ? 'head' : n.startsWith('ear') ? 'ear' : n.startsWith('neck') ? 'neck' : /^[fh](sh|el|kn|fe|hi|st|ho)/.test(n) ? 'leg' : 'torso';
  DATA.bones.forEach(([n, p, r]) => { const k = kind(n); if (p < 0) { out[n] = { p: [r[0], r[1] - .014, r[2]], s: GROW.torso }; return; } const [pn, , pr] = DATA.bones[p], q = out[pn], L = k === 'leg' && kind(pn) !== 'leg' ? GROW.torso : q.s, o = k === 'ear' || n === 'jaw' ? skull(r[0] - pr[0], r[1] - pr[1], r[2] - pr[2], 1.34) : [0, 1, 2].map(i => (r[i] - pr[i]) * L[i]); out[n] = { p: q.p.map((v, i) => v + o[i]), s: GROW[k], head: k === 'head' }; });
  return out;
}
function kidMesh(d) {
  const o = d.kid = new Int16Array(d.n * 3), HJ = DATA.at.head, KH = DATA.kid.head.p, J = DATA.bones.map(([n, , r]) => [r, DATA.kid[n]]);
  for (let v = 0; v < d.n; v++) { const x = [0, 1, 2].map(i => d.pos[v * 3 + i] / 32767 * S), a = [0, 0, 0]; let hd = null; for (let k = 0; k < 4; k++) { const w = d.sw[v * 4 + k] / 255; if (!w) continue; const [r, q] = J[d.si[v * 4 + k]]; if (q.head) { hd ??= skull(x[0] - HJ[0], x[1] - HJ[1], x[2] - HJ[2], 1.34); for (let i = 0; i < 3; i++) a[i] += w * (KH[i] + hd[i]); } else for (let i = 0; i < 3; i++) a[i] += w * (q.p[i] + (x[i] - r[i]) * q.s[i]); } for (let i = 0; i < 3; i++) o[v * 3 + i] = a[i] / S * 32767; }
}

/* ---------- light ---------- */
const V = v => ({ value: v });
export const light = { uInk: V(new T.Color('#0b0908')), uRim: V(new T.Color('#ffffff')), uKey: V(new T.Color('#ffd9a8')), uKeyDir: V(new T.Vector3(.55, .72, .42).normalize()), uRimDir: V(new T.Vector3(-.6, .55, -.58).normalize()), uLit: V(.12), uRimK: V(.5), uTime: V(0), uPx: V(.001), uWind: V(1), uYoung: V(0), uGlow: V(1.1), uEye: V(new T.Color('#ffb347')) };
const LIGHT = `uniform vec3 uInk,uRim,uKey,uKeyDir,uRimDir;uniform float uLit,uRimK,uYoung,uTime;
float rimOf(vec3 n,vec3 v){return pow(1.-max(dot(n,v),0.),3.)*smoothstep(-.35,.75,dot(n,uRimDir));}
vec3 shadeIt(vec3 n,vec3 v,vec3 base,float occ){float l=max(dot(n,uKeyDir)*.7+.3,0.);return uInk+base*uKey*l*l*uLit*occ+uRim*rimOf(n,v)*uRimK*occ;}
float h31(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
const SKIN = '#include <skinning_pars_vertex>\n';
const bodyMat = () => new T.ShaderMaterial({
  uniforms: light,
  vertexShader: `${SKIN} attribute vec3 aEx,aKid;uniform float uYoung;varying vec3 vN,vV,vP,vE;void main(){vec3 objectNormal=normal;
#include <skinbase_vertex>
#include <skinnormal_vertex>
vec3 transformed=mix(position,aKid,uYoung)*${S.toFixed(1)};vP=position*${S.toFixed(1)};
#include <skinning_vertex>
vN=normalize(mat3(modelMatrix)*objectNormal);vec4 w=modelMatrix*vec4(transformed,1.);vV=cameraPosition-w.xyz;vE=aEx;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `${LIGHT} varying vec3 vN,vV,vP,vE;void main(){vec3 n=normalize(vN),v=normalize(vV);float g=noise(vP*260.),g2=noise(vP*70.);n=normalize(n+(vec3(noise(vP*230.),noise(vP*230.+7.),noise(vP*230.+13.))-.5)*.35);
float scar=vE.z*(1.-uYoung);vec3 c=mix(vec3(.05,.04,.035),vec3(.40,.28,.19),vE.x)*(.6+.6*g2);c=mix(c,vec3(.62,.30,.24)*(.7+.5*g),scar);float occ=vE.y*vE.y;vec3 o=shadeIt(n,v,c,occ*.75);float wet=smoothstep(.10,.02,vE.x)*(1.-scar);float sp=pow(max(dot(n,normalize(uKeyDir+v)),0.),34.);o+=uKey*sp*uLit*(.10+.5*wet+.35*scar)*occ;gl_FragColor=vec4(o,1.);
#include <colorspace_fragment>
}` });
const furMat = () => new T.ShaderMaterial({
  uniforms: light, side: T.DoubleSide,
  vertexShader: `${SKIN} attribute vec4 aPos,aNor,aComb;attribute vec3 aKid;attribute vec4 aEx;uniform float uTime,uPx,uWind,uYoung;varying vec3 vN,vV,vD;varying float vS,vT,vA,vR,vW;
float vn(vec3 x);float hh(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){float t=position.y,side=position.x,len=aComb.w*.3,rnd=aNor.w;vec3 n=normalize(aNor.xyz),c=normalize(aComb.xyz),root=aPos.xyz*${S.toFixed(1)};
float r2=fract(rnd*57.31+.5)-.5,r3=fract(rnd*91.7+.5)-.5,r4=fract(rnd*133.1+.5);
/* locks: hairs that start close together end together */
float cs=mix(46.,26.,smoothstep(.03,.12,len));vec3 cell=floor(root*cs),jit=vec3(hh(cell),hh(cell+3.),hh(cell+9.));vec3 cc0=(cell+.15+.7*jit)/cs;float lk=hh(cell+17.);
vec3 s=cross(n,c);vec3 cc=normalize(c+s*(r2*.42+(lk-.5)*.75)+n*(r3*.22+(jit.y-.5)*.22+.03));
float guard=step(.955,r4);len*=(.62+abs(r3)*.75+lk*.45)*(1.+guard*.55);len=mix(len,min(len,.026)*(.8+.5*lk),uYoung);
vec3 objectNormal=n;vec3 base=mix(root,aKid*${S.toFixed(1)},uYoung);vec3 pull=(cc0-root);pull-=n*dot(pull,n);
vec3 transformed=base+(n*(.42*t-.14*t*t)+cc*(.35*t+.64*t*t))*len+pull*t*t*.62*smoothstep(.018,.05,len);vec3 dir=normalize(n*(.42-.28*t)+cc*(.35+1.28*t));
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <skinning_vertex>
#ifdef USE_SKINNING
dir=(skinMatrix*vec4(dir,0.)).xyz;
#endif
vec4 w=modelMatrix*vec4(transformed,1.);float sc=length(modelMatrix[0].xyz);vec3 d=normalize(mat3(modelMatrix)*dir);vN=normalize(mat3(modelMatrix)*objectNormal);
float g=sin(uTime*1.7+w.x*5.+w.y*3.)+.5*sin(uTime*3.9+w.x*11.+rnd*3.);w.xyz+=vec3(-1.,-.15,.25)*g*uWind*len*len*t*t*1.1*sc;w.y-=len*len*t*t*2.1*sc;
vV=cameraPosition-w.xyz;float dist=length(vV);float wd=max((.00058+len*.0068)*sc,uPx*dist*.55)*(1.-t*.88);w.xyz+=normalize(cross(d,vV))*side*wd;vD=d;vS=aPos.w*(.65+.7*lk)+guard*.45;vT=t;vA=aEx.x;vR=smoothstep(.015,.055,len);vec3 q=root*vec3(5.,5.,3.)+4.;float belly=smoothstep(.70,.55,root.y)*smoothstep(.45,.52,root.y);float blaze=smoothstep(.022,.012,abs(root.z))*step(.68,root.x)*step(1.05,root.y);float socks=smoothstep(.20,.13,root.y);vW=uYoung*max(max(smoothstep(.56,.62,vn(q)),belly),max(blaze,socks));gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `${LIGHT} varying vec3 vN,vV,vD;varying float vS,vT,vA,vR,vW;void main(){vec3 v=normalize(vV),d=normalize(vD),n=normalize(vN);
float occ=mix(vA*vA,1.,vT*.35)*mix(1.,.22+.78*vT,vR);vec3 base=mix(vec3(.040,.032,.030),vec3(.50,.345,.235),clamp(vS,0.,1.));base=mix(base,base*vec3(1.15,.90,.72)+.02,uYoung);base=mix(base,vec3(.86,.80,.70),vW);
float td=dot(d,uKeyDir),sinT=sqrt(max(0.,1.-td*td));float wrap=max(dot(n,uKeyDir)*.62+.38,0.);vec3 h=normalize(uKeyDir+v);float th=dot(normalize(d+n*.18),h),th2=dot(normalize(d-n*.22),h);float s1=pow(max(0.,1.-th*th),90.),s2=pow(max(0.,1.-th2*th2),22.);
vec3 c=uInk+uKey*uLit*occ*wrap*(base*(.30+.95*sinT)+vec3(.20)*s1+base*1.1*s2);c+=uRim*uRimK*(rimOf(n,v)+.35*pow(max(0.,1.-abs(dot(d,v))),2.)*smoothstep(.1,.9,dot(n,uRimDir)))*(.25+.75*vT)*mix(vA,1.,.5);gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}` });
const hornMat = () => new T.ShaderMaterial({ uniforms: light, vertexShader: `varying vec3 vN,vV,vP;varying float vS;attribute float aShade;void main(){vP=position;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vV=cameraPosition-w.xyz;vS=aShade;gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: `${LIGHT} varying vec3 vN,vV,vP;varying float vS;void main(){vec3 v=normalize(vV);float a=noise(vP*vec3(60.,60.,60.)),b=noise(vP*190.),c0=noise(vP*22.+3.);float crack=smoothstep(.055,.0,abs(noise(vP*vec3(34.,34.,34.))-.5))*smoothstep(.45,.7,c0);vec3 n=normalize(normalize(vN)+(vec3(a,b,noise(vP*120.+5.))-.5)*.55);
vec3 base=mix(vec3(.07,.055,.05),vec3(.52,.42,.31),vS*(.55+.6*a))*(.7+.5*b);base*=1.-.75*crack;vec3 c=shadeIt(n,v,base,mix(.25,1.,vS)*(1.-.6*crack));float h=pow(max(dot(n,normalize(uKeyDir+v)),0.),18.);gl_FragColor=vec4(c+uKey*h*uLit*.22*vS*(1.-crack),1.);
#include <colorspace_fragment>
}` });
/* amber iris, a slot for a pupil, a brow that never relaxes */
const eyeMat = side => new T.ShaderMaterial({ uniforms: { ...light, uSide: V(side), uBlink: V(0) }, vertexShader: `varying vec3 vP,vN,vV;void main(){vP=normalize(position);vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vV=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: `${LIGHT} uniform float uSide,uBlink,uGlow;uniform vec3 uEye;varying vec3 vP,vN,vV;void main(){vec2 q=vP.xy;float r=length(q),an=atan(q.y,q.x);float fib=.65+.35*noise(vec3(an*9.,r*5.,2.));float iris=smoothstep(.90,.80,r)*step(0.,vP.z*uSide);float slot=smoothstep(.07,-.02,max(abs(q.x)-.50,abs(q.y)-.13));vec3 c=mix(uEye*1.25,uEye*vec3(.62,.28,.12),smoothstep(.15,.85,r))*fib;c*=1.-.8*smoothstep(.70,.86,r);c=mix(vec3(.012),c,iris*(1.-slot));
c=mix(c,mix(vec3(.045,.022,.011),vec3(.008),smoothstep(.75,.45,r))*iris/max(uGlow,.01),smoothstep(.35,.9,uYoung));float top=mix(.46-.42*q.x,.95-.1*q.x,uYoung)-1.6*uBlink,low=mix(-.70,-.92,uYoung)+1.1*uBlink;float lid=smoothstep(-.03,.05,top-q.y)*smoothstep(-.03,.05,q.y-low);float shadow=smoothstep(0.,.55,top-q.y);vec3 n=normalize(vN),h=normalize(uKeyDir+normalize(vV));float sp=pow(max(dot(n,h),0.),mix(220.,70.,uYoung))+.35*pow(max(dot(n,normalize(uRimDir+normalize(vV)*1.6)),0.),60.);c=c*uGlow*(.35+.65*shadow)+vec3(1.)*sp;gl_FragColor=vec4(mix(uInk*.6,c,lid),1.);
#include <colorspace_fragment>
}` });
/* the light the eyes throw */
const haloMat = () => new T.ShaderMaterial({ uniforms: { ...light, uOn: V(1) }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: `varying vec2 vU;varying float vF;void main(){vU=position.xy*2.;vF=smoothstep(-.05,.35,dot(normalize(mat3(modelMatrix)*vec3(0.,0.,1.)),normalize(cameraPosition-modelMatrix[3].xyz)));vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);float s=length(modelMatrix[0].xyz);c.xyz+=normalize(-c.xyz)*.03*s;c.xy+=position.xy*s*.17;gl_Position=projectionMatrix*c;}`, fragmentShader: `uniform vec3 uEye;uniform float uGlow,uOn,uYoung;varying vec2 vU;varying float vF;void main(){float r=length(vU);float a=pow(max(0.,1.-r),3.)*.5+pow(max(0.,1.-r*2.6),2.)*.5;gl_FragColor=vec4(uEye*a*max(0.,uGlow-.75)*uOn*.55*max(0.,1.-uYoung*1.6)*vF,a);}` });
const MAT = {}, mat = (k, f) => MAT[k] ??= f();

function bodyGeo(d) {
  const g = new T.BufferGeometry(), a = (n, v, s, z = true) => g.setAttribute(n, new T.BufferAttribute(v, s, z));
  const ex = new Uint8Array(d.n * 4); for (let i = 0; i < d.n; i++) { ex[i * 4] = d.shade[i]; ex[i * 4 + 1] = d.ao[i]; ex[i * 4 + 2] = d.mark[i]; }
  a('position', d.pos, 3); a('normal', d.nor, 3); a('aKid', d.kid, 3); a('aEx', ex, 4); a('skinIndex', d.si, 4, false); a('skinWeight', d.sw, 4); g.setIndex(new T.BufferAttribute(d.idx, 1)); return g;
}
/* hairs are scattered over the mesh, more of them where the coat is short */
function furGeo(d, count) {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, n = d.idx.length / 3, cum = new Float32Array(n); let sum = 0; const p = d.pos;
  for (let i = 0; i < n; i++) {
    const a = d.idx[i * 3], b = d.idx[i * 3 + 1], c = d.idx[i * 3 + 2], len = (d.fur[a] + d.fur[b] + d.fur[c]) / 765 * .3, ux = p[b * 3] - p[a * 3], uy = p[b * 3 + 1] - p[a * 3 + 1], uz = p[b * 3 + 2] - p[a * 3 + 2], vx = p[c * 3] - p[a * 3], vy = p[c * 3 + 1] - p[a * 3 + 1], vz = p[c * 3 + 2] - p[a * 3 + 2];
    const ar = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) * 1e-6; sum += len < .002 ? 0 : ar * (.55 + Math.min(4.5, .04 / len) + (len > .17 ? 6 : 0)); cum[i] = sum;
  }
  const P = new Int16Array(count * 4), N = new Int8Array(count * 4), C = new Int8Array(count * 4), I = new Uint8Array(count * 4), W = new Uint8Array(count * 4), Y = new Int16Array(count * 4), X = new Uint8Array(count * 4);
  for (let k = 0; k < count; k++) {
    const r = rnd() * sum; let lo = 0, hi = n - 1; while (lo < hi) { const m = lo + hi >> 1; if (cum[m] < r) lo = m + 1; else hi = m; }
    let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const t = [d.idx[lo * 3], d.idx[lo * 3 + 1], d.idx[lo * 3 + 2]], w = [1 - u - v, u, v], top = t[w.indexOf(Math.max(...w))];
    for (let j = 0; j < 3; j++) { Y[k * 4 + j] = d.kid[t[0] * 3 + j] * w[0] + d.kid[t[1] * 3 + j] * w[1] + d.kid[t[2] * 3 + j] * w[2]; P[k * 4 + j] = p[t[0] * 3 + j] * w[0] + p[t[1] * 3 + j] * w[1] + p[t[2] * 3 + j] * w[2]; N[k * 4 + j] = d.nor[t[0] * 3 + j] * w[0] + d.nor[t[1] * 3 + j] * w[1] + d.nor[t[2] * 3 + j] * w[2]; C[k * 4 + j] = d.comb[t[0] * 3 + j] * w[0] + d.comb[t[1] * 3 + j] * w[1] + d.comb[t[2] * 3 + j] * w[2]; }
    P[k * 4 + 3] = (d.shade[t[0]] * w[0] + d.shade[t[1]] * w[1] + d.shade[t[2]] * w[2]) * (.75 + rnd() * .5) / 255 * 32767 * .8; N[k * 4 + 3] = rnd() * 254 - 127; C[k * 4 + 3] = (d.fur[t[0]] * w[0] + d.fur[t[1]] * w[1] + d.fur[t[2]] * w[2]) / 255 * 127;
    X[k * 4] = d.ao[t[0]] * w[0] + d.ao[t[1]] * w[1] + d.ao[t[2]] * w[2];
    for (let j = 0; j < 4; j++) { I[k * 4 + j] = d.si[top * 4 + j]; W[k * 4 + j] = d.sw[top * 4 + j]; }
  }
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, .5, 0, 1, .5, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
  const a = (n, v, z = true) => g.setAttribute(n, new T.InstancedBufferAttribute(v, 4, z)); a('aPos', P); a('aNor', N); a('aComb', C); a('skinIndex', I, false); a('skinWeight', W); a('aKid', Y); a('aEx', X); g.instanceCount = count; return g;
}
/* horns are drawn from one number: the ego */
function hornGeo(ego, side, lo) {
  const R = lo ? 34 : 150, K = lo ? 8 : 22, g = new T.BufferGeometry(), pos = new Float32Array((R + 1) * K * 3), sh = new Float32Array((R + 1) * K), idx = [], N = (a, b) => { const q = Math.sin(a * 127.1 + b * 311.7 + side * 74.7) * 43758.5; return q - Math.floor(q); };
  const L = ego < .5 ? mix(.05, .66, ego * 2) : mix(.66, 1.36, ego * 2 - 1), turn = ego < .5 ? mix(.30, 2.25, ego * 2) : mix(2.25, 6.3, ego * 2 - 1), r0 = mix(.015, .0475, Math.min(1, ego * 1.5)), rings = Math.round(L * 30);
  let x = 0, y = -.02, z = 0; const dl = L / R, nick = side > 0 ? .58 : .36;
  for (let i = 0; i <= R; i++) {
    const u = i / R, h = 1.62 + turn * Math.pow(u, .92), out = .24 + .55 * u * (ego > .5 ? 1 + (ego - .5) * 1.4 : 1), dx = Math.cos(h), dy = Math.sin(h), w = u * rings + .22 * Math.sin(u * 19 + side), ring = Math.floor(w), f = w - ring, big = .55 + .75 * N(ring, 1);
    const rid = u < .86 ? Math.pow(Math.sin(f * Math.PI), .45) : .85, taper = Math.pow(1 - u, .62) * .95 + .05 * (1 - u), r = r0 * taper;
    for (let k = 0; k < K; k++) { const a = k / K * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = (i * K + k) * 3, front = .45 + .55 * Math.max(0, -c), chip = ego > .3 && Math.abs(u - nick) < .02 && c < -.2 ? .72 : 1, n = (1 + .14 * Math.cos(2 * a)) * (.84 + (.20 * rid * big) * front + (N(i * .37 | 0, k) - .5) * .035) * chip; pos[q] = x - dy * c * r * 1.26 * n; pos[q + 1] = y + dx * c * r * 1.26 * n; pos[q + 2] = (z + s * r * .80 * n) * side; sh[i * K + k] = clamp(rid * .85 + .08) * (.5 + .5 * u) * (chip < 1 ? 1.5 : 1); }
    const m = Math.hypot(1, out * .42); x += dx * dl / m; y += dy * dl / m; z += out * .42 * dl / m;
    if (i < R) for (let k = 0; k < K; k++) { const a = i * K + k, b = i * K + (k + 1) % K, c = a + K, d = b + K; side > 0 ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c); }
  }
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('aShade', new T.BufferAttribute(sh, 1)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const GEO = {};
/* ---------- a goat ---------- */
export class Goat {
  constructor({ hairs = 60000, lo = false, ego = .5, eyes = !lo } = {}) {
    const D = DATA, m = lo ? D.lo : D.hi, key = (lo ? 'lo' : 'hi'); this.root = new T.Group(); this.lo = lo; this.b = {}; this.at = { ...DATA.at }; this.y = 0;
    const bones = D.bones.map(([n, p, r]) => { const b = new T.Bone(); b.name = n; const q = p < 0 ? [0, 0, 0] : D.bones[p][2]; b.position.set(r[0] - q[0], r[1] - q[1], r[2] - q[2]); this.b[n] = b; return b; });
    D.bones.forEach(([, p], i) => (p < 0 ? this.root : bones[p]).add(bones[i])); this.root.updateMatrixWorld(true);
    const inv = this.inv = D.bones.map(([, , r]) => new T.Matrix4().makeTranslation(-r[0], -r[1], -r[2])), sk = this.skeleton = new T.Skeleton(bones, inv);
    const add = (g, mt) => { const s = new T.SkinnedMesh(g, mt); s.boundingSphere = new T.Sphere(); s.frustumCulled = false; s.bindMode = 'attached'; s.bind(sk, new T.Matrix4()); this.root.add(s); return s; };
    this.body = add(GEO[key] ??= bodyGeo(m), mat('body', bodyMat)); if (hairs) { this.fur = add(GEO[key + hairs] ??= furGeo(m, hairs), mat('fur', furMat)); }
    /* each goat hands its own age to the shared materials */
    this.root.children.filter(c => c.isSkinnedMesh).forEach(c => { c.onBeforeRender = () => { light.uYoung.value = this.y; c.material.uniformsNeedUpdate = true; }; });
    this.horn = [1, -1].map(s => { const h = new T.Mesh(new T.BufferGeometry(), mat('horn', hornMat)), q = D.head.horn, o = D.at.head; h.position.set(q[0] - o[0], q[1] - o[1], q[2] * s); h.rotation.z = D.head.angle * .75; h.frustumCulled = false; this.b.head.add(h); return h; }); this.ego(ego);
    if (eyes) this.eye = [1, -1].map(s => { const e = new T.Mesh(GEO.eye ??= new T.SphereGeometry(.0150, 32, 20), eyeMat(s)), q = D.head.eye[0], o = D.at.head; e.position.set(q[0] - o[0], q[1] - o[1], q[2] * s); e.rotation.z = D.head.angle * .4; e.frustumCulled = false; this.b.head.add(e); const l = new T.Mesh(GEO.halo ??= new T.PlaneGeometry(1, 1), mat('halo', haloMat)); l.position.set(0, 0, .012 * s); l.scale.z = s; l.frustumCulled = false; l.renderOrder = 5; e.add(l); l.visible = true; e.onBeforeRender = l.onBeforeRender = () => { light.uYoung.value = this.y; e.material.uniformsNeedUpdate = l.material.uniformsNeedUpdate = true; }; return e; });
    this.pose(stand());
  }
  ego(v) { const q = Math.round(clamp(v) * 60); if (this.q === q) return; this.q = q; this.horn.forEach((h, i) => { const k = `h${q}${i}${this.lo}`; h.geometry = GEO[k] ??= hornGeo(q / 60, i ? -1 : 1, this.lo); }); }
  /* 1 is newborn, 0 is grown */
  young(v) {
    v = clamp(v); if (Math.abs(v - this.y) < .002) return; this.y = v; const D = DATA, at = this.at; D.bones.forEach(([n, , r]) => { const k = D.kid[n].p; at[n] = [0, 1, 2].map(i => mix(r[i], k[i], v)); });
    D.bones.forEach(([n, p], i) => { const r = at[n], q = p < 0 ? [0, 0, 0] : at[D.bones[p][0]]; this.b[n].position.set(r[0] - q[0], r[1] - q[1], r[2] - q[2]); this.inv[i].makeTranslation(-r[0], -r[1], -r[2]); });
    const o = D.at.head, put = (m, q, s, e) => { const g = [q[0] - o[0], q[1] - o[1], q[2] * s], k = skull(...g, 1.34); m.position.set(...g.map((a, i) => mix(a, k[i], v))); m.scale.setScalar(mix(1, e, v)); }; this.horn.forEach((h, i) => { put(h, D.head.horn, i ? -1 : 1, .6); h.visible = v < .93; }); this.eye?.forEach((e, i) => put(e, D.head.eye[0], i ? -1 : 1, 1.86));
  }
  blink(v) { this.eye?.forEach(e => { e.material.uniforms.uBlink.value = v; }); }
  /* p: x,y,pitch of the hips; spine,neck,neck2,head,jaw,tail,ear bends; yaw,roll,tilt of the head; feet as [x, y, angle] on the ground plane */
  pose(p) {
    const b = this.b, at = this.at, rot = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)], G = {};
    const chain = (n, par, a) => { const q = G[par], r = rot(at[n][0] - at[par][0], at[n][1] - at[par][1], q.a); G[n] = { x: q.x + r[0], y: q.y + r[1], a: q.a + a }; b[n].rotation.z = a; };
    G.hips = { x: at.hips[0] + p.x, y: at.hips[1] + p.y, a: p.pitch }; b.hips.position.set(G.hips.x, G.hips.y, 0); b.hips.rotation.set(p.lean || 0, 0, p.pitch);
    chain('spine', 'hips', p.spine); chain('chest', 'spine', p.spine2 ?? p.spine); chain('neck', 'chest', p.neck); chain('neck2', 'neck', p.neck2);
    const y = p.yaw || 0; b.neck.rotation.set(0, y * .28, p.neck, 'YZX'); b.neck2.rotation.set(0, y * .32, p.neck2, 'YZX'); b.head.rotation.set(p.roll || 0, y * .40, p.head, 'YZX'); b.jaw.rotation.z = -(p.jaw || 0); b.tail.rotation.set(p.wag || 0, 0, p.tail || 0); b.earL.rotation.set(0, (p.ear || 0) + (p.earL || 0), 0); b.earR.rotation.set(0, -(p.ear || 0) - (p.earR || 0), 0);
    const ik = (ax, ay, tx, ty, l1, l2, bend) => { let dx = tx - ax, dy = ty - ay, d = Math.hypot(dx, dy); const m = (l1 + l2) * .9995; if (d > m) d = m; if (d < Math.abs(l1 - l2) + .02) d = Math.abs(l1 - l2) + .02; const base = Math.atan2(dy, dx), c = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)); const a1 = base + bend * c, kx = ax + Math.cos(a1) * l1, ky = ay + Math.sin(a1) * l1; return [a1, Math.atan2(ay + Math.sin(base) * d - ky, ax + Math.cos(base) * d - kx), kx, ky]; };
    const seg = (m, n) => [at[n][0] - at[m][0], at[n][1] - at[m][1]], ang = v => Math.atan2(v[1], v[0]), len = v => Math.hypot(v[0], v[1]);
    for (const s of ['L', 'R']) {
      { const f = p.feet['f' + s], sh = 'fsh' + s, el = 'fel' + s, kn = 'fkn' + s, fe = 'ffe' + s, tx = at[fe][0] + .023, q = rot(-.023, at[fe][1], f[2]), Fx = f[0] + tx + q[0], Fy = f[1] + q[1];
        const g = G.chest, r = rot(at[sh][0] - at.chest[0], at[sh][1] - at.chest[1], g.a), X = g.x + r[0], Y = g.y + r[1], A0 = rot(at[fe][0] - at[sh][0], at[fe][1] - at[sh][1], 0), dx = Fx - X, dy = Fy - Y, far = Math.hypot(dx, dy) / len(A0), sw = Math.atan2(dx, -dy) - Math.atan2(A0[0], -A0[1]);
        const a = sw * .55 + clamp(1 - far, -.1, .6) * -1.15 + clamp(far - 1, 0, .2) * 2.2, e = rot(...seg(sh, el), a), Ex = X + e[0], Ey = Y + e[1], u = seg(el, kn), v = seg(kn, fe), k = ik(Ex, Ey, Fx, Fy, len(u), len(v), 1), a1 = k[0] - ang(u), a2 = k[1] - ang(v);
        b[sh].rotation.z = a - g.a; b[el].rotation.z = a1 - a; b[kn].rotation.z = a2 - a1; b[fe].rotation.z = f[2] - a2; }
      { const f = p.feet['h' + s], hi = 'hhi' + s, st = 'hst' + s, ho = 'hho' + s, fe = 'hfe' + s, tx = at[fe][0] + .026, q = rot(-.026, at[fe][1], f[2]), Fx = f[0] + tx + q[0], Fy = f[1] + q[1];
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
export function leap(t, dx, dy, g = null) {
  const HX = g ? g.at.hips[0] : -.34, HY = g ? g.at.hips[1] : .84, FX = g ? g.at.ffeL[0] + .023 : .305, BX = g ? g.at.hfeL[0] + .026 : -.442;
  t = clamp(t); const K = (ks, i) => { let a = ks[0], b = ks.at(-1); for (let j = 1; j < ks.length; j++) if (t <= ks[j][0]) { a = ks[j - 1]; b = ks[j]; break; } const u = b === a ? 1 : ease((t - a[0]) / (b[0] - a[0])); return mix(a[i], b[i], u); };
  const top = Math.max(dy, 0) + .22 + Math.max(0, -dy) * .1, fly = clamp((t - .30) / .44), arc = 4 * fly * (1 - fly) * (top - dy * .5) * .62;
  const X = t < .30 ? K([[0, 0], [.16, -.05], [.30, .10]], 1) : t > .74 ? K([[.74, dx - .10], [1, dx]], 1) : mix(.10, dx - .10, fly), Y = t < .30 ? K([[0, 0], [.16, -.15], [.30, .06]], 1) : t > .74 ? K([[.74, dy + .02], [.84, dy - .10], [1, dy]], 1) : mix(.06, dy + .02, fly) + arc;
  const up = clamp(.5 + dy * .35, .25, .95), pitch = K([[0, 0, 0], [.14, -.04, 0], [.30, up, 0], [.48, up * .55, 0], [.72, -.22, 0], [.84, -.10, 0], [1, 0, 0]], 1);
  const p = stand({ x: X, y: Y, pitch, spine: K([[0, 0], [.16, .10], [.34, -.10], [.52, -.06], [.72, .12], [1, 0]], 1), neck: K([[0, 0], [.16, -.28], [.32, -.12], [.55, -.22], [.74, .22], [1, 0]], 1), neck2: K([[0, 0], [.2, -.1], [.6, 0], [.78, .1], [1, 0]], 1), head: K([[0, 0], [.16, .28], [.36, -.18], [.7, -.05], [1, 0]], 1), tail: K([[0, 0], [.3, -.3], [.6, .4], [1, 0]], 1), ear: K([[0, 0], [.35, .5], [.7, .3], [1, 0]], 1) });
  const c = Math.cos(pitch), s = Math.sin(pitch), loc = (x, y, px, py) => { const a = x - px, b = y - py; return [X + px + a * c - b * s, Y + py + a * s + b * c]; }; // tucked feet ride with the body
  const put = (f, i, off, on, tx, ty, ta, ex, ey, ea) => { const g = p.feet[f], base = g[0], u = ease(clamp((t - off) / .16)), e = ease(clamp((t - on + .20) / .17)), root = [HX, HY], sx = i ? FX : BX, q = loc(mix(tx, ex, e) + sx, mix(ty, ey, e), ...root); q[0] -= sx; const a = mix(ta, ea, e) + pitch; const land = ease(clamp((t - on + .09) / .09)); const ax = mix(q[0], dx + base, land), ay = mix(q[1], dy, land); p.feet[f] = [mix(base, ax, u), mix(0, ay, u), mix(0, mix(a, 0, land), u)]; };
  put('fL', 1, .15, .74, .10, .34, -1.5, .26, .06, -.2); put('fR', 1, .18, .77, .03, .30, -1.6, .20, .05, -.25); put('hL', 0, .30, .87, -.42, .10, -1.1, .22, .22, -.5); put('hR', 0, .31, .90, -.36, .08, -1.1, .28, .24, -.5); return p;
}

/* ---------- breath: puffs from the nostrils, in time with the ribs ---------- */
export class Breath {
  constructor(sc, n = 34) { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aI', new T.InstancedBufferAttribute(new Float32Array(n).map((_, i) => i / n), 1)); g.instanceCount = n;
    this.u = { uTime: light.uTime, uFrom: V(new T.Vector3()), uDir: V(new T.Vector3()), uCol: V(new T.Color('#fff')), uA: V(0), uSc: V(1) }; this.m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, vertexShader: `attribute float aI;uniform float uTime,uSc;uniform vec3 uFrom,uDir;varying vec2 vU;varying float vL,vI;float h(float x){return fract(sin(x*91.7)*4375.5);}void main(){float T=3.4,k=aI;float ph=fract(uTime/T-k*.46);float l=ph*1.5;vL=l;vI=aI;vec3 j=vec3(h(aI+.1),h(aI+.2),h(aI+.3))-.5;vec3 p=uFrom+uDir*(1.-exp(-l*2.6))*.46*uSc+(j*vec3(.34,.26,.34)*l+vec3(0.,.16*l*l,0.))*uSc;vec4 c=viewMatrix*vec4(p,1.);float s=(.016+.24*l)*uSc,a=aI*40.+l*.8;c.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy*s;vU=position.xy;gl_Position=projectionMatrix*c;}`, fragmentShader: `uniform vec3 uCol;uniform float uA,uTime;varying vec2 vU;varying float vL,vI;float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}float n(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}void main(){float r=length(vU);float a=smoothstep(1.,.0,r)*(.35+.9*n(vU*2.2+vI*31.)*n(vU*4.6+vI*17.+uTime*.2));a*=smoothstep(0.,.05,vL)*pow(max(0.,1.-vL),1.8)*uA*.85;gl_FragColor=vec4(uCol,a);
#include <colorspace_fragment>
}` })); this.m.frustumCulled = false; this.m.renderOrder = 6; sc.add(this.m); }
  from(g, a = .3) { g.root.updateMatrixWorld(true); const h = g.b.head, q = h.localToWorld(new T.Vector3(.262, -.155, 0)), d = h.localToWorld(new T.Vector3(.42, -.30, 0)).sub(q).normalize(); this.u.uFrom.value.copy(q); this.u.uDir.value.copy(d); this.u.uSc.value = g.root.scale.x; this.u.uA.value = a; this.u.uCol.value.copy(light.uRim.value).lerp(new T.Color('#ffffff'), .5); }
}
