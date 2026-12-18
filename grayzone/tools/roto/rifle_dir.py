# Second pass on the rifle: decide which end is the barrel by shape (barrel = thin, stock = thick).
# python3 -I rifle_dir.py <frames_dir> <fit.json>   (rewrites butt/muz in place, adds 'thick' profile info)
import sys, json
import numpy as np
from PIL import Image
D, FJ = sys.argv[1], sys.argv[2]
R = json.load(open(FJ))
f0 = np.asarray(Image.open(f'{D}/v001.png').convert('RGB')).astype(np.float32)
BG = np.median(f0[:, 700:1020], axis=1)
votes = {}
for r in R:
    if not r.get('rifle'): continue
    a = np.asarray(Image.open(f"{D}/v{r['i'] + 1:03d}.png").convert('RGB')).astype(np.float32)
    rr, gg, bb = a[..., 0], a[..., 1], a[..., 2]; mx = a.max(axis=2)
    gray = (rr > 150) & (rr < 222) & (np.abs(rr - gg) < 12) & (np.abs(gg - bb) < 14)
    red = rr > gg + 30
    rifleish = ((BG.max(axis=1)[:, None] - mx) > 8) & (mx >= 7) & ~gray & ~red      # dark but not the pure-black body
    b = np.array(r['rifle']['butt']); m = np.array(r['rifle']['muz']); d = m - b; L = np.linalg.norm(d)
    if L < 60: continue
    u = d / L; nrm = np.array([-u[1], u[0]])
    prof = []
    for t in np.linspace(0.04, 0.96, 24):
        c = b + d * t; cnt = 0
        for o in np.arange(-14, 14.1, 1.0):
            x, y = int(round(c[0] + nrm[0] * o)), int(round(c[1] + nrm[1] * o))
            if 0 <= x < 1030 and 0 <= y < 576 and rifleish[y, x]: cnt += 1
        prof.append(cnt)
    prof = np.array(prof, dtype=float)
    butt_side, muz_side = prof[:7].mean(), prof[-7:].mean()     # stock end ~ thick, barrel end ~ 3-5 px
    votes[r['i']] = (muz_side - butt_side)                       # > 0: the 'muzzle' end is thicker -> swapped
for r in R:
    if r.get('rifle') and r['i'] in votes: r['rifle']['ev'] = round(float(votes[r['i']]), 2)
json.dump(R, open(FJ, 'w'))
print('evidence written for', len(votes), 'frames')
