# Side-by-side sheets: reference clip frame on top, game frame below, 3 pairs per row.
# python3 -I compare.py <clip_frames_dir> <game_frames_dir> <out_prefix> [scale] [per_sheet]
import sys, glob, os
from PIL import Image, ImageDraw
CD, GD, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
SC = float(sys.argv[4]) if len(sys.argv) > 4 else 0.38; PER = int(sys.argv[5]) if len(sys.argv) > 5 else 9
gs = sorted(glob.glob(f'{GD}/g*.png'))
pairs = []
for g in gs:
    f = int(os.path.basename(g)[1:4])
    c = Image.open(f'{CD}/v{f + 1:03d}.png').convert('RGB'); gi = Image.open(g).convert('RGB').resize(c.size)
    w, h = int(c.width * SC), int(c.height * SC)
    t = Image.new('RGB', (w, h * 2 + 2), (255, 0, 0)); t.paste(c.resize((w, h)), (0, 0)); t.paste(gi.resize((w, h)), (0, h + 2))
    d = ImageDraw.Draw(t); d.rectangle([0, 0, 92, 14], fill=(0, 0, 0)); d.text((3, 2), f'{f/30:.1f}s clip', fill=(255, 255, 0))
    d.rectangle([0, h + 2, 92, h + 16], fill=(0, 0, 0)); d.text((3, h + 4), f'{f/30:.1f}s game', fill=(0, 255, 255))
    pairs.append(t)
for s in range(0, len(pairs), PER):
    grp = pairs[s:s + PER]; w, h = grp[0].size; cols = 3; rows = (len(grp) + cols - 1) // cols
    S = Image.new('RGB', (w * cols + (cols - 1) * 4, h * rows + (rows - 1) * 6), (20, 20, 20))
    for i, t in enumerate(grp): S.paste(t, ((i % cols) * (w + 4), (i // cols) * (h + 6)))
    S.save(f'{OUT}{s // PER:02d}.png')
print(len(pairs), 'pairs')
