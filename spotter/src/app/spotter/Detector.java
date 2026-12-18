package app.spotter;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/** Reads the 8x8 board and the 3 tray pieces from screen pixels. No Android classes, so it can be tested on a PC. */
public final class Detector {
    public static boolean DEBUG = false;
    public interface Px { int get(int x, int y); } // returns 0xRRGGBB

    public static final class Result {
        public long board;
        public int[][][] pieces = new int[3][][];
        public boolean ok;
        public String sig = "";
        public double unit; // tray block size in pixels
        public int emptyColor;
        public double[] cx = new double[3], cy = new double[3]; // middle of each tray piece (pixels)
    }

    static int r(int c) { return (c >> 16) & 255; }
    static int g(int c) { return (c >> 8) & 255; }
    static int b(int c) { return c & 255; }
    static int v(int c) { return Math.max(r(c), Math.max(g(c), b(c))); }
    static int sat(int c) { int mx = v(c), mn = Math.min(r(c), Math.min(g(c), b(c))); return mx == 0 ? 0 : (mx - mn) * 255 / mx; }
    static int dist(int a, int c) { int dr = r(a) - r(c), dg = g(a) - g(c), db = b(a) - b(c); return (int) Math.sqrt(dr * dr + dg * dg + db * db); }

    /** Average color of a small grid of points inside a box. */
    static int avg(Px p, double x0, double y0, double w, double h, int n, int W, int H) {
        long R = 0, G = 0, B = 0; int k = 0;
        for (int j = 0; j < n; j++) for (int i = 0; i < n; i++) {
            int x = (int) (x0 + (i + 0.5) * w / n), y = (int) (y0 + (j + 0.5) * h / n);
            if (x < 0 || y < 0 || x >= W || y >= H) continue;
            int c = p.get(x, y); R += r(c); G += g(c); B += b(c); k++;
        }
        if (k == 0) return 0;
        return (int) (R / k) << 16 | (int) (G / k) << 8 | (int) (B / k);
    }

