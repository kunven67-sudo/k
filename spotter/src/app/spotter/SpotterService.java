package app.spotter;

import android.accessibilityservice.AccessibilityService;
import android.accessibilityservice.GestureDescription;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PixelFormat;
import android.graphics.Rect;
import android.hardware.HardwareBuffer;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.Looper;
import android.os.SystemClock;
import android.os.Vibrator;
import android.view.Display;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import android.view.accessibility.AccessibilityWindowInfo;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.Toast;

import java.util.List;
import java.util.concurrent.Executor;

/**
 * Spotter's engine. Runs as an Accessibility service so it can:
 *  - see which app is on screen (only works on Block Blast),
 *  - take its own screenshots (no share pop-up),
 *  - drag pieces by itself (auto-play).
 */
public class SpotterService extends AccessibilityService implements HintView.Listener {
    public static SpotterService running;
    static final String GAME = "com.block.juggle";
    static final float S = 0.5f;            // screenshots are read at half size
    static final int TYPE_A11Y_OVERLAY = 2032;

    WindowManager wm;
    HintView hint;
    View bubble;
    LinearLayout menu;
    WindowManager.LayoutParams hintLp, bubbleLp;
    boolean menuOpen, shown;
    Handler ui, work;
    HandlerThread thread;
    SharedPreferences sp;
    final Rect game = new Rect();            // Block Blast's window on screen
    volatile boolean gameVisible;
    boolean shotBusy;
    long lastShot;

    // reading
    boolean calibrated;
    String lastSig = "", solvedSig = "";
    int stable, badFrames;
    long solvedBoard = -1; int solvedPieces; int[][][] solvedSet;
    double[] lastHeal;
    boolean wantAutoFind, healFind;
    int hideFrames;
    Detector.Result lastRead;
    Solver.Plan lastPlan;

    // auto-play
    boolean autoPlay;
    long busyUntil;
    long moveBoard; int[][] movePiece; int moveTx, moveTy; int failCount;
    float offX, offY; // where the dragged piece sits compared to the finger, in board cells
    static final float[] TRY_OFF_Y = {-2.2f, -1.2f, -3.2f, -0.2f, -4.2f};

    final Executor direct = new Executor() { public void execute(Runnable r) { r.run(); } };

    @Override
    protected void onServiceConnected() {
        running = this;
        sp = getSharedPreferences("spotter", MODE_PRIVATE);
        ui = new Handler(Looper.getMainLooper());
        thread = new HandlerThread("spotter-eyes");
        thread.start();
        work = new Handler(thread.getLooper());
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        autoPlay = sp.getBoolean("auto", false);
        offX = sp.getFloat("offX", 0f);
        offY = sp.getFloat("offY", TRY_OFF_Y[0]);
        setupWindows();
        ui.post(loop);
    }

    @Override public void onAccessibilityEvent(AccessibilityEvent e) { }
    @Override public void onInterrupt() { }

    @Override
    public boolean onUnbind(android.content.Intent i) { cleanup(); return super.onUnbind(i); }

    @Override
    public void onDestroy() { cleanup(); super.onDestroy(); }

    void cleanup() {
        if (running == null) return;
        running = null;
        ui.removeCallbacks(loop);
        closeMenu();
        try { wm.removeView(hint); } catch (Throwable t) { }
        try { wm.removeView(bubble); } catch (Throwable t) { }
        if (thread != null) thread.quitSafely();
    }

