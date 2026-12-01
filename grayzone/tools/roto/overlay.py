# Draws fitted skeleton (red), rifle (yellow, dot = muzzle) and gray heads (blue) over clip frames.
# python3 -I overlay.py <frames_dir> <fit.json> <out.png> [cols] [scale]
import sys, json
from PIL import Image, ImageDraw
D, FJ, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
COLS = int(sys.argv[4]) if len(sys.argv) > 4 else 4; SC = float(sys.argv[5]) if len(sys.argv) > 5 else 0.5
R = [r for r in json.load(open(FJ)) if 'joints' in r]
SEG = [('head', 'sh'), ('sh', 'hip'), ('sh', 'e1'), ('e1', 'h1'), ('sh', 'e2'), ('e2', 'h2'), ('hip', 'k1'), ('k1', 'f1'), ('hip', 'k2'), ('k2', 'f2')]
tiles = []
for r in R:
    im = Image.open(f"{D}/v{r['i'] + 1:03d}.png").convert('RGB'); d = ImageDraw.Draw(im)
    P = dict(r['joints']); P['head'] = r['head'][:2]
    for a, b in SEG: d.line([tuple(P[a]), tuple(P[b])], fill=(255, 30, 30), width=4)
    for j in P: d.ellipse([P[j][0] - 4, P[j][1] - 4, P[j][0] + 4, P[j][1] + 4], fill=(255, 200, 0) if j in ('h1', 'h2') else (0, 255, 120) if j in ('f1', 'f2') else (255, 30, 30))
    hx, hy, hr = r['head']; d.ellipse([hx - 28, hy - 28, hx + 28, hy + 28], outline=(255, 30, 30), width=3)
    if r.get('rifle'):
        b, m = r['rifle']['butt'], r['rifle']['muz']; d.line([tuple(b), tuple(m)], fill=(255, 255, 0), width=3); d.ellipse([m[0] - 6, m[1] - 6, m[0] + 6, m[1] + 6], fill=(255, 255, 0))
    for g in r.get('gray', []): d.ellipse([g[0] - g[2], g[1] - g[2], g[0] + g[2], g[1] + g[2]], outline=(40, 120, 255), width=3)
    d.rectangle([0, 0, 260, 34], fill=(0, 0, 0)); d.text((6, 8), f"#{r['i']} t={r['t']:.2f} {r.get('init','')} L={r.get('loss','')}", fill=(255, 255, 255))
    tiles.append(im.resize((int(im.width * SC), int(im.height * SC))))
w, h = tiles[0].size; rows = (len(tiles) + COLS - 1) // COLS
S = Image.new('RGB', (w * COLS, h * rows))
for i, t in enumerate(tiles): S.paste(t, ((i % COLS) * w, (i // COLS) * h))
S.save(OUT); print(S.size, len(tiles))
