"""Models the goat: distance fields -> mesh -> skeleton weights + fur fields -> goat.bin
x forward, y up, z to its left. Withers are at y = 1."""
import numpy as np, json, sys
from skimage.measure import marching_cubes
import fast_simplification as fs
from scipy.ndimage import map_coordinates

V = lambda *a: np.array(a, float)
# ---------- skeleton: name, parent, rest position ----------
HP = V(.655, 1.265, 0)               # head joint
HA = np.radians(-27)                 # the head points down a little at rest
def H(x, y, z=0):                    # head space -> body space
    c, s = np.cos(HA), np.sin(HA)
    return V(HP[0] + c * x - s * y, HP[1] + s * x + c * y, z)
BONES = [('hips', None, V(-.34, .84, 0)), ('spine', 'hips', V(-.08, .83, 0)), ('chest', 'spine', V(.18, .84, 0)),
         ('neck', 'chest', V(.36, .90, 0)), ('neck2', 'neck', V(.53, 1.09, 0)), ('head', 'neck2', HP), ('jaw', 'head', H(.055, -.035)),
         ('tail', 'hips', V(-.545, .925, 0)), ('earL', 'head', H(.0, .028, .05)), ('earR', 'head', H(.0, .028, -.05))]
FR = dict(sh=V(.345, .74, 0), el=V(.265, .565, 0), kn=V(.285, .325, 0), fe=V(.282, .100, 0), to=V(.305, .03, 0))
HI = dict(hi=V(-.415, .80, 0), st=V(-.305, .565, 0), ho=V(-.505, .345, 0), fe=V(-.468, .100, 0), to=V(-.442, .03, 0))
ZF, ZH = .092, .088
for s, z in (('L', 1), ('R', -1)):
    o = V(0, 0, ZF * z)
    BONES += [('fsh' + s, 'chest', FR['sh'] + o), ('fel' + s, 'fsh' + s, FR['el'] + o), ('fkn' + s, 'fel' + s, FR['kn'] + o), ('ffe' + s, 'fkn' + s, FR['fe'] + o)]
    o = V(0, 0, ZH * z)
    BONES += [('hhi' + s, 'hips', HI['hi'] + o), ('hst' + s, 'hhi' + s, HI['st'] + o), ('hho' + s, 'hst' + s, HI['ho'] + o), ('hfe' + s, 'hho' + s, HI['fe'] + o)]
BI = {b[0]: i for i, b in enumerate(BONES)}

# ---------- primitives: each knows its bone, fur length, comb direction, shade ----------
P = []
def ell(c, r, bone, k=.04, rot=0, fur=.04, comb=(-1, -.5, 0), shade=.5, cut=False):
    P.append(dict(t='e', c=V(*c), r=V(*r), rot=rot, bone=bone, k=k, fur=fur, comb=V(*comb), shade=shade, cut=cut))
def cone(a, b, ra, rb, bone, k=.03, zs=1, fur=.02, comb=None, shade=.5, cut=False):
    a, b = V(*a), V(*b); d = (b - a) / np.linalg.norm(b - a)
    P.append(dict(t='c', a=a, b=b, ra=ra, rb=rb, zs=zs, bone=bone, k=k, fur=fur, comb=d if comb is None else V(*comb), shade=shade, cut=cut))
def both(f, *a, **k):
    for s, z in (('L', 1), ('R', -1)): f(s, z)