    // ---------------- windows ----------------
    void setupWindows() {
        hint = new HintView(this, this);
        hint.showHints = sp.getBoolean("hints", true);
        hint.showBackup = sp.getBoolean("backup", false);
        hint.showSeen = sp.getBoolean("seen", false);
        hint.allMoves = sp.getBoolean("allMoves", false);
        if (sp.getInt("boxVer", 0) < 5) {
            sp.edit().remove("bx").remove("by").remove("bs").remove("tx").remove("ty").remove("tw").remove("th").remove("unit").remove("gameRect").putInt("boxVer", 5).apply();
        }
        hintLp = new WindowManager.LayoutParams(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT,
                TYPE_A11Y_OVERLAY, passFlags(), PixelFormat.TRANSLUCENT);
        hintLp.gravity = Gravity.TOP | Gravity.LEFT;
        hint.setVisibility(View.GONE);
        wm.addView(hint, hintLp);

        bubble = new View(this) {
            final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
            @Override protected void onDraw(Canvas c) {
                float r = getWidth() / 2f;
                int col = autoPlay ? 0xFFFFC23A : hint.showHints ? 0xFF36F26B : 0xFF6B7499;
                p.setStyle(Paint.Style.FILL); p.setColor(0xFF101833); c.drawCircle(r, r, r, p);
                p.setColor(col); c.drawCircle(r, r, r * 0.86f, p);
                p.setColor(0xFF101833); c.drawCircle(r, r, r * 0.62f, p);
                p.setColor(col);
                if (autoPlay) { // play symbol = it's playing by itself
                    Path tri = new Path(); tri.moveTo(r * 0.78f, r * 0.62f); tri.lineTo(r * 1.42f, r); tri.lineTo(r * 0.78f, r * 1.38f); tri.close(); c.drawPath(tri, p);
                } else {
                    p.setStrokeWidth(r * 0.14f);
                    c.drawLine(r, r * 0.3f, r, r * 0.75f, p); c.drawLine(r, r * 1.25f, r, r * 1.7f, p);
                    c.drawLine(r * 0.3f, r, r * 0.75f, r, p); c.drawLine(r * 1.25f, r, r * 1.7f, r, p);
                    c.drawCircle(r, r, r * 0.12f, p);
                }
            }
        };
        int bsz = (int) (50 * getResources().getDisplayMetrics().density);
        bubbleLp = new WindowManager.LayoutParams(bsz, bsz, TYPE_A11Y_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS, PixelFormat.TRANSLUCENT);
        bubbleLp.gravity = Gravity.TOP | Gravity.LEFT;
        int sw = getResources().getDisplayMetrics().widthPixels;
        bubbleLp.x = sp.getInt("bubX", sw - bsz - 10);
        bubbleLp.y = sp.getInt("bubY", 200);
        bubble.setOnTouchListener(new View.OnTouchListener() {
            float sx, sy; int ox, oy; boolean moved;
            public boolean onTouch(View v, MotionEvent e) {
                switch (e.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN: sx = e.getRawX(); sy = e.getRawY(); ox = bubbleLp.x; oy = bubbleLp.y; moved = false; return true;
                    case MotionEvent.ACTION_MOVE:
                        if (Math.abs(e.getRawX() - sx) + Math.abs(e.getRawY() - sy) > 20) moved = true;
                        if (moved) { bubbleLp.x = ox + (int) (e.getRawX() - sx); bubbleLp.y = oy + (int) (e.getRawY() - sy); wm.updateViewLayout(bubble, bubbleLp); }
                        return true;
                    case MotionEvent.ACTION_UP:
                        if (moved) sp.edit().putInt("bubX", bubbleLp.x).putInt("bubY", bubbleLp.y).apply();
                        else toggleMenu();
                        return true;
                }
                return false;
            }
        });
        bubble.setVisibility(View.GONE);
        wm.addView(bubble, bubbleLp);
    }

    int passFlags() {
        int f = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE
                | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS;
        if (autoPlay && gameVisible) f |= WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON; // keep the screen awake while it plays
        return f;
    }

    void showOverlays(boolean on) {
        if (on == shown) return;
        shown = on;
        hint.setVisibility(on ? View.VISIBLE : View.GONE);
        bubble.setVisibility(on ? View.VISIBLE : View.GONE);
        if (!on) closeMenu();
        refreshFlags();
    }

    void refreshFlags() {
        if (hint.calibrating) return;
        int f = passFlags();
        if (hintLp.flags != f) { hintLp.flags = f; try { wm.updateViewLayout(hint, hintLp); } catch (Throwable t) { } }
    }