    /**
     * @param bx,by,bs board square in pixels (inner 8x8 area)
     * @param tx,ty,tw,th tray box in pixels
     * @param unitGuess tray block size guess in pixels (0 = use bs/8*0.5)
     */
    public static Result read(Px p, int W, int H, double bx, double by, double bs, double tx, double ty, double tw, double th, double unitGuess) {
        Result res = new Result();
        double c = bs / 8;
        int[] vals = new int[64];
        int[] cols = new int[64];
        for (int i = 0; i < 64; i++) {
            int x = i % 8, y = i / 8;
            int col = avg(p, bx + x * c + c * 0.32, by + y * c + c * 0.32, c * 0.36, c * 0.36, 4, W, H);
            cols[i] = col; vals[i] = v(col);
        }
        int[] sorted = vals.clone(); Arrays.sort(sorted);
        int emptyV = sorted[0];
        // empty cells are the darkest; a block is clearly brighter or very colorful
        long board = 0;
        for (int i = 0; i < 64; i++) {
            int col = cols[i];
            boolean filled = vals[i] >= Math.max(120, emptyV + 55) || (vals[i] >= emptyV + 35 && sat(col) > 150 && dist(col, avgDark(cols, vals, emptyV)) > 70);
            if (filled) board |= 1L << i;
        }
        res.board = board;
        res.emptyColor = avgDark(cols, vals, emptyV);

        // tray background = median of the box border
        int bg = borderColor(p, tx, ty, tw, th, W, H);
        int bgV = v(bg);
        double unit = unitGuess > 0 ? unitGuess : c * 0.5;
        StringBuilder sig = new StringBuilder(Long.toHexString(board));
        double sw = tw / 3;
        double units = 0; int nUnits = 0;
        for (int s = 0; s < 3; s++) {
            double sx = tx + s * sw;
            int step = Math.max(1, (int) (unit / 8));
            int x0 = Integer.MAX_VALUE, y0 = Integer.MAX_VALUE, x1 = -1, y1 = -1, count = 0;
            int ix0 = (int) sx, ix1 = (int) (sx + sw), iy0 = (int) ty, iy1 = (int) (ty + th);
            int nw = (ix1 - ix0) / step + 1, nh = (iy1 - iy0) / step + 1;
            boolean[] mask = new boolean[nw * nh];
            for (int yy = 0; yy < nh; yy++) for (int xx = 0; xx < nw; xx++) {
                int x = ix0 + xx * step, y = iy0 + yy * step;
                if (x < 0 || y < 0 || x >= W || y >= H) continue;
                int col = p.get(x, y);
                if (isBlock(col, bg, bgV)) mask[yy * nw + xx] = true;
            }
            // connected blobs; keep solid ones (lines, outlines and specks are thrown away)
            int[] lab = new int[nw * nh];
            int[] stack = new int[nw * nh];
            double cellPx = unit / step;
            for (int st = 0; st < nw * nh; st++) {
                if (!mask[st] || lab[st] != 0) continue;
                int sp = 0, n = 0, ax0 = 1 << 30, ay0 = 1 << 30, ax1 = -1, ay1 = -1;
                stack[sp++] = st; lab[st] = 1;
                List<Integer> members = new ArrayList<Integer>();
                while (sp > 0) {
                    int q = stack[--sp]; n++; members.add(q);
                    int qx = q % nw, qy = q / nw;
                    ax0 = Math.min(ax0, qx); ax1 = Math.max(ax1, qx); ay0 = Math.min(ay0, qy); ay1 = Math.max(ay1, qy);
                    int[] nb = {q - 1, q + 1, q - nw, q + nw};
                    for (int k = 0; k < 4; k++) {
                        int z = nb[k];
                        if (z < 0 || z >= nw * nh) continue;
                        if ((k == 0 && qx == 0) || (k == 1 && qx == nw - 1)) continue;
                        if (mask[z] && lab[z] == 0) { lab[z] = 1; stack[sp++] = z; }
                    }
                }
                double area = (ax1 - ax0 + 1.0) * (ay1 - ay0 + 1.0);
                boolean solid = n >= cellPx * cellPx * 0.35 && n / area > 0.3 && (ax1 - ax0 + 1) >= cellPx * 0.5 && (ay1 - ay0 + 1) >= cellPx * 0.5;
                if (!solid) { for (int q : members) mask[q] = false; continue; }
                count += n;
                x0 = Math.min(x0, ax0); x1 = Math.max(x1, ax1); y0 = Math.min(y0, ay0); y1 = Math.max(y1, ay1);
            }
            if (x1 < 0 || y1 < 0 || count < 6) { res.pieces[s] = null; sig.append("|-"); continue; }
            double bw = (x1 - x0 + 1) * step, bh = (y1 - y0 + 1) * step;
            if (DEBUG) System.out.println("slot "+s+" bbox "+(ix0+x0*step)+","+(iy0+y0*step)+" "+bw+"x"+bh+" unit "+unit);
            if (bw < unit * 0.55 || bh < unit * 0.55) { res.pieces[s] = null; sig.append("|-"); continue; }
            // pick the block size that makes the box a whole number of blocks
            double bestU = unit, bestE = 1e9;
            for (int n = 1; n <= 5; n++) for (int m = 1; m <= 5; m++) {
                double uw = bw / n, uh = bh / m;
                if (Math.abs(uw - uh) / Math.max(uw, uh) > 0.18) continue;
                double u = (uw + uh) / 2;
                double e = Math.abs(u - unit) / unit;
                if (e < bestE) { bestE = e; bestU = u; }
            }
            int nx = Math.max(1, Math.min(5, (int) Math.round(bw / bestU)));
            int ny = Math.max(1, Math.min(5, (int) Math.round(bh / bestU)));
            double cw = bw / nx, ch = bh / ny;
            List<int[]> cells = new ArrayList<int[]>();
            for (int j = 0; j < ny; j++) for (int i = 0; i < nx; i++) {
                int hit = 0, tot = 0;
                for (int q = 0; q < 5; q++) for (int w = 0; w < 5; w++) {
                    double px = x0 * step + (i + 0.3 + 0.1 * w) * cw, py = y0 * step + (j + 0.3 + 0.1 * q) * ch;
                    int gx = (int) (px / step), gy = (int) (py / step);
                    if (gx >= 0 && gy >= 0 && gx < nw && gy < nh) { tot++; if (mask[gy * nw + gx]) hit++; }
                }
                if (tot > 0 && hit * 2 > tot) cells.add(new int[]{i, j});
            }
            if (cells.isEmpty()) { res.pieces[s] = null; sig.append("|-"); continue; }
            res.pieces[s] = normalize(cells);
            res.cx[s] = ix0 + (x0 + x1 + 1) * step / 2.0; res.cy[s] = iy0 + (y0 + y1 + 1) * step / 2.0;
            if (nx > 1 || ny > 1) { units += (cw + ch) / 2; nUnits++; }
            sig.append('|');
            for (int[] q : res.pieces[s]) sig.append(q[0]).append(q[1]);
        }
        res.unit = nUnits > 0 ? units / nUnits : 0;
        res.sig = sig.toString();
        res.ok = true;
        return res;
    }

