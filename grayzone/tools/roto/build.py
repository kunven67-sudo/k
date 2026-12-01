# Turns the tracker output (clip pixels, 15 fps) into game animation data: js/roto-data.js
# python3 -I build.py <fit.json> <out.js>
import sys, json, math
import numpy as np

FIT, OUT = sys.argv[1], sys.argv[2]
K = 2.35            # clip pixels per game unit (measured: 270-276 px tall guys = 114 units)
CX = 515.0          # clip center x -> world x 0
JN = ['head', 'neck', 'hip', 'e1', 'h1', 'e2', 'h2', 'k1', 'f1', 'k2', 'f2']
SRC = {'head': 'head', 'neck': 'sh', 'hip': 'hip', 'e1': 'e1', 'h1': 'h1', 'e2': 'e2', 'h2': 'h2', 'k1': 'k1', 'f1': 'f1', 'k2': 'k2', 'f2': 'f2'}
ART_BUTT, ART_MUZ = -24.4, 77.5; ART_SPAN = ART_MUZ - ART_BUTT

R0 = {r['i']: r for r in json.load(open(FIT))}
LAST = max(R0)
R = [R0.get(i, {'i': i, 't': round(i / 30, 3), 'missing': True}) for i in range(LAST + 1)]
idx = [r['i'] for r in R]
n = len(R)
FLASH = [r['i'] for r in R if r.get('flash')]
# ---- joints array (n, 11, 2) with NaN for missing frames ----
A = np.full((n, len(JN), 2), np.nan)
RB = np.full((n, 2), np.nan); RM = np.full((n, 2), np.nan); RS = np.zeros(n)
for k, r in enumerate(R):
    if 'joints' in r:
        for j, name in enumerate(JN):
            A[k, j] = r['head'][:2] if name == 'head' else r['joints'][SRC[name]]
    if r.get('rifle'):
        RB[k] = r['rifle']['butt']; RM[k] = r['rifle']['muz']; RS[k] = r['rifle']['scope']

def fill(arr):
    """linear fill of NaN gaps along axis 0"""
    out = arr.copy(); flat = out.reshape(n, -1)
    for c in range(flat.shape[1]):
        v = flat[:, c]; ok = ~np.isnan(v)
        if ok.sum() == 0: continue
        flat[:, c] = np.interp(np.arange(n), np.nonzero(ok)[0], v[ok])
    return out
# which end is the barrel: pick the whole sequence at once (Viterbi over tracked frames): thin-barrel evidence vs smooth turning
TK = [k for k in range(n) if R[k].get('rifle')]
def wrap(x): return (x + math.pi) % (2 * math.pi) - math.pi
if TK:
    ang0 = {k: math.atan2(RM[k, 1] - RB[k, 1], RM[k, 0] - RB[k, 0]) for k in TK}
    EV = {k: (R[k]['rifle'].get('ev', 0.0) or 0.0) for k in TK}
    def ecost(k, sw):
        e = -EV[k] if sw else EV[k]          # e > 0: the end we call 'muzzle' is the thicker one -> wrong
        return float(np.clip(e / 2.5, 0, 3.0))
    cost = {TK[0]: [ecost(TK[0], 0), ecost(TK[0], 1)]}; back = {}
    for i in range(1, len(TK)):
        k, kp = TK[i], TK[i - 1]; cost[k] = [0, 0]; back[k] = [0, 0]
        gap = max(1, k - kp)
        for s_ in (0, 1):
            a1 = ang0[k] + (math.pi if s_ else 0); best = None
            for p_ in (0, 1):
                a0 = ang0[kp] + (math.pi if p_ else 0)
                c = cost[kp][p_] + 3.0 * (abs(wrap(a1 - a0)) / math.pi) ** 2 / gap
                if best is None or c < best[0]: best = (c, p_)
            cost[k][s_] = best[0] + ecost(k, s_); back[k][s_] = best[1]
    st_ = int(np.argmin(cost[TK[-1]])); path = {TK[-1]: st_}
    for i in range(len(TK) - 1, 0, -1): st_ = back[TK[i]][st_]; path[TK[i - 1]] = st_
    SW = [idx[k] for k in TK if path[k]]
    for k in TK:
        if path[k]: RB[k], RM[k] = RM[k].copy(), RB[k].copy(); RS[k] = -RS[k]
    print('rifle ends swapped (viterbi):', SW)
