package app.spotter;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;

/**
 * Finds the best way to place up to 3 pieces on an 8x8 board.
 * Board = 64-bit mask, bit (y*8+x) set = filled.
 */
public final class Solver {
    public static final int MODE_SAFE = 0, MODE_COMBO = 1;
    static final long[] LINES = new long[16];
    static final long COL0 = 0x0101010101010101L, COL7 = 0x8080808080808080L;
    static final long ROW0 = 0xFFL, ROW7 = 0xFF00000000000000L;
    static long[][] TEST;      // placements of "hard" shapes used to judge how open the board is
    static int[] TEST_W;
    static {
        for (int r = 0; r < 8; r++) LINES[r] = 0xFFL << (8 * r);
        for (int c = 0; c < 8; c++) LINES[8 + c] = COL0 << c;
        String[][] t = {
            {"###", "###", "###"}, {"#####"}, {"#", "#", "#", "#", "#"},
            {"##", "##"}, {"###", "#..", "#.."}, {"###", "..#", "..#"}, {"#..", "#..", "###"}, {"..#", "..#", "###"},
            {"####"}, {"#", "#", "#", "#"}, {"###", "###"}, {"##", "##", "##"}
        };
        int[] w = {40, 22, 22, 10, 7, 7, 7, 7, 8, 8, 10, 10};
        TEST = new long[t.length][];
        TEST_W = w;
        for (int i = 0; i < t.length; i++) TEST[i] = placements(parse(t[i]));
    }

    public static boolean LOOKAHEAD = true;
    static final String[][] GAME_SHAPES = {{"#"},{"##"},{"###"},{"####"},{"#####"},{"##","##"},{"###","###","###"},{"###","###"},{"#.","##"},{"#..","#..","###"},{"#.","#.","##"},{"###",".#."},{"##.",".##"}};
    static final int[] GAME_W = {4,8,9,7,5,9,4,6,8,6,8,6,5};
    static List<int[][]> FUT; static double[] FUTW; static double FUTT;
    static void initFuture() {
        if (FUT != null) return;
        FUT = new ArrayList<int[][]>(); List<Double> w = new ArrayList<Double>();
        for (int i = 0; i < GAME_SHAPES.length; i++) {
            List<String> seen = new ArrayList<String>(); List<int[][]> vs = new ArrayList<int[][]>();
            int[][] c = parse(GAME_SHAPES[i]);
            for (int m = 0; m < 2; m++) {
                int[][] d = new int[c.length][];
                for (int k = 0; k < c.length; k++) d[k] = new int[]{m == 1 ? -c[k][0] : c[k][0], c[k][1]};
                for (int r = 0; r < 4; r++) {
                    int[][] e = new int[d.length][];
                    for (int k = 0; k < d.length; k++) e[k] = new int[]{-d[k][1], d[k][0]};
                    d = norm(e);
                    String key = Arrays.deepToString(d);
                    if (!seen.contains(key)) { seen.add(key); vs.add(d); }
                }
            }
            for (int[][] v : vs) { FUT.add(v); w.add(GAME_W[i] / (double) vs.size()); }
        }
        FUTW = new double[w.size()]; FUTT = 0;
        for (int i = 0; i < FUTW.length; i++) { FUTW[i] = w.get(i); FUTT += FUTW[i]; }
    }
    static int[][] norm(int[][] c) {
        int mx = 99, my = 99;
        for (int[] q : c) { mx = Math.min(mx, q[0]); my = Math.min(my, q[1]); }
        int[][] o = new int[c.length][];
        for (int i = 0; i < c.length; i++) o[i] = new int[]{c[i][0] - mx, c[i][1] - my};
        Arrays.sort(o, new Comparator<int[]>() { public int compare(int[] a, int[] b) { return a[1] != b[1] ? a[1] - b[1] : a[0] - b[0]; } });
        return o;
    }
    static int[][] pickFuture(java.util.Random r) {
        double x = r.nextDouble() * FUTT;
        for (int i = 0; i < FUTW.length; i++) { x -= FUTW[i]; if (x <= 0) return FUT.get(i); }
        return FUT.get(0);
    }

    public static int[][] parse(String[] rows) {
        List<int[]> c = new ArrayList<int[]>();
        for (int y = 0; y < rows.length; y++)
            for (int x = 0; x < rows[y].length(); x++)
                if (rows[y].charAt(x) == '#') c.add(new int[]{x, y});
        return c.toArray(new int[0][]);
    }

    /** All masks where the piece fits inside the 8x8 area (ignores what's filled). */
    public static long[] placements(int[][] cells) {
        int w = 0, h = 0;
        for (int[] p : cells) { w = Math.max(w, p[0] + 1); h = Math.max(h, p[1] + 1); }
        List<Long> out = new ArrayList<Long>();
        for (int y = 0; y + h <= 8; y++)
            for (int x = 0; x + w <= 8; x++) {
                long m = 0;
                for (int[] p : cells) m |= 1L << ((y + p[1]) * 8 + x + p[0]);
                out.add(m);
            }
        long[] a = new long[out.size()];
        for (int i = 0; i < a.length; i++) a[i] = out.get(i);
        return a;
    }