    static int avgDark(int[] cols, int[] vals, int emptyV) {
        long R = 0, G = 0, B = 0; int k = 0;
        for (int i = 0; i < 64; i++) if (vals[i] <= emptyV + 20) { R += r(cols[i]); G += g(cols[i]); B += b(cols[i]); k++; }
        if (k == 0) return 0;
        return (int) (R / k) << 16 | (int) (G / k) << 8 | (int) (B / k);
    }

    static boolean isBlock(int col, int bg, int bgV) {
        int vv = v(col);
        int d = dist(col, bg);
        return (vv > bgV + 28 && d > 55) || (d > 95 && vv > bgV - 10) || (d > 70 && sat(col) > 140 && vv > 120);
    }

    static int borderColor(Px p, double x, double y, double w, double h, int W, int H) {
        List<Integer> rs = new ArrayList<Integer>(), gs = new ArrayList<Integer>(), bs = new ArrayList<Integer>();
        for (int i = 0; i <= 40; i++) {
            double t = i / 40.0;
            int[][] pts = {{(int) (x + t * w), (int) y + 2}, {(int) (x + t * w), (int) (y + h) - 3}, {(int) x + 2, (int) (y + t * h)}, {(int) (x + w) - 3, (int) (y + t * h)}};
            for (int[] q : pts) {
                if (q[0] < 0 || q[1] < 0 || q[0] >= W || q[1] >= H) continue;
                int c = p.get(q[0], q[1]); rs.add(r(c)); gs.add(g(c)); bs.add(b(c));
            }
        }
        if (rs.isEmpty()) return 0x3050a0;
        java.util.Collections.sort(rs); java.util.Collections.sort(gs); java.util.Collections.sort(bs);
        int m = rs.size() / 2;
        return rs.get(m) << 16 | gs.get(m) << 8 | bs.get(m);
    }

    static int[][] normalize(List<int[]> cells) {
        int mx = 99, my = 99;
        for (int[] c : cells) { mx = Math.min(mx, c[0]); my = Math.min(my, c[1]); }
        int[][] o = new int[cells.size()][];
        for (int i = 0; i < o.length; i++) o[i] = new int[]{cells.get(i)[0] - mx, cells.get(i)[1] - my};
        return o;
    }

    /** Most common color on the screen (the background). */
    static int modeColor(Px p, int W, int H) {
        java.util.HashMap<Integer, Integer> m = new java.util.HashMap<Integer, Integer>();
        int best = 0x3050a0, bestN = 0;
        for (int y = (int) (H * 0.05); y < H * 0.95; y += Math.max(1, H / 120))
            for (int x = 0; x < W; x += Math.max(1, W / 60)) {
                int c = p.get(x, y);
                int q = (r(c) >> 4) << 8 | (g(c) >> 4) << 4 | (b(c) >> 4);
                Integer n = m.get(q); int nn = n == null ? 1 : n + 1; m.put(q, nn);
                if (nn > bestN) { bestN = nn; best = c; }
            }
        return best;
    }

