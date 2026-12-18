# Rifle tracker v2: slides an exact rifle-shaped template (known length, hand-checked direction) over each frame.
# python3 -I rifle_fit.py <frames_dir> <fit.json>      (rewrites rifle butt/muz/scope in place)
import sys, json, math
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

D, FJ = sys.argv[1], sys.argv[2]
R = json.load(open(FJ))
FORCE = {int(k): v for k, v in json.load(open(__file__.rsplit('/', 1)[0] + '/force_dir.json')).items()}

LPX = 267.0                      # measured rifle length (px)
ART0, ART1 = -24.4, 77.5         # butt pad .. muzzle in art units
S = LPX / (ART1 - ART0)          # px per art unit
YS = 0.74                        # same slimming as the game art
# --- template mask (horizontal, muzzle to the right, scope up), origin = butt end ---
W_, H_ = int(LPX) + 8, 60
tm = Image.new('L', (W_, H_), 0); d = ImageDraw.Draw(tm)
def P(x, y): return ((x - ART0) * S + 4, H_ / 2 + y * S * YS)
def poly(pts): d.polygon([P(pts[i], pts[i + 1]) for i in range(0, len(pts), 2)], fill=255)
def rect(x, y, w, h): poly([x, y, x + w, y, x + w, y + h, x, y + h])
poly([-23, -4.2, -6, -4.6, -1, -3.8, 31, -3.8, 31, 1.4, 6, 2.2, 3.6, 2.6, 2.2, 8.8, -2.6, 9, -4.2, 3.8, -9, 4.4, -14.5, 8.6, -23, 8.8])
rect(-24.4, -4.4, 1.8, 13.4); rect(-1, -6.2, 16, 2.6); poly([6, 1.8, 12.4, 1.8, 11.8, 8.4, 6.6, 8.4])
poly([30, -3.2, 72, -2.7, 72, -1.1, 30, -0.6]); rect(71.5, -3.6, 6, 3.4)
rect(0, -11.4, 23, 3.2); poly([21.5, -11.2, 30.5, -13.8, 30.5, -5.6, 21.5, -8.4]); poly([-5.5, -12.6, 1, -11.4, 1, -8.2, -5.5, -7])
T = np.asarray(tm) > 0
ty, tx = np.nonzero(T)
sel = (np.arange(len(tx)) % 2) == 0
TX = tx[sel] - 4.0; TY = ty[sel] - H_ / 2.0          # template points relative to the butt end, x along the rifle
print('template points', len(TX))

f0 = np.asarray(Image.open(f'{D}/v001.png').convert('RGB')).astype(np.float32)
BG = np.median(f0[:, 700:1020], axis=1)

def score_map(a):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]; mx = a.max(axis=2)
    gray = (r > 150) & (r < 222) & (np.abs(r - g) < 12) & (np.abs(g - b) < 14)
    red = r > g + 25
    dark = (BG.max(axis=1)[:, None] - mx) > 10
    olive = ((r + g) / 2 - b >= 1.5) & (mx > 22) & (mx < 125) & dark
    M = np.full(mx.shape, -0.55, np.float32)          # background costs
    M[dark] = 0.55                                     # anything dark could be rifle
    M[olive] = 1.0
    M[mx <= 8] = 0.25                                  # pure black body: rifle may be in front of it
    bluish = (b - (r + g) / 2) > 0.5                   # floor shadows are a touch blue; the rifle never is
    M[dark & bluish & ~olive] = -0.25
    M[478:, :] = np.minimum(M[478:, :], -0.2)          # below the feet line: floor, shadows, bodies
    M[gray] = -0.35; M[red] = 0.0
    M[0:95, 0:275] = 0; M[415:458, 285:735] = 0        # logo + caption: no information
    return M

def search(M, cx0, cy0, ang0, span, step, aspan, astep, flips=(1, -1)):
    best = (-1e9, None)
    for da in np.arange(-aspan, aspan + 1e-6, astep):
        a = math.radians(ang0 + da); ca, sa = math.cos(a), math.sin(a)
        for fl in flips:
            ox = TX * ca - (TY * fl) * sa; oy = TX * sa + (TY * fl) * ca
            ox -= LPX / 2 * ca; oy -= LPX / 2 * sa        # positions are rifle centers
            xs = np.arange(cx0 - span, cx0 + span + 1e-6, step); ys = np.arange(cy0 - span, cy0 + span + 1e-6, step)
            gx, gy = np.meshgrid(xs, ys)
            X = np.rint(gx.reshape(-1, 1) + ox[None, :]).astype(int); Y = np.rint(gy.reshape(-1, 1) + oy[None, :]).astype(int)
            ok = (X >= 0) & (X < 1030) & (Y >= 0) & (Y < 576)
            V = np.where(ok, M[np.clip(Y, 0, 575), np.clip(X, 0, 1029)], -0.3)
            sc = V.sum(axis=1); i = int(np.argmax(sc))
            if sc[i] > best[0]: best = (float(sc[i]), (float(gx.reshape(-1)[i]), float(gy.reshape(-1)[i]), ang0 + da, fl))
    return best

out = 0
for r in R:
    i = r['i']
    if not r.get('joints') and not r.get('flash'): continue
    if r.get('flash'): continue
    a = np.asarray(Image.open(f'{D}/v{i + 1:03d}.png').convert('RGB')).astype(np.float32)
    M = score_map(a)
    rf = r.get('rifle')
    if rf: cx0, cy0 = (rf['butt'][0] + rf['muz'][0]) / 2, (rf['butt'][1] + rf['muz'][1]) / 2; a_tr = math.degrees(math.atan2(rf['muz'][1] - rf['butt'][1], rf['muz'][0] - rf['butt'][0]))
    else: cx0, cy0 = r['joints']['h1']; a_tr = 0.0
    ang0 = FORCE.get(i, a_tr)
    aspan = 12 if i in FORCE else 25
    # coarse: wide window around the tracked center AND around the hands; fine: refine the winner
    cands = [search(M, cx0, cy0, ang0, 90, 6, aspan, 3)]
    for hj in ('h1', 'h2'):
        hx, hy = r['joints'][hj]; cands.append(search(M, hx, hy, ang0, 120, 8, aspan, 3))
    sc, (cx, cy, ang, fl) = max(cands, key=lambda c: c[0])
    sc, (cx, cy, ang, fl) = search(M, cx, cy, ang, 6, 1, 3, 1, flips=(fl,))
    u = (math.cos(math.radians(ang)), math.sin(math.radians(ang)))
    butt = [round(cx - u[0] * LPX / 2, 1), round(cy - u[1] * LPX / 2, 1)]; muz = [round(cx + u[0] * LPX / 2, 1), round(cy + u[1] * LPX / 2, 1)]
    r['rifle'] = dict(butt=butt, muz=muz, scope=float(fl), n=(rf or {}).get('n', 0), ev=0.0, tfit=round(sc, 1))
    out += 1
json.dump(R, open(FJ, 'w'))
print('rifle template-fitted frames:', out)
