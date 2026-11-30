package app.spotter;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.media.projection.MediaProjectionManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;

public class MainActivity extends Activity {
    static final String UPDATE_URL = "https://raw.githubusercontent.com/kunven67-sudo/k/error544/dreamy-babbage-ayik8f/spotter/version.json";
    static final String[] GAME_PACKAGES = {"com.block.juggle"};
    static final int REQ_CAPTURE = 7;
    SharedPreferences sp;
    Button bOverlay, bStart, bMode;
    TextView status;
    float dp;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        sp = getSharedPreferences("spotter", MODE_PRIVATE);
        dp = getResources().getDisplayMetrics().density;
        getWindow().setStatusBarColor(0xFF0D1430);
        ScrollView sv = new ScrollView(this);
        sv.setBackgroundColor(0xFF141C45);
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setGravity(Gravity.CENTER_HORIZONTAL);
        int pad = (int) (22 * dp);
        col.setPadding(pad, pad, pad, pad);
        sv.addView(col);

        TextView title = text("SPOTTER", 44, 0xFF36F26B);
        title.setLetterSpacing(0.12f);
        col.addView(title);
        col.addView(text("Shows you the best spots in Block Blast", 16, 0xFFC9D3FF));
        status = text("", 15, 0xFFFFD84A);
        status.setPadding(0, (int) (14 * dp), 0, (int) (6 * dp));
        col.addView(status);

