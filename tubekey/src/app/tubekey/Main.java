package app.tubekey;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.io.OutputStream;

// Tube Key: sign into YouTube inside the app, tap one button, it saves a cookies.txt file.
public class Main extends Activity {
    static final int SAVE = 7;
    static final String START = "https://accounts.google.com/ServiceLogin?service=youtube&continue=https%3A%2F%2Fm.youtube.com%2F";
    WebView web;
    TextView status;
    String pending;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.rgb(18, 18, 18));

        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.VERTICAL);
        bar.setPadding(24, 24, 24, 16);
        status = new TextView(this);
        status.setTextColor(Color.WHITE);
        status.setTextSize(15);
        status.setText("1. Sign into YouTube below (spare account)\n2. Tap MAKE FILE\n3. Upload the file in Claude");
        bar.addView(status);

        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        Button make = new Button(this);
        make.setText("MAKE FILE");
        make.setTextColor(Color.WHITE);
        make.setBackgroundColor(Color.rgb(204, 0, 0));
        make.setOnClickListener(new android.view.View.OnClickListener(){public void onClick(android.view.View v){makeFile();}});
        Button out = new Button(this);
        out.setText("Sign out");
        out.setOnClickListener(new android.view.View.OnClickListener(){public void onClick(android.view.View v){signOut();}});
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 2);
        lp.setMargins(0, 12, 12, 0);
        LinearLayout.LayoutParams lp2 = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1);
        lp2.setMargins(0, 12, 0, 0);
        row.addView(make, lp);
        row.addView(out, lp2);
        bar.addView(row);
        root.addView(bar);

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        // Look like normal Chrome on Android: take the real engine's user agent and drop the app-only parts.
        String ua = s.getUserAgentString().replace("; wv)", ")").replaceAll("Version/[0-9.]+ ", "");
        s.setUserAgentString(ua);
        // Stop the hidden "X-Requested-With: app.tubekey" tag that tells Google this is an app.
        try {
            if (androidx.webkit.WebViewFeature.isFeatureSupported(androidx.webkit.WebViewFeature.REQUESTED_WITH_HEADER_ALLOW_LIST))
                androidx.webkit.WebSettingsCompat.setRequestedWithHeaderOriginAllowList(s, new java.util.HashSet<String>());
        } catch (Throwable t) { }
        CookieManager cm = CookieManager.getInstance();
        cm.setAcceptCookie(true);
        cm.setAcceptThirdPartyCookies(web, true);
        web.setWebViewClient(new WebViewClient());
        root.addView(web, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        setContentView(root);
        if (b != null) web.restoreState(b); else web.loadUrl(START);
    }

    void makeFile() {
        CookieManager cm = CookieManager.getInstance();
        cm.flush();
        StringBuilder sb = new StringBuilder("# Netscape HTTP Cookie File\n");
        java.util.HashSet<String> seen = new java.util.HashSet<String>();
        long exp = System.currentTimeMillis() / 1000 + 365L * 24 * 3600;
        boolean signedIn = false;
        String[] urls = {"https://www.youtube.com/", "https://m.youtube.com/", "https://youtube.com/"};
        for (String u : urls) {
            String all = cm.getCookie(u);
            if (all == null) continue;
            for (String part : all.split(";")) {
                part = part.trim();
                int eq = part.indexOf('=');
                if (eq <= 0) continue;
                String name = part.substring(0, eq), val = part.substring(eq + 1);
                if (!seen.add(name)) continue;
                if (name.equals("SID") || name.equals("__Secure-3PSID") || name.equals("SAPISID")) signedIn = true;
                sb.append(".youtube.com\tTRUE\t/\tTRUE\t").append(exp).append('\t').append(name).append('\t').append(val).append('\n');
            }
        }
        if (!signedIn) {
            status.setText("Not signed in yet bro. Sign into YouTube below first, then tap MAKE FILE.");
            web.loadUrl(START);
            return;
        }
        pending = sb.toString();
        Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("text/plain");
        i.putExtra(Intent.EXTRA_TITLE, "youtube-cookies.txt");
        startActivityForResult(i, SAVE);
    }

    @Override protected void onActivityResult(int req, int res, Intent data) {
        if (req != SAVE) return;
        if (res != RESULT_OK || data == null || pending == null) { status.setText("Didn't save. Tap MAKE FILE again."); return; }
        try {
            Uri uri = data.getData();
            OutputStream os = getContentResolver().openOutputStream(uri);
            os.write(pending.getBytes("UTF-8"));
            os.close();
            status.setText("SAVED youtube-cookies.txt\nNow upload it in Claude.\nTap Sign out only AFTER Claude got your sound.");
        } catch (Exception e) {
            status.setText("Save failed: " + e.getMessage());
        }
    }

    void signOut() {
        web.loadUrl("https://www.youtube.com/logout");
        status.setText("Signed out. The file you saved stops working now.");
        web.postDelayed(new Runnable(){public void run(){ CookieManager.getInstance().removeAllCookies(null); web.loadUrl(START); }}, 4000);
    }

    @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); web.saveState(b); }

    @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }
}
