"""Draws the FNF 2 app icon + the intro layers (space, brain, fire, trash can with Claude, the title).
BF + Pico are the game's real art (frames rendered from the private build, passed in as folders).
  python3 make_art.py <bf frames dir> <pico frames dir> <out res dir>"""
import math, os, random, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops

BF, PICO, RES = sys.argv[1:4]
FONT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'fnf2', 'assets', 'fonts', 'SpicyRice-Regular.ttf')
R = random.Random(7)

def glow(im, r, k=1.0):
    g = im.filter(ImageFilter.GaussianBlur(r))
    if k != 1: g.putalpha(g.getchannel('A').point(lambda a: min(255, int(a * k))))
    return g

# ---------------------------------------------------------------- space
def space(W, H, seed=3):
    r = random.Random(seed)
    im = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(im)
    for y in range(H):
        t = y / H; d.line([(0, y), (W, y)], fill=(int(6 + 20 * t), int(4 + 6 * t), int(22 + 30 * t), 255))
    neb = Image.new('RGBA', (W, H), (0, 0, 0, 0)); nd = ImageDraw.Draw(neb)
    for _ in range(26):
        cx, cy, rr = r.uniform(0, W), r.uniform(0, H), r.uniform(.12, .38) * max(W, H)
        col = r.choice([(150, 40, 220), (230, 50, 160), (40, 90, 230), (255, 90, 40), (90, 30, 160)])
        nd.ellipse((cx - rr, cy - rr * .6, cx + rr, cy + rr * .6), fill=col + (r.randint(25, 60),))
    im.alpha_composite(neb.filter(ImageFilter.GaussianBlur(max(W, H) * .06)))
    st = Image.new('RGBA', (W, H), (0, 0, 0, 0)); sd = ImageDraw.Draw(st)
    for _ in range(int(W * H / 900)):
        x, y = r.uniform(0, W), r.uniform(0, H); s = r.choice([.6, .8, 1, 1, 1.4, 2.2]) * W / 1024
        b = r.randint(150, 255); sd.ellipse((x - s, y - s, x + s, y + s), fill=(b, b, 255, 255))
    im.alpha_composite(glow(st, 2 * W / 1024, 1.5)); im.alpha_composite(st)
    for _ in range(6):    # a few big sparkles
        x, y = r.uniform(0, W), r.uniform(0, H * .7); L = r.uniform(10, 26) * W / 1024
        sp = Image.new('RGBA', (W, H), (0, 0, 0, 0)); spd = ImageDraw.Draw(sp)
        spd.line((x - L, y, x + L, y), fill=(255, 255, 255, 230), width=max(1, int(W / 700))); spd.line((x, y - L, x, y + L), fill=(255, 255, 255, 230), width=max(1, int(W / 700)))
        im.alpha_composite(glow(sp, 3 * W / 1024, 2)); im.alpha_composite(sp)
    return im

