# Makes tracing sheets from the reference clip: 6 frames per sheet, fine pixel grid, auto-found heads.
# python3 -I sheet.py <frames_dir> <out.png> <idx> [idx ...]   (idx = 30 fps frame number)
import sys, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
D, OUT = sys.argv[1], sys.argv[2]; IDX = [int(v) for v in sys.argv[3:]]
Z = 1.3; CW, CH = 330, 300
def masks(a):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    bl = (r < 45) & (g < 45) & (b < 45)
    gr = (r > 155) & (r < 222) & (abs(r - g) < 10) & (abs(g - b) < 12)
    for m in (bl, gr): m[0:90, 0:270] = False; m[418:455, 290:730] = False
    return bl, gr
def heads(m, n, minr=17):
    dt = ndimage.distance_transform_edt(m); out = []
    for _ in range(n):
        i = np.argmax(dt); y, x = divmod(i, dt.shape[1]); r = dt[y, x]
        if r < minr: break
        out.append((int(x), int(y), float(r))); yy, xx = np.ogrid[:dt.shape[0], :dt.shape[1]]
        dt[(yy - y) ** 2 + (xx - x) ** 2 < (r * 2.2) ** 2] = 0
    return out
tiles = []
for idx in IDX:
    a = np.asarray(Image.open(f'{D}/v{idx+1:03d}.png').convert('RGB')).astype(int)
    bl, gr = masks(a); hb = heads(bl, 1); hg = heads(gr, 3)
    cx, cy = (hb[0][0], hb[0][1]) if hb else (515, 300)
    x0 = int(min(max(cx - CW // 2, 0), 1030 - CW)); y0 = int(min(max(cy - 90, 0), 576 - CH))
    im = Image.fromarray(a.astype('uint8')).crop((x0, y0, x0 + CW, y0 + CH)).resize((int(CW * Z), int(CH * Z)), Image.LANCZOS)
    d = ImageDraw.Draw(im)
    for X in range(x0 - x0 % 10 + 10, x0 + CW, 10):
        x = (X - x0) * Z; big = X % 50 == 0
        d.line([(x, 0), (x, im.height)], fill=(255, 70, 70) if big else (0, 150, 190), width=1)
        if big: d.text((x + 2, 2), str(X), fill=(255, 255, 0))
    for Y in range(y0 - y0 % 10 + 10, y0 + CH, 10):
        y = (Y - y0) * Z; big = Y % 50 == 0
        d.line([(0, y), (im.width, y)], fill=(255, 70, 70) if big else (0, 150, 190), width=1)
        if big: d.text((2, y + 2), str(Y), fill=(255, 255, 0))
    for (hx, hy, r), col in [(h, (0, 255, 0)) for h in hb] + [(h, (60, 160, 255)) for h in hg]:
        d.ellipse([(hx - x0 - r) * Z, (hy - y0 - r) * Z, (hx - x0 + r) * Z, (hy - y0 + r) * Z], outline=col, width=2)
    d.rectangle([0, im.height - 18, 170, im.height], fill=(0, 0, 0)); d.text((4, im.height - 16), f'#{idx}  t={idx/30:.2f}s', fill=(255, 255, 255))
    print(f'#{idx}: black head {hb}  gray heads {hg}')
    tiles.append(im)
w, h = tiles[0].size; cols = 3; rows = (len(tiles) + cols - 1) // cols
S = Image.new('RGB', (w * cols, h * rows), (0, 0, 0))
for i, t in enumerate(tiles): S.paste(t, ((i % cols) * w, (i // cols) * h))
S.save(OUT)
