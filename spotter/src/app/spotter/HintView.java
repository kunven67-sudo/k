package app.spotter;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.DashPathEffect;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.view.MotionEvent;
import android.view.View;

/** Full-screen drawing layer on top of Block Blast. Draws hints, and the board box while adjusting. */
public class HintView extends View {
    public interface Listener { void onCalibDone(boolean save); void onAutoFind(); }

    // board + tray box in SCREEN pixels
    public float bx, by, bs, tx, ty, tw, th;
    public Solver.Plan plan, backup;
    public Detector.Result seen;
    public boolean hideAll = false;
    public boolean allMoves = false;
    public boolean showHints = true, showBackup = false, showSeen = false, calibrating = false, onGame = true;
    public String status = "";
    Listener listener;
    final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    final Paint tp = new Paint(Paint.ANTI_ALIAS_FLAG);
    final float dp;
    long planT = 0;
    final int[] loc = new int[2];

    static final int GREEN = 0xFF36F26B, LIME = 0xFFB7F23A, ORANGE = 0xFFFFA62B, RED = 0xFFFF4B4B, YELLOW = 0xFFFFD84A;
    static final int[] STEP_COL = {0xFF36F26B, 0xFF3AD7FF, 0xFFFF7BE5};

    public HintView(Context c, Listener l) {
        super(c);
        listener = l;
        dp = c.getResources().getDisplayMetrics().density;
        tp.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        tp.setTextAlign(Paint.Align.CENTER);
    }

    public void setPlan(Solver.Plan pl, Solver.Plan bk, Detector.Result r) {
        plan = pl; backup = bk; seen = r; planT = System.currentTimeMillis();
        invalidate();
    }

    int levelColor(int lv) { return lv == 0 ? GREEN : lv == 1 ? LIME : lv == 2 ? ORANGE : RED; }

    @Override
    protected void onDraw(Canvas c) {
        if (hideAll) return;
        getLocationOnScreen(loc);
        c.save();
        c.translate(-loc[0], -loc[1]);
        if (calibrating) drawCalib(c);
        else {
            if (showHints && onGame && plan != null) drawPlan(c);
            if (showSeen && seen != null && onGame) drawSeen(c);
            if (status.length() > 0) banner(c, status, 0xFFFFFFFF, 0xCC101833, by - bs * 0.13f);
        }
        c.restore();
        if (!calibrating && showHints && plan != null && System.currentTimeMillis() - planT < 700) postInvalidateDelayed(16);
    }

    void banner(Canvas c, String text, int fg, int bg, float cy) {
        tp.setTextSize(15 * dp);
        float w = Math.min(getWidth() - 16 * dp, tp.measureText(text) + 28 * dp);
        float cx = bx + bs / 2;
        RectF r = new RectF(cx - w / 2, cy - 17 * dp, cx + w / 2, cy + 17 * dp);
        p.setStyle(Paint.Style.FILL); p.setColor(bg);
        c.drawRoundRect(r, 17 * dp, 17 * dp, p);
        tp.setColor(fg);
        c.drawText(text, cx, cy + 5 * dp, tp);
    }

