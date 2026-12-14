package app.fnf2;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.media.AudioAttributes;
import android.media.SoundPool;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;

import java.util.Random;

// The opening show, drawn over the game while it loads: stars warp in, space, the planet, the brain drops,
// fire rises, BF + Pico slide in dancing, the trash can lands, Claude pops out of it, the FNF 2 title slams down.
// It stays until the game page has loaded (at least the whole show), then fades away. Tap skips once loaded.
// Layout is a 900-tall stage; the width is whatever the phone gives (always at least 1600 wide in landscape).
public class Intro extends View {
    static final float SHOW = 4.4f, FADE = 0.55f, MAX = 14f;
    Bitmap space, planet, brain, can, claude, title, tiny;
    Bitmap[] fire = new Bitmap[8], bf = new Bitmap[14], pico = new Bitmap[14];
    volatile boolean ready;
    boolean pageDone, closing, gone;
    long t0, closeAt;
    final Paint p = new Paint(Paint.FILTER_BITMAP_FLAG | Paint.ANTI_ALIAS_FLAG);
    final Paint line = new Paint(Paint.ANTI_ALIAS_FLAG);
    final RectF r = new RectF();
    final float[] sx = new float[180], sy = new float[180], sz = new float[180];
    SoundPool sp; int sWhoosh, sBoom, sPop; boolean[] played = new boolean[4];
    final Handler h = new Handler(Looper.getMainLooper());

