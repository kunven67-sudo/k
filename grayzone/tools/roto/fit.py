# Motion tracker for the reference clip: fits a stick skeleton + rifle to every frame.
# python3 -I fit.py <frames_dir> <out.json> [step]
# Output joints are in clip pixels (1030x576). Head comes from the thickest black blob.
import sys, json, time, numpy as np
from PIL import Image
from scipy import ndimage, optimize

D, OUT = sys.argv[1], sys.argv[2]
STEP = int(sys.argv[3]) if len(sys.argv) > 3 else 2
START = int(sys.argv[4]) if len(sys.argv) > 4 else 0
N = int(sys.argv[5]) if len(sys.argv) > 5 else 300
J = ['sh', 'hip', 'e1', 'h1', 'e2', 'h2', 'k1', 'f1', 'k2', 'f2']
BONES = [('sh', 'hip', 78), ('sh', 'e1', 38), ('e1', 'h1', 38), ('sh', 'e2', 38), ('e2', 'h2', 38),
         ('hip', 'k1', 63), ('k1', 'f1', 63), ('hip', 'k2', 63), ('k2', 'f2', 63)]
HW = 9.0          # limb half width (clip px)
HEADR = 28.5

def load(i):
    return np.asarray(Image.open(f'{D}/v{i + 1:03d}.png').convert('RGB')).astype(np.float32)

# background = per-row median of frame 0 (camera never moves; wall/floor are flat per row)
f0 = load(0)
BG = np.median(f0[:, 700:1020], axis=1)  # right side of frame 0 is empty

def masks(a):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mx = a.max(axis=2)
    black = mx <= 22
    core = ndimage.binary_opening(black, structure=np.ones((9, 9)))   # drops thin barrel/scope bits
    gray = (r > 150) & (r < 222) & (np.abs(r - g) < 12) & (np.abs(g - b) < 14)
    fg = np.abs(a - BG[:, None, :]).max(axis=2) > 12
    red = (r > g + 30)
    rifle = fg & ~black & ~gray & ~red & (mx < 125)
    ign = np.zeros_like(black); ign[0:95, 0:275] = True; ign[415:458, 285:735] = True
    return black, core, gray, rifle, red, ign

def head_of(core, prev):
    dt = ndimage.distance_transform_edt(core)
    if prev is not None:  # look near the previous head first
        yy, xx = np.ogrid[:dt.shape[0], :dt.shape[1]]
        near = dt * (((yy - prev[1]) ** 2 + (xx - prev[0]) ** 2) < 160 ** 2)
        i = np.argmax(near); y, x = divmod(i, dt.shape[1])
        if dt[y, x] >= 16: return (float(x), float(y), float(dt[y, x]))
    i = np.argmax(dt); y, x = divmod(i, dt.shape[1])
    return (float(x), float(y), float(dt[y, x])) if dt[y, x] >= 16 else None