# trunk
ell((.245, .735, 0), (.215, .235, .135), 'chest', .05, rot=-.12, fur=.05, comb=(-.8, -.7, 0), shade=.45)
ell((.02, .725, 0), (.30, .205, .165), 'spine', .07, rot=.03, fur=.052, comb=(-.8, -.65, 0), shade=.5)
ell((-.20, .755, 0), (.24, .19, .155), 'hips', .07, rot=.06, fur=.05, comb=(-.8, -.6, 0), shade=.5)
ell((-.40, .80, 0), (.175, .155, .118), 'hips', .06, rot=-.32, fur=.045, comb=(-.75, -.7, 0), shade=.5)
ell((.20, .945, 0), (.17, .05, .045), 'chest', .07, rot=-.03, fur=.06, comb=(-1, -.1, 0), shade=.2)      # withers
ell((.37, .64, 0), (.10, .13, .075), 'chest', .06, rot=.3, fur=.075, comb=(-.1, -1, 0), shade=.35)       # brisket
# neck
cone((.31, .82, 0), (.52, 1.05, 0), .148, .098, 'neck', .08, zs=.74, fur=.06, comb=(-.55, -.9, 0), shade=.4)
cone((.52, 1.05, 0), (.645, 1.235, 0), .098, .072, 'neck2', .05, zs=.78, fur=.05, comb=(-.6, -.85, 0), shade=.4)
cone((.42, .74, 0), (.60, 1.12, 0), .07, .045, 'neck', .06, zs=.7, fur=.085, comb=(-.15, -1, 0), shade=.35)  # throat
# head
def hell(x, y, z, r, k=.02, rot=0, bone='head', **kw): ell(H(x, y, z), r, bone, k, rot=HA + rot, **kw)
def hcone(a, b, ra, rb, bone='head', k=.02, **kw): cone(H(*a), H(*b), ra, rb, bone, k, **kw)
back = H(-1, -.05) - HP
hell(.035, .012, 0, (.082, .066, .054), .03, fur=.02, comb=back, shade=.4)
hell(.082, .040, 0, (.052, .032, .044), .025, rot=-.1, fur=.02, comb=back, shade=.35)                    # brow
hcone((.09, .004), (.265, -.026), .055, .0345, k=.03, zs=.76, fur=.011, comb=back, shade=.4)            # muzzle
hcone((.10, .036), (.262, -.004), .024, .019, k=.025, zs=.9, fur=.009, comb=back, shade=.3)              # nose bridge
hell(.283, -.024, 0, (.026, .027, .0245), .018, rot=-.2, fur=.004, comb=back, shade=.12)                 # nose
hell(.278, -.047, 0, (.028, .017, .022), .014, fur=.006, comb=back, shade=.2)                            # upper lip
hcone((.045, -.052), (.235, -.073), .044, .0195, 'jaw', .02, zs=.72, fur=.018, comb=back, shade=.4)     # jaw
hell(.254, -.0765, 0, (.026, .0135, .0175), .012, bone='jaw', fur=.006, comb=back, shade=.2)             # lower lip
hell(.222, -.090, 0, (.022, .016, .014), .014, bone='jaw', fur=.17, comb=(-.22, -1, 0), shade=.2)    # chin, carries the beard
def headpair(s, z):
    hell(.050, -.024, z * .030, (.058, .048, .026), .02, fur=.02, comb=back, shade=.45)                  # cheek
    hell(.108, .034, z * .036, (.031, .014, .017), .012, rot=-.12, fur=.008, comb=back, shade=.2)        # eyelid
    b, e = H(-.004, .026, z * .046), H(-.072, .036, z * .176); d = e - b
    cone(b, b + d * .5, .015, .0265, 'ear' + s, .012, fur=.012, comb=d, shade=.35)
    cone(b + d * .5, e, .0265, .007, 'ear' + s, .012, fur=.014, comb=d, shade=.3)
    # legs
    zf, zh = z * ZF, z * ZH; o, q = V(0, 0, zf), V(0, 0, zh)
    ell((.315, .745, z * .082), (.092, .165, .055), 'fsh' + s, .05, rot=-.38, fur=.045, comb=(-.4, -1, 0), shade=.45)
    cone(FR['sh'] + o * .95, FR['el'] + o, .075, .054, 'fsh' + s, .05, zs=.8, fur=.04, comb=(-.2, -1, 0))
    cone(FR['el'] + o, FR['kn'] + V(0, .06, 0) + o, .052, .0285, 'fel' + s, .035, zs=.85, fur=.026, shade=.4)
    cone(FR['kn'] + V(0, .06, 0) + o, FR['kn'] + V(0, -.012, 0) + o, .0285, .0305, 'fel' + s, .015, fur=.012, shade=.3)
    cone(FR['kn'] + V(0, -.012, 0) + o, FR['kn'] + V(-.004, -.07, 0) + o, .0295, .0195, 'fkn' + s, .015, fur=.012, shade=.25)
    cone(FR['kn'] + V(-.004, -.07, 0) + o, FR['fe'] + o, .0195, .0205, 'fkn' + s, .012, fur=.012, shade=.2)
    ell(FR['fe'] + V(-.004, 0, 0) + o, (.0275, .027, .025), 'ffe' + s, .012, fur=.016, comb=(-.5, -1, 0), shade=.15)
    cone(FR['fe'] + o, FR['to'] + V(-.008, .022, 0) + o, .022, .0225, 'ffe' + s, .01, fur=.012, shade=.12)
    ell((-.385, .70, z * .078), (.122, .175, .062), 'hhi' + s, .06, rot=.28, fur=.05, comb=(-.5, -1, 0), shade=.5)
    cone(HI['hi'] + q * .85, HI['st'] + q, .10, .070, 'hhi' + s, .05, zs=.72, fur=.048, comb=(-.4, -1, 0))
    cone(HI['st'] + V(-.012, .0, 0) + q, (HI['st'] + HI['ho']) / 2 + V(-.005, .012, 0) + q, .068, .043, 'hst' + s, .04, zs=.78, fur=.042, comb=(-.7, -1, 0), shade=.42)
    cone((HI['st'] + HI['ho']) / 2 + V(-.005, .012, 0) + q, HI['ho'] + V(.012, .008, 0) + q, .043, .027, 'hst' + s, .02, zs=.85, fur=.03, comb=(-.6, -1, 0), shade=.35)
    ell(HI['ho'] + V(-.004, .004, 0) + q, (.032, .034, .024), 'hho' + s, .016, rot=.5, fur=.015, comb=(-.2, -1, 0), shade=.28)
    cone(HI['ho'] + V(.004, -.01, 0) + q, HI['fe'] + q, .0265, .021, 'hho' + s, .014, fur=.013, shade=.2)
    ell(HI['fe'] + V(-.004, 0, 0) + q, (.0275, .027, .025), 'hfe' + s, .012, fur=.016, comb=(-.5, -1, 0), shade=.15)
    cone(HI['fe'] + q, HI['to'] + V(-.008, .022, 0) + q, .022, .0225, 'hfe' + s, .01, fur=.012, shade=.12)
    for t, oo, bn in ((FR['to'], o, 'ffe'), (HI['to'], q, 'hfe')):
        for w in (-1, 1): cone(t + V(-.008, .026, .0125 * w) + oo, t + V(.010, -.016, .0155 * w) + oo, .0185, .0285, bn + s, .004, zs=.62, fur=0, shade=0)
