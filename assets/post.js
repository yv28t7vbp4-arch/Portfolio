/* The camera's lens: glow, rays of light, depth of field, shockwaves, film.
   The scene is drawn once in high dynamic range, then a handful of small passes do the rest. */
import * as T from './vendor/three.js';

const VERT = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';

/* Highlights roll off to white instead of clipping. Dark colours stay exactly as chosen. Shared with the direct path in scene.js. */
export const TONE = `
vec3 tone(vec3 c){float p=max(c.r,max(c.g,c.b));if(p<.72)return c;float n=1.-.0784/(p+.28-.72);c*=n/p;float g=1.-1./(.18*(p-n)+1.);return mix(c,vec3(n),g);}
vec3 srgb(vec3 c){c=clamp(c,0.,1.);return mix(c*12.92,1.055*pow(c,vec3(.41666))-.055,step(.0031308,c));}
float grainy(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}`;

export class Lens {
  constructor(R, { samples = 4, blur = true } = {}) {
    this.R = R; this.flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scene = new T.Scene(); this.quad = new T.Mesh(new T.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const target = o => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, ...o });
    this.main = target({ samples, depthBuffer: true, depthTexture: new T.DepthTexture(4, 4) });
    this.soft = [target(), target()]; this.glow = [0, 1, 2, 3, 4].map(() => target()); this.back = [0, 1, 2, 3].map(() => target()); this.beam = [target(), target()];
    const pass = (fragmentShader, uniforms) => new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: 'varying vec2 u;' + fragmentShader, uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, blending: T.NoBlending, toneMapped: false });
    const DEPTH = 'uniform vec2 nf;float far(float d){float z=d*2.-1.;return 2.*nf.x*nf.y/(nf.y+nf.x-z*(nf.y-nf.x));}';
    /* half size, sparks tamed, and how blurred the foreground is in alpha */
    this.first = pass(`uniform sampler2D t,d;uniform vec2 h;uniform float focus,range;${DEPTH}
      void main(){vec3 s=vec3(0.);float w=0.,near=0.;for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1)*2.-1.;vec2 p=u+o*h;vec3 c=min(texture2D(t,p).rgb,vec3(24.));float k=1./(1.+max(c.r,max(c.g,c.b)));s+=c*k;w+=k;near+=clamp((focus-far(texture2D(d,p).r)-range)/(range*1.6),0.,1.);}gl_FragColor=vec4(s/w,near*.25);}`, { t: null, d: null, h: new T.Vector2(), focus: 100, range: 30, nf: new T.Vector2(1, 900) });
    this.down = pass('uniform sampler2D t;uniform vec2 h;uniform float knee;void main(){vec4 s=texture2D(t,u)*4.;s+=texture2D(t,u-h);s+=texture2D(t,u+h);s+=texture2D(t,u+vec2(h.x,-h.y));s+=texture2D(t,u-vec2(h.x,-h.y));s/=8.;if(knee>0.){float p=max(s.r,max(s.g,s.b));s.rgb*=smoothstep(knee*.6,knee*1.7,p);}gl_FragColor=s;}', { t: null, h: new T.Vector2(), knee: 0 });
    this.up = pass(`uniform sampler2D t,b;uniform vec2 h;uniform float k;void main(){vec3 s=texture2D(t,u+vec2(-h.x*2.,0.)).rgb+texture2D(t,u+vec2(h.x*2.,0.)).rgb+texture2D(t,u+vec2(0.,h.y*2.)).rgb+texture2D(t,u-vec2(0.,h.y*2.)).rgb;
      s+=2.*(texture2D(t,u+vec2(-h.x,h.y)).rgb+texture2D(t,u+h).rgb+texture2D(t,u+vec2(h.x,-h.y)).rgb+texture2D(t,u-h).rgb);gl_FragColor=vec4(texture2D(b,u).rgb+s/12.*k,1.);}`, { t: null, b: null, h: new T.Vector2(), k: 1 });
    /* rays: what the eye sees of the lamp behind the blocks, smeared away from it */
    this.mask = pass('uniform sampler2D d;uniform vec3 sun;uniform float asp;void main(){vec2 p=(u-sun.xy)*vec2(max(asp,1.),max(1./asp,1.));float r=dot(p,p);float s=0.;for(int i=0;i<4;i++)s+=step(.99999,texture2D(d,u+(vec2(i&1,i>>1)-.5)*.004).r);gl_FragColor=vec4(s*.25*(exp(-r*30.)+.2*exp(-r*5.)));}', { d: null, sun: new T.Vector3(), asp: 1 });
    this.smear = pass('uniform sampler2D t;uniform vec3 sun;uniform float k,q,f,asp;float n(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}void main(){vec2 s=(sun.xy-u)*k;vec2 p=u+s*n(gl_FragCoord.xy)*q;float a=0.,w=1.,z=0.;for(int i=0;i<8;i++){a+=texture2D(t,p).r*w;z+=w;w*=.93;p+=s;}vec2 r=(u-sun.xy)*vec2(max(asp,1.),max(1./asp,1.));gl_FragColor=vec4(a/z*exp(-dot(r,r)*f));}', { t: null, sun: new T.Vector3(), k: 1, q: 1, f: 0, asp: 1 });
    this.final = pass(`uniform sampler2D t,d,soft,glow,beam;uniform float asp,time,bloom,rays,vignette,grain,exposure,blur,focus,range,fringe,flash;uniform vec3 rayColour,flashColour;uniform vec4 ring[3];${DEPTH}${TONE}
      vec4 wide(vec2 p){vec2 h=vec2(1.)/vec2(textureSize(soft,0));vec4 s=texture2D(soft,p)*4.;s+=2.*(texture2D(soft,p+vec2(h.x,0.))+texture2D(soft,p-vec2(h.x,0.))+texture2D(soft,p+vec2(0.,h.y))+texture2D(soft,p-vec2(0.,h.y)));s+=texture2D(soft,p+h)+texture2D(soft,p-h)+texture2D(soft,p+vec2(h.x,-h.y))+texture2D(soft,p-vec2(h.x,-h.y));return s/16.;}
      void main(){vec2 p=u;float bend=0.;
        for(int i=0;i<3;i++){vec4 r=ring[i];if(r.w<=0.)continue;vec2 v=(u-r.xy)*vec2(asp,1.);float l=length(v),k=exp(-pow((l-r.z)/(.03+r.z*.16),2.))*r.w;p-=v/(l+1e-4)/vec2(asp,1.)*k;bend+=k;}
        vec2 o=p-.5;float f=fringe*(.25+dot(o,o)*3.4)+bend*.09;
        vec3 c=vec3(texture2D(t,p+o*f).r,texture2D(t,p).g,texture2D(t,p-o*f).b);
        if(blur>0.){float z=far(texture2D(d,p).r);float a=z<nf.y*.97?clamp((z-focus-range*1.3)/(range*2.6),0.,1.):0.;vec4 s=wide(p);float k=max(a,smoothstep(0.,.55,s.a))*blur;c=mix(c,s.rgb,k);}
        c+=texture2D(glow,p).rgb*bloom;float ray=texture2D(beam,p).r;c+=ray*(.35+ray*2.4)*rayColour*rays;c+=flashColour*flash;
        c=tone(c*exposure);c*=1.-vignette*smoothstep(.12,.95,dot(o,o)*1.9);c=srgb(c);c+=(grainy(gl_FragCoord.xy+time*61.)-.5)*(grain+.004);gl_FragColor=vec4(c,1.);}`,
      { t: null, d: null, soft: null, glow: null, beam: null, asp: 1, time: 0, bloom: 0, rays: 0, vignette: 0, grain: 0, exposure: 1, blur: 0, focus: 100, range: 30, fringe: 0, flash: 0, rayColour: new T.Vector3(1, 1, 1), flashColour: new T.Vector3(1, 1, 1), ring: [new T.Vector4(), new T.Vector4(), new T.Vector4()], nf: new T.Vector2(1, 900) });
    this.blurry = blur;
  }
  size(w, h) {
    const s = (t, k) => t.setSize(Math.max(2, Math.round(w / k)), Math.max(2, Math.round(h / k)));
    s(this.main, 1); s(this.soft[0], 2); s(this.soft[1], 4); this.glow.forEach((t, i) => s(t, 4 << i)); this.back.forEach((t, i) => s(t, 4 << i)); this.beam.forEach(t => s(t, 4)); this.asp = w / h;
  }
  run(m, out) { this.quad.material = m; this.R.setRenderTarget(out); this.R.render(this.scene, this.flat); }
  half(t, v) { return v.set(.5 / t.width, .5 / t.height); }
  /* o: bloom, knee, rays, rayColour, sun (screen x, y, strength), focus, range, near, far, vignette, grain, exposure, blur, fringe, flash, rings, time */
  render(scene, cam, o) {
    const { R, first, down, up, mask, smear, final, main, soft, glow, back, beam } = this, U = m => m.uniforms, auto = R.shadowMap.autoUpdate;
    R.setRenderTarget(main); R.render(scene, cam); R.shadowMap.autoUpdate = false;
    let u = U(first); u.t.value = main.texture; u.d.value = main.depthTexture; this.half(soft[0], u.h.value); u.focus.value = o.focus; u.range.value = o.range; u.nf.value.set(cam.near, cam.far); this.run(first, soft[0]);
    const shrink = (from, to, knee) => { u = U(down); u.t.value = from.texture; this.half(to, u.h.value); u.knee.value = knee; this.run(down, to); };
    if (this.blurry && o.blur > 0) shrink(soft[0], soft[1], 0);
    if (o.bloom > .01) { shrink(soft[0], glow[0], o.knee); for (let i = 1; i < 5; i++) shrink(glow[i - 1], glow[i], 0); for (let i = 3; i >= 0; i--) { u = U(up); const from = i === 3 ? glow[4] : back[i + 1]; u.t.value = from.texture; u.b.value = glow[i].texture; this.half(from, u.h.value); u.k.value = 1.05; this.run(up, back[i]); } }
    const lit = o.rays * o.sun.z > .01;
    if (lit) { u = U(mask); u.d.value = main.depthTexture; u.sun.value.copy(o.sun); u.asp.value = this.asp; this.run(mask, beam[0]); u = U(smear); u.sun.value.copy(o.sun); u.t.value = beam[0].texture; u.k.value = .1; u.q.value = 1; u.f.value = 0; u.asp.value = this.asp; this.run(smear, beam[1]); u.t.value = beam[1].texture; u.k.value = .0155; u.q.value = 0; u.f.value = 1.5; this.run(smear, beam[0]); }
    u = U(final); u.t.value = main.texture; u.d.value = main.depthTexture; u.soft.value = soft[1].texture; u.glow.value = back[0].texture; u.beam.value = beam[0].texture; u.asp.value = this.asp; u.nf.value.set(cam.near, cam.far);
    u.bloom.value = o.bloom > .01 ? o.bloom : 0; u.rays.value = lit ? o.rays * o.sun.z : 0; u.rayColour.value.copy(o.rayColour); u.flashColour.value.copy(o.rayColour); u.blur.value = this.blurry ? o.blur : 0;
    for (const k of ['time', 'vignette', 'grain', 'exposure', 'focus', 'range', 'fringe', 'flash']) u[k].value = o[k]; o.rings.forEach((r, i) => u.ring.value[i].copy(r));
    this.run(final, null); R.shadowMap.autoUpdate = auto;
  }
  dispose() { for (const t of [this.main, ...this.soft, ...this.glow, ...this.back, ...this.beam]) t.dispose(); }
}