    public static final class Step {
        public int piece;   // tray slot index 0..2
        public long mask;   // cells the piece takes
        public int lines;   // lines cleared by this step
        public long cleared;// cells cleared by this step
    }

    public static final class Plan {
        public Step[] steps = new Step[0];
        public int placed, pieces, totalLines, holes, empty;
        public double score;
        public long finalBoard;
        public String label = "", reason = "";
        public int level; // 0 great, 1 good, 2 risky, 3 danger
    }

    static final class State {
        long b; Step[] steps; int lines; int clearSteps; double quick;
        State(long b, Step[] s, int l, int cs) { this.b = b; steps = s; lines = l; clearSteps = cs; }
    }

    public static long clearLines(long b, int[] count) {
        long clr = 0; int n = 0;
        for (long L : LINES) if ((b & L) == L) { clr |= L; n++; }
        count[0] = n;
        return clr;
    }

    public static int holes(long b) {
        long empty = ~b;
        long lf = ((b << 1) & ~COL0) | COL0;
        long rf = ((b >>> 1) & ~COL7) | COL7;
        long uf = (b << 8) | ROW0;
        long df = (b >>> 8) | ROW7;
        return Long.bitCount(empty & lf & rf & uf & df);
    }

    /** Empty cells with 3 filled sides: hard to use. */
    static int nooks(long b) {
        long lf = ((b << 1) & ~COL0) | COL0, rf = ((b >>> 1) & ~COL7) | COL7, uf = (b << 8) | ROW0, df = (b >>> 8) | ROW7;
        long e = ~b;
        long a = lf & rf & uf, c = lf & rf & df, d = lf & uf & df, f = rf & uf & df;
        long three = (a | c | d | f) & ~(lf & rf & uf & df);
        return Long.bitCount(e & three);
    }

    static int rough(long b) {
        return Long.bitCount((b ^ (b >>> 1)) & ~COL7) + Long.bitCount((b ^ (b >>> 8)) & 0x00FFFFFFFFFFFFFFL);
    }

    static double quick(long b, int lines) {
        return lines * 30 + Long.bitCount(~b) - holes(b) * 9 - rough(b) * 0.8;
    }

    static double full(long b, int lines, int clearSteps, int mode) {
        double s = 0;
        int empty = Long.bitCount(~b);
        s += lines * (mode == MODE_COMBO ? 34 : 24);
        s += clearSteps * (mode == MODE_COMBO ? 30 : 8);
        if (b == 0) s += 200;
        s += empty * 1.3;
        s -= holes(b) * 15;
        s -= nooks(b) * 3.5;
        s -= rough(b) * 1.1;
        for (int i = 0; i < TEST.length; i++) {
            boolean fit = false;
            for (long m : TEST[i]) if ((b & m) == 0) { fit = true; break; }
            s += fit ? TEST_W[i] * 0.5 : -TEST_W[i];
        }
        if (empty < 22) s -= (22 - empty) * 3;
        return s;
    }

    /**
     * @param board  current board
     * @param pieces up to 3 pieces (null = slot empty), each a list of {x,y}
     */
    public static Plan solve(long board, int[][][] pieces, int mode) { return solve(board, pieces, mode, -1, 0); }

    /** Same, but skips plans whose first step is (exPiece, exMask): used to find a backup plan. */
    public static Plan solve(long board, int[][][] pieces, int mode, int exPiece, long exMask) { return solveInner(board, pieces, mode, exPiece, exMask, 1); }

    static final Comparator<State> BY_SCORE = new Comparator<State>() { public int compare(State a, State b) { return Double.compare(b.quick, a.quick); } };