def segdist(Px, Py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay; l2 = dx * dx + dy * dy + 1e-6
    t = np.clip(((Px - ax) * dx + (Py - ay) * dy) / l2, 0, 1)
    cx, cy = ax + dx * t - Px, ay + dy * t - Py
    return np.sqrt(cx * cx + cy * cy)

SEGS = [('head', 'sh'), ('sh', 'hip'), ('sh', 'e1'), ('e1', 'h1'), ('sh', 'e2'), ('e2', 'h2'), ('hip', 'k1'), ('k1', 'f1'), ('hip', 'k2'), ('k2', 'f2')]

def render(P, Px, Py, head):
    inv = np.ones_like(Px)
    for a, b in SEGS:
        A = head if a == 'head' else P[a]; B = P[b]
        d = segdist(Px, Py, A[0], A[1], B[0], B[1])
        inv *= 1 - 1 / (1 + np.exp((d - HW) / 1.4))
    d = np.sqrt((Px - head[0]) ** 2 + (Py - head[1]) ** 2)
    inv *= 1 - 1 / (1 + np.exp((d - head[2]) / 1.4))
    return 1 - inv

def vec(P): return np.array([v for j in J for v in P[j]], dtype=np.float64)
def unvec(x): return {j: (x[2 * i], x[2 * i + 1]) for i, j in enumerate(J)}

def template(kind, hx, hy):
    s = 2.35  # px per body unit
    T = {
        'stand': dict(sh=(0, 32), hip=(0, 110), e1=(10, 66), h1=(20, 98), e2=(-10, 66), h2=(-20, 98), k1=(10, 170), f1=(16, 232), k2=(-10, 170), f2=(-16, 232)),
        'crouch': dict(sh=(-10, 30), hip=(-40, 90), e1=(15, 55), h1=(45, 50), e2=(5, 60), h2=(35, 60), k1=(10, 110), f1=(15, 165), k2=(-80, 110), f2=(-60, 165)),
        'sumo': dict(sh=(-20, 25), hip=(-50, 80), e1=(5, 50), h1=(30, 30), e2=(-5, 50), h2=(20, 40), k1=(-95, 85), f1=(-80, 140), k2=(5, 85), f2=(20, 140)),
        'upside': dict(sh=(0, -32), hip=(0, -110), e1=(15, 0), h1=(30, 30), e2=(-15, 0), h2=(-30, 30), k1=(20, -170), f1=(30, -230), k2=(-20, -170), f2=(-30, -230)),
        'kick': dict(sh=(-10, 32), hip=(-20, 110), e1=(-30, 60), h1=(-40, 90), e2=(10, 60), h2=(25, 80), k1=(40, 120), f1=(100, 110), k2=(-20, 170), f2=(-20, 232)),
    }[kind]
    return {j: (hx + x, hy + y) for j, (x, y) in T.items()}

def fit_frame(i, prevP, prevHead, prevVel):
    a = load(i)
    black, core, gray, rifle, red, ign = masks(a)
    head = head_of(core, prevHead)
    if head is None: head = prevHead
    hx, hy = head[0], head[1]
    # crop at half resolution around the head
    x0, x1 = int(max(0, hx - 260)), int(min(1030, hx + 260)); y0, y1 = int(max(0, hy - 270)), int(min(576, hy + 280))
    ys, xs = np.mgrid[y0:y1:2, x0:x1:2]
    Px, Py = xs.astype(np.float64), ys.astype(np.float64)
    T = core[y0:y1:2, x0:x1:2].astype(np.float64)
    Wt = np.ones_like(T)
    Wt[ign[y0:y1:2, x0:x1:2]] = 0; Wt[rifle[y0:y1:2, x0:x1:2]] = 0.0; Wt[gray[y0:y1:2, x0:x1:2]] = 0.25
    Wt[(black & ~core)[y0:y1:2, x0:x1:2]] = 0.3
    headt = (hx, hy, HEADR)
    def loss(x, prev):
        P = unvec(x)
        m = render(P, Px, Py, headt)
        L = float(np.sum(Wt * (m - T) ** 2))
        for a_, b_, L0 in BONES:
            l = np.hypot(P[a_][0] - P[b_][0], P[a_][1] - P[b_][1]); L += 260 * ((l - L0) / L0) ** 2
        n = np.hypot(P['sh'][0] - hx, P['sh'][1] - hy); L += 200 * ((n - 32) / 32) ** 2
        if prev is not None: L += 0.004 * float(np.sum((x - prev) ** 2))
        return L
    cands = []
    if prevP is not None:
        dx, dy = hx - prevHead[0], hy - prevHead[1]
        base = {j: (p[0] + dx, p[1] + dy) for j, p in prevP.items()}
        cands.append(('track', vec(base)))
    for k in ['stand', 'crouch', 'sumo', 'upside', 'kick']:
        for flip in (1, -1):
            t = template(k, 0, 0); t = {j: (hx + flip * p[0], hy + p[1]) for j, p in t.items()}
            cands.append((k + ('' if flip > 0 else 'R'), vec(t)))
    prevx = vec(prevP) if prevP is not None else None
    best = None
    for name, x in cands:
        r = optimize.minimize(loss, x, args=(prevx if name == 'track' else None,), method='L-BFGS-B', options={'maxiter': 25})
        if best is None or r.fun < best[1]: best = (name, r.fun, r.x)
    r = optimize.minimize(loss, best[2], args=(prevx,), method='L-BFGS-B', options={'maxiter': 120})
    P = unvec(r.x)
    # rifle: thick line fit on rifle pixels near the body
    rp = np.argwhere(rifle & ((np.arange(576)[:, None] - hy) ** 2 + (np.arange(1030)[None, :] - hx) ** 2 < 330 ** 2))
    rif = None
    if len(rp) > 150:
        pts = rp[:, ::-1].astype(np.float64)
        c = pts.mean(axis=0); u, s, vt = np.linalg.svd(pts - c, full_matrices=False); d = vt[0]
        proj = (pts - c) @ d; lo, hi = np.percentile(proj, 1), np.percentile(proj, 99)
        e0, e1 = c + d * lo, c + d * hi
        # stock end = the end with more olive (blue-deficit) pixels
        col = a[rp[:, 0], rp[:, 1]]; olive = ((col[:, 0] + col[:, 1]) / 2 - col[:, 2]) > 2.5
        ol = proj[olive]; stock_hi = (np.mean(ol) > (lo + hi) / 2) if len(ol) > 20 else False
        butt, muz = (e1, e0) if stock_hi else (e0, e1)
        # scope side: dark (non-olive) mass offset from the axis in the middle third
        nrm = np.array([-d[1], d[0]]); mid = (proj > lo + (hi - lo) * 0.25) & (proj < lo + (hi - lo) * 0.7) & ~olive
        side = float(np.sign(np.mean((pts[mid] - c) @ nrm))) if mid.sum() > 10 else 0.0
        if stock_hi: side = side  # side is relative to the fixed normal; resolved below
        dirv = (muz - butt) / (np.linalg.norm(muz - butt) + 1e-6); scope = side * float(np.sign(nrm @ np.array([-dirv[1], dirv[0]])))
        rif = dict(butt=[float(butt[0]), float(butt[1])], muz=[float(muz[0]), float(muz[1])], scope=scope, n=int(len(rp)))
    # gray heads
    gdt = ndimage.distance_transform_edt(ndimage.binary_opening(gray & ~ign, structure=np.ones((7, 7))))
    gh = []
    for _ in range(4):
        k = np.argmax(gdt); y, x = divmod(k, gdt.shape[1]); rr = gdt[y, x]
        if rr < 18: break
        gh.append([int(x), int(y), round(float(rr), 1)]); yy, xx = np.ogrid[:576, :1030]; gdt[(yy - y) ** 2 + (xx - x) ** 2 < (rr * 2.4) ** 2] = 0
    return P, head, dict(i=i, t=round(i / 30, 3), head=[hx, hy, head[2]], joints={j: [round(v[0], 1), round(v[1], 1)] for j, v in P.items()}, loss=round(r.fun, 1), init=best[0], rifle=rif, gray=gh)

res = []; prevP = None; prevHead = None
t0 = time.time()
for i in range(START, N, STEP):
    try:
        P, head, rec = fit_frame(i, prevP, prevHead, None)
        prevP, prevHead = P, head
    except Exception as e:
        rec = dict(i=i, t=round(i / 30, 3), error=str(e))
    res.append(rec)
    if len(res) % 10 == 0:
        print(f'{i} done, {time.time() - t0:.0f}s', flush=True)
        json.dump(res, open(OUT, 'w'))
json.dump(res, open(OUT, 'w'))
print('finished', len(res), f'{time.time() - t0:.0f}s')
