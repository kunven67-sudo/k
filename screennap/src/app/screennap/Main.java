package app.screennap;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.GridLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Switch;
import android.widget.TextView;

// Screen Nap: one switch for your screen turning off by itself when you don't touch it, and how long it waits.
public class Main extends Activity {
    static final int[] TIMES = { 15000, 30000, 60000, 120000, 300000, 600000, 1800000 };
    LinearLayout box; Switch sw; TextView state, need; boolean busy; Button[] chips = new Button[TIMES.length];

    int dp(float v) { return Math.round(v * getResources().getDisplayMetrics().density); }
    GradientDrawable round(int col, float r) { GradientDrawable g = new GradientDrawable(); g.setColor(col); g.setCornerRadius(dp(r)); return g; }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().setStatusBarColor(Color.parseColor("#0E0F1E")); getWindow().setNavigationBarColor(Color.parseColor("#0E0F1E"));
        ScrollView sv = new ScrollView(this); sv.setBackgroundColor(Color.parseColor("#0E0F1E"));
        box = new LinearLayout(this); box.setOrientation(LinearLayout.VERTICAL); box.setPadding(dp(22), dp(36), dp(22), dp(30)); sv.addView(box);

        TextView t = new TextView(this); t.setText("Screen Nap"); t.setTextColor(Color.WHITE); t.setTextSize(34); t.setTypeface(Typeface.DEFAULT_BOLD); box.addView(t);
        TextView s = new TextView(this); s.setText("Your screen turns off when you stop touching it."); s.setTextColor(Color.parseColor("#9FA6D8")); s.setTextSize(15); s.setPadding(0, dp(4), 0, dp(22)); box.addView(s);

        need = new TextView(this); need.setText("First: tap here and turn on \"Allow modifying system settings\" for Screen Nap, then come back.");
        need.setTextColor(Color.BLACK); need.setTextSize(16); need.setTypeface(Typeface.DEFAULT_BOLD); need.setPadding(dp(18), dp(16), dp(18), dp(16));
        need.setBackground(round(Color.parseColor("#FFD54A"), 16));
        need.setOnClickListener(new View.OnClickListener() { public void onClick(View v) {
            startActivity(new Intent(Settings.ACTION_MANAGE_WRITE_SETTINGS, Uri.parse("package:" + getPackageName()))); } });
        LinearLayout.LayoutParams np = new LinearLayout.LayoutParams(-1, -2); np.bottomMargin = dp(18); box.addView(need, np);

        LinearLayout card = new LinearLayout(this); card.setOrientation(LinearLayout.HORIZONTAL); card.setGravity(Gravity.CENTER_VERTICAL);
        card.setPadding(dp(20), dp(20), dp(20), dp(20)); card.setBackground(round(Color.parseColor("#1C1E3A"), 22));
        state = new TextView(this); state.setTextColor(Color.WHITE); state.setTextSize(20); state.setTypeface(Typeface.DEFAULT_BOLD);
        card.addView(state, new LinearLayout.LayoutParams(0, -2, 1));
        sw = new Switch(this); sw.setScaleX(1.4f); sw.setScaleY(1.4f);
        sw.setOnCheckedChangeListener(new android.widget.CompoundButton.OnCheckedChangeListener() { public void onCheckedChanged(android.widget.CompoundButton v, boolean c) {
            if (busy || c == Nap.on(Main.this)) return; Nap.set(Main.this, c); show(); } });
        card.addView(sw);
        box.addView(card);

        TextView h = new TextView(this); h.setText("Turn off after"); h.setTextColor(Color.parseColor("#9FA6D8")); h.setTextSize(15); h.setPadding(dp(4), dp(26), 0, dp(10)); box.addView(h);
        GridLayout g = new GridLayout(this); g.setColumnCount(3);
        for (int i = 0; i < TIMES.length; i++) {
            final int ms = TIMES[i]; Button c = new Button(this); chips[i] = c;
            c.setText(Nap.label(ms)); c.setAllCaps(false); c.setTextSize(15);
            c.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { Nap.pick(Main.this, ms); show(); } });
            GridLayout.LayoutParams lp = new GridLayout.LayoutParams(GridLayout.spec(GridLayout.UNDEFINED), GridLayout.spec(GridLayout.UNDEFINED, 1f));
            lp.width = 0; lp.height = dp(56); lp.setMargins(dp(4), dp(4), dp(4), dp(4)); g.addView(c, lp);
        }
        box.addView(g);

        TextView tip = new TextView(this); tip.setText("Tip: swipe down twice, tap the pencil, and drag \"Screen Nap\" into your quick settings. Then it's one tap from anywhere.");
        tip.setTextColor(Color.parseColor("#7C82B5")); tip.setTextSize(13); tip.setPadding(dp(4), dp(24), dp(4), 0); box.addView(tip);
        setContentView(sv);
    }

    @Override protected void onResume() { super.onResume(); show(); }

    void show() {
        boolean ok = Nap.allowed(this), on = Nap.on(this); int pick = Nap.minutesMs(this);
        need.setVisibility(ok ? View.GONE : View.VISIBLE);
        busy = true; sw.setEnabled(ok); sw.setChecked(on); busy = false;
        state.setText(on ? "Screen turns off\nafter " + Nap.label(pick) : "Screen stays on");
        for (int i = 0; i < TIMES.length; i++) {
            boolean sel = TIMES[i] == pick;
            chips[i].setBackground(round(Color.parseColor(sel ? "#FFD54A" : "#262948"), 14));
            chips[i].setTextColor(sel ? Color.BLACK : Color.WHITE);
        }
    }
}