    void drawPlan(Canvas c) {
        float cell = bs / 8;
        float pop = Math.min(1f, (System.currentTimeMillis() - planT) / 300f);
        float ease = 1 - (1 - pop) * (1 - pop) * (1 - pop);
        // big label above the board
        int lc = levelColor(plan.level);
        String head = plan.label + (plan.reason.length() > 0 ? "  -  " + plan.reason : "");
        if (!allMoves && plan.steps.length > 1) head = head + "  (move 1 of " + plan.steps.length + ")";
        if (plan.pieces > 0) {
            tp.setTextSize(15 * dp);
            float w = Math.min(getWidth() - 12 * dp, tp.measureText(head) + 30 * dp);
            float cx = bx + bs / 2, cy = by - bs * 0.09f - 14 * dp * (1 - ease);
            RectF r = new RectF(cx - w / 2, cy - 18 * dp, cx + w / 2, cy + 18 * dp);
            p.setStyle(Paint.Style.FILL); p.setColor(0xE6101833);
            c.drawRoundRect(r, 18 * dp, 18 * dp, p);
            p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(3 * dp); p.setColor(lc);
            c.drawRoundRect(r, 18 * dp, 18 * dp, p);
            tp.setColor(lc);
            String t = head;
            while (tp.measureText(t) > w - 20 * dp && t.length() > 4) t = t.substring(0, t.length() - 2);
            if (!t.equals(head)) t = t + "..";
            c.drawText(t, cx, cy + 5 * dp, tp);
        }
        // backup plan first (under), dashed yellow
        if (showBackup && backup != null && backup.steps.length > 0) {
            p.setPathEffect(new DashPathEffect(new float[]{8 * dp, 6 * dp}, 0));
            for (int k = 0; k < (allMoves ? backup.steps.length : 1); k++) outlineMask(c, backup.steps[k].mask, YELLOW, cell, 0.5f, 0.06f);
            p.setPathEffect(null);
        }
        // best plan, numbered
        int shown = allMoves ? plan.steps.length : Math.min(1, plan.steps.length);
        for (int k = 0; k < shown; k++) {
            Solver.Step s = plan.steps[k];
            int col = STEP_COL[k % 3];
            float show = clamp01((ease * 3) - k);
            if (show <= 0) continue;
            outlineMask(c, s.mask, col, cell, show, 0.07f);
            // number at the corner of its first cell
            int first = Long.numberOfTrailingZeros(s.mask);
            float x = bx + (first % 8) * cell, y = by + (first / 8) * cell;
            if (allMoves) badge(c, x + cell * 0.15f, y + cell * 0.15f, cell * 0.125f, String.valueOf(k + 1), col); // stays out of the middle of the cell that Spotter reads
            // rows / columns this step clears: arrows on the board edge
            if (s.lines > 0) {
                for (int i = 0; i < 16; i++) {
                    long L = Solver.LINES[i];
                    if ((s.cleared & L) != L) continue;
                    p.setStyle(Paint.Style.FILL); p.setColor(col);
                    if (i < 8) { float yy = by + (i + 0.5f) * cell; tri(c, bx - 4 * dp, yy, 9 * dp, true); tri(c, bx + bs + 4 * dp, yy, 9 * dp, false); }
                    else { float xx = bx + (i - 8 + 0.5f) * cell; triV(c, xx, by - 4 * dp, 9 * dp); }
                }
            }
        }
        // tray badges: which piece goes 1st/2nd/3rd, X for pieces that don't fit
        float sw = tw / 3;
        boolean[] used = new boolean[3];
        for (int k = 0; k < plan.steps.length; k++) used[plan.steps[k].piece] = true;
        for (int k = 0; k < shown; k++) {
            int sl = plan.steps[k].piece;
            float cx = tx + (sl + 0.5f) * sw;
            if (allMoves) badge(c, cx, ty - 17 * dp, 12 * dp, String.valueOf(k + 1), STEP_COL[k % 3]);
            else arrowDown(c, cx, ty - 8 * dp, 13 * dp, STEP_COL[0]);
        }
        if (seen != null) for (int sl = 0; sl < 3; sl++) {
            if (used[sl] || seen.pieces[sl] == null) continue;
            float cx = tx + (sl + 0.5f) * sw;
            badge(c, cx, ty - 17 * dp, 12 * dp, "X", RED);
        }
    }

