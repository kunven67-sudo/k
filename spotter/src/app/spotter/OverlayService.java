package app.spotter;

import android.app.Activity;
import android.app.Notification;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.media.Image;
import android.media.ImageReader;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.Looper;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.Toast;

import java.nio.ByteBuffer;

public class OverlayService extends Service implements HintView.Listener {
    public static OverlayService running;
    static final float SCALE = 0.5f;

    WindowManager wm;
    HintView hint;
    WindowManager.LayoutParams hintLp, bubbleLp, menuLp;
    View bubble;
    LinearLayout menu;
    MediaProjection proj;
    VirtualDisplay vd;
    ImageReader reader;
    HandlerThread thread;
    Handler work, ui;
    SharedPreferences sp;
    int realW, realH, capW, capH;
    boolean calibrated, autoTried, menuOpen;
    String lastSig = "", solvedSig = "";
    int stable = 0;
    long solvedBoard = -1; int solvedPieces = 0; int[][][] solvedSet;
    int badFrames = 0;
    boolean healFind = false;
    double[] lastHeal;
    volatile boolean wantAutoFind = false;
    int hideFrames = 0;

    @Override public IBinder onBind(Intent i) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && "STOP".equals(intent.getAction())) { stopSelf(); return START_NOT_STICKY; }
        if (proj != null) return START_NOT_STICKY;
        running = this;
        sp = getSharedPreferences("spotter", MODE_PRIVATE);
        ui = new Handler(Looper.getMainLooper());
        startForeground(1, buildNote());
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        DisplayMetrics dm = new DisplayMetrics();
        wm.getDefaultDisplay().getRealMetrics(dm);
        realW = dm.widthPixels; realH = dm.heightPixels;
        capW = Math.round(realW * SCALE); capH = Math.round(realH * SCALE);
        setupWindows();
        int code = intent == null ? 0 : intent.getIntExtra("code", 0);
        Intent data = intent == null ? null : (Intent) intent.getParcelableExtra("data");
        if (data == null || code != Activity.RESULT_OK) { toast("Screen permission missing. Open Spotter and press Start."); stopSelf(); return START_NOT_STICKY; }
        try {
            MediaProjectionManager mpm = (MediaProjectionManager) getSystemService(MEDIA_PROJECTION_SERVICE);
            proj = mpm.getMediaProjection(code, data);
            thread = new HandlerThread("spotter-eyes");
            thread.start();
            work = new Handler(thread.getLooper());
            proj.registerCallback(new MediaProjection.Callback() {
                @Override public void onStop() { ui.post(new Runnable() { public void run() { stopSelf(); } }); }
            }, ui);
            reader = ImageReader.newInstance(capW, capH, PixelFormat.RGBA_8888, 2);
            vd = proj.createVirtualDisplay("spotter", capW, capH, Math.max(120, (int) (dm.densityDpi * SCALE)),
                    DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, reader.getSurface(), null, work);
            work.postDelayed(tick, 600);
        } catch (Throwable t) {
            toast("Spotter couldn't start watching the screen: " + t.getMessage());
            stopSelf();
        }
        return START_NOT_STICKY;
    }

    Notification buildNote() {
        Intent stop = new Intent(this, OverlayService.class).setAction("STOP");
        PendingIntent pStop = PendingIntent.getService(this, 2, stop, PendingIntent.FLAG_UPDATE_CURRENT | 0x04000000);
        Intent open = new Intent(this, MainActivity.class);
        PendingIntent pOpen = PendingIntent.getActivity(this, 3, open, PendingIntent.FLAG_UPDATE_CURRENT | 0x04000000);
        Notification.Builder b = new Notification.Builder(this)
                .setSmallIcon(R.drawable.ic_stat)
                .setContentTitle("Spotter is on")
                .setContentText("Showing the best spots in Block Blast")
                .setOngoing(true)
                .setContentIntent(pOpen)
                .addAction(0, "Stop", pStop);
        return b.build();
    }

    int overlayType() { return Build.VERSION.SDK_INT >= 26 ? 2038 : WindowManager.LayoutParams.TYPE_PHONE; }

    void setupWindows() {
        hint = new HintView(this, this);
        hint.showHints = sp.getBoolean("hints", true);
        hint.showBackup = sp.getBoolean("backup", false);
        hint.allMoves = sp.getBoolean("allMoves", false);
        hint.showSeen = sp.getBoolean("seen", false);
        if (sp.getInt("boxVer", 0) < 4) { // 1.0.0 saved a wrong board box: forget it and look again
            sp.edit().remove("bx").remove("by").remove("bs").remove("tx").remove("ty").remove("tw").remove("th").remove("emptyCol").remove("unit").putInt("boxVer", 4).apply();
        }
        calibrated = sp.contains("bs");
        float w = realW, h = realH;
        hint.bs = sp.getFloat("bs", w * 0.84f);
        hint.bx = sp.getFloat("bx", (w - hint.bs) / 2);
        hint.by = sp.getFloat("by", h * 0.3f);
        hint.tx = sp.getFloat("tx", hint.bx);
        hint.ty = sp.getFloat("ty", hint.by + hint.bs * 1.08f);
        hint.tw = sp.getFloat("tw", hint.bs);
        hint.th = sp.getFloat("th", hint.bs * 0.36f);
        hintLp = new WindowManager.LayoutParams(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT,
                overlayType(), passFlags(), PixelFormat.TRANSLUCENT);
        hintLp.gravity = Gravity.TOP | Gravity.LEFT;
        hintLp.alpha = 0.8f; // touches pass through windows at 80% or less (Android 12+ rule)
        wm.addView(hint, hintLp);

        bubble = new View(this) {
            final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
            @Override protected void onDraw(Canvas c) {
                float r = getWidth() / 2f;
                p.setStyle(Paint.Style.FILL); p.setColor(0xFF101833); c.drawCircle(r, r, r, p);
                p.setColor(hint.showHints ? 0xFF36F26B : 0xFF6B7499); c.drawCircle(r, r, r * 0.86f, p);
                p.setColor(0xFF101833); c.drawCircle(r, r, r * 0.62f, p);
                p.setColor(hint.showHints ? 0xFF36F26B : 0xFF6B7499);
                p.setStrokeWidth(r * 0.14f);
                c.drawLine(r, r * 0.3f, r, r * 0.75f, p); c.drawLine(r, r * 1.25f, r, r * 1.7f, p);
                c.drawLine(r * 0.3f, r, r * 0.75f, r, p); c.drawLine(r * 1.25f, r, r * 1.7f, r, p);
                c.drawCircle(r, r, r * 0.12f, p);
            }
        };
        int bsz = (int) (52 * getResources().getDisplayMetrics().density);
        bubbleLp = new WindowManager.LayoutParams(bsz, bsz, overlayType(),
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS, PixelFormat.TRANSLUCENT);
        bubbleLp.gravity = Gravity.TOP | Gravity.LEFT;
        bubbleLp.x = sp.getInt("bubX", realW - bsz - 10);
        bubbleLp.y = sp.getInt("bubY", (int) (realH * 0.12f));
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
        wm.addView(bubble, bubbleLp);
        if (!calibrated) hint.status = "Looking for the board... open Block Blast";
    }

    int passFlags() {
        return WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE
                | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS;
    }

    // ---------------- bubble menu ----------------
    void toggleMenu() {
        if (menuOpen) { closeMenu(); return; }
        menu = new LinearLayout(this);
        menu.setOrientation(LinearLayout.VERTICAL);
        menu.setBackgroundColor(0xF0101833);
        int pad = (int) (8 * getResources().getDisplayMetrics().density);
        menu.setPadding(pad, pad, pad, pad);
        addItem(hint.showHints ? "Hints: ON" : "Hints: OFF", new Runnable() { public void run() { hint.showHints = !hint.showHints; save("hints", hint.showHints); bubble.invalidate(); hint.invalidate(); } });
        int mode = sp.getInt("mode", 0);
        addItem(mode == 0 ? "Style: SAFE (live longer)" : "Style: COMBO (more points)", new Runnable() { public void run() { sp.edit().putInt("mode", sp.getInt("mode", 0) == 0 ? 1 : 0).apply(); solvedSig = ""; } });
        addItem(hint.allMoves ? "Show: all 3 moves" : "Show: one move at a time", new Runnable() { public void run() { hint.allMoves = !hint.allMoves; save("allMoves", hint.allMoves); hint.invalidate(); } });
        addItem(hint.showBackup ? "Backup spots: ON" : "Backup spots: OFF", new Runnable() { public void run() { hint.showBackup = !hint.showBackup; save("backup", hint.showBackup); hint.invalidate(); } });
        addItem(hint.showSeen ? "What Spotter sees: ON" : "What Spotter sees: OFF", new Runnable() { public void run() { hint.showSeen = !hint.showSeen; save("seen", hint.showSeen); hint.invalidate(); } });
        addItem("Find the board again", new Runnable() { public void run() { wantAutoFind = true; hint.status = "Looking for the board..."; hint.invalidate(); } });
        addItem("Fix the board box by hand", new Runnable() { public void run() { startCalib(); } });
        addItem("Stop Spotter", new Runnable() { public void run() { stopSelf(); } });
        menuLp = new WindowManager.LayoutParams(WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT, overlayType(),
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH, PixelFormat.TRANSLUCENT);
        menuLp.gravity = Gravity.TOP | Gravity.LEFT;
        menuLp.x = Math.max(0, Math.min(realW - (int) (240 * getResources().getDisplayMetrics().density), bubbleLp.x - (int) (190 * getResources().getDisplayMetrics().density)));
        menuLp.y = bubbleLp.y + bubbleLp.height + 8;
        menu.setOnTouchListener(new View.OnTouchListener() {
            public boolean onTouch(View v, MotionEvent e) { if (e.getActionMasked() == MotionEvent.ACTION_OUTSIDE) { closeMenu(); return true; } return false; }
        });
        wm.addView(menu, menuLp);
        menuOpen = true;
    }

    void addItem(String text, final Runnable r) {
        Button b = new Button(this);
        b.setText(text);
        b.setAllCaps(false);
        b.setTextColor(0xFFFFFFFF);
        b.setTextSize(15);
        b.setBackgroundColor(0xFF2C3C86);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams((int) (230 * getResources().getDisplayMetrics().density), LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.topMargin = (int) (4 * getResources().getDisplayMetrics().density);
        b.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { closeMenu(); r.run(); } });
        menu.addView(b, lp);
    }

    void closeMenu() {
        if (menuOpen && menu != null) { try { wm.removeView(menu); } catch (Throwable t) { } }
        menuOpen = false;
    }

    void save(String k, boolean v) { sp.edit().putBoolean(k, v).apply(); }

    // ---------------- calibration ----------------
    float[] calibBackup;
    void startCalib() {
        calibBackup = new float[]{hint.bx, hint.by, hint.bs, hint.tx, hint.ty, hint.tw, hint.th};
        hint.calibrating = true;
        hintLp.flags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS;
        hintLp.alpha = 1f;
        wm.updateViewLayout(hint, hintLp);
        hint.invalidate();
    }

    public void onCalibDone(boolean save) {
        if (save) saveBoxes(); else if (calibBackup != null) {
            hint.bx = calibBackup[0]; hint.by = calibBackup[1]; hint.bs = calibBackup[2]; hint.tx = calibBackup[3]; hint.ty = calibBackup[4]; hint.tw = calibBackup[5]; hint.th = calibBackup[6];
        }
        hint.calibrating = false;
        hintLp.flags = passFlags();
        hintLp.alpha = 0.8f;
        wm.updateViewLayout(hint, hintLp);
        solvedSig = ""; hint.invalidate();
    }

    public void onAutoFind() { wantAutoFind = true; }

    void saveBoxes() {
        calibrated = true;
        sp.edit().putFloat("bx", hint.bx).putFloat("by", hint.by).putFloat("bs", hint.bs)
                .putFloat("tx", hint.tx).putFloat("ty", hint.ty).putFloat("tw", hint.tw).putFloat("th", hint.th).remove("emptyCol").apply();
        toast("Found the board");
    }

    // ---------------- watching the screen ----------------
    final Runnable tick = new Runnable() {
        public void run() {
            try { look(); } catch (Throwable t) { /* keep going */ }
            if (work != null) work.postDelayed(this, 260);
        }
    };

    void look() {
        Image img = reader.acquireLatestImage();
        if (img == null) return;
        try {
            Image.Plane pl = img.getPlanes()[0];
            final ByteBuffer buf = pl.getBuffer();
            final int rs = pl.getRowStride(), ps = pl.getPixelStride();
            final int W = img.getWidth(), H = img.getHeight();
            Detector.Px px = new Detector.Px() {
                public int get(int x, int y) {
                    int i = y * rs + x * ps;
                    return (buf.get(i) & 255) << 16 | (buf.get(i + 1) & 255) << 8 | (buf.get(i + 2) & 255);
                }
            };
            float k = W / (float) realW;
            if (healFind) {
                // lost the board for a while: quietly look for it again (nothing is drawn on the board right now)
                healFind = false;
                final double[] f = Detector.autoFind(px, W, H);
                // only move the box if 2 looks in a row (a few seconds apart) found the SAME board
                boolean agree = f != null && lastHeal != null && Math.abs(f[0] - lastHeal[0]) < W * 0.02 && Math.abs(f[1] - lastHeal[1]) < W * 0.02 && Math.abs(f[2] - lastHeal[2]) < W * 0.02;
                lastHeal = f;
                if (agree) ui.post(new Runnable() { public void run() {
                    hint.bx = (float) (f[0] / SCALE); hint.by = (float) (f[1] / SCALE); hint.bs = (float) (f[2] / SCALE);
                    hint.tx = (float) (f[3] / SCALE); hint.ty = (float) (f[4] / SCALE); hint.tw = (float) (f[5] / SCALE); hint.th = (float) (f[6] / SCALE);
                    if (!hint.calibrating) saveBoxes();
                    solvedSig = ""; hint.invalidate();
                } });
                return;
            }
            if ((!calibrated && !autoTried) || wantAutoFind) {
                // hide Spotter's own drawings first so they don't get in the way
                if (hideFrames == 0) {
                    hideFrames = 1;
                    ui.post(new Runnable() { public void run() { hint.hideAll = true; hint.invalidate(); bubble.setVisibility(View.INVISIBLE); } });
                    return;
                }
                if (hideFrames++ < 3) return;
                hideFrames = 0;
                ui.post(new Runnable() { public void run() { hint.hideAll = false; hint.invalidate(); bubble.setVisibility(View.VISIBLE); } });
                final boolean manualAsk = wantAutoFind;
                wantAutoFind = false; autoTried = true;
                final double[] f = Detector.autoFind(px, W, H);
                ui.post(new Runnable() { public void run() {
                    if (f != null) {
                        hint.bx = (float) (f[0] / SCALE); hint.by = (float) (f[1] / SCALE); hint.bs = (float) (f[2] / SCALE);
                        hint.tx = (float) (f[3] / SCALE); hint.ty = (float) (f[4] / SCALE); hint.tw = (float) (f[5] / SCALE); hint.th = (float) (f[6] / SCALE);
                        if (!hint.calibrating) saveBoxes();
                        hint.status = ""; solvedSig = "";
                    } else if (manualAsk) {
                        hint.status = "";
                        toast("Couldn't find the board. Open Block Blast first, or tap the green button > Fix the board box by hand.");
                    } else if (!calibrated) {
                        hint.status = "Looking for the board... open Block Blast";
                        if (work != null) work.postDelayed(new Runnable() { public void run() { autoTried = false; } }, 1200);
                    }
                    hint.invalidate();
                } });
                return;
            }
            if (hint.calibrating) return;
            float unitGuess = sp.getFloat("unit", 0) * k;
            final Detector.Result r = Detector.read(px, W, H, hint.bx * k, hint.by * k, hint.bs * k, hint.tx * k, hint.ty * k, hint.tw * k, hint.th * k, unitGuess);
            if (r.unit > 0) {
                float u = (float) (r.unit / k);
                float old = sp.getFloat("unit", 0);
                sp.edit().putFloat("unit", old == 0 ? u : old * 0.85f + u * 0.15f).apply();
            }
            // is Block Blast on screen? the empty board cells must look like the saved board color
            lastPx = px; lastW = W; lastH = H; lastK = k;
            boolean onGame = looksLikeBoard(r);
            if (!onGame) {
                if (++badFrames == 3) ui.post(new Runnable() { public void run() { hint.onGame = false; hint.invalidate(); } });
                if (badFrames >= 12 && badFrames % 12 == 0) healFind = true;
                return;
            }
            if (badFrames >= 3) ui.post(new Runnable() { public void run() { hint.onGame = true; hint.invalidate(); } });
            badFrames = 0;
            if (r.sig.equals(lastSig)) stable++; else { stable = 0; lastSig = r.sig; }
            if (stable < 2 || r.sig.equals(solvedSig)) return;
            // board changed: only trust it fast if it's the old board + one of the old pieces dropped in (+ lines cleared).
            // anything else (a piece being dragged over the board, a clear animation) has to hold still ~2 seconds first
            if (solvedSet != null && r.board != solvedBoard && !explainedBy(solvedBoard, solvedSet, r.board) && stable < 8) return;
            int np = 0; for (int[][] q : r.pieces) if (q != null) np++;
            // a piece being dragged: same board, fewer pieces -> keep the old hints
            if (r.board == solvedBoard && np < solvedPieces && np > 0) return;
            int mode = sp.getInt("mode", 0);
            final Solver.Plan plan = Solver.solve(r.board, r.pieces, mode);
            Solver.Plan bk = null;
            if (plan.steps.length > 0) {
                bk = Solver.solve(r.board, r.pieces, mode, plan.steps[0].piece, plan.steps[0].mask);
                if (bk.placed < plan.placed) bk = null;
            }
            final Solver.Plan backup = bk;
            solvedSig = r.sig; solvedBoard = r.board; solvedPieces = np; solvedSet = r.pieces;
            ui.post(new Runnable() { public void run() { hint.onGame = true; hint.setPlan(plan, backup, r); } });
        } finally {
            img.close();
        }
    }

    Detector.Px lastPx; int lastW, lastH; float lastK;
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

    boolean looksLikeBoard(Detector.Result r) {
        int empties = 64 - Long.bitCount(r.board);
        if (empties < 4) return badFrames < 3; // nearly full board: trust it if it was fine just now
        return Detector.validBoard(lastPx, lastW, lastH, hint.bx * lastK, hint.by * lastK, hint.bs * lastK);
    }

    void toast(final String s) {
        ui.post(new Runnable() { public void run() { Toast.makeText(OverlayService.this, s, Toast.LENGTH_LONG).show(); } });
    }

    @Override
    public void onDestroy() {
        running = null;
        if (work != null) { work.removeCallbacksAndMessages(null); }
        try { if (vd != null) vd.release(); } catch (Throwable t) { }
        try { if (reader != null) reader.close(); } catch (Throwable t) { }
        try { if (proj != null) proj.stop(); } catch (Throwable t) { }
        if (thread != null) thread.quitSafely();
        work = null;
        closeMenu();
        try { if (hint != null) wm.removeView(hint); } catch (Throwable t) { }
        try { if (bubble != null) wm.removeView(bubble); } catch (Throwable t) { }
        stopForeground(true);
        super.onDestroy();
    }
}