both(headpair)
cone((-.52, .905, 0), (-.60, .985, 0), .035, .020, 'tail', .03, zs=.8, fur=.075, comb=(-.55, .9, 0), shade=.3)
cone((-.60, .985, 0), (-.625, 1.035, 0), .020, .010, 'tail', .02, zs=.8, fur=.085, comb=(-.35, 1, 0), shade=.3)
# cuts: mouth, nostrils, eye sockets
CUT = []
for z in (1, -1):
    CUT.append(('c', H(.318, -.0635, z * .02), H(.205, -.0655, z * .036), .0034))
    CUT.append(('c', H(.303, -.016, z * .013), H(.292, -.024, z * .024), .0058))
    CUT.append(('c', H(.113, .0145, z * .062), H(.113, .0145, z * .046), .0125))

def dist(p, q):
    if p['t'] == 'e':
        d = q - p['c']; c, s = np.cos(-p['rot']), np.sin(-p['rot'])
        x, y, z = d[..., 0] * c - d[..., 1] * s, d[..., 0] * s + d[..., 1] * c, d[..., 2]
        r = p['r']; k0 = np.sqrt((x / r[0]) ** 2 + (y / r[1]) ** 2 + (z / r[2]) ** 2); k1 = np.sqrt((x / r[0] ** 2) ** 2 + (y / r[1] ** 2) ** 2 + (z / r[2] ** 2) ** 2)
        return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
    a, b = p['a'], p['b']; pa = q - a; ba = b - a; h = np.clip((pa @ ba) / (ba @ ba), 0, 1); e = pa - h[..., None] * ba
    zs = p['zs']; e = e * V(1, 1, 1 / zs); return (np.linalg.norm(e, axis=-1) - (p['ra'] + (p['rb'] - p['ra']) * h)) * (.5 + .5 * zs)

def field(q):
    d = np.full(q.shape[:-1], 9., np.float32)
    lo = q.reshape(-1, 3).min(0)
    for p in P:
        if p['t'] == 'e': c = p['c']; R = p['r'].max()
        else: c = (p['a'] + p['b']) / 2; R = np.linalg.norm(p['b'] - p['a']) / 2 + max(p['ra'], p['rb'])
        R += p['k'] + .05; i0 = np.maximum(((c - R - lo) / step).astype(int), 0); i1 = ((c + R - lo) / step).astype(int) + 2
        sl = tuple(slice(a, max(b, a)) for a, b in zip(i0, i1)); s = q[sl]
        if 0 in s.shape: continue
        e = dist(p, s); o = d[sl]; k = p['k']; h = np.maximum(k - np.abs(o - e), 0) / k; d[sl] = np.minimum(o, e) - h * h * k * .25
    for _, a, b, r in CUT:
        e = dist(dict(t='c', a=a, b=b, ra=r, rb=r, zs=1), q); k = .004; h = np.maximum(k - np.abs(d + e), 0) / k; d = np.maximum(d, -e) + h * h * k * .25
    return np.maximum(d, -(q[..., 1] - .001))

def grid(lo, hi):
    ax = [np.arange(a, b, step, dtype=np.float32) for a, b in zip(lo, hi)]
    return np.stack(np.meshgrid(*ax, indexing='ij'), -1)
def mesh(lo, hi, faces):
    g = grid(lo, hi); d = field(g); v, f, n, _ = marching_cubes(d, 0); v = v * step + np.array(lo)
    if faces and len(f) > faces: v, f = fs.simplify(v.astype(np.float32), f.astype(np.int64), target_reduction=1 - faces / len(f), agg=3)
    return np.asarray(v, float), np.asarray(f)[:, ::-1]