    // ---------------- main loop: is Block Blast on screen? ----------------
    final Runnable loop = new Runnable() {
        public void run() {
            if (running == null) return;
            boolean vis = findGame();
            if (vis != gameVisible) {
                gameVisible = vis;
                if (vis) { solvedSig = ""; stable = 0; }
            }
            showOverlays(vis);
            if (vis && !shotBusy && SystemClock.uptimeMillis() - lastShot > 380) shoot();
            ui.postDelayed(this, vis ? 120 : 600);
        }
    };

    boolean findGame() {
        try {
            List<AccessibilityWindowInfo> ws = getWindows();
            for (AccessibilityWindowInfo w : ws) {
                if (w.getType() != AccessibilityWindowInfo.TYPE_APPLICATION) continue;
                AccessibilityNodeInfo root = w.getRoot();
                if (root == null) continue;
                CharSequence pkg = root.getPackageName();
                if (pkg != null && GAME.contentEquals(pkg)) {
                    Rect r = new Rect();
                    w.getBoundsInScreen(r);
                    if (r.width() < 50 || r.height() < 50) continue;
                    if (!r.equals(game)) {
                        game.set(r);
                        String key = r.flattenToString();
                        if (!key.equals(sp.getString("gameRect", ""))) { calibrated = false; }
                        else calibrated = sp.contains("bs");
                        if (calibrated) loadBoxes();
                    }
                    return true;
                }
            }
        } catch (Throwable t) { }
        return false;
    }

    void loadBoxes() {
        hint.bx = sp.getFloat("bx", 0); hint.by = sp.getFloat("by", 0); hint.bs = sp.getFloat("bs", 100);
        hint.tx = sp.getFloat("tx", 0); hint.ty = sp.getFloat("ty", 0); hint.tw = sp.getFloat("tw", 100); hint.th = sp.getFloat("th", 50);
    }

    void saveBoxes(boolean say) {
        calibrated = true;
        sp.edit().putFloat("bx", hint.bx).putFloat("by", hint.by).putFloat("bs", hint.bs)
                .putFloat("tx", hint.tx).putFloat("ty", hint.ty).putFloat("tw", hint.tw).putFloat("th", hint.th)
                .putString("gameRect", game.flattenToString()).apply();
        if (say) toast("Found the board");
    }

    void shoot() {
        if (Build.VERSION.SDK_INT < 30) return;
        shotBusy = true;
        lastShot = SystemClock.uptimeMillis();
        try {
            takeScreenshot(Display.DEFAULT_DISPLAY, direct, new TakeScreenshotCallback() {
                @Override public void onSuccess(final ScreenshotResult r) {
                    work.post(new Runnable() { public void run() {
                        try { process(r); } catch (Throwable t) { } finally { shotBusy = false; }
                    } });
                }
                @Override public void onFailure(int code) { shotBusy = false; }
            });
        } catch (Throwable t) { shotBusy = false; }
    }

    // ---------------- reading the screen (worker thread) ----------------
    void process(ScreenshotResult r) {
        HardwareBuffer hb = r.getHardwareBuffer();
        Bitmap hw = Bitmap.wrapHardwareBuffer(hb, r.getColorSpace());
        hb.close();
        if (hw == null) return;
        Bitmap soft = hw.copy(Bitmap.Config.ARGB_8888, false);
        hw.recycle();
        if (soft == null) return;
        final Rect g = new Rect(game);
        // cut out Block Blast's window and shrink it to half size
        Rect cut = new Rect(Math.max(0, g.left), Math.max(0, g.top), Math.min(soft.getWidth(), g.right), Math.min(soft.getHeight(), g.bottom));
        if (cut.width() < 20 || cut.height() < 20) { soft.recycle(); return; }
        Bitmap win = Bitmap.createBitmap(soft, cut.left, cut.top, cut.width(), cut.height());
        final int W = Math.max(1, Math.round(cut.width() * S)), H = Math.max(1, Math.round(cut.height() * S));
        Bitmap small = Bitmap.createScaledBitmap(win, W, H, true);
        final int[] px = new int[W * H];
        small.getPixels(px, 0, W, 0, 0, W, H);
        soft.recycle(); if (win != soft) win.recycle(); if (small != win) small.recycle();
        final int ox = cut.left, oy = cut.top;
        Detector.Px p = new Detector.Px() { public int get(int x, int y) { return px[y * W + x] & 0xFFFFFF; } };
        read(p, W, H, ox, oy);
    }