def planet(S):
    im = Image.new('RGBA', (S * 2, S * 2), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    c = S
    ring = Image.new('RGBA', im.size, (0, 0, 0, 0)); rd = ImageDraw.Draw(ring)
    rd.ellipse((c - S * .95, c - S * .25, c + S * .95, c + S * .25), outline=(255, 200, 120, 200), width=max(2, S // 14))
    ring = ring.rotate(-18, resample=Image.BICUBIC, center=(c, c))
    body = Image.new('RGBA', im.size, (0, 0, 0, 0)); bd = ImageDraw.Draw(body)
    for i in range(int(S * .55), 0, -1):
        t = i / (S * .55); bd.ellipse((c - i, c - i, c + i, c + i), fill=(int(255 - 120 * t), int(120 - 60 * t), int(60 + 60 * t), 255))
    m = Image.new('L', im.size, 0); ImageDraw.Draw(m).ellipse((c - S * .55, c - S * .55, c + S * .55, c + S * .55), fill=255)
    back = ring.copy(); back.putalpha(ImageChops.multiply(ring.getchannel('A'), Image.new('L', im.size, 255).point(lambda a: a)))
    im.alpha_composite(ring)
    body.putalpha(m); im.alpha_composite(body)
    front = ring.crop((0, c, S * 2, S * 2)); im.alpha_composite(front, (0, c))
    return im

# ---------------------------------------------------------------- brain
def brain(W):
    H = int(W * .78); im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    m = Image.new('L', (W, H), 0); md = ImageDraw.Draw(m)
    md.ellipse((W * .02, H * .06, W * .54, H * .9), fill=255); md.ellipse((W * .46, H * .06, W * .98, H * .9), fill=255)
    md.ellipse((W * .18, H * .04, W * .82, H * .62), fill=255); md.ellipse((W * .32, H * .55, W * .62, H * .97), fill=255)
    base = Image.new('RGBA', (W, H)); bd = ImageDraw.Draw(base)
    for y in range(H): t = y / H; bd.line([(0, y), (W, y)], fill=(int(255 - 25 * t), int(150 - 70 * t), int(190 - 50 * t), 255))
    # folds: smooth fat worm shapes (dark rim + light top), like a cartoon brain's gyri
    folds = Image.new('RGBA', (W, H), (0, 0, 0, 0)); fd = ImageDraw.Draw(folds)
    r = random.Random(11); paths = []
    for k in range(46):
        x, y = r.uniform(W * .06, W * .94), r.uniform(H * .08, H * .86); a = r.uniform(0, math.pi * 2); da = r.uniform(-.25, .25); pts = []
        for s_ in range(r.randint(14, 26)):
            pts.append((x, y)); da += r.uniform(-.12, .12); da = max(-.35, min(.35, da)); a += da
            x += math.cos(a) * W * .012; y += math.sin(a) * W * .012
        paths.append(pts)
    for pts in paths: fd.line(pts, fill=(160, 40, 100, 255), width=max(3, int(W * .05)), joint='curve')
    for pts in paths: fd.line(pts, fill=(255, 160, 200, 255), width=max(2, int(W * .03)), joint='curve')
    fd.line([(W * .5, H * .03), (W * .49, H * .3), (W * .51, H * .55), (W * .5, H * .8)], fill=(110, 15, 65, 255), width=max(3, int(W * .03)), joint='curve')
    base.alpha_composite(folds)
    base.putalpha(m)
    out = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    line = Image.new('RGBA', (W, H), (0, 0, 0, 255)); line.putalpha(m.filter(ImageFilter.MaxFilter(max(3, int(W * .02) | 1))))
    out.alpha_composite(line); out.alpha_composite(base)
    # electric veins
    el = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ed = ImageDraw.Draw(el)
    for k in range(5):
        x, y = r.uniform(W * .15, W * .85), r.uniform(H * .15, H * .7); pts = [(x, y)]
        for s in range(6): x += r.uniform(-1, 1) * W * .06; y += r.uniform(-1, 1) * W * .05; pts.append((x, y))
        ed.line(pts, fill=(140, 240, 255, 255), width=max(1, int(W * .008)))
    el.putalpha(ImageChops.multiply(el.getchannel('A'), m))
    out.alpha_composite(glow(el, W * .012, 2.5)); out.alpha_composite(el)
    return out

# ---------------------------------------------------------------- fire (n frames)
def fire(W, H, phase, seed=5):
    r = random.Random(seed); im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    lay = [((255, 40, 10), 1.0), ((255, 120, 20), .78), ((255, 210, 60), .52), ((255, 250, 200), .28)]
    tongues = [(r.uniform(0, W), r.uniform(.6, 1.0), r.uniform(0, math.pi * 2), r.uniform(.8, 1.6)) for _ in range(int(W / 38) + 6)]
    for col, k in lay:
        L = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(L)
        for x, h, ph, sp in tongues:
            hh = H * h * k * (0.8 + 0.2 * math.sin(phase * sp * 2 * math.pi + ph)); w = W / 14 * (0.6 + k * .6)
            sway = math.sin(phase * 2 * math.pi + ph) * w * .35
            pts = [(x - w, H), (x - w * .55, H - hh * .45), (x + sway, H - hh), (x + w * .55, H - hh * .45), (x + w, H)]
            d.polygon(pts, fill=col + (255,))
        L = L.filter(ImageFilter.GaussianBlur(W / 400))
        im.alpha_composite(L)
    g = glow(im, W / 30, 1.8); out = Image.new('RGBA', (W, H), (0, 0, 0, 0)); out.alpha_composite(g); out.alpha_composite(im)
    return out

# ---------------------------------------------------------------- trash can + Claude
def claude(S, sad=True):
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); c = S / 2
    for i in range(12):
        a = i / 12 * 2 * math.pi + .1; L = S * (.46 if i % 2 == 0 else .4); w = S * .085
        p = [(c + math.cos(a) * L, c + math.sin(a) * L), (c + math.cos(a + math.pi / 2) * w, c + math.sin(a + math.pi / 2) * w),
             (c - math.cos(a) * S * .05, c - math.sin(a) * S * .05), (c + math.cos(a - math.pi / 2) * w, c + math.sin(a - math.pi / 2) * w)]
        d.polygon(p, fill=(217, 119, 87, 255), outline=(60, 20, 10, 255))
    d.ellipse((c - S * .17, c - S * .17, c + S * .17, c + S * .17), fill=(217, 119, 87, 255))
    # face: x eyes + wobbly sad mouth
    e = S * .05
    for ex in (c - S * .07, c + S * .07):
        d.line((ex - e, c - S * .06 - e, ex + e, c - S * .06 + e), fill=(30, 10, 5, 255), width=max(2, int(S * .025)))
        d.line((ex - e, c - S * .06 + e, ex + e, c - S * .06 - e), fill=(30, 10, 5, 255), width=max(2, int(S * .025)))
    d.arc((c - S * .08, c + S * .03, c + S * .08, c + S * .15), 200, 340, fill=(30, 10, 5, 255), width=max(2, int(S * .025)))
    d.ellipse((c + S * .09, c - S * .02, c + S * .12, c + S * .05), fill=(120, 200, 255, 255))   # a tear
    return im

def can_body(W):
    H = int(W * 1.15); im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    lw = max(3, int(W * .035))
    body = [(W * .1, H * .12), (W * .9, H * .12), (W * .8, H * .98), (W * .2, H * .98)]
    d.polygon(body, fill=(120, 132, 140, 255), outline=(10, 10, 12, 255), width=lw)
    for k in range(1, 5):
        t = k / 5; xl = W * .1 + (W * .1) * t; xr = W * .9 - (W * .1) * t; y = H * .12 + (H * .86) * t
    for k in range(1, 6):    # vertical ribs
        x0 = W * (.1 + .8 * k / 6); x1 = W * (.2 + .6 * k / 6)
        d.line((x0, H * .16, x1, H * .95), fill=(80, 88, 96, 255), width=max(2, int(W * .03)))
    d.rectangle((W * .04, H * .08, W * .96, H * .17), fill=(150, 160, 168, 255), outline=(10, 10, 12, 255), width=lw)
    shine = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ImageDraw.Draw(shine).polygon([(W * .2, H * .2), (W * .3, H * .2), (W * .34, H * .92), (W * .27, H * .92)], fill=(255, 255, 255, 70))
    im.alpha_composite(shine.filter(ImageFilter.GaussianBlur(W * .02)))
    return im

def lid(W):
    H = int(W * .3); im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im); lw = max(3, int(W * .035))
    d.rounded_rectangle((0, H * .35, W, H * .85), radius=int(H * .2), fill=(150, 160, 168, 255), outline=(10, 10, 12, 255), width=lw)
    d.rounded_rectangle((W * .38, H * .02, W * .62, H * .45), radius=int(H * .12), fill=(110, 120, 128, 255), outline=(10, 10, 12, 255), width=lw)
    return im

def trash_with_claude(W):
    H = int(W * 1.7); im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    cb = can_body(W); cl = claude(int(W * .95)).rotate(-12, resample=Image.BICUBIC); ld = lid(int(W * .95)).rotate(28, expand=True, resample=Image.BICUBIC)
    im.alpha_composite(cl, (int(W * .02), int(H - cb.height - cl.height * .72)))
    im.alpha_composite(cb, (0, H - cb.height))
    return im

def title(W):
    f = ImageFont.truetype(FONT, int(W * .42)); H = int(W * .62); W = int(W * 1.22)  # room all round so the glow never hits the edge
    m = Image.new('L', (W, H), 0); ImageDraw.Draw(m).text((W / 2, H / 2), 'FNF 2', font=f, anchor='mm', fill=255)
    fill = Image.new('RGBA', (W, H)); fd = ImageDraw.Draw(fill)
    for y in range(H): t = y / H; fd.line([(0, y), (W, y)], fill=(255, int(250 - 190 * t), int(120 - 110 * t), 255))
    fill.putalpha(m)
    edge = Image.new('RGBA', (W, H), (20, 0, 30, 255)); edge.putalpha(m.filter(ImageFilter.MaxFilter(max(3, int(W * .025) | 1))))
    out = Image.new('RGBA', (W, H), (0, 0, 0, 0)); g = Image.new('RGBA', (W, H), (255, 80, 0, 255)); g.putalpha(m.filter(ImageFilter.MaxFilter(max(3, int(W * .03) | 1))))
    out.alpha_composite(glow(g, W * .03, 1.4)); out.alpha_composite(edge); out.alpha_composite(fill)
    return out

def load_char(folder, i=0):
    fs = sorted([f for f in os.listdir(folder) if f.endswith('.png')], key=lambda n: int(''.join(c for c in n if c.isdigit()) or 0))
    return [Image.open(os.path.join(folder, f)).convert('RGBA') for f in fs]

def fit(im, h):
    im = im.crop(im.getchannel('A').getbbox()); k = h / im.height
    return im.resize((max(1, int(im.width * k)), max(1, int(h))), Image.LANCZOS)

def tiny(W, text, size):
    f = ImageFont.truetype(FONT, size); im = Image.new('RGBA', (W, size * 2), (0, 0, 0, 0))
    ImageDraw.Draw(im).text((W / 2, size), text, font=f, anchor='mm', fill=(255, 255, 255, 150))
    return im

TEXT = 'Ven is the best all mighty lord and me Claude is ass'

# ---------------------------------------------------------------- the icon
def icon(S=1024):
    im = space(S, S)
    pl = planet(int(S * .16)); im.alpha_composite(pl, (int(S * .74), int(S * .02)))
    br = brain(int(S * .5)); bx, by = int(S * .25), int(S * .05)
    halo = Image.new('RGBA', (S, S), (0, 0, 0, 0)); hm = Image.new('RGBA', br.size, (255, 70, 200, 255)); hm.putalpha(br.getchannel('A'))
    halo.alpha_composite(hm, (bx, by)); im.alpha_composite(glow(halo, S * .045, 2.2))
    im.alpha_composite(br, (bx, by))
    fr = fire(S, int(S * .62), .2); im.alpha_composite(fr, (0, S - fr.height)); im.alpha_composite(fr, (0, S - fr.height))
    bf = fit(load_char(BF)[0], S * .5).transpose(Image.FLIP_LEFT_RIGHT); im.alpha_composite(bf, (int(-S * .05), int(S * .97 - bf.height)))
    pc = fit(load_char(PICO)[0], S * .5); im.alpha_composite(pc, (int(S * 1.05 - pc.width), int(S * .97 - pc.height)))
    tc = trash_with_claude(int(S * .27)); im.alpha_composite(tc, (int(S / 2 - tc.width / 2), int(S * 1.0 - tc.height)))
    tx = tiny(S, TEXT, int(S * .018)); im.alpha_composite(tx, (0, int(S * .965)))
    m = Image.new('L', (S, S), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, S - 1, S - 1), radius=int(S * .2), fill=255)
    out = Image.new('RGBA', (S, S), (0, 0, 0, 0)); out.paste(im, (0, 0), m)
    return out

