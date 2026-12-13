package app.fnf2;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

// FNF 2 as its own phone app: the play page full screen, sideways, screen kept on. Links that leave the play page
// (the private zips on GitHub, where Chrome is signed in) open in Chrome; "PICK IT" opens the phone's file picker.
public class Main extends Activity {
    static final String HOME = "https://kunven67-sudo.github.io/k/fnf2/";
    WebView web;
    Intro intro;
    ValueCallback<Uri[]> pickCb;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        Window w = getWindow();
        w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_FULLSCREEN);
        if (Build.VERSION.SDK_INT >= 28) w.getAttributes().layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setTextZoom(100);
        s.setSupportZoom(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setUserAgentString(s.getUserAgentString() + " FNF2App/1.2");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return outside(r.getUrl()); }
            @SuppressWarnings("deprecation") @Override public boolean shouldOverrideUrlLoading(WebView v, String url) { return outside(Uri.parse(url)); }
            @Override public void onPageFinished(WebView v, String url) { if (intro != null) intro.pageLoaded(); }
            // the game's ONE download button: its file links get the app's key here (the page never sees it)
            @Override public android.webkit.WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return files(r.getUrl(), r.getMethod());
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (pickCb != null) pickCb.onReceiveValue(null);
                pickCb = cb;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                try { startActivityForResult(Intent.createChooser(i, "Pick the FNF 2 zip"), 7); }
                catch (ActivityNotFoundException e) { pickCb = null; return false; }
                return true;
            }
        });
        // a download (a zip link the page itself starts): Chrome does it, where GitHub is signed in
        web.setDownloadListener(new android.webkit.DownloadListener() {
            @Override public void onDownloadStart(String url, String ua, String cd, String mime, long len) { openOutside(Uri.parse(url)); }
        });
        android.widget.FrameLayout root = new android.widget.FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        root.addView(web);
        if (b == null) { intro = new Intro(this); root.addView(intro); } // the opening show, only on a fresh start
        setContentView(root);
        hideBars();
        if (b != null) web.restoreState(b); else web.loadUrl(HOME);
    }

    static final String FILES = "fnf2files.sizzlegames.workers.dev";
    android.webkit.WebResourceResponse files(Uri u, String method) {
        if (!FILES.equals(u.getHost())) return null;
        java.util.Map<String, String> h = new java.util.HashMap<String, String>();
        h.put("Access-Control-Allow-Origin", "*");
        h.put("Access-Control-Expose-Headers", "Content-Length, X-Size");
        h.put("Cache-Control", "no-store");
        if ("OPTIONS".equals(method)) return new android.webkit.WebResourceResponse("text/plain", null, 204, "No Content", h, new java.io.ByteArrayInputStream(new byte[0]));
        try {
            java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL(u.toString()).openConnection();
            c.setRequestProperty("X-FNF2-Key", getString(R.string.files_key));
            c.setConnectTimeout(20000); c.setReadTimeout(60000);
            int code = c.getResponseCode();
            String len = c.getHeaderField("Content-Length");
            if (len != null) { h.put("Content-Length", len); h.put("X-Size", len); }
            java.io.InputStream in = code < 400 ? c.getInputStream() : c.getErrorStream();
            if (in == null) in = new java.io.ByteArrayInputStream(new byte[0]);
            return new android.webkit.WebResourceResponse(code < 400 ? "application/zip" : "text/plain", null, code, code < 400 ? "OK" : "Error", h, in);
        } catch (Exception e) {
            return new android.webkit.WebResourceResponse("text/plain", null, 502, "Bad Gateway", h, new java.io.ByteArrayInputStream(("no internet: " + e).getBytes()));
        }
    }

    boolean outside(Uri u) {
        String h = u.getHost() == null ? "" : u.getHost();
        if (h.equals("kunven67-sudo.github.io") && u.getPath() != null && u.getPath().startsWith("/k/fnf2")) return false;
        if ("blob".equals(u.getScheme()) || "data".equals(u.getScheme()) || "about".equals(u.getScheme())) return false;
        openOutside(u);
        return true;
    }

    void openOutside(Uri u) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, u).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (Exception e) {}
    }

    @Override protected void onActivityResult(int req, int res, Intent data) {
        if (req != 7 || pickCb == null) { super.onActivityResult(req, res, data); return; }
        Uri[] out = null;
        if (res == RESULT_OK && data != null) {
            if (data.getClipData() != null) {
                int n = data.getClipData().getItemCount(); out = new Uri[n];
                for (int i = 0; i < n; i++) out[i] = data.getClipData().getItemAt(i).getUri();
            } else if (data.getData() != null) out = new Uri[] { data.getData() };
        }
        pickCb.onReceiveValue(out); pickCb = null;
    }

    void hideBars() {
        web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) hideBars(); }
    // Android's back = the game's own back (it keeps a page in its history for that)
    @Override public boolean onKeyDown(int code, KeyEvent e) {
        if (code == KeyEvent.KEYCODE_BACK && web.canGoBack()) { web.goBack(); return true; }
        return super.onKeyDown(code, e);
    }
    @Override protected void onPause() { super.onPause(); web.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); hideBars(); }
    @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); web.saveState(b); }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
}