    /** crop pixel -> screen pixel */
    float sx(double x, int ox) { return (float) (x / S + ox); }
    float sy(double y, int oy) { return (float) (y / S + oy); }

    void read(Detector.Px p, int W, int H, final int ox, final int oy) {
        // 1) find the board (first time, after a window change, or when asked)
        if (!calibrated || wantAutoFind) {
            if (hideFrames == 0) { hideFrames = 1; ui.post(new Runnable() { public void run() { hint.hideAll = true; hint.invalidate(); } }); return; }
            if (hideFrames++ < 3) return;
            hideFrames = 0;
            final boolean asked = wantAutoFind;
            wantAutoFind = false;
            final double[] f = Detector.autoFind(p, W, H);
            ui.post(new Runnable() { public void run() {
                hint.hideAll = false;
                if (f != null) { applyBox(f, ox, oy); if (!hint.calibrating) saveBoxes(asked); }
                else if (asked) toast("Couldn't find the board. Start a game first, or green button > Fix the board box by hand.");
                hint.invalidate();
            } });
            return;
        }
        if (hint.calibrating) return;
        if (healFind) {
            healFind = false;
            final double[] f = Detector.autoFind(p, W, H);
            boolean agree = f != null && lastHeal != null && Math.abs(f[0] - lastHeal[0]) < W * 0.02 && Math.abs(f[1] - lastHeal[1]) < W * 0.02 && Math.abs(f[2] - lastHeal[2]) < W * 0.02;
            lastHeal = f;
            if (agree) ui.post(new Runnable() { public void run() { applyBox(f, ox, oy); saveBoxes(false); } });
            return;
        }
        // 2) read board + pieces (box is in screen pixels -> crop pixels)
        double bx = (hint.bx - ox) * S, by = (hint.by - oy) * S, bs = hint.bs * S;
        double tx = (hint.tx - ox) * S, ty = (hint.ty - oy) * S, tw = hint.tw * S, th = hint.th * S;
        final Detector.Result r = Detector.read(p, W, H, bx, by, bs, tx, ty, tw, th, sp.getFloat("unit", 0) * S);
        if (r.unit > 0) { float u = (float) (r.unit / S); float old = sp.getFloat("unit", 0); sp.edit().putFloat("unit", old == 0 ? u : old * 0.85f + u * 0.15f).apply(); }
        int empties = 64 - Long.bitCount(r.board);
        boolean ok = empties < 4 ? badFrames < 3 : Detector.validBoard(p, W, H, bx, by, bs);
        if (!ok) {
            if (++badFrames == 3) ui.post(new Runnable() { public void run() { hint.onGame = false; hint.invalidate(); } });
            if (badFrames >= 12 && badFrames % 12 == 0) healFind = true;
            return;
        }
        if (badFrames >= 3) ui.post(new Runnable() { public void run() { hint.onGame = true; hint.invalidate(); } });
        badFrames = 0;
        if (r.sig.equals(lastSig)) stable++; else { stable = 0; lastSig = r.sig; }
        // after our own move: learn where the piece really landed
        if (movePiece != null && r.board != moveBoard && stable >= 1) learnFromMove(r.board);
        if (movePiece != null && r.board == moveBoard && SystemClock.uptimeMillis() > busyUntil && stable >= 2) dropFailed();
        if (stable < 2) return;
        if (!r.sig.equals(solvedSig)) {
            if (solvedSet != null && r.board != solvedBoard && !explainedBy(solvedBoard, solvedSet, r.board) && stable < 8) return;
            int np = 0; for (int[][] q : r.pieces) if (q != null) np++;
            if (r.board == solvedBoard && np < solvedPieces && np > 0 && !autoPlay) return; // you're dragging a piece
            int mode = sp.getInt("mode", 0);
            final Solver.Plan plan = Solver.solve(r.board, r.pieces, mode);
            Solver.Plan bk = null;
            if (hint.showBackup && plan.steps.length > 0) {
                bk = Solver.solve(r.board, r.pieces, mode, plan.steps[0].piece, plan.steps[0].mask);
                if (bk.placed < plan.placed) bk = null;
            }
            final Solver.Plan backup = bk;
            solvedSig = r.sig; solvedBoard = r.board; solvedPieces = np; solvedSet = r.pieces;
            lastRead = r; lastPlan = plan;
            ui.post(new Runnable() { public void run() { hint.onGame = true; hint.setPlan(plan, backup, r); } });
        }
        // 3) auto-play: make the next move
        if (autoPlay && lastPlan != null && movePiece == null && SystemClock.uptimeMillis() > busyUntil && r.sig.equals(solvedSig)) {
            if (lastPlan.steps.length == 0) {
                if (lastPlan.pieces > 0) {
                    autoPlay = false; sp.edit().putBoolean("auto", false).apply();
                    ui.post(new Runnable() { public void run() {
                        bubble.invalidate(); refreshFlags();
                        buzz();
                        toast("Auto-play stopped: none of the pieces fit anywhere");
                    } });
                }
                return;
            }
            playStep(lastPlan.steps[0], lastRead, ox, oy);
        }
    }