    public Intro(final Context c) {
        super(c);
        setBackgroundColor(Color.BLACK);
        Random rnd = new Random(7);
        for (int i = 0; i < sx.length; i++) { double a = rnd.nextDouble() * Math.PI * 2; sx[i] = (float) Math.cos(a); sy[i] = (float) Math.sin(a); sz[i] = 0.05f + rnd.nextFloat(); }
        try {
            sp = new SoundPool.Builder().setMaxStreams(4).setAudioAttributes(new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_GAME).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()).build();
            sWhoosh = sp.load(c, R.raw.whoosh, 1); sBoom = sp.load(c, R.raw.boom, 1); sPop = sp.load(c, R.raw.pop, 1);
        } catch (Exception e) { sp = null; }
        new Thread(new Runnable() { public void run() {
            try {
                space = load(c, R.drawable.intro_space); planet = load(c, R.drawable.intro_planet); brain = load(c, R.drawable.intro_brain);
                can = load(c, R.drawable.intro_can); claude = load(c, R.drawable.intro_claude); title = load(c, R.drawable.intro_title); tiny = load(c, R.drawable.intro_tiny);
                for (int i = 0; i < 8; i++) fire[i] = load(c, c.getResources().getIdentifier("intro_fire_" + i, "drawable", c.getPackageName()));
                for (int i = 0; i < 14; i++) {
                    bf[i] = load(c, c.getResources().getIdentifier("intro_bf_" + i, "drawable", c.getPackageName()));
                    pico[i] = load(c, c.getResources().getIdentifier("intro_pico_" + i, "drawable", c.getPackageName()));
                }
            } catch (Throwable e) { /* out of memory or a missing picture: skip the show, go straight to the game */ h.post(new Runnable() { public void run() { finish(); } }); return; }
            h.post(new Runnable() { public void run() { ready = true; t0 = SystemClock.uptimeMillis(); invalidate(); } });
        } }).start();
        // never block the game: the show ends by itself after MAX seconds even if the page never says it loaded
        h.postDelayed(new Runnable() { public void run() { pageDone = true; } }, (long) (MAX * 1000));
    }

    static Bitmap load(Context c, int id) {
        BitmapFactory.Options o = new BitmapFactory.Options(); o.inScaled = false;
        Bitmap b = BitmapFactory.decodeResource(c.getResources(), id, o);
        if (b == null) throw new RuntimeException("no picture " + id);
        return b;
    }

    public void pageLoaded() { pageDone = true; }

    void sound(int i, int id, float vol) { if (!played[i]) { played[i] = true; if (sp != null && id != 0) sp.play(id, vol, vol, 1, 0, 1f); } }

    static float clamp(float x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
    static float out3(float x) { x = clamp(x); return 1 - (1 - x) * (1 - x) * (1 - x); }
    static float back(float x) { x = clamp(x); float s = 1.9f; x -= 1; return x * x * ((s + 1) * x + s) + 1; }
    static float bounce(float x) {
        x = clamp(x);
        if (x < 1 / 2.75f) return 7.5625f * x * x;
        if (x < 2 / 2.75f) { x -= 1.5f / 2.75f; return 7.5625f * x * x + .75f; }
        if (x < 2.5 / 2.75f) { x -= 2.25f / 2.75f; return 7.5625f * x * x + .9375f; }
        x -= 2.625f / 2.75f; return 7.5625f * x * x + .984375f;
    }

    void img(Canvas c, Bitmap b, float cx, float cy, float w, float hgt, int alpha) {
        if (b == null || alpha <= 0) return;
        p.setAlpha(Math.min(255, alpha));
        r.set(cx - w / 2, cy - hgt / 2, cx + w / 2, cy + hgt / 2);
        c.drawBitmap(b, null, r, p);
    }

    @Override public boolean onTouchEvent(MotionEvent e) {
        if (e.getAction() == MotionEvent.ACTION_DOWN && pageDone && ready && !closing) { closing = true; closeAt = SystemClock.uptimeMillis(); invalidate(); }
        return true; // the game underneath gets nothing until the show is gone
    }

    void finish() {
        if (gone) return;
        gone = true;
        ViewGroup g = (ViewGroup) getParent();
        if (g != null) g.removeView(this);
        if (sp != null) { final SoundPool s = sp; sp = null; h.postDelayed(new Runnable() { public void run() { s.release(); } }, 2000); }
        space = planet = brain = can = claude = title = tiny = null; fire = bf = pico = new Bitmap[0];
    }

    @Override protected void onDraw(Canvas c) {
        if (gone) return;
        if (!ready) { postInvalidateOnAnimation(); return; }
        long now = SystemClock.uptimeMillis();
        float t = (now - t0) / 1000f;
        if (!closing && pageDone && t >= SHOW) { closing = true; closeAt = now; }
        float fade = closing ? 1 - clamp((now - closeAt) / 1000f / FADE) : 1;
        if (closing && fade <= 0) { finish(); return; }

        int W = getWidth(), H = getHeight();
        float s = H / 900f, VW = W / s;
        c.save();
        // camera: slight zoom out from the warp + shake when the title hits
        float shake = t > 3.2f && t < 3.75f ? (1 - (t - 3.2f) / .55f) * 18 : 0;
        float zoom = 1.18f - .18f * out3(t / 1.6f);
        c.translate(W / 2f + (float) Math.sin(t * 91) * shake * s, H / 2f + (float) Math.cos(t * 77) * shake * s);
        c.scale(s * zoom, s * zoom);
        c.translate(-VW / 2, -450);
        int A = (int) (255 * fade);

        // space (cover the screen), fades up through the warp
        float sa = clamp((t - .15f) / .7f);
        float sw = Math.max(VW, 1600), shh = sw * 900 / 1600f;
        img(c, space, VW / 2, 450, sw * 1.04f, shh * 1.04f, (int) (A * sa));
        // star warp: streaks fly out of the middle, then slow down to twinkles
        float wv = 1 - out3(t / 1.3f);
        for (int i = 0; i < sx.length; i++) {
            float d = ((sz[i] + t * (0.35f + 2.4f * wv)) % 1.2f);
            float d2 = d - (0.05f + 0.25f * wv) * d;
            float R = VW * .62f;
            line.setColor(Color.argb((int) (A * clamp(d * 2) * (0.35f + .65f * wv)), 220, 230, 255));
            line.setStrokeWidth(1.5f + 3 * d * (0.3f + wv));
            c.drawLine(VW / 2 + sx[i] * d2 * R, 450 + sy[i] * d2 * R * .7f, VW / 2 + sx[i] * d * R, 450 + sy[i] * d * R * .7f, line);
        }
        // planet slides in, then floats
        float pl = out3((t - .35f) / 1.1f);
        img(c, planet, VW - 250 + (1 - pl) * 400, 165 - (1 - pl) * 220 + (float) Math.sin(t * 1.3f) * 6, 300, 300, (int) (A * pl));
        // brain drops in with an overshoot, then breathes; a pink glow pulses behind it
        float bt = back((t - .7f) / .9f);
        if (t > .7f) {
            float pulse = 1 + .03f * (float) Math.sin(t * 5.5f);
            float by = -260 + (250 + 260) * bt + (float) Math.sin(t * 2.1f) * 5;
            float bw = 520 * pulse, bh = bw * 436 / 560f;
            img(c, brain, VW / 2, by, bw * 1.12f, bh * 1.12f, (int) (A * .22f * (.6f + .4f * (float) Math.sin(t * 5.5f))));
            img(c, brain, VW / 2, by, bw, bh, A);
        }
        // fire rises from the floor and keeps burning (8 frames, 14 a second), drawn wall to wall
        float fr = out3((t - 1.0f) / .8f);
        if (t > 1.0f) {
            Bitmap f = fire[(int) (t * 14) % 8];
            float fh = 360 + 30 * (float) Math.sin(t * 3);
            img(c, f, VW / 2, 900 - fh / 2 + (1 - fr) * fh + 10, VW + 40, fh, A);
        }
        // BF from the left, Pico from the right, both dancing (14 frames, 24 a second)
        int fi = (int) (t * 24) % 14;
        float ct = out3((t - 1.55f) / .75f);
        if (t > 1.55f) {
            float ch = 470;
            img(c, bf[fi], VW / 2 - 470 - (1 - ct) * (VW / 2 + 200), 880 - ch / 2, ch * 428 / 430f, ch, A);
            img(c, pico[fi], VW / 2 + 470 + (1 - ct) * (VW / 2 + 200), 880 - ch / 2, ch * 420 / 430f, ch, A);
            if (t > 1.6f) sound(1, sWhoosh, .55f);
        }
        // trash can falls and bounces; Claude pops out of it and wobbles
        float canH = 240, canW = canH * 170 / 195f, floor = 885;
        if (t > 2.3f) {
            float cb = bounce((t - 2.3f) / .75f);
            float cy = -200 + (floor - canH / 2 + 200) * cb;
            if (t > 3.05f) {
                float pt = back((t - 3.05f) / .45f);
                float cl = 175 * (.3f + .7f * pt);
                float wob = (float) Math.sin(t * 9) * 12 * clamp((t - 3.05f) * 2);
                c.save();
                c.rotate(wob, VW / 2, floor - canH + 30);
                img(c, claude, VW / 2, floor - canH + 20 - 68 * pt, cl, cl, A);
                c.restore();
                sound(2, sPop, .8f);
            }
            img(c, can, VW / 2, cy, canW, canH, A);
        }
        // white flash + FNF 2 title slams down
        if (t > 3.2f) {
            float tt = clamp((t - 3.2f) / .22f);
            float sc = 2.6f - 1.6f * tt + .025f * (float) Math.sin(t * 6) * clamp(t - 3.5f);
            float tw = 720 * sc, th = tw * 558 / 1098f;
            img(c, title, VW / 2, 385, tw, th, (int) (A * tt));
            sound(3, sBoom, 1f);
        }
        // the tiny line you can barely see
        if (t > 3.7f) img(c, tiny, VW / 2, 893, 1600 * .62f, 36 * .62f, (int) (A * .5f * clamp((t - 3.7f) / .8f)));
        c.restore();
        if (t > 3.2f && t < 3.6f) c.drawColor(Color.argb((int) (230 * (1 - (t - 3.2f) / .4f) * fade), 255, 255, 255));
        if (t < .25f) c.drawColor(Color.argb((int) (255 * (1 - t / .25f)), 0, 0, 0));
        if (t < .1f) sound(0, sWhoosh, .9f);
        postInvalidateOnAnimation();
    }
}