# hand-checked barrel directions (screen degrees, y down) where the tracker can't tell the ends apart (fast twirl etc.)
FORCE_DIR = {int(k): v for k, v in json.load(open(__file__.rsplit('/', 1)[0] + '/force_dir.json')).items()}
for k in range(n):
    f_ = idx[k]
    if f_ in FORCE_DIR and not np.isnan(RB[k, 0]):
        cur = math.degrees(math.atan2(RM[k, 1] - RB[k, 1], RM[k, 0] - RB[k, 0]))
        if abs((cur - FORCE_DIR[f_] + 180) % 360 - 180) > 90: RB[k], RM[k] = RM[k].copy(), RB[k].copy(); RS[k] = -RS[k]
RAW = ~np.isnan(RB[:, 0])
A = fill(A); RB = fill(RB); RM = fill(RM)
# in-between frames where the rifle turns a lot: hold the nearest real drawing (the clip does) instead of blending it flat
for k in range(1, n - 1):
    if RAW[k]: continue
    lo_ = k - 1
    while lo_ > 0 and not RAW[lo_]: lo_ -= 1
    hi_ = k + 1
    while hi_ < n - 1 and not RAW[hi_]: hi_ += 1
    if not (RAW[lo_] and RAW[hi_]): continue
    a0 = math.atan2(RM[lo_, 1] - RB[lo_, 1], RM[lo_, 0] - RB[lo_, 0]); a1 = math.atan2(RM[hi_, 1] - RB[hi_, 1], RM[hi_, 0] - RB[hi_, 0])
    if abs(wrap(a1 - a0)) > math.radians(60):
        src = hi_ if (hi_ - k) <= (k - lo_) else lo_
        RB[k] = RB[src]; RM[k] = RM[src]; RS[k] = RS[src]
for k in range(1, n):        # flash frames: hold the aim pose of the frame before (the recoil starts after the flash)
    if R[k].get('flash'): A[k] = A[k - 1]; RB[k] = RB[k - 1]; RM[k] = RM[k - 1]

# ---- glitch removal: a joint that jumps away and right back is a tracking spike ----
for j in range(len(JN)):
    for k in range(1, n - 1):
        a, b, c = A[k - 1, j], A[k, j], A[k + 1, j]
        if np.linalg.norm(b - (a + c) / 2) > 45 and np.linalg.norm(a - c) < 40:
            A[k, j] = (a + c) / 2

# ---- keep each arm/leg the same limb from frame to frame (the tracker can swap left/right labels) ----
E1, HH1, E2, HH2 = JN.index('e1'), JN.index('h1'), JN.index('e2'), JN.index('h2')
K1, F1, K2, F2 = JN.index('k1'), JN.index('f1'), JN.index('k2'), JN.index('f2')
nsw = 0
for k in range(1, n):
    for (a1, b1, a2, b2) in ((E1, HH1, E2, HH2), (K1, F1, K2, F2)):
        keep = np.linalg.norm(A[k, a1] - A[k - 1, a1]) + np.linalg.norm(A[k, b1] - A[k - 1, b1]) + np.linalg.norm(A[k, a2] - A[k - 1, a2]) + np.linalg.norm(A[k, b2] - A[k - 1, b2])
        swap = np.linalg.norm(A[k, a1] - A[k - 1, a2]) + np.linalg.norm(A[k, b1] - A[k - 1, b2]) + np.linalg.norm(A[k, a2] - A[k - 1, a1]) + np.linalg.norm(A[k, b2] - A[k - 1, b1])
        if swap < keep * 0.8:
            A[k, [a1, b1, a2, b2]] = A[k, [a2, b2, a1, b1]]; nsw += 1