    void applyBox(double[] f, int ox, int oy) {
        hint.bx = sx(f[0], ox); hint.by = sy(f[1], oy); hint.bs = (float) (f[2] / S);
        hint.tx = sx(f[3], ox); hint.ty = sy(f[4], oy); hint.tw = (float) (f[5] / S); hint.th = (float) (f[6] / S);
        solvedSig = ""; lastHeal = null;
    }

    static boolean explainedBy(long old, int[][][] pieces, long now) {
        int[] cnt = new int[1];
        for (int[][] pc : pieces) {
            if (pc == null) continue;
            for (long m : Solver.placements(pc)) {
                if ((old & m) != 0) continue;
                long nb = old | m;
                if ((nb & ~Solver.clearLines(nb, cnt)) == now) return true;
            }
        }
        return false;
    }

    // ---------------- auto-play ----------------
    void playStep(Solver.Step st, Detector.Result r, int ox, int oy) {
        int[][] pc = r.pieces[st.piece];
        if (pc == null) return;
        int w = 0, h = 0;
        for (int[] q : pc) { w = Math.max(w, q[0] + 1); h = Math.max(h, q[1] + 1); }
        int minX = 8, minY = 8;
        for (int i = 0; i < 64; i++) if (((st.mask >>> i) & 1) != 0) { minX = Math.min(minX, i % 8); minY = Math.min(minY, i / 8); }
        float cell = hint.bs / 8;
        // finger start = middle of the piece in the tray; finger end = where the piece's middle must go, minus the learned lift
        float fx0 = sx(r.cx[st.piece], ox), fy0 = sy(r.cy[st.piece], oy);
        float px = hint.bx + (minX + w / 2f) * cell, py = hint.by + (minY + h / 2f) * cell;
        float fx1 = px - offX * cell, fy1 = py - offY * cell;
        fy1 = Math.max(game.top + 2, Math.min(game.bottom - 2, fy1));
        fx1 = Math.max(game.left + 2, Math.min(game.right - 2, fx1));
        Path path = new Path();
        path.moveTo(fx0, fy0);
        path.lineTo(fx0, fy0 - 2);
        path.lineTo(fx1, fy1);
        try {
            final GestureDescription.Builder gb = new GestureDescription.Builder();
            gb.addStroke(new GestureDescription.StrokeDescription(path, 0, 520));
            moveBoard = r.board; movePiece = pc; moveTx = minX; moveTy = minY;
            busyUntil = SystemClock.uptimeMillis() + 1500;
            ui.post(new Runnable() { public void run() { dispatchGesture(gb.build(), null, null); } });
        } catch (Throwable t) { movePiece = null; }
    }