        bOverlay = button("1.  Allow drawing over apps", 0xFF2B78E4);
        bOverlay.setOnClickListener(new View.OnClickListener() { public void onClick(View v) {
            startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName())));
        } });
        col.addView(bOverlay);
        bStart = button("2.  Start Spotter", 0xFF3BA62A);
        bStart.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { start(); } });
        col.addView(bStart);
        bMode = button("", 0xFF8B44E6);
        bMode.setOnClickListener(new View.OnClickListener() { public void onClick(View v) {
            sp.edit().putInt("mode", sp.getInt("mode", 0) == 0 ? 1 : 0).apply(); refresh();
        } });
        col.addView(bMode);
        Button bFix = button("Reset the board box", 0xFF55638F);
        bFix.setOnClickListener(new View.OnClickListener() { public void onClick(View v) {
            sp.edit().remove("bx").remove("by").remove("bs").remove("tx").remove("ty").remove("tw").remove("th").remove("emptyCol").remove("unit").apply();
            Toast.makeText(MainActivity.this, "Spotter will look for the board again next start", Toast.LENGTH_LONG).show();
        } });
        col.addView(bFix);
        Button bUp = button("Check for updates", 0xFF55638F);
        bUp.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { checkUpdate(true); } });
        col.addView(bUp);

        TextView how = text(
                "HOW IT WORKS\n\n" +
                "Press Start. Android asks what to share: pick \"Entire screen\" (or \"A single app\" and then Block Blast).\n\n" +
                "Spotter opens Block Blast and draws on top of it:\n" +
                "  - Numbers 1, 2, 3 on the board = where to put each piece, in that order\n" +
                "  - The same number above a piece = which piece goes there\n" +
                "  - Little arrows on the board edge = the lines that piece clears\n" +
                "  - Red X above a piece = it doesn't fit anywhere\n" +
                "  - Top banner: PERFECT / AMAZING / GREAT / GOOD = good, RISKY = careful, DANGER = you might lose\n\n" +
                "Green floating button: tap it for the menu (hints on/off, SAFE or COMBO style, backup spots, fix the board box). Drag it to move it.\n\n" +
                "If the boxes are off, open the menu and press \"Fix the board box by hand\".", 14, 0xFFD6DDFF);
        how.setGravity(Gravity.LEFT);
        how.setPadding((int) (14 * dp), (int) (14 * dp), (int) (14 * dp), (int) (14 * dp));
        GradientDrawable bg = new GradientDrawable(); bg.setColor(0x33000000); bg.setCornerRadius(16 * dp);
        how.setBackground(bg);
        LinearLayout.LayoutParams hl = new LinearLayout.LayoutParams(-1, -2); hl.topMargin = (int) (18 * dp);
        col.addView(how, hl);
        TextView ver = text("Version " + versionName(), 12, 0xFF8A97C9);
        ver.setPadding(0, (int) (14 * dp), 0, 0);
        col.addView(ver);
        setContentView(sv);
        checkUpdate(false);
    }

    @Override protected void onResume() { super.onResume(); refresh(); }

    boolean canDraw() { return Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(this); }

    void refresh() {
        boolean ok = canDraw();
        bOverlay.setText(ok ? "1.  Drawing over apps: ALLOWED" : "1.  Allow drawing over apps");
        bOverlay.setAlpha(ok ? 0.55f : 1f);
        boolean on = OverlayService.running != null;
        bStart.setText(on ? "Stop Spotter" : "2.  Start Spotter");
        bMode.setText(sp.getInt("mode", 0) == 0 ? "Style: SAFE (live longer)" : "Style: COMBO (more points)");
        status.setText(!ok ? "Step 1 first: allow Spotter to draw over apps.\nIf it's greyed out: App info > 3 dots > Allow restricted settings."
                : on ? "Spotter is ON. Go play!" : "Ready. Press Start.");
    }

    void start() {
        if (OverlayService.running != null) { startService(new Intent(this, OverlayService.class).setAction("STOP")); bStart.postDelayed(new Runnable() { public void run() { refresh(); } }, 300); return; }
        if (!canDraw()) { Toast.makeText(this, "Do step 1 first", Toast.LENGTH_SHORT).show(); return; }
        MediaProjectionManager mpm = (MediaProjectionManager) getSystemService(MEDIA_PROJECTION_SERVICE);
        startActivityForResult(mpm.createScreenCaptureIntent(), REQ_CAPTURE);
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        if (req != REQ_CAPTURE) return;
        if (res != RESULT_OK || data == null) { Toast.makeText(this, "Spotter needs to see the screen to help", Toast.LENGTH_LONG).show(); return; }
        Intent i = new Intent(this, OverlayService.class);
        i.putExtra("code", res);
        i.putExtra("data", data);
        startService(i);
        for (String pkg : GAME_PACKAGES) {
            Intent g = getPackageManager().getLaunchIntentForPackage(pkg);
            if (g != null) { startActivity(g); return; }
        }
        Toast.makeText(this, "Spotter is on. Now open Block Blast", Toast.LENGTH_LONG).show();
        moveTaskToBack(true);
    }

    String versionName() { try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (Exception e) { return "?"; } }
    int versionCode() { try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionCode; } catch (Exception e) { return 0; } }

    void checkUpdate(final boolean loud) {
        new Thread(new Runnable() { public void run() {
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(UPDATE_URL + "?t=" + System.currentTimeMillis()).openConnection();
                c.setConnectTimeout(8000); c.setReadTimeout(8000);
                BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream(), "UTF-8"));
                StringBuilder sb = new StringBuilder(); String line;
                while ((line = r.readLine()) != null) sb.append(line);
                r.close();
                final JSONObject j = new JSONObject(sb.toString());
                final int code = j.getInt("versionCode");
                runOnUiThread(new Runnable() { public void run() {
                    if (code > versionCode()) showUpdate(j.optString("versionName"), j.optString("notes"), j.optString("apk"));
                    else if (loud) Toast.makeText(MainActivity.this, "You have the newest version", Toast.LENGTH_SHORT).show();
                } });
            } catch (final Exception e) {
                if (loud) runOnUiThread(new Runnable() { public void run() { Toast.makeText(MainActivity.this, "Couldn't check for updates", Toast.LENGTH_SHORT).show(); } });
            }
        } }).start();
    }

    void showUpdate(String name, String notes, final String apk) {
        if (isFinishing()) return;
        new AlertDialog.Builder(this)
                .setTitle("New Spotter " + name + " is out!")
                .setMessage(notes + "\n\nTap Update, let it download, then open it to install.")
                .setPositiveButton("Update", new DialogInterface.OnClickListener() { public void onClick(DialogInterface d, int w) {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(apk)));
                } })
                .setNegativeButton("Later", null)
                .show();
    }

    TextView text(String s, int size, int color) {
        TextView t = new TextView(this);
        t.setText(s); t.setTextSize(size); t.setTextColor(color);
        t.setGravity(Gravity.CENTER);
        if (size >= 20) t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }

    Button button(String s, int color) {
        Button b = new Button(this);
        b.setText(s); b.setAllCaps(false); b.setTextSize(18); b.setTextColor(Color.WHITE);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        GradientDrawable g = new GradientDrawable(); g.setColor(color); g.setCornerRadius(18 * dp);
        b.setBackground(g);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, (int) (58 * dp));
        lp.topMargin = (int) (10 * dp);
        b.setLayoutParams(lp);
        return b;
    }
}