print('limb label swaps fixed:', nsw)
# ---- rifle: keep the real length, anchored on the muzzle (cleaner end), fix flipped ends ----
L = np.linalg.norm(RM - RB, axis=1); Lmed = float(np.median(L[L > 150]))
for k in range(n):
    d = RM[k] - RB[k]; l = np.linalg.norm(d)
    if l < 1: continue
    u = d / l
    RB[k] = RM[k] - u * Lmed   # a rifle never changes length: anchor on the muzzle (cleanest end)
# the rifle stays in his hands except during the toss (clip frames 40-48): frames where it drifts away = tracker grabbed a smear
H1, H2 = JN.index('h1'), JN.index('h2')
def segd(p, a, b):
    d = b - a; t = np.clip(np.dot(p - a, d) / (np.dot(d, d) + 1e-9), 0, 1); return np.linalg.norm(p - (a + d * t))
NPIX = np.array([(r.get('rifle') or {}).get('n', 0) for r in R], dtype=float); nmed = float(np.median(NPIX[NPIX > 0]))
def near_body(k):  # closest distance from the rifle line to any joint of his body
    return min(segd(A[k, j], RB[k], RM[k]) for j in range(len(JN)))
TF = np.array([(r.get('rifle') or {}).get('tfit') is not None for r in R])
bad = np.array([(not (39 <= idx[k] <= 49)) and (((NPIX[k] > 2.3 * nmed) and not TF[k]) or near_body(k) > 48 * K) for k in range(n)])
rel = np.zeros((n, 4)); rel[:, 0:2] = RB - A[:, H1]; rel[:, 2:4] = RM - A[:, H1]
good = np.nonzero(~bad)[0]
for k in np.nonzero(bad)[0]:
    lo_ = good[good < k]; hi_ = good[good > k]
    if len(lo_) and len(hi_):
        a_, b_ = lo_[-1], hi_[0]; u_ = (k - a_) / (b_ - a_); r_ = rel[a_] * (1 - u_) + rel[b_] * u_
    else: r_ = rel[lo_[-1]] if len(lo_) else rel[hi_[0]]
    RB[k] = A[k, H1] + r_[0:2]; RM[k] = A[k, H1] + r_[2:4]
print('rifle frames re-attached to the hand:', [idx[k] for k in np.nonzero(bad)[0]])
# scope side: smooth by majority over a short window (sign is noisy when the rifle points at the camera)
S = np.sign(RS); Ss = S.copy()
for k in range(n):
    w = S[max(0, k - 2):k + 3]; Ss[k] = 1 if w.sum() >= 0 else -1

FY = float(np.median([max(A[k, JN.index('f1'), 1], A[k, JN.index('f2'), 1]) for k in range(n)
                       if abs(A[k, JN.index('f1'), 1] - A[k, JN.index('f2'), 1]) < 12]))   # floor line (feet down)
print('floor line px', FY, 'rifle px', Lmed)

def world(p): return [round((p[0] - CX) / K, 2), round((p[1] - FY) / K, 2)]

def weapon(k, mirror, rootx):
    b, m = RB[k], RM[k]; d = m - b; l = float(np.linalg.norm(d))
    if l < 1: return None
    u = d / l; Lu = l / K
    grip = b + u * (-ART_BUTT / ART_SPAN) * l
    gx, gy = (grip[0] - CX) / K - rootx, (grip[1] - FY) / K
    a = math.atan2(u[1], u[0]); up = Ss[k] > 0
    if mirror: gx, a, up = -gx, math.pi - a, not up
    return [round(gx, 2), round(gy, 2), round(a, 4), 0 if up else 1, round(Lu, 2)]