    static float clamp01(float v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

    void outlineMask(Canvas c, long mask, int col, float cell, float alpha, float inset) {
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(Math.max(3 * dp, cell * 0.085f));
        p.setColor(col);
        p.setAlpha((int) (255 * alpha));
        for (int i = 0; i < 64; i++) {
            if (((mask >>> i) & 1) == 0) continue;
            float x = bx + (i % 8) * cell, y = by + (i / 8) * cell;
            RectF r = new RectF(x + cell * inset, y + cell * inset, x + cell * (1 - inset), y + cell * (1 - inset));
            c.drawRoundRect(r, cell * 0.14f, cell * 0.14f, p);
        }
        p.setAlpha(255);
    }

    void badge(Canvas c, float x, float y, float r, String t, int col) {
        p.setStyle(Paint.Style.FILL); p.setColor(0xFF0D1430);
        c.drawCircle(x, y, r * 1.18f, p);
        p.setColor(col);
        c.drawCircle(x, y, r, p);
        tp.setColor(0xFF0D1430);
        tp.setTextSize(r * 1.25f);
        c.drawText(t, x, y + r * 0.44f, tp);
    }

    void arrowDown(Canvas c, float x, float y, float s, int col) {
        android.graphics.Path path = new android.graphics.Path();
        path.moveTo(x, y); path.lineTo(x - s, y - s * 1.1f); path.lineTo(x - s * 0.4f, y - s * 1.1f); path.lineTo(x - s * 0.4f, y - s * 2f);
        path.lineTo(x + s * 0.4f, y - s * 2f); path.lineTo(x + s * 0.4f, y - s * 1.1f); path.lineTo(x + s, y - s * 1.1f); path.close();
        p.setStyle(Paint.Style.FILL); p.setColor(0xFF0D1430); c.drawPath(path, p);
        android.graphics.Matrix mx = new android.graphics.Matrix(); mx.setScale(0.78f, 0.78f, x, y - s);
        path.transform(mx); p.setColor(col); c.drawPath(path, p);
    }

    void tri(Canvas c, float x, float y, float s, boolean left) {
        android.graphics.Path path = new android.graphics.Path();
        if (left) { path.moveTo(x, y); path.lineTo(x - s, y - s * 0.7f); path.lineTo(x - s, y + s * 0.7f); }
        else { path.moveTo(x, y); path.lineTo(x + s, y - s * 0.7f); path.lineTo(x + s, y + s * 0.7f); }
        path.close(); c.drawPath(path, p);
    }

    void triV(Canvas c, float x, float y, float s) {
        android.graphics.Path path = new android.graphics.Path();
        path.moveTo(x, y); path.lineTo(x - s * 0.7f, y - s); path.lineTo(x + s * 0.7f, y - s); path.close();
        c.drawPath(path, p);
    }

    void drawSeen(Canvas c) {
        float s = 8 * dp, x0 = 10 * dp, y0 = Math.max(30 * dp, by - bs * 0.09f - 18 * dp - 8 * s - 14 * dp); // always above the board + banner
        p.setStyle(Paint.Style.FILL); p.setColor(0xDD0D1430);
        c.drawRoundRect(new RectF(x0 - 6 * dp, y0 - 20 * dp, x0 + 8 * s + 6 * dp + 3 * 5.5f * s, y0 + 8 * s + 6 * dp), 8 * dp, 8 * dp, p);
        tp.setTextSize(10 * dp); tp.setColor(Color.WHITE);
        tp.setTextAlign(Paint.Align.LEFT);
        c.drawText("What Spotter sees", x0, y0 - 6 * dp, tp);
        tp.setTextAlign(Paint.Align.CENTER);
        for (int i = 0; i < 64; i++) {
            boolean f = ((seen.board >>> i) & 1) != 0;
            p.setColor(f ? 0xFF4FA3FF : 0xFF26305A);
            c.drawRect(x0 + (i % 8) * s + 1, y0 + (i / 8) * s + 1, x0 + (i % 8 + 1) * s - 1, y0 + (i / 8 + 1) * s - 1, p);
        }
        for (int k = 0; k < 3; k++) {
            int[][] pc = seen.pieces[k];
            float px = x0 + 8 * s + 8 * dp + k * 5.5f * s * 0.6f, ss = s * 0.55f;
            if (pc == null) continue;
            p.setColor(0xFFFFD84A);
            for (int[] q : pc) c.drawRect(px + q[0] * ss + 1, y0 + q[1] * ss + 1, px + (q[0] + 1) * ss - 1, y0 + (q[1] + 1) * ss - 1, p);
        }
    }

    // ---------------- adjusting the boxes by hand ----------------
    int dragWhat = 0; float lx, ly;
    RectF btnAuto = new RectF(), btnSave = new RectF(), btnCancel = new RectF();

    void drawCalib(Canvas c) {
        c.drawColor(0x66000000);
        float cell = bs / 8;
        p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(3 * dp); p.setColor(GREEN);
        c.drawRect(bx, by, bx + bs, by + bs, p);
        p.setStrokeWidth(1 * dp);
        for (int i = 1; i < 8; i++) { c.drawLine(bx + i * cell, by, bx + i * cell, by + bs, p); c.drawLine(bx, by + i * cell, bx + bs, by + i * cell, p); }
        p.setStyle(Paint.Style.FILL);
        c.drawCircle(bx + bs, by + bs, 16 * dp, p);
        p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(3 * dp); p.setColor(0xFF3AD7FF);
        c.drawRect(tx, ty, tx + tw, ty + th, p);
        p.setStrokeWidth(1 * dp);
        c.drawLine(tx + tw / 3, ty, tx + tw / 3, ty + th, p); c.drawLine(tx + tw * 2 / 3, ty, tx + tw * 2 / 3, ty + th, p);
        p.setStyle(Paint.Style.FILL);
        c.drawCircle(tx + tw, ty + th, 16 * dp, p);
        tp.setColor(Color.WHITE); tp.setTextSize(15 * dp);
        float top = Math.max(60 * dp, by - 70 * dp);
        c.drawText("Drag the GREEN grid onto the 8x8 board", getWidth() / 2f, top, tp);
        c.drawText("Drag the BLUE box over the 3 pieces", getWidth() / 2f, top + 22 * dp, tp);
        tp.setTextSize(12 * dp);
        c.drawText("Drag inside to move. Drag the round corner to resize.", getWidth() / 2f, top + 42 * dp, tp);
        float bw = getWidth() / 3.4f, bh = 48 * dp, yb = getHeight() - 90 * dp;
        btnCancel.set(getWidth() / 2f - bw * 1.55f, yb, getWidth() / 2f - bw * 0.55f, yb + bh);
        btnAuto.set(getWidth() / 2f - bw * 0.5f, yb, getWidth() / 2f + bw * 0.5f, yb + bh);
        btnSave.set(getWidth() / 2f + bw * 0.55f, yb, getWidth() / 2f + bw * 1.55f, yb + bh);
        button(c, btnCancel, "Cancel", 0xFF55638F);
        button(c, btnAuto, "Auto-find", 0xFF2B78E4);
        button(c, btnSave, "Save", 0xFF3BA62A);
    }

    void button(Canvas c, RectF r, String t, int col) {
        RectF rr = new RectF(r); rr.offset(loc[0], loc[1]);
        p.setStyle(Paint.Style.FILL); p.setColor(col);
        c.drawRoundRect(rr, 14 * dp, 14 * dp, p);
        tp.setColor(Color.WHITE); tp.setTextSize(17 * dp);
        c.drawText(t, rr.centerX(), rr.centerY() + 6 * dp, tp);
    }

    @Override
    public boolean onTouchEvent(MotionEvent e) {
        if (!calibrating) return false;
        float x = e.getRawX(), y = e.getRawY();
        float vx = e.getX(), vy = e.getY();
        switch (e.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
                if (btnSave.contains(vx, vy)) { listener.onCalibDone(true); return true; }
                if (btnCancel.contains(vx, vy)) { listener.onCalibDone(false); return true; }
                if (btnAuto.contains(vx, vy)) { listener.onAutoFind(); return true; }
                float hr = 34 * dp;
                if (Math.hypot(x - (bx + bs), y - (by + bs)) < hr) dragWhat = 2;
                else if (Math.hypot(x - (tx + tw), y - (ty + th)) < hr) dragWhat = 4;
                else if (x >= bx && x <= bx + bs && y >= by && y <= by + bs) dragWhat = 1;
                else if (x >= tx && x <= tx + tw && y >= ty && y <= ty + th) dragWhat = 3;
                else dragWhat = 0;
                lx = x; ly = y;
                return true;
            case MotionEvent.ACTION_MOVE:
                float dx = x - lx, dy = y - ly; lx = x; ly = y;
                if (dragWhat == 1) { bx += dx; by += dy; }
                else if (dragWhat == 2) { bs = Math.max(100 * dp, bs + (dx + dy) / 2); }
                else if (dragWhat == 3) { tx += dx; ty += dy; }
                else if (dragWhat == 4) { tw = Math.max(90 * dp, tw + dx); th = Math.max(40 * dp, th + dy); }
                invalidate();
                return true;
            default:
                dragWhat = 0;
                return true;
        }
    }
}
