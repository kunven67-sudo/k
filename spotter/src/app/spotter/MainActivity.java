package app.spotter;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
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
    SharedPreferences sp;
    Button bRestricted, bOn, bAuto, bMode;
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
        col.addView(text("Best spots in Block Blast, or it plays for you", 16, 0xFFC9D3FF));
        status = text("", 15, 0xFFFFD84A);
        status.setPadding(0, (int) (14 * dp), 0, (int) (6 * dp));
        col.addView(status);

        bRestricted = button("1.  Allow restricted settings", 0xFF2B78E4);
        bRestricted.setOnClickListener(new View.OnClickListener() { public void onClick(View v) {
            Toast.makeText(MainActivity.this, "Tap the 3 dots at the top right > Allow restricted settings", Toast.LENGTH_LONG).show();
            startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())));
        } });
        col.addView(bRestricted);
        bOn = button("2.  Turn Spotter on", 0xFF3BA62A);
        bOn.setOnClickListener(new View.OnClickListener() { public void onClick(View v) {
            Toast.makeText(MainActivity.this, "Tap Spotter (under Downloaded apps) and turn it ON", Toast.LENGTH_LONG).show();
            startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS));
        } });
        col.addView(bOn);
        bAuto = button("", 0xFFE0A21A);
        bAuto.setOnClickListener(new View.OnClickListener() { public void onClick(View v) {
            boolean on = !sp.getBoolean("auto", false);
            sp.edit().putBoolean("auto", on).apply();
            SpotterService s = SpotterService.running;
            if (s != null) s.autoPlay = on;
            refresh();
        } });
        col.addView(bAuto);
        bMode = button("", 0xFF8B44E6);
        bMode.setOnClickListener(new View.OnClickListener() { public void onClick(View v) {
            sp.edit().putInt("mode", sp.getInt("mode", 0) == 0 ? 1 : 0).apply(); refresh();
        } });
        col.addView(bMode);
        Button bUp = button("Check for updates", 0xFF55638F);
        bUp.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { checkUpdate(true); } });
        col.addView(bUp);

        TextView how = text(
                "SETUP (one time)\n" +
                "Step 1 opens Spotter's App info: tap the 3 dots at the top right > Allow restricted settings. If you don't see it, do step 2 first, tap Spotter once, then come back to step 1.\n" +
                "Step 2 opens Accessibility: Downloaded apps > Spotter > ON.\n\n" +
                "HOW IT WORKS\n" +
                "Spotter only shows up when Block Blast is on the screen (full screen or split screen). Nothing to start.\n\n" +
                "  - Green outline + arrow = the next move. Place it and the next one shows up\n" +
                "  - Little arrows on the board edge = lines that move clears\n" +
                "  - Red X above a piece = it doesn't fit anywhere\n" +
                "  - Top banner: PERFECT / AMAZING / GREAT / GOOD = good, RISKY = careful, DANGER = you might lose\n\n" +
                "AUTO-PLAY\n" +
                "Spotter drags the pieces by itself and keeps the screen awake. For split screen: open Block Blast + another app in split screen and drag the middle line so Block Blast is as small as you want. Spotter plays its half while you use the other half.\n" +
                "The first few moves it learns how Block Blast lifts the pieces, so a piece can land a bit off at first.\n\n" +
                "Green button (in Block Blast): tap for the menu. Auto-play, hints, all 3 moves, SAFE or COMBO style, backup spots, fix the board box.", 14, 0xFFD6DDFF);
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

    void refresh() {
        boolean on = SpotterService.running != null;
        bOn.setText(on ? "2.  Spotter is ON" : "2.  Turn Spotter on");
        bOn.setAlpha(on ? 0.55f : 1f);
        bRestricted.setAlpha(on ? 0.55f : 1f);
        bAuto.setText(sp.getBoolean("auto", false) ? "Auto-play: ON (it plays by itself)" : "Auto-play: OFF (just hints)");
        bMode.setText(sp.getInt("mode", 0) == 0 ? "Style: SAFE (live longer)" : "Style: COMBO (more points)");
        status.setText(Build.VERSION.SDK_INT < 30 ? "This phone's Android is too old for this Spotter (needs Android 11 or newer)."
                : on ? "Spotter is ON. Open Block Blast and it shows up by itself." : "Do step 1, then step 2. You only do this once.");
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
