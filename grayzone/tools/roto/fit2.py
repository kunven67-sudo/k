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
    bdef = (r + g) / 2 - b                                    # rifle = slightly yellow-olive; shadows = slightly blue
    rifle = fg & ~gray & ~red & (mx < 128) & (bdef >= 1.8) & ~core
    ign = np.zeros_like(black); ign[0:95, 0:275] = True; ign[415:458, 285:735] = True
    return black, core, gray, rifle, red, ign, fg, mx

def head_of(core, prev):
    dt = ndimage.distance_transform_edt(core)
    if prev is not None:  # look near the previous head first
        yy, xx = np.ogrid[:dt.shape[0], :dt.shape[1]]
        near = dt * (((yy - prev[1]) ** 2 + (xx - prev[0]) ** 2) < 160 ** 2)
        i = np.argmax(near); y, x = divmod(i, dt.shape[1])
        if dt[y, x] >= 11: return (float(x), float(y), float(dt[y, x]))
    i = np.argmax(dt); y, x = divmod(i, dt.shape[1])
    return (float(x), float(y), float(dt[y, x])) if dt[y, x] >= 11 else None

def segdist(Px, Py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay; l2 = dx * dx + dy * dy + 1e-6
    t = np.clip(((Px - ax) * dx + (Py - ay) * dy) / l2, 0, 1)
    cx, cy = ax + dx * t - Px, ay + dy * t - Py
    return np.sqrt(cx * cx + cy * cy) + 1e-6, t, cx, cy

SEGS = [('head', 'sh'), ('sh', 'hip'), ('sh', 'e1'), ('e1', 'h1'), ('sh', 'e2'), ('e2', 'h2'), ('hip', 'k1'), ('k1', 'f1'), ('hip', 'k2'), ('k2', 'f2')]
TAU = 1.4

def data_term(P, Px, Py, head, T, Wt):
    """soft-rendered stick vs target mask; returns loss and gradient per joint (analytic)"""
    S, info = [], []
    for a, b in SEGS:
        A = head if a == 'head' else P[a]; B = P[b]
        d, t, cx, cy = segdist(Px, Py, A[0], A[1], B[0], B[1])
        z = np.clip((d - HW) / TAU, -30, 30); s_ = 1 / (1 + np.exp(z))
        S.append(s_); info.append((a, b, d, t, cx, cy))
    dh = np.sqrt((Px - head[0]) ** 2 + (Py - head[1]) ** 2)
    sh_ = 1 / (1 + np.exp(np.clip((dh - head[2]) / TAU, -30, 30)))
    inv = 1 - sh_
    for s_ in S: inv = inv * (1 - s_)
    m = 1 - inv
    r = Wt * (m - T); L = float(np.sum(r * (m - T)))
    G = {j: np.zeros(2) for j in J}
    for s_, (a, b, d, t, cx, cy) in zip(S, info):
        rest = inv / np.maximum(1 - s_, 1e-6)            # product of the other factors
        dm_dd = rest * (-s_ * (1 - s_) / TAU)             # dm/dd
        g = 2 * r * dm_dd                                  # dL/dd per pixel
        ux, uy = cx / d, cy / d                            # d(d)/d(C) = (C-P)/d ; C = A + t(B-A)
        if a != 'head': G[a] += np.array([np.sum(g * ux * (1 - t)), np.sum(g * uy * (1 - t))])
        G[b] += np.array([np.sum(g * ux * t), np.sum(g * uy * t)])
    return L, G

def render(P, Px, Py, head):
    inv = np.ones_like(Px)
    for a, b in SEGS:
        A = head if a == 'head' else P[a]; B = P[b]
        d = segdist(Px, Py, A[0], A[1], B[0], B[1])[0]
        inv *= 1 - 1 / (1 + np.exp(np.clip((d - HW) / TAU, -30, 30)))
    d = np.sqrt((Px - head[0]) ** 2 + (Py - head[1]) ** 2)
    inv *= 1 - 1 / (1 + np.exp(np.clip((d - head[2]) / TAU, -30, 30)))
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
    black, core, gray, rifle, red, ign, fg, mx = masks(a)
    if black.mean() > 0.12 or min(float(a[100:200, 880:1020].mean()), float(a[100:200, 300:420].mean())) < 88:   # muzzle-flash frame: room goes dark -> skip, fill from neighbours later
        return prevP, prevHead, dict(i=i, t=round(i / 30, 3), flash=True)
    head = head_of(core, prevHead)
    if head is None: head = prevHead
    hx, hy = head[0], head[1]
    # crop at half resolution around the head
    x0, x1 = int(max(0, hx - 260)), int(min(1030, hx + 260)); y0, y1 = int(max(0, hy - 270)), int(min(576, hy + 280))
    headt = (hx, hy, HEADR)
    def make(Px, Py, T, Wt):
        def loss(x, prev):
            P = unvec(x)
            L, G = data_term(P, Px, Py, headt, T, Wt)
            g = np.zeros_like(x)
            for k, j in enumerate(J): g[2 * k:2 * k + 2] = G[j]
            for a_, b_, L0 in BONES:
                vx, vy = P[a_][0] - P[b_][0], P[a_][1] - P[b_][1]; l = np.hypot(vx, vy) + 1e-6
                e = (l - L0) / L0; L += 260 * e * e; c = 520 * e / L0 / l
                ia, ib = J.index(a_), J.index(b_)
                g[2 * ia] += c * vx; g[2 * ia + 1] += c * vy; g[2 * ib] -= c * vx; g[2 * ib + 1] -= c * vy
            vx, vy = P['sh'][0] - hx, P['sh'][1] - hy; n = np.hypot(vx, vy) + 1e-6; e = (n - 32) / 32
            L += 200 * e * e; c = 400 * e / 32 / n; g[0] += c * vx; g[1] += c * vy
            if prev is not None: L += 0.004 * float(np.sum((x - prev) ** 2)); g += 0.008 * (x - prev)
            return L, g
        return loss
    def grid(step):
        ys, xs = np.mgrid[y0:y1:step, x0:x1:step]
        T = core[y0:y1:step, x0:x1:step].astype(np.float64); Wt = np.ones_like(T)
        Wt[ign[y0:y1:step, x0:x1:step]] = 0; Wt[rifle[y0:y1:step, x0:x1:step]] = 0.0; Wt[gray[y0:y1:step, x0:x1:step]] = 0.25
        Wt[(black & ~core)[y0:y1:step, x0:x1:step]] = 0.3
        return make(xs.astype(np.float64), ys.astype(np.float64), T * 1.0, Wt * (step * step / 4.0))
    coarse, fine = grid(4), grid(2)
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
        r = optimize.minimize(coarse, x, args=(prevx if name == 'track' else None,), jac=True, method='L-BFGS-B', options={'maxiter': 60})
        if best is None or r.fun < best[1]: best = (name, r.fun, r.x)
    r = optimize.minimize(fine, best[2], args=(prevx,), jac=True, method='L-BFGS-B', options={'maxiter': 150})
    P = unvec(r.x)
    # rifle: thick line fit on rifle pixels near the body
    near = ((np.arange(576)[:, None] - hy) ** 2 + (np.arange(1030)[None, :] - hx) ** 2 < 300 ** 2)
    rmask = ndimage.binary_opening(rifle & near, structure=np.ones((2, 2)))
    lab, nl = ndimage.label(ndimage.binary_dilation(rmask, iterations=3))
    rif = None
    if nl:
        sizes = ndimage.sum(rmask, lab, range(1, nl + 1)); keep = np.argmax(sizes) + 1
        rp = np.argwhere(rmask & (lab == keep))
        if len(rp) > 120:
            pts = rp[:, ::-1].astype(np.float64)
            for _ in range(3):
                c = pts.mean(axis=0); u, sv, vt = np.linalg.svd(pts - c, full_matrices=False); dvec = vt[0]
                off = np.abs((pts - c) @ np.array([-dvec[1], dvec[0]]))
                pts = pts[off < max(9, np.percentile(off, 90))]
            c = pts.mean(axis=0); u, sv, vt = np.linalg.svd(pts - c, full_matrices=False); dvec = vt[0]
            proj = (pts - c) @ dvec; lo, hi = np.percentile(proj, 0.5), np.percentile(proj, 99.5)
            e0, e1 = c + dvec * lo, c + dvec * hi
            # follow the rifle's axis outward over thin dark parts (barrel, butt pad) until it really ends
            okpix = ((BG.max(axis=1)[:, None] - mx) > 5) & ~gray & ~red   # anything a bit darker than the wall/floor (thin barrel is only ~10-15 darker)
            def walk(p, dv):
                gap, q, last = 0, p.copy(), p.copy()
                for _ in range(120):
                    q = q + dv * 2; xi, yi = int(round(q[0])), int(round(q[1]))
                    if not (0 <= xi < 1030 and 0 <= yi < 576): break
                    nx, ny = -dv[1], dv[0]; hit = False
                    for o in (-4.5, -3, -1.5, 0, 1.5, 3, 4.5):
                        xx, yy = int(round(q[0] + nx * o)), int(round(q[1] + ny * o))
                        if 0 <= xx < 1030 and 0 <= yy < 576 and okpix[yy, xx] and not ign[yy, xx]: hit = True; break
                    if hit: gap = 0; last = q.copy()
                    else:
                        gap += 2
                        if gap > 8: break
                return last
            # refine the axis: try small angle/offset changes, keep the line covering the most dark pixels over a rifle-long span
            base = np.arctan2(dvec[1], dvec[0]); bestc = (-1, dvec, c)
            ts = np.arange(-160, 161, 2.0)
            for da in np.radians(np.arange(-6, 6.01, 0.5)):
                dv = np.array([np.cos(base + da), np.sin(base + da)]); nv = np.array([-dv[1], dv[0]])
                for off in np.arange(-6, 6.01, 1.0):
                    c0 = c + nv * off; xs_ = np.round(c0[0] + dv[0] * ts).astype(int); ys_ = np.round(c0[1] + dv[1] * ts).astype(int)
                    ok = (xs_ >= 0) & (xs_ < 1030) & (ys_ >= 0) & (ys_ < 576)
                    cnt = int(okpix[ys_[ok], xs_[ok]].sum())
                    if cnt > bestc[0]: bestc = (cnt, dv, c0)
            dvec, c = bestc[1], bestc[2]
            e0, e1 = walk(c, -dvec), walk(c, dvec)
            if np.linalg.norm(e1 - e0) > 300:  # never longer than the real rifle
                mid_ = (e0 + e1) / 2; e0, e1 = mid_ - dvec * 150, mid_ + dvec * 150
            lo2, hi2 = float((e0 - c) @ dvec), float((e1 - c) @ dvec)
            col = a[pts[:, 1].astype(int), pts[:, 0].astype(int)]; olive = (col.max(axis=1) > 45)   # stock/forend = mid olive; barrel+scope = very dark
            ol = proj[olive]; stock_hi = (np.mean(ol) > (lo2 + hi2) / 2) if len(ol) > 20 else False
            lo, hi = lo2, hi2
            butt, muz = (e1, e0) if stock_hi else (e0, e1)
            dirv = (muz - butt) / (np.linalg.norm(muz - butt) + 1e-6); nrm = np.array([dirv[1], -dirv[0]])   # 'up' side when muzzle points right
            dark = ~olive; mid = (proj > lo + (hi - lo) * 0.2) & (proj < lo + (hi - lo) * 0.75) & dark
            sc = float(np.mean((pts[mid] - c) @ nrm)) if mid.sum() > 10 else 0.0
            rif = dict(butt=[round(float(butt[0]), 1), round(float(butt[1]), 1)], muz=[round(float(muz[0]), 1), round(float(muz[1]), 1)], scope=round(sc, 2), n=int(len(pts)), len=round(float(hi - lo), 1))
    # gray heads
    gdt = ndimage.distance_transform_edt(ndimage.binary_opening(gray & ~ign, structure=np.ones((7, 7))))
    gh = []
    for _ in range(4):
        k = np.argmax(gdt); y, x = divmod(k, gdt.shape[1]); rr = gdt[y, x]
        if rr < 18: break
        gh.append([int(x), int(y), round(float(rr), 1)]); yy, xx = np.ogrid[:576, :1030]; gdt[(yy - y) ** 2 + (xx - x) ** 2 < (rr * 2.4) ** 2] = 0
    return P, head, dict(i=i, t=round(i / 30, 3), head=[hx, hy, head[2]], joints={j: [round(v[0], 1), round(v[1], 1)] for j, v in P.items()}, loss=round(r.fun, 1), init=best[0], rifle=rif, gray=gh)

import os
res = json.load(open(OUT)) if os.path.exists(OUT) and START > 0 else []
res = [r for r in res if r['i'] < START]
prevP = None; prevHead = None
for r in reversed(res):
    if 'joints' in r: prevP = {j: tuple(v) for j, v in r['joints'].items()}; prevHead = tuple(r['head']); break
t0 = time.time()
for i in range(START, N, STEP):
    t1 = time.time()
    try:
        P, head, rec = fit_frame(i, prevP, prevHead, None)
        prevP, prevHead = P, head
    except Exception as e:
        rec = dict(i=i, t=round(i / 30, 3), error=str(e))
    rec['sec'] = round(time.time() - t1, 1); res.append(rec)
    if len(res) % 10 == 0:
        print(f'{i} done, {time.time() - t0:.0f}s', flush=True)
        json.dump(res, open(OUT, 'w'))
json.dump(res, open(OUT, 'w'))
print('finished', len(res), f'{time.time() - t0:.0f}s')