def clip(k0, k1, mirror=False, root=True, events=None, loop=False):
    """frames k0..k1 (30 fps clip indices) -> local joint frames at 15 fps"""
    ks = [k for k in range(n) if k0 <= idx[k] <= k1]
    if not ks: return None
    # body travel = centre of all joints (the hip alone is jittery on a stick figure), smoothed over 5 frames
    cen = np.array([(A[k, :, 0].mean() - CX) / K for k in range(n)])
    sm = np.array([cen[max(0, k - 2):k + 3].mean() for k in range(n)])
    hip0 = sm[ks[0]]
    frames = []
    for k in ks:
        hipx = sm[k]
        rx = (hipx - hip0) if root else 0.0
        base = (hip0 + rx) if root else 0.0
        J = {}
        for j, name in enumerate(JN):
            w = world(A[k, j]); x = w[0] - base
            J[name] = [round(-x if mirror else x, 2), w[1]]
        frames.append(dict(J=J, w=weapon(k, mirror, base), rx=round((-rx if mirror else rx), 2), src=idx[k]))
    return dict(fps=30, frames=frames, events=events or [], loop=loop, mirror=mirror)

# whole clip (world coords, for the side-by-side replay test)
full = clip(0, 299, root=False)
data = {'full': full}
# move segments (30 fps clip frame ranges). mirror = he faces left in the clip -> stored facing right.
# events: [clip frame, name] -> converted to seconds from the segment start
SEGS = [
    ('vRise', 6, 16, False, []), ('vButt', 16, 28, False, [(24, 'hit')]), ('vSwing', 28, 36, False, [(30, 'hit')]),
    ('vToss', 36, 58, False, [(40, 'release'), (48, 'catch')]), ('vSumo', 56, 64, False, []),
    ('vRecoil', 66, 78, False, [(76, 'bolt')]), ('vTurnAim', 78, 84, True, []), ('vStandAim', 86, 96, True, []),
    ('vBackButt', 96, 102, True, [(98, 'hit')]), ('vSmash', 102, 118, False, [(114, 'hit')]),
    ('vVault', 118, 138, False, [(126, 'plant')]), ('vDownShot', 138, 144, False, [(140, 'fire')]), ('vLand', 144, 150, False, [(148, 'land')]),
    ('vFrontKick', 150, 158, False, [(152, 'hit')]), ('vHighKick', 158, 172, False, [(166, 'hit')]), ('vSquat', 172, 180, False, []),
    ('vOverVault', 180, 198, False, [(186, 'hook'), (196, 'land')]), ('vShield', 198, 228, False, []),
    ('vSmack', 228, 238, False, [(230, 'hit')]), ('vShove', 238, 258, False, [(250, 'release')]),
    ('vCool', 258, 276, False, []), ('vWave', 276, 286, False, []), ('vDuckThrow', 286, 298, True, [(288, 'throw')]),
]
# single held poses (straight from one clip frame) for moves that wait for input: aim, hang, shield, cool
for name, f_, mir in [('pSumo', 62, False), ('pHang', 136, False), ('pShield', 204, False), ('pCool', 272, False), ('pCrane', 148, False)]:
    c = clip(f_, f_, mirror=mir); c['loop'] = True; data[name] = c
for name, a_, b_, mir, evs in SEGS:
    c = clip(a_, b_, mirror=mir)
    if not c: continue
    c['events'] = [[round((f - c['frames'][0]['src']) / 30, 3), e] for f, e in evs]
    data[name] = c
# gray heads per frame (world units) for the replay director
grays = [[world(g[:2]) + [round(g[2] / K, 2)] for g in r.get('gray', [])] for r in R]
open(OUT, 'w').write('// traced from the reference clip by tools/roto (fit2.py -> build.py). World/local units, 15 fps.\n'
                     'window.G = window.G || {}; G.ROTO = ' + json.dumps(data, separators=(',', ':')) + ';\n'
                     'G.ROTO_GRAYS = ' + json.dumps({'idx': idx, 'heads': grays}, separators=(',', ':')) + ';\n'
                     'G.ROTO_META = ' + json.dumps({'K': K, 'CX': CX, 'FY': FY, 'rifleUnits': round(Lmed / K, 2)}) + ';\n')
print('frames', n, 'written', OUT)