    /** The board changed after our move: find where the piece really went and fix the aim. */
    void learnFromMove(long now) {
        int[] cnt = new int[1];
        int bestX = -1, bestY = -1; int bestD = 99;
        for (int y = 0; y < 8; y++) for (int x = 0; x < 8; x++) {
            long m = 0; boolean fits = true;
            for (int[] q : movePiece) { int X = x + q[0], Y = y + q[1]; if (X > 7 || Y > 7) { fits = false; break; } m |= 1L << (Y * 8 + X); }
            if (!fits || (moveBoard & m) != 0) continue;
            long nb = moveBoard | m;
            if ((nb & ~Solver.clearLines(nb, cnt)) != now) continue;
            int d = Math.abs(x - moveTx) + Math.abs(y - moveTy);
            if (d < bestD) { bestD = d; bestX = x; bestY = y; }
        }
        if (bestX < 0) { // board is mid-animation or the piece is still moving: wait, give up after a while
            if (SystemClock.uptimeMillis() > busyUntil + 2500) movePiece = null;
            return;
        }
        if (bestX >= 0) {
            // piece landed bestX-moveTx cells off: the piece sits that much further from the finger than we thought
            if (bestX != moveTx || bestY != moveTy) {
                offX += (bestX - moveTx); offY += (bestY - moveTy);
                sp.edit().putFloat("offX", offX).putFloat("offY", offY).apply();
            }
            failCount = 0;
        }
        movePiece = null;
        busyUntil = SystemClock.uptimeMillis() + 350;
    }

    /** The piece went back to the tray: our aim was off the board. Try the next guess. */
    void dropFailed() {
        movePiece = null;
        failCount++;
        offY = TRY_OFF_Y[failCount % TRY_OFF_Y.length];
        offX = 0;
        sp.edit().putFloat("offX", offX).putFloat("offY", offY).apply();
        busyUntil = SystemClock.uptimeMillis() + 300;
        if (failCount >= 8) {
            autoPlay = false; sp.edit().putBoolean("auto", false).apply();
            ui.post(new Runnable() { public void run() { bubble.invalidate(); refreshFlags(); toast("Auto-play couldn't drop pieces. Turned it off."); } });
        }
    }

    void buzz() {
        try { Vibrator v = (Vibrator) getSystemService(VIBRATOR_SERVICE); if (v != null) v.vibrate(new long[]{0, 120, 80, 120}, -1); } catch (Throwable t) { }
    }