def normals(v, f):
    n = np.zeros_like(v); t = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    for i in range(3): np.add.at(n, f[:, i], t)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)

def attrs(v, f):
    n = normals(v, f)
    if (n * (v - V(.02, .74, 0)))[:, 0].mean() < 0: f = f[:, ::-1]; n = -n
    D = np.stack([dist(p, v) for p in P], 1); D -= D.min(1, keepdims=True)
    W = np.zeros((len(v), len(BONES))); s = np.where(np.array([p['bone'][0] in 'fh' and p['bone'] not in ('hips', 'head') and p['bone'][:3] not in ('fsh', 'hhi') for p in P]), .007, .02)
    E = np.exp(-D / s)
    for i, p in enumerate(P): W[:, BI[p['bone']]] += E[:, i]
    # keep left and right apart
    for b, i in BI.items():
        if b[0] in 'fh' and b[-1] in 'LR': W[:, i] *= (1 / (1 + np.exp(-v[:, 2] * (1 if b[-1] == 'L' else -1) / .006)))
    top = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, top, 1); w[w < .02 * w[:, :1]] = 0; w /= w.sum(1, keepdims=True)
    e = np.exp(-D / .012); e /= e.sum(1, keepdims=True)
    fur = e @ np.array([p['fur'] for p in P]); shade = e @ np.array([p['shade'] for p in P]); comb = e @ np.stack([p['comb'] / np.linalg.norm(p['comb']) for p in P])
    # belly hangs longer, a dark line runs down the back
    belly = np.clip((.62 - v[:, 1]) / .12, 0, 1) * (np.abs(v[:, 0]) < .3) * (v[:, 1] > .45); fur += belly * .03
    ridge = np.exp(-(v[:, 2] / .025) ** 2) * (n[:, 1] > .5) * (v[:, 0] < .5) * (v[:, 1] > .8); fur += ridge * .015; shade *= 1 - .7 * ridge
    shade = np.clip(shade * 1.9 - .28, 0, 1); shade *= 1 - .8 * np.exp(-((v[:, 1] - .615 - .06 * v[:, 0]) / .022) ** 2) * (np.abs(v[:, 0]) < .34)
    # sockets and mouth stay bare
    for _, a, b, r in CUT: fur *= np.clip((dist(dict(t='c', a=a, b=b, ra=r, rb=r, zs=1), v) - .001) / .006, 0, 1)
    comb -= n * (comb * n).sum(1, keepdims=True) * .8 * np.clip((.13 - fur[:, None]) / .04, 0, 1); comb /= np.maximum(np.linalg.norm(comb, axis=1, keepdims=True), 1e-6)
    return dict(v=v, f=f, n=n, comb=comb, fur=fur, shade=shade, si=top, sw=w)

def pack(m, out, meta, name):
    e = dict(verts=len(m['v']), tris=len(m['f']))
    def put(k, a):
        while len(out) % 4: out.append(0)
        e[k] = len(out); out.extend(a.tobytes())
    put('pos', np.round(m['v'] / 1.5 * 32767).astype('<i2')); put('nor', np.round(m['n'] * 127).astype('i1')); put('comb', np.round(m['comb'] * 127).astype('i1'))
    put('fur', np.round(np.clip(m['fur'] / .2, 0, 1) * 255).astype('u1')); put('shade', np.round(np.clip(m['shade'], 0, 1) * 255).astype('u1'))
    w = np.round(m['sw'] * 255).astype(int); w[:, 0] += 255 - w.sum(1); put('si', m['si'].astype('u1')); put('sw', w.astype('u1')); put('idx', m['f'].astype('<u2')); meta[name] = e

if __name__ == '__main__':
    out, meta = bytearray(), {}
    step = .0058 if '--fast' not in sys.argv else .009
    lo, hi = V(-.70, -.02, -.25), V(1.05, 1.42, .25)
    v, f = mesh(lo, hi, 30000 if '--fast' not in sys.argv else 16000); print('hi', len(v), len(f)); assert len(v) < 65536; pack(attrs(v, f), out, meta, 'hi')
    step = .012; v, f = mesh(lo, hi, 5200); print('lo', len(v), len(f)); pack(attrs(v, f), out, meta, 'lo')
    meta['bones'] = [[n, -1 if p is None else BI[p], [round(float(x), 5) for x in r]] for n, p, r in BONES]
    meta['head'] = dict(eye=[H(.113, .0145, .0405).round(5).tolist()], horn=H(.045, .062, .026).round(5).tolist(), angle=float(HA))
    dst = sys.argv[1]; open(dst + '/goat.bin', 'wb').write(out); json.dump(meta, open(dst + '/goat.json', 'w'), separators=(',', ':')); print(len(out))
