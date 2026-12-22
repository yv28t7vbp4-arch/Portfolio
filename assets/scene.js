/* The live 3D scene. One set of blocks that turns into every section of the page as the visitor scrolls.
   forms.js says where blocks go, themes.js says how they look, post.js is the lens. This file moves, lights and draws them. */
import * as T from './vendor/three.js';
import * as block from './block.js';
import * as F0 from './forms.js';
import { LOOKS, dress } from './themes.js';
import { Lens, TONE } from './post.js';

const { N, rng } = F0, { sin, cos, abs, min, max, floor, sqrt, exp, hypot, PI, atan2 } = Math, TAU = PI * 2, RAD = PI / 180;
const canvas = document.querySelector('#stage'), root = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, small = matchMedia('(max-width: 900px)').matches, touch = matchMedia('(hover: none)').matches;

/* ---------- framing ----------
   wide/tall: where the shape sits on screen [centre x, centre y, width, height], 0 to 1.
   keys: camera at progress p through the section. az/el: angles, z: distance (1 fits the shape), x/y: what it looks at, r: roll.
   move: how blocks travel into the shape. */
const FULL = [.5, .4, .98, .62], RIGHT = [.71, .52, .6, .78], LEFT = [.28, .52, .56, .78], TOP = [.5, .28, 1.02, .4];
const SCENES = {
  word: { move: 'rain', wide: FULL, tall: [.5, .285, .94, .4], keys: [{ p: 0, az: -24, el: 7 }, { p: .5, az: -10, el: 3, z: .72 }, { p: 1, az: 12, el: 1, z: .26, y: 3, r: -5 }] },
  storm: { make: 'storm', move: 'vortex', wide: [.72, .5, .56, .88], tall: TOP, keys: [{ p: 0, az: -20, el: -2, z: .8, r: 4 }, { p: .5, az: 10, el: 7, z: 1 }, { p: 1, az: 48, el: 16, z: .92 }] },
  cube: { make: 'cube', move: 'build', far: 1.5, sun: [.62, .3], wide: [.71, .52, .5, .74], tall: TOP, keys: [{ p: 0, az: 26, el: 16, z: .84 }, { p: .5, az: 38, el: 24 }, { p: 1, az: 70, el: 34, z: 1.05 }] },
  dashboard: { make: 'dashboard', move: 'wave', wide: [.715, .52, .62, .8], tall: TOP, keys: [{ p: 0, az: -42, el: 12, z: .94 }, { p: .5, az: -30, el: 16 }, { p: 1, az: -10, el: 9, z: .82, y: 2 }] },
  life: { make: 'life', move: 'pour', clear: [0, .56], above: 17, sun: [.02, .2], wide: [.262, .52, .6, .8], tall: [.5, .28, 1.2, .44], keys: [{ p: 0, az: 52, el: 14, z: .86 }, { p: .5, az: 34, el: 27 }, { p: 1, az: 14, el: 46, z: .98 }] },
  etl: { make: 'etl', move: 'stream', far: 1.75, clear: [.44, 1], wide: [.7, .5, .64, .8], tall: [.5, .27, 1, .42], keys: [{ p: 0, az: -46, el: 13, z: .78, x: -14 }, { p: .12, az: -44, el: 9, z: .5, x: -40 }, { p: .27, az: -36, el: 8, z: .42, x: -33 }, { p: .42, az: -30, el: 10, z: .42, x: -4 }, { p: .56, az: -24, el: 10, z: .4, x: 2 }, { p: .7, az: -10, el: 11, z: .44, x: 42 }, { p: .82, az: 8, el: 12, z: .44, x: 48 }, { p: .92, az: 58, el: 9, z: .46, x: 50 }, { p: 1, az: 74, el: 7, z: .47, x: 49 }] },
  stairs: { make: 'stairs', move: 'drop', sun: [.24, .4, .27], wide: [.265, .54, .5, .76], tall: TOP, keys: [{ p: 0, az: 44, el: 8, z: .9 }, { p: .5, az: 30, el: 14 }, { p: 1, az: 12, el: 24, z: .96 }] },
  services: { make: ['bars', 'base', 'site', 'spark'], move: 'gulp', sun: [.5, .36], wide: [.72, .52, .5, .72], tall: TOP, keys: [{ p: 0, az: -26, el: 13 }, { p: .4, az: -12, el: 12 }, { p: .7, az: 14, el: 9 }, { p: 1, az: 24, el: 7 }] },
  crown: { move: 'vortex', wide: [.71, .52, .56, .82], tall: [.5, .27, .9, .42], keys: [{ p: 0, az: -34, el: 4, z: .8 }, { p: .5, az: -14, el: 9 }, { p: 1, az: 6, el: 11 }] }
};

/* ---------- how much this device can take ---------- */
const TIERS = small ? [['mid', 1.6], ['mid', 1.15], ['low', 1.3], ['low', 1]] : [['high', 1.75], ['high', 1.1], ['mid', 1.1], ['low', 1.1], ['low', .8]];
const KIT = { high: { lens: true, blur: true, mirror: true, shadow: 2048, motes: 900, pixels: 3.3e6 }, mid: { lens: true, blur: false, mirror: false, shadow: 1024, motes: 420, pixels: 2.1e6 }, low: { lens: false, blur: false, mirror: false, shadow: 1024, motes: 0, pixels: 1.7e6 } };
/* a guess from the name of the graphics chip; measure() below corrects it while the page runs */
const chip = (() => { try { const x = document.createElement('canvas').getContext('webgl'), e = x.getExtension('WEBGL_debug_renderer_info'), n = e ? x.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; x.getExtension('WEBGL_lose_context')?.loseContext(); return n; } catch { return ''; } })();
const ask = new URLSearchParams(location.search).get('quality'); let tier = /swiftshader|llvmpipe|basic render|software/i.test(chip) ? 3 : !small && /intel.*(hd|uhd) |mali|powervr|adreno/i.test(chip) ? 2 : 0;
try { tier = min(TIERS.length - 1, +(sessionStorage.getItem('tier') ?? tier)); } catch {}
if (ask) tier = max(0, TIERS.findIndex(t => t[0] === ask));

let R; try { R = new T.WebGLRenderer({ canvas, antialias: TIERS[tier][0] === 'low', powerPreference: 'high-performance' }); } catch { root.classList.add('no3d'); }
if (R) start();