    static Plan solveInner(long board, int[][][] pieces, int mode, int exPiece, long exMask, int depthLeft) {
        List<Integer> idx = new ArrayList<Integer>();
        final long[][] pl = new long[pieces.length][];
        for (int i = 0; i < pieces.length; i++) if (pieces[i] != null && pieces[i].length > 0) { idx.add(i); pl[i] = placements(pieces[i]); }
        Plan best = new Plan();
        best.pieces = idx.size();
        best.finalBoard = board;
        best.score = -1e18;
        if (idx.isEmpty()) return best;
        List<int[]> orders = new ArrayList<int[]>();
        permute(idx, 0, orders);
        List<String> seen = new ArrayList<String>();
        List<State> top = new ArrayList<State>();
        for (int[] ord : orders) {
            StringBuilder key = new StringBuilder();
            for (int o : ord) key.append(Arrays.toString(pl[o])).append('|');
            String k = key.toString();
            if (seen.contains(k)) continue;
            seen.add(k);
            List<State> cur = new ArrayList<State>();
            cur.add(new State(board, new Step[0], 0, 0));
            List<State> deadEnds = new ArrayList<State>();
            int[] cnt = new int[1];
            for (int d = 0; d < ord.length; d++) {
                List<State> next = new ArrayList<State>();
                for (State st : cur) {
                    boolean any = false;
                    for (long m : pl[ord[d]]) {
                        if ((st.b & m) != 0) continue;
                        if (d == 0 && ord[d] == exPiece && m == exMask) continue;
                        any = true;
                        long nb = st.b | m;
                        long clr = clearLines(nb, cnt);
                        Step s = new Step();
                        s.piece = ord[d]; s.mask = m; s.lines = cnt[0]; s.cleared = clr;
                        Step[] ns = Arrays.copyOf(st.steps, st.steps.length + 1);
                        ns[ns.length - 1] = s;
                        State n = new State(nb & ~clr, ns, st.lines + cnt[0], st.clearSteps + (cnt[0] > 0 ? 1 : 0));
                        n.quick = quick(n.b, n.lines);
                        next.add(n);
                    }
                    if (!any) deadEnds.add(st);
                }
                if (next.isEmpty()) break;
                if (d < ord.length - 1 && next.size() > 70) {
                    java.util.Collections.sort(next, new Comparator<State>() { public int compare(State a, State b) { return Double.compare(b.quick, a.quick); } });
                    cur = new ArrayList<State>(next.subList(0, 70));
                } else cur = next;
                if (d == ord.length - 1) deadEnds.addAll(cur);
            }
            if (deadEnds.isEmpty()) deadEnds.addAll(cur);
            for (State st : deadEnds) {
                double sc = full(st.b, st.lines, st.clearSteps, mode) + st.steps.length * 1000;
                st.quick = sc;
                top.add(st);
                if (sc > best.score) {
                    best.score = sc; best.steps = st.steps; best.placed = st.steps.length;
                    best.totalLines = st.lines; best.finalBoard = st.b;
                }
            }
            if (top.size() > 60) { java.util.Collections.sort(top, BY_SCORE); top = new ArrayList<State>(top.subList(0, 12)); }
        }
        // look ahead: imagine the next piece sets and keep the plan that survives the most of them
        if (LOOKAHEAD && depthLeft > 0 && best.placed == best.pieces && best.pieces > 0 && top.size() > 1) {
            initFuture();
            java.util.Collections.sort(top, BY_SCORE);
            java.util.Random rnd = new java.util.Random(board * 31 + 7);
            int samples = 10;
            int[][][][] sets = new int[samples][][][];
            for (int i = 0; i < samples; i++) sets[i] = new int[][][]{pickFuture(rnd), pickFuture(rnd), pickFuture(rnd)};
            double bestAdj = -1e18; List<Long> tried = new ArrayList<Long>();
            for (State st : top) {
                if (st.steps.length < best.pieces || tried.contains(st.b)) continue;
                tried.add(st.b);
                if (tried.size() > 6) break;
                int ok = 0; double fut = 0;
                for (int[][][] set : sets) {
                    Plan q = solveInner(st.b, set, mode, -1, 0, 0);
                    if (q.placed == 3) ok++;
                    fut += q.placed == 3 ? Math.min(q.score - 3000, 400) : -600;
                }
                double adj = st.quick + ok * 60 + fut / samples * 0.5;
                if (adj > bestAdj) { bestAdj = adj; best.steps = st.steps; best.totalLines = st.lines; best.finalBoard = st.b; best.score = st.quick; }
            }
        }
        best.holes = holes(best.finalBoard);
        best.empty = Long.bitCount(~best.finalBoard);
        if (best.placed < best.pieces) {
            best.level = 3;
            best.label = "DANGER";
            best.reason = best.placed == 0 ? "Nothing fits. Game over soon." : "Only " + best.placed + " of " + best.pieces + " pieces fit. Do this order!";
        } else if (best.finalBoard == 0) {
            best.level = 0; best.label = "PERFECT"; best.reason = "Clears the WHOLE board";
        } else if (best.totalLines >= 3) {
            best.level = 0; best.label = "AMAZING"; best.reason = "Clears " + best.totalLines + " lines";
        } else if (best.totalLines > 0 && best.holes == 0 && best.empty >= 26) {
            best.level = 0; best.label = "GREAT"; best.reason = "Clears " + best.totalLines + (best.totalLines == 1 ? " line" : " lines") + ", board stays clean";
        } else if (best.empty < 20 || best.holes >= 2) {
            best.level = 2; best.label = "RISKY"; best.reason = best.empty < 20 ? "Board is getting full. Clear lines soon" : "Leaves " + best.holes + " holes, can't avoid it";
        } else {
            best.level = 1; best.label = "GOOD";
            best.reason = best.totalLines > 0 ? "Clears " + best.totalLines + (best.totalLines == 1 ? " line" : " lines") : "Safe spots, sets up lines";
        }
        return best;
    }

    static void permute(List<Integer> a, int k, List<int[]> out) {
        if (k == a.size()) { int[] o = new int[a.size()]; for (int i = 0; i < o.length; i++) o[i] = a.get(i); out.add(o); return; }
        for (int i = k; i < a.size(); i++) {
            java.util.Collections.swap(a, k, i);
            permute(a, k + 1, out);
            java.util.Collections.swap(a, k, i);
        }
    }
}