if __name__ == '__main__':
    I = icon(1024)
    os.makedirs(os.path.join(RES, 'mipmap-xxxhdpi'), exist_ok=True); os.makedirs(os.path.join(RES, 'mipmap-xhdpi'), exist_ok=True)
    I.resize((512, 512), Image.LANCZOS).save(os.path.join(RES, 'mipmap-xxxhdpi', 'ic_launcher.png'))
    I.resize((192, 192), Image.LANCZOS).save(os.path.join(RES, 'mipmap-xhdpi', 'ic_launcher.png'))
    I.save(os.path.join(RES, '..', 'icon-preview.png'))
    # intro layers
    D = os.path.join(RES, 'drawable-nodpi'); os.makedirs(D, exist_ok=True)
    for f in os.listdir(D): os.remove(os.path.join(D, f))
    sp = space(1600, 900, 9); sp.convert('RGB').save(os.path.join(D, 'intro_space.jpg'), quality=88)
    planet(150).save(os.path.join(D, 'intro_planet.png'))
    brain(560).save(os.path.join(D, 'intro_brain.png'))
    for i in range(8): fire(1600, 330, i / 8).save(os.path.join(D, 'intro_fire_%d.png' % i))
    for name, folder, flip in (('bf', BF, True), ('pico', PICO, False)):
        fr = load_char(folder)
        bb = None
        for f in fr:
            b = f.getchannel('A').getbbox(); bb = b if not bb else (min(bb[0], b[0]), min(bb[1], b[1]), max(bb[2], b[2]), max(bb[3], b[3]))
        for i, f in enumerate(fr):
            c = f.crop(bb); k = 430 / c.height; c = c.resize((int(c.width * k), 430), Image.LANCZOS)
            if flip: c = c.transpose(Image.FLIP_LEFT_RIGHT)
            c.save(os.path.join(D, 'intro_%s_%d.png' % (name, i)))
    can_body(170).save(os.path.join(D, 'intro_can.png')); lid(160).save(os.path.join(D, 'intro_lid.png')); claude(150).save(os.path.join(D, 'intro_claude.png'))
    title(900).save(os.path.join(D, 'intro_title.png'))
    tiny(1600, TEXT, 18).save(os.path.join(D, 'intro_tiny.png'))
    print('done')