    // ---------------- menu ----------------
    void toggleMenu() {
        if (menuOpen) { closeMenu(); return; }
        menu = new LinearLayout(this);
        menu.setOrientation(LinearLayout.VERTICAL);
        menu.setBackgroundColor(0xF0101833);
        int pad = (int) (8 * getResources().getDisplayMetrics().density);
        menu.setPadding(pad, pad, pad, pad);
        addItem(autoPlay ? "Auto-play: ON" : "Auto-play: OFF", new Runnable() { public void run() {
            autoPlay = !autoPlay; sp.edit().putBoolean("auto", autoPlay).apply();
            movePiece = null; failCount = 0; busyUntil = 0;
            bubble.invalidate(); refreshFlags();
            toast(autoPlay ? "Auto-play ON. Spotter plays by itself." : "Auto-play OFF");
        } });
        addItem(hint.showHints ? "Hints: ON" : "Hints: OFF", new Runnable() { public void run() { hint.showHints = !hint.showHints; save("hints", hint.showHints); bubble.invalidate(); hint.invalidate(); } });
        addItem(hint.allMoves ? "Show: all 3 moves" : "Show: one move at a time", new Runnable() { public void run() { hint.allMoves = !hint.allMoves; save("allMoves", hint.allMoves); hint.invalidate(); } });
        int mode = sp.getInt("mode", 0);
        addItem(mode == 0 ? "Style: SAFE (live longer)" : "Style: COMBO (more points)", new Runnable() { public void run() { sp.edit().putInt("mode", sp.getInt("mode", 0) == 0 ? 1 : 0).apply(); solvedSig = ""; } });
        addItem(hint.showBackup ? "Backup spots: ON" : "Backup spots: OFF", new Runnable() { public void run() { hint.showBackup = !hint.showBackup; save("backup", hint.showBackup); solvedSig = ""; hint.invalidate(); } });
        addItem(hint.showSeen ? "What Spotter sees: ON" : "What Spotter sees: OFF", new Runnable() { public void run() { hint.showSeen = !hint.showSeen; save("seen", hint.showSeen); hint.invalidate(); } });
        addItem("Find the board again", new Runnable() { public void run() { wantAutoFind = true; } });
        addItem("Fix the board box by hand", new Runnable() { public void run() { startCalib(); } });
        WindowManager.LayoutParams lp = new WindowManager.LayoutParams(WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT, TYPE_A11Y_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH, PixelFormat.TRANSLUCENT);
        lp.gravity = Gravity.TOP | Gravity.LEFT;
        float d = getResources().getDisplayMetrics().density;
        int sw = getResources().getDisplayMetrics().widthPixels;
        lp.x = Math.max(0, Math.min(sw - (int) (246 * d), bubbleLp.x - (int) (190 * d)));
        lp.y = bubbleLp.y + bubbleLp.height + 8;
        menu.setOnTouchListener(new View.OnTouchListener() {
            public boolean onTouch(View v, MotionEvent e) { if (e.getActionMasked() == MotionEvent.ACTION_OUTSIDE) { closeMenu(); return true; } return false; }
        });
        wm.addView(menu, lp);
        menuOpen = true;
    }

    void addItem(String text, final Runnable r) {
        Button b = new Button(this);
        b.setText(text); b.setAllCaps(false); b.setTextColor(0xFFFFFFFF); b.setTextSize(15); b.setBackgroundColor(0xFF2C3C86);
        float d = getResources().getDisplayMetrics().density;
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams((int) (230 * d), LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.topMargin = (int) (4 * d);
        b.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { closeMenu(); r.run(); } });
        menu.addView(b, lp);
    }

    void closeMenu() {
        if (menuOpen && menu != null) { try { wm.removeView(menu); } catch (Throwable t) { } }
        menuOpen = false;
    }

    void save(String k, boolean v) { sp.edit().putBoolean(k, v).apply(); }

    // ---------------- fixing the box by hand ----------------
    float[] calibBackup;
    void startCalib() {
        if (!calibrated) { // start from a sensible box inside the game window
            hint.bs = game.width() * 0.86f; hint.bx = game.left + (game.width() - hint.bs) / 2; hint.by = game.top + game.height() * 0.28f;
            hint.tx = hint.bx; hint.ty = hint.by + hint.bs * 1.16f; hint.tw = hint.bs; hint.th = hint.bs * 0.38f;
        }
        calibBackup = new float[]{hint.bx, hint.by, hint.bs, hint.tx, hint.ty, hint.tw, hint.th};
        hint.calibrating = true;
        hintLp.flags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS;
        wm.updateViewLayout(hint, hintLp);
        hint.invalidate();
    }

    public void onCalibDone(boolean save) {
        if (save) saveBoxes(true);
        else if (calibBackup != null) {
            hint.bx = calibBackup[0]; hint.by = calibBackup[1]; hint.bs = calibBackup[2]; hint.tx = calibBackup[3]; hint.ty = calibBackup[4]; hint.tw = calibBackup[5]; hint.th = calibBackup[6];
        }
        hint.calibrating = false;
        hintLp.flags = passFlags();
        wm.updateViewLayout(hint, hintLp);
        solvedSig = ""; hint.invalidate();
    }

    public void onAutoFind() { wantAutoFind = true; }

    void toast(final String s) {
        ui.post(new Runnable() { public void run() { Toast.makeText(SpotterService.this, s, Toast.LENGTH_LONG).show(); } });
    }
}