    /**
     * Tries to find the board by itself: a big dark square (much darker than the background).
     * Returns {bx, by, bs, tx, ty, tw, th} or null.
     */
    public static double[] autoFind(Px p, int W, int H) {
        int bg = modeColor(p, W, H);
        int gapMax = Math.max(2, W / 60);
        int[] runL = new int[H], runX = new int[H];
        for (int y = (int) (H * 0.06); y < H * 0.9; y++) {
            int best = 0, bestX = 0, start = -1, lastHit = -100;
            for (int x = 0; x < W; x++) {
                boolean hit = dist(p.get(x, y), bg) > 38; // anything that isn't the background
                if (hit) {
                    if (start < 0 || x - lastHit > gapMax) start = x;
                    lastHit = x;
                    int len = x - start + 1;
                    if (len > best) { best = len; bestX = start; }
                }
            }
            runL[y] = best; runX[y] = bestX;
        }
        // most common long run length = board width
        int[] hist = new int[101];
        for (int y = 0; y < H; y++) if (runL[y] >= W * 0.55) hist[Math.min(100, runL[y] * 100 / W)]++;
        int mb = -1;
        for (int i = 0; i <= 100; i++) if (hist[i] > 0 && (mb < 0 || hist[i] > hist[mb])) mb = i;
        if (mb < 0) return null;
        // biggest group of rows with that width (small gaps allowed) = the board
        int y0 = -1, y1 = -1, gy0 = -1, gy1 = -1, gn = 0, bestN = 0;
        int maxGap = Math.max(3, (int) (H * 0.02));
        for (int y = 0; y < H; y++) {
            boolean m = runL[y] >= W * 0.55 && Math.abs(runL[y] * 100 / W - mb) <= 2;
            if (!m) continue;
            if (gy1 >= 0 && y - gy1 <= maxGap) { gy1 = y; gn++; }
            else { gy0 = y; gy1 = y; gn = 1; }
            if (gn > bestN) { bestN = gn; y0 = gy0; y1 = gy1; }
        }
        List<Integer> xs = new ArrayList<Integer>(), ls = new ArrayList<Integer>();
        for (int y = Math.max(0, y0); y0 >= 0 && y <= y1; y++) {
            if (runL[y] >= W * 0.55 && Math.abs(runL[y] * 100 / W - mb) <= 2) { xs.add(runX[y]); ls.add(runL[y]); }
        }
        if (y0 < 0 || xs.isEmpty()) return null;
        java.util.Collections.sort(xs); java.util.Collections.sort(ls);
        double x0 = xs.get(xs.size() / 2), L = ls.get(ls.size() / 2);
        double hgt = y1 - y0 + 1;
        if (hgt < L * 0.97) y0 = (int) Math.max(0, y1 - L + 1); // top covered by something: the board is square
        hgt = y1 - y0 + 1;
        double size = Math.min(L, hgt);
        if (size < Math.min(W, H * 0.42) * 0.72) return null; // the real board is almost as wide as the screen; a shrunk app-switch picture is not
        double frame = size * 0.014;
        double bx = x0 + frame, by = y0 + frame, bs = size - 2 * frame;
        double ty = y0 + size + size * 0.16, th = size * 0.38;
        if (ty + th > H) th = H - ty - 2;
        if (!validBoard(p, W, H, bx, by, bs)) return null;
        return new double[]{bx, by, bs, x0, ty, size, th};
    }

    /** True only if the box really looks like a Block Blast board: some dark empty cells that all match, the rest clear blocks. */
    public static boolean validBoard(Px p, int W, int H, double bx, double by, double bs) {
        if (bs < W * 0.5 || bx < -2 || by < 0 || bx + bs > W + 2 || by + bs > H) return false;
        int bg = modeColor(p, W, H), bgV = v(bg);
        double c = bs / 8;
        int[] cols = new int[64];
        for (int i = 0; i < 64; i++) cols[i] = avg(p, bx + (i % 8) * c + c * 0.3, by + (i / 8) * c + c * 0.3, c * 0.4, c * 0.4, 4, W, H);
        // dark cells = empty spots
        long R = 0, G = 0, B = 0; int n = 0;
        for (int i = 0; i < 64; i++) if (v(cols[i]) < bgV * 0.7) { R += r(cols[i]); G += g(cols[i]); B += b(cols[i]); n++; }
        if (n < 4) return false;
        int mean = (int) (R / n) << 16 | (int) (G / n) << 8 | (int) (B / n);
        int same = 0, blocks = 0;
        for (int i = 0; i < 64; i++) {
            if (dist(cols[i], mean) < 32) same++;
            else if (v(cols[i]) > 120 && dist(cols[i], bg) > 45) blocks++;
        }
        // every cell must be either an empty spot or a block that isn't the background
        return same >= 4 && same + blocks >= 60;
    }
}