function start() {
  R.toneMapping = T.NoToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.info.autoReset = false;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, 2, 900), rand = rng(99), V3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), hex = h => new T.Color(h);

  /* ---------- the look: every value exists twice, before (A) and after (B) the wave that changes the theme ---------- */
  const INK = ['sky', 'ground', 'top', 'side', 'rim', 'key', 'sun', 'hot', 'fill', 'line'], NUM = ['rough', 'metal', 'coat', 'film', 'seam', 'heat', 'plan', 'fall', 'shadow', 'pool', 'grid', 'mirror'], LENS = ['bloom', 'knee', 'rays', 'vignette', 'grain', 'exposure', 'blur', 'dust'];
  const outfit = () => ({ ink: INK.map(() => hex('#000')), num: [new T.Vector4(), new T.Vector4(), new T.Vector4()], edge: hex('#000'), core: hex('#000') });
  const A = outfit(), B = outfit(), want = outfit(), lens = Object.fromEntries(LENS.map(k => [k, 0])), lensTo = { ...lens }; let look = LOOKS[root.dataset.look] ? root.dataset.look : 'blackout', worn, pal, palOld;
  const wear = (o, d) => { INK.forEach((k, i) => o.ink[i].set(d[k]).multiplyScalar(d.amount[k] ?? 1)); NUM.forEach((k, i) => o.num[i >> 2].setComponent(i & 3, d[k])); o.edge.set(d.edge); o.core.set(d.core); };
  const copy = (a, b) => { a.ink.forEach((c, i) => c.copy(b.ink[i])); a.num.forEach((v, i) => v.copy(b.num[i])); a.edge.copy(b.edge); a.core.copy(b.core); };
  const drift = (a, b, k) => { a.ink.forEach((c, i) => c.lerp(b.ink[i], k)); a.num.forEach((v, i) => v.lerp(b.num[i], k)); a.edge.lerp(b.edge, k); a.core.lerp(b.core, k); };

  const S = { /* uniforms shared by everything on stage */
    A: { value: A.ink }, B: { value: B.ink }, a: { value: A.num }, b: { value: B.num }, uCam: { value: V3() }, uKey: { value: V3(0, 60, 60) }, uReach: { value: 60 }, uSun: { value: V3() }, uSunReach: { value: 40 }, uTurn: { value: new T.Vector2(1, 0) },
    uWave: { value: new T.Vector4(0, 0, 0, 1e6) }, uSoft: { value: 1 }, uTime: { value: 0 }, uPower: { value: 1 }, uFocus: { value: V3() }, uSize: { value: 60 }
  };
  const lit = extra => ({ ...T.UniformsUtils.clone(T.UniformsLib.lights), ...S, ...extra });
  const LIGHT = `uniform vec3 A[10],B[10];uniform vec4 a[3],b[3];uniform vec3 uCam,uKey,uSun,uFocus;uniform vec4 uWave;uniform float uReach,uSunReach,uSoft,uTime,uPower,uSize;uniform vec2 uTurn;
#include <common>
#include <bsdfs>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
float worn(vec3 p){return 1.-smoothstep(uWave.w-uSoft,uWave.w,distance(p,uWave.xyz));}
float front(vec3 p){float d=(distance(p,uWave.xyz)-uWave.w+uSoft*.5)/uSoft;return exp(-d*d*5.);}${TONE}`;

  /* ---------- the blocks ---------- */
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(new Float32Array(block.position), 3)); geo.setAttribute('normal', new T.BufferAttribute(new Float32Array(block.normal), 3)); geo.setIndex(block.index);
  const fx = new T.InstancedBufferAttribute(new Float32Array(N * 2), 2); fx.setUsage(T.DynamicDrawUsage); geo.setAttribute('fx', fx);
  const VERTEX = `attribute vec2 fx;varying vec3 vL,vN,vP,vC;varying vec2 vF;
#include <common>
#include <shadowmap_pars_vertex>
void main(){mat3 im=mat3(instanceMatrix);vec3 n=normalize(im*(normal/max(vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2])),vec3(1e-6))));
vec4 worldPosition=instanceMatrix*vec4(position,1.);vec4 mvPosition=viewMatrix*modelMatrix*worldPosition;gl_Position=projectionMatrix*mvPosition;vec3 transformedNormal=mat3(viewMatrix)*n;
#include <shadowmap_vertex>
vL=position;vN=n;vP=worldPosition.xyz;vC=instanceColor;vF=fx;}`;
  const FRAGMENT = `varying vec3 vL,vN,vP,vC;varying vec2 vF;${LIGHT}
float ggx(vec3 N,vec3 V,vec3 L,float al){vec3 H=normalize(V+L);float nl=max(dot(N,L),0.),nv=max(dot(N,V),.05),nh=max(dot(N,H),0.),q=al*al,d=nh*nh*(q-1.)+1.,k=al*.5;return q/(3.1416*d*d)*nl*.25/(mix(nl,1.,k)*mix(nv,1.,k)+1e-3);}
float card(vec3 d,vec3 n,vec3 x,vec2 s,float r){float t=dot(d,n);if(t<=.02)return 0.;vec2 p=abs(vec2(dot(d,x),dot(d,cross(n,x))))/t,e=1.-smoothstep(max(s-r,vec2(-.2)),s+r,p);return e.x*e.y;}
vec3 ink[7];
vec3 studio(vec3 w,float r){vec3 d=vec3(w.x*uTurn.x-w.z*uTurn.y,w.y,w.x*uTurn.y+w.z*uTurn.x);float s=.06+r*.95;vec3 c=mix(ink[1],ink[0],smoothstep(-.4,.65,d.y));
 c+=ink[2]*card(d,vec3(-.09,.96,.26),vec3(1.,0.,0.),vec2(.8,.42),s);c+=ink[3]*card(d,vec3(-.86,.28,.42),vec3(0.,1.,0.),vec2(1.,.24),s);c+=ink[3]*.55*card(d,vec3(.82,.3,.49),vec3(0.,1.,0.),vec2(.9,.16),s);c+=ink[4]*card(d,vec3(.5,.34,-.8),vec3(0.,1.,0.),vec2(.9,.34),s);return c;}
void main(){vec3 P=vP,N=normalize(vN),cam=uCam;
#ifdef MIRROR
 cam.y=-cam.y;
#endif
 vec3 V=normalize(cam-P);float w=worn(P),wave=front(P);vec4 m=mix(a[0],b[0],w),g=mix(a[1],b[1],w);for(int i=0;i<7;i++)ink[i]=mix(A[i],B[i],w);vec3 hotInk=mix(A[7],B[7],w);
 vec3 q=abs(vL);float m1=max(q.x,max(q.y,q.z)),m2=max(min(q.x,q.y),min(max(q.x,q.y),q.z)),edge=smoothstep(.375,.45,m2),spill=exp((m2-.47)*13.);
 float heat=vF.x,ao=vF.y,rough=clamp(m.x,.06,1.),al=rough*rough,nv=max(dot(N,V),.001),fr=pow(1.-nv,5.);vec3 base=vC,F=mix(vec3(.045),base,m.y),dif=base*(1.-m.y);
 vec3 rl=reflect(-V,N),Fr=F+(max(vec3(1.-rough),F)-F)*fr;float coat=(.045+.955*fr)*m.z;
 vec3 c=dif*mix(ink[1],ink[0],N.y*.5+.5)*ao+studio(rl,rough)*Fr*ao;c=c*(1.-coat)+studio(rl,.04)*coat*mix(.5,1.,ao);
 c+=(.5+.5*cos(6.2832*(nv*1.15+vec3(0.,.33,.67))))*m.w*(.2+fr)*dot(ink[4]+ink[3],vec3(.3));
 float sh=getShadowMask();vec3 L=uKey-P;float d=length(L);L/=d;float k=pow(min(uReach*uReach/(d*d),1.3),g.w)*sh;c+=ink[5]*k*(dif*max(dot(N,L),0.)*mix(.72,1.,ao)+F*min(ggx(N,V,L,al),3.)+m.z*.05*min(ggx(N,V,L,.03),40.));
 vec3 rd=normalize(vec3(uTurn.x*.62-uTurn.y*.72,.42,-uTurn.y*.62-uTurn.x*.72));c+=ink[4]*(dif*max(dot(N,rd),0.)*.6+F*ggx(N,V,rd,al))*ao;
 vec3 Q=uSun-P;float e=dot(Q,Q),sr=uSunReach*uSunReach;Q=normalize(Q);c+=ink[6]*(sr/(sr+e))*uPower*(dif*(max(dot(N,Q),0.)*.9+.04)+F*ggx(N,V,Q,al));
 float en=.5+.5*sin(dot(P,vec3(.13,.2,.09))+uTime*1.1+2.*sin(P.x*.06-uTime*.45));en=en*en*en;float glow=edge*.85+spill*.42;
 vec3 em=base*glow*g.x*(.16+1.5*en)*uPower;vec3 hot=mix(mix(base,hotInk,smoothstep(.12,.75,heat)),vec3(1.,.93,.82),smoothstep(.95,1.5,heat));em+=hot*heat*heat*g.y*(glow+.2);em+=mix(hotInk,vec3(1.),.35)*wave*(glow*2.4+.5)*step(1.,uSoft);
 if(g.z>.001){float ed=m1-m2,wl=max(.03,fwidth(ed)*1.15),ln=1.-smoothstep(wl*.5,wl*1.25,ed),tn=floor((dot(N,vec3(-.34,.83,.44))*.5+.5)*3.99)/3.;vec3 f=mix(mix(A[8],B[8],w),base,.09)*(.62+.6*tn)*mix(1.,sh,.3);ln*=mix(1.,.5,smoothstep(.05,.2,wl));f=mix(f,base,clamp(heat*.9,0.,.9));c=mix(c,mix(f,mix(mix(A[9],B[9],w),base,.35),ln*.92),g.z);em*=1.-g.z*.9;}
 c+=em;float o=1.;
#ifdef MIRROR
 float fade=1.-smoothstep(0.,uSize*.3,P.y);o=mix(a[2].w,b[2].w,w)*fade*fade;if(o<.004)discard;
#endif
#ifdef DIRECT
 c=srgb(tone(c));
#endif
 gl_FragColor=vec4(c,o);}`;
  const skin = new T.ShaderMaterial({ uniforms: lit(), vertexShader: VERTEX, fragmentShader: FRAGMENT, lights: true, toneMapped: false });
  const mesh = new T.InstancedMesh(geo, skin, N); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); mesh.setColorAt(0, hex('#fff')); mesh.instanceColor.setUsage(T.DynamicDrawUsage); scene.add(mesh);
  const glass = new T.InstancedMesh(geo, new T.ShaderMaterial({ uniforms: skin.uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, lights: true, toneMapped: false, transparent: true, defines: { MIRROR: 1 } }), N);
  glass.instanceMatrix = mesh.instanceMatrix; glass.instanceColor = mesh.instanceColor; glass.scale.y = -1; glass.receiveShadow = true; glass.frustumCulled = false; glass.renderOrder = -5; scene.add(glass);

  /* ---------- the lamp: in Blackout it sits in the visitor's hand ---------- */
  const lamp = new T.SpotLight('#fff', 1, 0, .5, 0, 0); lamp.castShadow = true; lamp.shadow.bias = -.0004; lamp.shadow.normalBias = .09; lamp.shadow.radius = 3.2; scene.add(lamp, lamp.target);
  const bulb = new T.Mesh(geo, new T.ShaderMaterial({ uniforms: { c: { value: hex('#ffd9a0') }, k: { value: 0 } }, vertexShader: '#include <common>\nvarying vec3 l;void main(){l=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 l;uniform vec3 c;uniform float k;${TONE}void main(){vec3 q=abs(l);float m=max(min(q.x,q.y),min(max(q.x,q.y),q.z));vec3 o=mix(c,vec3(1.),.45)*(1.6+3.*smoothstep(.3,.46,m))*k;
#ifdef DIRECT
 o=srgb(tone(o));
#endif
 gl_FragColor=vec4(o,1.);}`, toneMapped: false })); bulb.frustumCulled = false; bulb.visible = false; scene.add(bulb);

  /* ---------- backdrop and floor ---------- */
  const wall = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { eA: { value: A.edge }, eB: { value: B.edge }, cA: { value: A.core }, cB: { value: B.core }, sA: { value: A.ink[6] }, sB: { value: B.ink[6] }, mid: { value: new T.Vector2(.5, .5) }, sun: { value: V3() }, wave: { value: new T.Vector4(.5, .5, 9, .2) }, asp: { value: 1 }, hot: { value: B.ink[7] }, uPower: S.uPower },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,1.,1.);}', fragmentShader: `varying vec2 u;uniform vec3 eA,eB,cA,cB,sA,sB,sun,hot;uniform vec2 mid;uniform vec4 wave;uniform float asp,uPower;${TONE}
     void main(){vec2 s=vec2(asp,1.),d=(u-mid)*s*vec2(1.,1.2);float g=exp(-dot(d,d)*2.2),r=distance(u*s,wave.xy*s),w=1.-smoothstep(wave.z-wave.w,wave.z,r);vec3 c=mix(mix(eA,cA,g),mix(eB,cB,g),w);vec2 S=vec2(max(asp,1.),max(1./asp,1.));float q=distance(u*S,sun.xy*S);c+=mix(sA,sB,w)*sun.z*uPower*(exp(-q*q*16.)*.34+exp(-q*q*3.4)*.05);float z=(r-wave.z+wave.w*.5)/wave.w;c+=mix(hot,vec3(1.),.3)*exp(-z*z*7.)*.16*step(wave.z,3.);
#ifdef DIRECT
 c=srgb(tone(c));
#endif
 gl_FragColor=vec4(c,1.);}` })); wall.frustumCulled = false; wall.renderOrder = -10; scene.add(wall);
  const floorMat = new T.ShaderMaterial({ uniforms: lit(), lights: true, toneMapped: false, transparent: true, depthWrite: false, extensions: {}, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    vertexShader: `varying vec3 vP;
#include <common>
#include <shadowmap_pars_vertex>
void main(){vec4 worldPosition=modelMatrix*vec4(position,1.),mvPosition=viewMatrix*worldPosition;vec3 transformedNormal=mat3(viewMatrix)*vec3(0.,1.,0.);gl_Position=projectionMatrix*mvPosition;
#include <shadowmap_vertex>
vP=worldPosition.xyz;}`, fragmentShader: `varying vec3 vP;${LIGHT}
void main(){vec3 P=vP;float w=worn(P);vec4 k=mix(a[2],b[2],w);float fall=mix(a[1].w,b[1].w,w),sh=getShadowMask(),r=length(P.xz-uFocus.xz),fade=1.-smoothstep(uSize*.7,uSize*2.2,r);
 vec3 L=uKey-P;float d=length(L);L/=d;float lk=pow(min(uReach*uReach/(d*d),2.),max(fall,.001))*sh;vec3 V=normalize(uCam-P),c=mix(A[5],B[5],w)*lk*(max(L.y,0.)*.05+pow(max(normalize(L+V).y,0.),260.)*.12);
 vec3 Q=uSun-P;float e=dot(Q,Q),sr=uSunReach*uSunReach;Q=normalize(Q);c+=mix(A[6],B[6],w)*uPower*(sr/(sr+e))*(max(Q.y,0.)*.05+pow(max(normalize(Q+V).y,0.),60.)*.3);c*=k.y;
 float o=k.x*(1.-sh);if(k.z>.001){vec2 x=P.xz/4.,y=abs(fract(x-.5)-.5),z=fwidth(x);vec2 l1=1.-smoothstep(z*.4,z*1.3,y);vec2 X=x/5.,Y=abs(fract(X-.5)-.5),Z=fwidth(X);vec2 l2=1.-smoothstep(Z*.5,Z*1.6,Y);c+=B[9]*(max(l1.x,l1.y)*.08+max(l2.x,l2.y)*.2)*k.z;}
 c+=B[7]*front(P)*.5*step(1.,uSoft)*step(uWave.w,1e5);c*=fade;
#ifdef DIRECT
 c=srgb(c)*(1.-.62*k.z);
#endif
 gl_FragColor=vec4(c,o*fade);}` });
  const ground = new T.Mesh(new T.PlaneGeometry(900, 900), floorMat); ground.rotation.x = -PI / 2; ground.receiveShadow = true; scene.add(ground);

  /* ---------- dust in the light, and sparks ---------- */
  const MOTES = 900, moteGeo = new T.BufferGeometry(); moteGeo.setAttribute('position', new T.BufferAttribute(new Float32Array(MOTES * 3).map(() => rand()), 3)); moteGeo.setAttribute('seed', new T.BufferAttribute(new Float32Array(MOTES * 2).map(() => rand()), 2));
  const motes = new T.Points(moteGeo, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, uniforms: { ...S, box: { value: V3(100, 50, 80) }, k: { value: 0 }, px: { value: 1 }, focus: { value: 100 } },
    vertexShader: `attribute vec2 seed;varying vec4 c;uniform vec3 box,uKey,uSun,uFocus,uCam;uniform vec3 B[10];uniform float uTime,uReach,uSunReach,k,px,focus,uPower;
void main(){vec3 p=position;p.y=fract(p.y+uTime*(.004+.008*seed.x));p=(p-vec3(.5,0.,.5))*box+vec3(uFocus.x,0.,uFocus.z);p.x+=sin(uTime*.3+seed.y*40.)*2.5;p.z+=cos(uTime*.26+seed.x*40.)*2.5;vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;
 float a=distance(p,uKey)/uReach,s=distance(p,uSun)/uSunReach,z=abs(-v.z-focus)/focus,size=(.16+.3*seed.x)*(1.+z*9.);gl_PointSize=max(1.5,size*px/-v.z);c=vec4(B[5]*.05/(.2+a*a*a)+B[6]*uPower*.14/(.12+s*s*2.),k*(.35+.65*seed.y)/(1.+z*z*70.));}`,
    fragmentShader: `varying vec4 c;void main(){float d=length(gl_PointCoord-.5);float s=1.-smoothstep(.34,.5,d);if(s<.01)discard;gl_FragColor=vec4(c.rgb*s*c.a,1.);}` })); motes.frustumCulled = false; scene.add(motes);
  const EMBERS = 2200, em = { p: new Float32Array(EMBERS * 6), v: new Float32Array(EMBERS * 6), t: new Float32Array(EMBERS * 6), at: 0 }, emGeo = new T.BufferGeometry(), emA = [['position', 'p'], ['v', 'v'], ['life', 't']].map(([n, k]) => { const a = new T.BufferAttribute(em[k], 3); a.setUsage(T.DynamicDrawUsage); emGeo.setAttribute(n, a); return a; });
  for (let i = 0; i < EMBERS * 2; i++) { em.t[i * 3] = -99; em.t[i * 3 + 1] = 1; em.t[i * 3 + 2] = i & 1; }
  const embers = new T.LineSegments(emGeo, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, uniforms: { B: S.B, now: { value: 0 }, gain: { value: 1 } }, vertexShader: `attribute vec3 v,life;uniform vec3 B[10];uniform float now,gain;varying vec3 c;void main(){float t=now-life.x-life.z*.035,u=(now-life.x)/life.y;vec3 p=position+v*t*(1.-.3*u)+vec3(0.,-15.*t*t,0.);p.y=abs(p.y);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);if(u<0.||u>1.||t<0.)gl_Position=vec4(2.,2.,2.,1.);c=mix(vec3(1.,.9,.7),B[7],smoothstep(0.,.5,u))*(1.-u)*(1.-u)*gain;}`, fragmentShader: 'varying vec3 c;void main(){gl_FragColor=vec4(c,1.);}' })); embers.frustumCulled = false; scene.add(embers);
  let emDirty = false;
  function spark(x, y, z, n = 10, speed = 20, up = .5) { if (still || KIT[TIERS[tier][0]].lens === false) return; for (let i = 0; i < n; i++) { const j = em.at = (em.at + 1) % EMBERS, a = rand() * TAU, b = rand() * 2 - 1, s = speed * (.35 + rand() * .9), r = sqrt(1 - b * b), v = [cos(a) * r * s, (b * (1 - up) + up * rand()) * s, sin(a) * r * s], life = .5 + rand() * .9; for (let e = 0; e < 2; e++) { const k = j * 6 + e * 3; em.p.set([x, y, z], k); em.v.set(v, k); em.t[k] = time; em.t[k + 1] = life; } } emDirty = true; }

  /* ---------- light curtains inside the pipeline's gates ---------- */
  const veils = [0, 1, 2].map(() => { const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, toneMapped: false, uniforms: { c: { value: hex('#fff') }, k: { value: 0 }, t: S.uTime }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform vec3 c;uniform float k,t;void main(){float l=.5+.5*sin(u.y*150.-t*9.),s=exp(-pow((fract(u.y-t*.42)-.5)*7.,2.)),e=smoothstep(0.,.06,u.x)*(1.-smoothstep(.94,1.,u.x));gl_FragColor=vec4(c*k*e*(.05+.07*l*l+.5*s),1.);}' })); m.rotation.y = PI / 2; m.visible = false; scene.add(m); return m; });

  /* ---------- the real dashboard, taken apart ---------- */
  const ui = { group: null, up: 0, open: 0 }, CARDS = [[180, 255, 525, 402, 3.4], [545, 255, 890, 402, 5], [910, 255, 1255, 402, 6.4], [1275, 255, 1620, 402, 7.6], [180, 432, 1134, 793, 4], [1154, 432, 1620, 793, 8.4], [180, 813, 1134, 1125, 2.6], [1154, 813, 1620, 1125, 5.6]];
  function panel(s) {
    if (ui.group) return; const W = 1800, H = 1125, k = s.w / W, g = ui.group = new T.Group(), map = new T.TextureLoader().load(`assets/img/${s.name}.webp`, () => { ui.ready = true; dirty = 2; }); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    const face = (x0, y0, x1, y1, r) => { const w = (x1 - x0) * k, h = (y1 - y0) * k, a = new T.Shape(), X = w / 2, Y = h / 2; a.moveTo(-X + r, -Y); a.lineTo(X - r, -Y); a.quadraticCurveTo(X, -Y, X, -Y + r); a.lineTo(X, Y - r); a.quadraticCurveTo(X, Y, X - r, Y); a.lineTo(-X + r, Y); a.quadraticCurveTo(-X, Y, -X, Y - r); a.lineTo(-X, -Y + r); a.quadraticCurveTo(-X, -Y, -X + r, -Y); const q = new T.ShapeGeometry(a, 5), p = q.attributes.position, u = q.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, (x0 + (p.getX(i) / w + .5) * (x1 - x0)) / W, 1 - (y1 - (p.getY(i) / h + .5) * (y1 - y0)) / H); return { q, w, h, x: ((x0 + x1) / 2 - W / 2) * k, y: (H / 2 - (y0 + y1) / 2) * k, a }; };
    const base = face(0, 0, W, H, .5); ui.base = new T.Mesh(base.q, new T.MeshBasicMaterial({ map, toneMapped: false })); g.add(ui.base);
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.shadowColor = '#000'; x.shadowBlur = 13; x.shadowOffsetX = 100; x.fillRect(-84, 16, 32, 32); const soft = new T.CanvasTexture(c);
    ui.cards = CARDS.map(([x0, y0, x1, y1, z]) => { const f = face(x0, y0, x1, y1, .42), m = new T.Mesh(f.q, new T.MeshBasicMaterial({ map, toneMapped: false })), side = new T.Mesh(new T.ExtrudeGeometry(f.a, { depth: .26, bevelEnabled: false, curveSegments: 5 }), new T.MeshBasicMaterial({ color: '#8b93b8', toneMapped: false })), sh = new T.Mesh(new T.PlaneGeometry(f.w * 1.75, f.h * 1.75), new T.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false, opacity: 0, toneMapped: false })); side.position.z = -.27; side.castShadow = true; const o = new T.Group(); o.add(m, side); o.position.set(f.x, f.y, .05); sh.position.set(f.x + .3, f.y - .5, .03); g.add(sh, o); return { o, sh, z, m: m.material, s: side.material, x: f.x, y: f.y }; });
    g.position.set(s.x, s.y, s.z); g.visible = false; scene.add(g);
  }

  /* ---------- state of every block ---------- */
  const P = new Float32Array(N * 3), V = new Float32Array(N * 3), Sz = new Float32Array(N * 3), Q = new Float32Array(N * 4), W = new Float32Array(N * 3), C = new Float32Array(N * 3), H = new Float32Array(N), O = new Float32Array(N * 3), wait = new Float32Array(N), last = new Float32Array(N), seed = new Float32Array(N * 3).map(() => rand()), born = new Uint8Array(N), far = new Float32Array(N), stiff = new Float32Array(N).map(() => 50 + rand() * 34), quick = new Uint8Array(N), M = mesh.instanceMatrix.array, CA = mesh.instanceColor.array;
  for (let i = 0; i < N; i++) Q[i * 4 + 3] = 1;
  const cache = {}, SLOGAN = small ? ['I MAKE', 'IT', 'HAPPEN'] : ['I MAKE IT', 'HAPPEN'], words = { lines: SLOGAN, look: undefined, form: null }, client = { name: '', lines: null, form: null };
  let F, name = '', part = 0, time = 0, age = 9, style = 'rain', turn = 0, broken = 0, slow = 1, slowFor = 0, swing = 0, shakes = 0, flash = 0, dirty = 2, wave = null, power = 0, progress = .5, first = true, fringe = 0;
  const lang = () => root.dataset.l === 'fr' ? 'fr' : 'en', crownLines = () => client.lines || [lang() === 'fr' ? 'VOUS' : 'YOU'];
  const form = (n, k) => { if (n === 'word') return words.form ??= F0.word(words.lines, words.look); if (n === 'crown') { const key = crownLines().join('/'); if (client.key !== key) { client.key = key; client.form = F0.crown(crownLines()); } return client.form; } const m = SCENES[n].make, id = Array.isArray(m) ? m[k] : m; return cache[id] ??= F0[id](); };

  /* ---------- choreography ----------
     delay(i): when a block leaves. path(u): where it is on the way, u from 0 to 1. Each scene has its own way of arriving. */
  let gx, gy, gz; const ez = u => u * u * (3 - 2 * u), out = u => 1 - (1 - u) ** 3;
  const MOVES = {
    rain: { time: .95, delay: (i, x, y) => .1 + (x / F.w + .5) * .75 + seed[i * 3] * .28, path(u, i, a, b, c, x, y, z) { const top = y + 34 + seed[i * 3 + 1] * 30; if (u < .46) { const e = ez(u / .46); gx = a + (x - a) * e; gy = b + (top - b) * e; gz = c + (z - c) * e; } else { const e = (u - .46) / .54; gx = x; gz = z; gy = top - (top - y) * e * e; } } },
    drop: { time: .9, delay: (i, x) => .05 + max(0, floor((x + 25) / 10)) * .17 + seed[i * 3] * .16, path: (...a) => MOVES.rain.path(...a) },
    vortex: { time: 1.5, delay: (i, x, y) => seed[i * 3] * .34 + (y / F.h) * .3, path(u, i, a, b, c, x, y, z) { const e = ez(u), r0 = hypot(a, c), r1 = hypot(x, z); let t0 = atan2(c, a), t1 = atan2(z, x); t1 += TAU * (t1 < t0 ? 2 : 1); const r = r0 + (r1 - r0) * e + sin(u * PI) * (8 + seed[i * 3 + 1] * 13), t = t0 + (t1 - t0) * e; gx = cos(t) * r; gz = sin(t) * r; gy = b + (y - b) * e + sin(u * PI) * (5 + seed[i * 3 + 2] * 12); } },
    build: { time: .62, delay: (i, x, y) => .06 + (y / F.h) * .55 + seed[i * 3] * .14, path(u, i, a, b, c, x, y, z) { const e = out(u), h = (1 - e) * (1 - e); gx = a + (x - a) * e; gz = c + (z - c) * e; gy = b + (y - b) * e + h * e * 40; } },
    wave: { time: .8, delay: (i, x, y, z) => .02 + hypot(x + F.w * .5, z - 14) / F.w * .62 + seed[i * 3] * .1, path(u, i, a, b, c, x, y, z) { const e = ez(u), h = sin(u * PI); gx = a + (x - a) * e; gy = b + (y - b) * e + h * (9 + seed[i * 3 + 1] * 7); gz = c + (z - c) * e + h * 6; } },
    pour: { time: 1.15, delay: (i, x, y) => seed[i * 3] * .75 + (y > 12 ? .1 : 0), path(u, i, a, b, c, x, y, z) { const n = x < -14 ? -28 : x > 14 ? 28 : 0, v = 1 - u, k0 = v * v * v, k1 = 3 * v * v * u, k2 = 3 * v * u * u, k3 = u * u * u, j = seed[i * 3 + 1] * 3 - 1.5; gx = a * k0 + (n + j) * k1 + (n + j) * k2 + x * k3; gy = b * k0 + 66 * k1 + 42 * k2 + y * k3; gz = c * k0 + j * k1 + j * k2 + z * k3; } },
    stream: { time: 1.25, delay: (i, x) => .02 + (.5 - x / F.w) * .62 + seed[i * 3] * .3, path(u, i, a, b, c, x, y, z) { const j = seed[i * 3 + 1] - .5, l = seed[i * 3 + 2] - .5, X = -F.w * .62 + j * 16, Y0 = 15 + l * 20, Z = 8 + j * 26; if (u < .46) { const e = ez(u / .46), h = sin(e * PI); gx = a + (X - a) * e; gy = b + (Y0 - b) * e + h * (10 + l * 16); gz = c + (Z - c) * e + h * (14 + j * 20); } else { const q = (u - .46) / .54, e = q * q * (2.2 - 1.2 * q), k = ez(min(1, q * 1.5)), w = (1 - k) * 5, t = q * 9 + i; gx = X + (x - X) * e; gy = Y0 + (y - Y0) * k + sin(t) * w; gz = Z + (z - Z) * k + cos(t) * w; } } },
    gulp: { time: .98, delay: i => seed[i * 3] * .16, path(u, i, a, b, c, x, y, z) { const m = F.h * .5, j = seed[i * 3 + 1] - .5, k = seed[i * 3 + 2] - .5; if (u < .42) { const e = (u / .42) ** 2.6, t = e * 2.4, r = 1 - e, dx = a * cos(t) - c * sin(t), dz = a * sin(t) + c * cos(t); gx = dx * r + j * 2.4 * e; gy = b + (m + k * 2.4 - b) * e; gz = dz * r + j * 2.4 * e; } else { const e = 1 - (1 - (u - .42) / .58) ** 3.4; gx = j * 2.4 * (1 - e) + x * e; gy = (m + k * 2.4) * (1 - e) + y * e; gz = j * 2.4 * (1 - e) + z * e; } } }
  };
  function retarget(f, move, quiet) {
    F = f; turn = 0; age = 0; style = move; f.enter?.(still); quick.fill(0); f.quick?.forEach(i => { quick[i] = 1; }); f.tick?.(context(0));
    for (let i = 0; i < N; i++) { const k = i * 3; wait[i] = quiet ? -9 : MOVES[move].delay(i, f.p[k], f.p[k + 1], f.p[k + 2]); born[i] = 0; W[k] = (seed[k] - .5) * 15; W[k + 1] = (seed[k + 1] - .5) * 15; W[k + 2] = (seed[k + 2] - .5) * 15; if (quiet) born[i] = 2; }
    if (move === 'gulp' && !quiet) { later(.42 + .1, () => { shock(0, F.h * .5, 0, 1); flash = max(flash, .3); spark(0, F.h * .5, 0, 240, 62, .1); shakes = max(shakes, .7); }); }
  }
  function settle() { for (let i = 0; i < N * 3; i++) { P[i] = F.p[i]; Sz[i] = F.s[i]; V[i] = W[i] = 0; } Q.set(F.q); for (let i = 0; i < N; i++) { const c = pal[F.c[i]], b = F.a[i]; C[i * 3] = c.r * b; C[i * 3 + 1] = c.g * b; C[i * 3 + 2] = c.b * b; H[i] = 0; born[i] = 2; wait[i] = -9; } }
  const queue = []; function later(s, f) { queue.push([time + s, f]); }

  const rings = [0, 1, 2].map(() => ({ x: .5, y: .5, t: 9, k: 0 })), at = V3(); let ringAt = 0;
  function shock(x, y, z, k = 1) { at.set(x, y, z).project(cam); Object.assign(rings[ringAt = (ringAt + 1) % 3], { x: at.x * .5 + .5, y: at.y * .5 + .5, t: 0, k }); fringe = max(fringe, .012 * k); }
  function context(dt) { return { T: time, t: age, dt, q: progress, still, P, V, Q, H, turn, shock, spark, shake: v => { shakes = max(shakes, v); }, flash: v => { flash = max(flash, v); } }; }

  /* ---------- physics, at a fixed 60 steps a second ---------- */
  const ptr = { x: .5, y: .5, on: false, moved: -99, at: V3(1e4), dir: V3() }, qa = new T.Quaternion(), qb = new T.Quaternion(), qy = new T.Quaternion(), ax = V3(), Y = V3(0, 1, 0);
  function sim(dt) {
    time += dt; age += dt; while (queue.length && queue.some(q => q[0] <= time)) { const i = queue.findIndex(q => q[0] <= time); queue.splice(i, 1)[0][1](); }
    if (F.spin && !still) turn += F.spin * dt; F.tick?.(context(dt));
    if (broken > 0 && (broken -= dt) <= 0) { retarget(F, 'build'); root.dispatchEvent(new CustomEvent('rebuilt')); }
    const co = cos(turn), si = sin(turn), mv = MOVES[style], px = ptr.at.x, py = ptr.at.y, pz = ptr.at.z, reach = max(4.5, F.w * .08), r2 = reach * reach, wr = wave ? wave.r : 1e9, tough = F.stiff || 1, g = F.p, pc = pal, po = palOld;
    qy.setFromAxisAngle(Y, turn);
    for (let i = 0; i < N; i++) {
      const k = i * 3, j = i * 4; let done = 1, heat = 0;
      if (broken > 0) { V[k + 1] -= 58 * dt; P[k] += V[k] * dt; P[k + 1] += V[k + 1] * dt; P[k + 2] += V[k + 2] * dt; const e = Sz[k + 1] * .5; if (P[k + 1] < e) { P[k + 1] = e; V[k + 1] = abs(V[k + 1]) * .42; V[k] *= .8; V[k + 2] *= .8; W[k] *= .7; W[k + 1] *= .7; W[k + 2] *= .7; } roll(j, k, dt, 0); H[i] += (.25 - H[i]) * .9 * dt; continue; }
      let tx = g[k], ty = g[k + 1], tz = g[k + 2]; if (turn) { const a = tx * co + tz * si; tz = tz * co - tx * si; tx = a; }
      if (born[i] < 2) {
        const u = (age - wait[i]) / mv.time;
        if (u < 0) { P[k] += V[k] * dt; P[k + 1] = max(.4, P[k + 1] + V[k + 1] * dt); P[k + 2] += V[k + 2] * dt; V[k] *= .95; V[k + 1] *= .95; V[k + 2] *= .95; done = 0; }
        else if (u < 1) { if (!born[i]) { born[i] = 1; O[k] = P[k]; O[k + 1] = P[k + 1]; O[k + 2] = P[k + 2]; } mv.path(u, i, O[k], O[k + 1], O[k + 2], tx, ty, tz); V[k] = (gx - P[k]) / dt; V[k + 1] = (gy - P[k + 1]) / dt; V[k + 2] = (gz - P[k + 2]) / dt; P[k] = gx; P[k + 1] = gy; P[k + 2] = gz; done = max(0, (u - .55) / .45); heat = .62; }
        else { born[i] = 2; V[k] *= .3; V[k + 1] *= .3; V[k + 2] *= .3; H[i] = max(H[i], .85 + seed[k] * .5); if (seed[k + 1] < .035) spark(P[k], P[k + 1], P[k + 2], 3, 15); }
      }
      if (born[i] === 2) {
        const dx = tx - P[k], dy = ty - P[k + 1], dz = tz - P[k + 2], st = quick[i] ? 900 : stiff[i] * tough, da = 2 * sqrt(st) * .76; let ax0 = dx * st, ay0 = dy * st, az0 = dz * st;
        const ex = P[k] - px, ey = P[k + 1] - py, ez0 = P[k + 2] - pz, e2 = ex * ex + ey * ey + ez0 * ez0 * .35;
        if (e2 < r2) { const h = 1 - sqrt(e2) / reach, f = h * h * 330; ax0 += (ex / reach * .8 + ptr.dir.x) * f; ay0 += (ey / reach * .8 + ptr.dir.y + .3) * f; az0 += (ez0 / reach * .4 + ptr.dir.z) * f; W[k] += h * dt * 26; W[k + 1] += h * dt * 18; heat = h * .42; }
        V[k] += (ax0 - V[k] * da) * dt; V[k + 1] += (ay0 - V[k + 1] * da) * dt; V[k + 2] += (az0 - V[k + 2] * da) * dt; P[k] += V[k] * dt; P[k + 1] += V[k + 1] * dt; P[k + 2] += V[k + 2] * dt;
      }
      /* the theme wave passes: jump, spin, change clothes */
      const turned = far[i] < wr; if (wave && turned && last[i] !== wave.id) { last[i] = wave.id; V[k + 1] += 15 + seed[k] * 14; W[k] += (seed[k + 1] - .5) * 20; W[k + 2] += (seed[k + 2] - .5) * 20; H[i] = 1; }
      H[i] += (heat - H[i]) * (heat > H[i] ? 9 : 1.9) * dt;
      const e = 1 - exp(-7.5 * dt), c = (turned ? pc : po)[F.c[i]], b = F.a[i], s = 1 - exp(-11 * dt); Sz[k] += (F.s[k] - Sz[k]) * s; Sz[k + 1] += (F.s[k + 1] - Sz[k + 1]) * s; Sz[k + 2] += (F.s[k + 2] - Sz[k + 2]) * s; C[k] += (c.r * b - C[k]) * e; C[k + 1] += (c.g * b - C[k + 1]) * e; C[k + 2] += (c.b * b - C[k + 2]) * e;
      if (F.fly && born[i] === 2) { W[k] += ((seed[k] - .5) * 9 - W[k]) * dt * 2; W[k + 1] += ((seed[k + 1] - .5) * 9 - W[k + 1]) * dt * 2; roll(j, k, dt, 0); continue; }
      roll(j, k, dt, 2.7); const m = done * done * (quick[i] || tough > 1 ? 40 : 13); if (m > 0) { qa.set(Q[j], Q[j + 1], Q[j + 2], Q[j + 3]); qb.set(F.q[j], F.q[j + 1], F.q[j + 2], F.q[j + 3]); if (turn) qb.premultiply(qy); qa.slerp(qb, 1 - exp(-m * dt)); Q[j] = qa.x; Q[j + 1] = qa.y; Q[j + 2] = qa.z; Q[j + 3] = qa.w; }
    }
  }
  function roll(j, k, dt, drag) { const a = hypot(W[k], W[k + 1], W[k + 2]); if (a < .02) return; ax.set(W[k] / a, W[k + 1] / a, W[k + 2] / a); qb.setFromAxisAngle(ax, a * dt); qa.set(Q[j], Q[j + 1], Q[j + 2], Q[j + 3]).premultiply(qb); Q[j] = qa.x; Q[j + 1] = qa.y; Q[j + 2] = qa.z; Q[j + 3] = qa.w; if (drag) { const d = 1 - drag * dt; W[k] *= d; W[k + 1] *= d; W[k + 2] *= d; } }
  /* fast blocks stretch along their path, like motion blur */
  function upload() {
    const E = fx.array;
    for (let i = 0; i < N; i++) {
      const k = i * 3, j = i * 4, m = i * 16, x = Q[j], y = Q[j + 1], z = Q[j + 2], w = Q[j + 3], sx = Sz[k], sy = Sz[k + 1], sz = Sz[k + 2], x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
      M[m] = (1 - yy - zz) * sx; M[m + 1] = (xy + wz) * sx; M[m + 2] = (xz - wy) * sx; M[m + 4] = (xy - wz) * sy; M[m + 5] = (1 - xx - zz) * sy; M[m + 6] = (yz + wx) * sy; M[m + 8] = (xz + wy) * sz; M[m + 9] = (yz - wx) * sz; M[m + 10] = (1 - xx - yy) * sz; M[m + 12] = P[k]; M[m + 13] = P[k + 1]; M[m + 14] = P[k + 2]; M[m + 15] = 1;
      const vx = V[k], vy = V[k + 1], vz = V[k + 2], sp = vx * vx + vy * vy + vz * vz; if (sp > 420) { const l = sqrt(sp), t = min(1.7, (l - 20) * .013) / sp; for (let c = 0; c < 12; c += 4) { const d = (M[m + c] * vx + M[m + c + 1] * vy + M[m + c + 2] * vz) * t; M[m + c] += vx * d; M[m + c + 1] += vy * d; M[m + c + 2] += vz * d; } }
      E[i * 2] = H[i] + F.g[i] * .72; E[i * 2 + 1] = F.a[i];
    }
    CA.set(C); mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = fx.needsUpdate = true; if (emDirty) { emA.forEach(a => { a.needsUpdate = true; }); emDirty = false; }
  }

  /* ---------- camera and lights ---------- */
  let vw = 1, vh = 1; const eye = { az: 0, el: 8, d: 200, cx: .5, cy: .5, x: 0, y: 10, r: 0, mx: 0, my: 0, w: 60 }, hand = V3(0, 20, 40), aim = V3(), keyFar = V3(), dirV = V3(), up = V3();
  const between = (keys, p) => { let i = 0; while (i < keys.length - 2 && p > keys[i + 1].p) i++; const a = keys[i], b = keys[i + 1], t = ez(min(1, max(0, (p - a.p) / (b.p - a.p)))), m = (k, d) => { const u = a[k] ?? d, v = b[k] ?? d; return u + (v - u) * t; }; return { az: m('az', 0), el: m('el', 10), z: m('z', 1), x: m('x', 0), y: m('y', 0), r: m('r', 0) }; };
  const tagBox = document.querySelector('#tags'); let tagFor = null, tagEls = [];
  function frame(dt, jump) {
    const s = SCENES[name], tall = vw / vh < .95, [cx, cy, fw, fh] = tall ? s.tall : s.wide, tn = Math.tan(cam.fov * RAD / 2), asp = vw / vh, key = between(s.keys, progress), el = key.el * RAD, e = jump ? 1 : 1 - exp(-3.1 * dt), L = (k, v, q = e) => { eye[k] += (v - eye[k]) * q; };
    const high = F.h * cos(el) + F.w * .42 * sin(abs(el)), dist = max(high / (2 * tn * fh), F.w * 1.02 / (2 * tn * asp * fw)) + F.w * .28;
    L('az', key.az + (small ? 0 : eye.mx * 7)); L('el', key.el + (small ? 0 : eye.my * -4)); L('d', dist * key.z); L('cx', cx); L('cy', cy); L('x', key.x); L('y', F.h * .47 + key.y); L('r', key.r); L('w', F.w);
    const sw = swing > 0 ? ez(min(1, (1 - swing) * 1.25)) * 64 : 0, Az = (eye.az + sw) * RAD, El = max(-4, eye.el + sw * .06) * RAD, D = eye.d * (1 + sw * .0016), jolt = shakes * shakes * eye.d * .012, t = time * 31;
    cam.position.set(eye.x + sin(Az) * cos(El) * D, max(1.2, eye.y + sin(El) * D), cos(Az) * cos(El) * D); cam.position.x += sin(t * 1.1) * jolt; cam.position.y += sin(t * 1.7 + 2) * jolt; aim.set(eye.x + sin(t * 1.3 + 1) * jolt * .4, eye.y, 0);
    up.set(sin(eye.r * RAD) * cos(Az), 1, -sin(eye.r * RAD) * sin(Az)).normalize(); cam.up.copy(up); cam.lookAt(aim); cam.setViewOffset(vw, vh, -(eye.cx - .5) * vw, -(eye.cy - .5) * vh, vw, vh); cam.updateMatrixWorld();
    shakes *= exp(-4.2 * dt); flash *= exp(-6 * dt); fringe *= exp(-3.4 * dt); power += (1 - power) * (1 - exp(-2.4 * dt));

    /* theme wave */
    if (wave) { wave.t += dt; wave.r = (wave.t * 1.15) ** 1.7 * eye.w * 1.1; S.uWave.value.w = wave.r; const pxl = 1 / (2 * tn * eye.d); wall.material.uniforms.wave.value.set(wave.sx, wave.sy, wave.r * pxl, max(.12, .1 * wave.r * pxl)); if (wave.r > eye.w * 3.4 + 40) { wave = null; copy(A, B); S.uWave.value.w = 1e6; S.uSoft.value = .5; wall.material.uniforms.wave.value.z = 99; } } else drift(B, want, jump ? 1 : 1 - exp(-3.4 * dt)), copy(A, B);
    for (const k of LENS) lens[k] += (lensTo[k] - lens[k]) * (jump ? 1 : 1 - exp(-3 * dt));

    /* where the pointer touches the shape's own plane */
    dirV.set(sin(Az), 0, cos(Az)); const idle = !ptr.on || time - ptr.moved > 5; let hx, hy;
    if (ptr.on && (!ptr.touch || time - ptr.moved < 1)) { ax.set(ptr.x * 2 - 1, 1 - ptr.y * 2, .5).unproject(cam).sub(cam.position).normalize(); aim.set(eye.x, 0, 0); const k = -(cam.position.dot(dirV) - aim.dot(dirV)) / ax.dot(dirV); ptr.at.copy(cam.position).addScaledVector(ax, k); ptr.dir.copy(dirV).multiplyScalar(.6); } else ptr.at.set(1e4, 0, 0);
    const lampOn = LOOKS[look].lamp, half = F.w * .5 * min(1, key.z * 1.25), sideX = cos(Az), sideZ = -sin(Az);
    if (ptr.on && !idle && ptr.at.x < 9e3) { const o = (ptr.at.x - eye.x) * sideX + ptr.at.z * sideZ; hx = max(-half, min(half, o)); hy = max(2, min(F.h * 1.15, ptr.at.y)); } else { hx = sin(time * .62 - 1.2) * half * .82; hy = F.h * (.55 + .32 * sin(time * .91)); }
    const gap = (F.w * key.z * .18 + 10) * (s.far || 1); at.set(eye.x + sideX * hx + dirV.x * gap, hy + gap * .3, sideZ * hx + dirV.z * gap); if (s.above) { const y = F.h + s.above; aim.set(eye.x + sideX * hx, F.h * .8, sideZ * hx + (idle ? sin(time * .5) * 12 : 0)); if (ptr.on && !idle) { ax.set(ptr.x * 2 - 1, 1 - ptr.y * 2, .5).unproject(cam).sub(cam.position).normalize(); const k = ax.y < -.02 ? (y - cam.position.y) / ax.y : eye.d; aim.copy(cam.position).addScaledVector(ax, max(eye.d * .4, min(eye.d * 1.25, k))); aim.x = max(-half * 1.1, min(half * 1.1, aim.x)); aim.z = max(-half, min(half, aim.z)); } at.set(aim.x, y, aim.z); } hand.lerp(at, jump ? 1 : 1 - exp(-(idle ? 2 : 11) * dt));
    const size = max(F.w * min(1, key.z * 1.35), F.h) * .8 + 8; keyFar.set(eye.x - size * 1.5 * cos(Az * .5), size * 3 + 16, size * 2.1);
    lampMix += ((lampOn ? 1 : 0) - lampMix) * (jump ? 1 : 1 - exp(-3.6 * dt)); S.uKey.value.lerpVectors(keyFar, hand, lampMix); lamp.position.copy(S.uKey.value); at.set(eye.x + sideX * hx * .72, F.h * .42 + (hy - F.h * .42) * .5, sideZ * hx * .72); aim.set(eye.x, F.h * .36, 0); lamp.target.position.lerpVectors(aim, at, lampMix); lamp.target.updateMatrixWorld();
    const farD = keyFar.distanceTo(aim), an = Math.atan(size * 1.12 / farD); lamp.angle = an + (1.02 - an) * lampMix; const sc = lamp.shadow.camera; sc.near = max(1, (farD - size * 2.4) * (1 - lampMix) + 1.2 * lampMix); sc.far = farD + size * 4; sc.updateProjectionMatrix(); S.uReach.value = gap * 1.15 * lampMix + farD * (1 - lampMix);
    bulb.position.copy(hand); bulb.rotation.set(time * .9, time * 1.3, 0); bulb.scale.setScalar(max(.001, eye.d * .0052 * lampMix)); bulb.visible = lampMix > .05 && !still; bulb.material.uniforms.k.value = lampMix * power; bulb.material.uniforms.c.value.copy(B.ink[5]).multiplyScalar(.2);

    /* the light behind the shape, and what the shaders need to know */
    const [back, tallness, side = 0] = s.sun || [.2, .56]; S.uSun.value.set(eye.x + side * F.w - dirV.x * F.w * back - sideX * hx * .28, F.h * tallness + 1, -dirV.z * F.w * back - sideZ * hx * .28); S.uSunReach.value = F.w * .22 + 6; S.uCam.value.copy(cam.position); S.uTurn.value.set(cos(Az), sin(Az)); S.uTime.value = time; S.uFocus.value.set(eye.x, 0, 0); S.uSize.value = max(30, F.w * .9);
    S.uPower.value = power * (still ? 1 : .94 + .06 * sin(time * 23) * sin(time * 7.3)) * (name === 'storm' && !still ? .75 + 1.5 * max(0, sin(time * 2.7) * sin(time * 9.1) * sin(time * 1.31)) ** 2 : 1);
    at.copy(S.uSun.value).project(cam); sunAt.set(at.x * .5 + .5, at.y * .5 + .5, 1); const u = wall.material.uniforms; u.asp.value = asp; u.mid.value.set(eye.cx, 1 - eye.cy); u.sun.value.copy(sunAt);
    motes.material.uniforms.box.value.set(F.w * 1.5, F.h * 1.7, F.w * 1.2); motes.material.uniforms.focus.value = eye.d; motes.material.uniforms.px.value = vh * dpr / (2 * tn); motes.material.uniforms.k.value = lens.dust; motes.visible = lens.dust > .02 && kit.motes > 0; embers.material.uniforms.now.value = time; embers.material.uniforms.gain.value = LOOKS[look].plan || look === 'daylight' ? .6 : 3.4;
    veils.forEach((m, i) => { const v = F.veils?.[i]; m.material.uniforms.k.value += ((v && age > 1.2 ? LOOKS[look].plan || look === 'daylight' ? .25 : 1 : 0) - m.material.uniforms.k.value) * (jump ? 1 : 1 - exp(-4 * dt)); m.visible = m.material.uniforms.k.value > .01; if (v) { m.position.set(v.x, v.y, 0); m.scale.set(v.w, v.h, 1); m.material.uniforms.c.value.copy(pal[v.c]); } });

    /* the dashboard rises, then comes apart */
    if (F.screen) panel(F.screen); if (ui.group) { const on = !!F.screen && broken <= 0 && ui.ready; ui.up += ((on && age > .95 ? 1 : 0) - ui.up) * (jump ? 1 : 1 - exp(-(on ? 3.4 : 8) * dt)); ui.open += ((on && age > 2 ? 1 : 0) - ui.open) * (jump ? 1 : 1 - exp(-(on ? 2 : 9) * dt)); ui.group.visible = ui.up > .02; const v = 1 - ui.up, lum = { blackout: .74, studio: .82, gold: .78, blueprint: .92, daylight: .97 }[look]; ui.group.scale.set(1, max(.001, ui.up), 1); ui.group.rotation.x = v * -.9; ui.base.material.color.setScalar(lum * (1 - .5 * ui.open)); ui.cards.forEach((c, i) => { const o = min(1, max(0, ui.open * 1.5 - i * .06)), z = .05 + c.z * o + (still ? 0 : sin(time * 1.1 + i * 1.3) * .28 * o); c.o.position.set(c.x * (1 + .045 * o), c.y * (1 + .05 * o), z); c.sh.material.opacity = .62 * o; c.m.color.setScalar(lum); c.s.color.setScalar(lum * .6); }); }

    /* names that float above parts of a shape */
    if (tagBox) { if (tagFor !== F) { tagFor = F; tagBox.textContent = ''; tagEls = (F.tags || []).map(g => { const el = document.createElement('span'); for (const l of ['en', 'fr']) { const x = document.createElement('i'); x.lang = l; x.textContent = g[l]; el.append(x); } tagBox.append(el); return el; }); } const taken = []; (F.tags || []).map((g, i) => [g, i]).reverse().forEach(([g, i]) => { at.set(...g.at).project(cam); const x = (at.x * .5 + .5) * vw, y = max(122, (.5 - at.y * .5) * vh), free = tall || !s.clear ? [0, 1] : s.clear, ok = age > 1.7 && at.z < 1 && x > max(40, free[0] * vw) && x < min(vw - 40, free[1] * vw) && at.y < .98 && !taken.some(([a, b]) => abs(a - x) < 104 && abs(b - y) < 30); if (ok) taken.push([x, y]); tagEls[i].style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; tagEls[i].style.opacity = ok ? 1 : 0; }); }
    rings.forEach(r => { r.t += dt; });
  }
  let lampMix = LOOKS[look].lamp ? 1 : 0; const sunAt = V3(.5, .5, 1);

  /* ---------- which scene is on screen ---------- */
  let seen = true, stages = [];
  const list = () => { stages = [...document.querySelectorAll('[data-stage]')]; };
  function watch() {
    let best = null; seen = false; for (const el of stages) { const b = el.getBoundingClientRect(); if (!b.height) continue; if (b.top < vh && b.bottom > 0) seen = true; if (b.top < vh * .55 && b.bottom > vh * .2) best = [el, b]; }
    if (!best) return; const [el, b] = best, pin = el.classList.contains('pin'); progress = still && el.dataset.stage === 'word' ? 0 : el.dataset.q ? +el.dataset.q : pin && !still ? min(1, max(0, -b.top / max(1, b.height - vh))) : min(1, max(0, (vh * .55 - b.top) / (b.height + vh * .1)));
    const n = el.dataset.stage, k = Array.isArray(SCENES[n].make) ? +(el.dataset.step || 0) : 0; if (n !== name || k !== part) go(n, k);
  }
  function paint() { const d = worn = dress(look, name || 'word'); wear(want, d); LENS.forEach(k => { lensTo[k] = d[k]; }); root.style.setProperty('--edge', d.edge); root.style.setProperty('--core', d.core); }
  function go(n, k = 0) {
    const same = n === name; name = n; part = k; broken = 0; slow = 1; slowFor = swing = 0; if (wave) { wave = null; copy(A, B); S.uWave.value.w = 1e6; S.uSoft.value = .5; wall.material.uniforms.wave.value.z = 99; far.fill(0); } paint(); const f = form(n, k); if (f.screen) panel(f.screen); else if (n === 'etl' || n === 'cube') panel(form('dashboard').screen);
    retarget(f, first ? 'rain' : same ? 'gulp' : SCENES[n].move, still); if (first) { first = false; settle(); if (!still) { age = 0; for (let i = 0; i < N; i++) { const q = i * 3; born[i] = 0; wait[i] = -.05 + (F.p[q] / F.w + .5) * .95 + seed[q] * .3; P[q] = F.p[q] * 1.5 + (seed[q + 1] - .5) * 40; P[q + 1] = 60 + seed[q + 2] * 90; P[q + 2] = (seed[q] - .5) * 90; W[q] = seed[q] * 9; W[q + 1] = seed[q + 1] * 9; } } copy(A, want); copy(B, want); } if (still) { settle(); dirty = 2; }
  }

  /* ---------- render ---------- */
  let kit, dpr = 1, glassLens = null; const o = { rings: [0, 1, 2].map(() => new T.Vector4()), rayColour: V3(1, 1, 1), sun: sunAt };
  function equip() {
    kit = KIT[TIERS[tier][0]]; const direct = !kit.lens; for (const m of [skin, glass.material, floorMat, wall.material, bulb.material]) { const d = m.defines || (m.defines = {}); if (!!d.DIRECT !== direct) { if (direct) d.DIRECT = 1; else delete d.DIRECT; m.needsUpdate = true; } }
    lamp.shadow.mapSize.setScalar(kit.shadow); lamp.shadow.map?.dispose(); lamp.shadow.map = null; moteGeo.setDrawRange(0, kit.motes); if (kit.lens && !glassLens) glassLens = new Lens(R, { samples: 4, blur: kit.blur }); if (glassLens) glassLens.blurry = kit.blur; if (!kit.lens && glassLens) { glassLens.dispose(); glassLens = null; } size();
  }
  function size() { vw = canvas.clientWidth || innerWidth; vh = canvas.clientHeight || innerHeight; dpr = min(TIERS[tier][1], devicePixelRatio || 1, sqrt(kit.pixels / (vw * vh))); cam.aspect = vw / vh; R.setPixelRatio(dpr); R.setSize(vw, vh, false); glassLens?.size(Math.round(vw * dpr), Math.round(vh * dpr)); dirty = 2; }
  function draw() {
    upload(); glass.visible = kit.mirror && B.num[2].w + A.num[2].w > .02; R.info.reset();
    if (!glassLens) { R.setRenderTarget(null); R.render(scene, cam); return; }
    for (const k of LENS) o[k] = lens[k]; const c = B.ink[6]; o.rayColour.set(c.r, c.g, c.b).multiplyScalar(1 / max(.2, c.r, c.g, c.b)); o.time = time % 10; o.focus = eye.d; o.range = eye.w * .5 + 5; o.fringe = fringe + .0009; o.flash = flash; rings.forEach((r, i) => o.rings[i].set(r.x, r.y, r.t * .95, r.t < 1.15 ? r.k * .05 * (1 - r.t / 1.15) ** 1.6 : 0)); sunAt.z = S.uPower.value * (LOOKS[look].amount.sun ? 1 : 0);
    glassLens.render(scene, cam, o);
  }
  let clock = 0, acc = 0, sum = 0, count = 0, tries = [];
  function loop(t) {
    requestAnimationFrame(loop); const dt = min(.1, (t - clock) / 1000); clock = t; if (document.hidden || !stages.length) return; watch(); if (!seen || !name) { sum = count = 0; return; }
    if (still) { if (dirty) { frame(0, true); draw(); dirty--; } return; }
    tock(dt); draw(); measure(dt);
  }
  /* slow motion lives here: the camera keeps real time while the blocks almost stop */
  function tock(dt) { if (slowFor > 0) { slowFor -= dt; swing = max(.0001, slowFor / 1.9); const u = 1 - slowFor / 1.9; slow = u < .07 ? 1 : u < .78 ? .055 + .1 * u : .13 + (u - .78) / .22 * .87; if (slowFor <= 0) { slow = 1; swing = 0; eye.az += 64; } } acc = min(acc + dt * slow, .05); while (acc >= 1 / 60) { sim(1 / 60); acc -= 1 / 60; } frame(dt); }
  /* slow device: step down, and go back up if it changed nothing (some screens are capped at 30 images a second) */
  function measure(dt) {
    if (time < 2.5 || ask || dt >= .1) return; sum += dt; if (++count < 55) return; const ms = sum / count * 1000; sum = count = 0; if (ms < 23.5 || tier >= TIERS.length - 1) return;
    tries.push(ms); if (tries.length === 3 && tries[2] > tries[0] * .9) { tier = max(0, tier - 2); tries = [0, 0, 0, 0]; equip(); return; } if (tries.length > 6) return; tier++; try { sessionStorage.setItem('tier', tier); } catch {} equip();
  }

  /* ---------- what the page can ask for ---------- */
  function lines(text) { const t = text.toUpperCase().replace(/[^\p{L}\p{N} .,!?'’&+-]/gu, '').trim().split(/\s+/).join(' '); if (!t) return null; const lim = small ? 7 : 11, res = []; for (const w of t.split(' ')) { const l = res.at(-1); if (l && (l + ' ' + w).length <= lim) res[res.length - 1] = l + ' ' + w; else res.push(w); } return res.slice(0, 3); }
  window.blocks = {
    count: N, looks: Object.keys(LOOKS),
    write(text, style) { const l = Array.isArray(text) ? text : lines(text); if (!l) return false; words.lines = l; words.look = style; words.form = null; if (name === 'word') { broken = 0; slow = 1; slowFor = swing = 0; retarget(form('word'), 'gulp', still); if (still) { settle(); dirty = 2; } } return true; },
    slogan: () => SLOGAN, client(text) { client.lines = lines(text || ''); if (name === 'crown') go('crown'); },
    look(n, x = innerWidth / 2, y = innerHeight / 2) {
      if (!LOOKS[n] || n === look) return; look = n; palOld = pal; pal = LOOKS[n].colours.map(hex); if (!name) return; if (still) { paint(); copy(A, want); copy(B, want); settle(); dirty = 3; return; }
      if (wave) copy(A, B); paint(); copy(A, B); copy(B, want); ax.set(x / vw * 2 - 1, 1 - y / vh * 2, .5).unproject(cam).sub(cam.position).normalize(); dirV.set(cam.position.x - eye.x, 0, cam.position.z).normalize(); aim.set(eye.x, 0, 0); const k = -(cam.position.dot(dirV) - aim.dot(dirV)) / ax.dot(dirV); at.copy(cam.position).addScaledVector(ax, k);
      wave = { t: 0, r: 0, id: (wave?.id || waves) + 1, sx: x / vw, sy: 1 - y / vh }; waves = wave.id; S.uWave.value.set(at.x, at.y, at.z, 0); S.uSoft.value = max(6, eye.w * .16); for (let i = 0; i < N; i++) far[i] = hypot(P[i * 3] - at.x, P[i * 3 + 1] - at.y, P[i * 3 + 2] - at.z); Object.assign(rings[ringAt = (ringAt + 1) % 3], { x: x / vw, y: 1 - y / vh, t: 0, k: .8 }); fringe = max(fringe, .008);
    },
    smash() {
      if (still || broken > 0) return; const m = F.h * .42, face = V3(sin(eye.az * RAD), 0, cos(eye.az * RAD));
      for (let i = 0; i < N; i++) { const k = i * 3, x = P[k] - eye.x, y = P[k + 1] - m, z = P[k + 2] + 4, d = hypot(x * .55, y, z) + 2, g = 560 / (d * .3 + 4) + seed[k] * 34; V[k] = x / d * g * .8 + (seed[k + 1] - .5) * 22 + face.x * seed[k + 2] * 46; V[k + 1] = y / d * g * .7 + 14 + seed[k + 1] * 36; V[k + 2] = z / d * g * .5 + (seed[k] - .4) * 46 + face.z * seed[k + 2] * 46; W[k] = (seed[k] - .5) * 30; W[k + 1] = (seed[k + 1] - .5) * 30; W[k + 2] = (seed[k + 2] - .5) * 30; H[i] = .3 + seed[k] ** 3 * .95; born[i] = 2; }
      broken = 1.7; slowFor = 1.9; shakes = 1.15; flash = .45; fringe = .03; shock(eye.x, m, 0, 1.7); spark(0, m, 4, 520, 95, .25); spark(-F.w * .25, m, 4, 260, 70, .25); spark(F.w * .25, m, 4, 260, 70, .25);
    },
    refresh() { list(); watch(); dirty = 2; }, get tier() { return TIERS[tier].join(' '); },
    /* used for tests and still pictures */
    step(sec) { for (let i = 0; i < sec * 60; i++) tock(1 / 60); draw(); }, dump: () => ({ P: [...P], S: [...Sz], Q: [...Q], C: [...C], H: Array.from(fx.array).filter((_, i) => i % 2 === 0) }), info: () => ({ ...R.info.render, dpr, look, name, part, progress, lamp: hand.toArray(), eye: { ...eye } })
  };
  let waves = 0; pal = palOld = LOOKS[look].colours.map(hex);
  const point = e => { ptr.on = true; ptr.touch = e.pointerType !== 'mouse'; ptr.moved = time; ptr.x = e.clientX / vw; ptr.y = e.clientY / vh; if (!ptr.touch && !still) { eye.mx = ptr.x * 2 - 1; eye.my = ptr.y * 2 - 1; } if (still) dirty = 1; };
  addEventListener('pointermove', point, { passive: true }); addEventListener('pointerdown', point, { passive: true });
  document.addEventListener('pointerleave', () => { ptr.on = false; eye.mx = eye.my = 0; });
  new MutationObserver(() => { dirty = 2; if (name === 'crown' && client.key !== crownLines().join('/')) go('crown'); }).observe(root, { attributes: true, attributeFilter: ['data-l'] });
  const ro = new ResizeObserver(() => kit && size()); ro.observe(canvas);
  Promise.race([document.fonts.load('900 expanded 100px Anybody', 'IMAKETHPNYOU'), new Promise(r => setTimeout(r, 2500))]).then(() => { client.lines = lines(root.dataset.client || ''); equip(); wear(want, dress(look, 'word')); list(); watch(); if (!name && stages.length) { const s = stages.find(e => e.getClientRects().length); if (s) go(s.dataset.stage); } if (name) frame(0, true);
    /* shaders are prepared in the background, so the page never freezes while it opens */
    if (glassLens) R.setRenderTarget(glassLens.main); const begin = () => { if (root.classList.contains('ready')) return; R.setRenderTarget(null); root.classList.add('ready'); requestAnimationFrame(t => { clock = t; loop(t); }); };
    Promise.race([R.compileAsync(scene, cam), new Promise(r => setTimeout(r, 6000))]).then(begin, begin); });
  canvas.addEventListener('webglcontextlost', () => { root.classList.add('no3d'); dispatchEvent(new Event('resize')); });
}
