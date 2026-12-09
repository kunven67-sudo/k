package app.justfight;

import android.app.Activity;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.InputStream;
import java.util.HashMap;

// JUST FIGHT: the game page runs full screen. Game files are served from the app's assets folder
// on a fake https address so the page can load its models and sounds normally.
public class Main extends Activity {
    WebView web;
    static final String HOST = "appassets.androidplatform.net";

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                if (!HOST.equals(r.getUrl().getHost())) return null;
                String p = r.getUrl().getPath(); if (p == null || p.equals("/")) p = "/index.html";
                try {
                    InputStream in = getAssets().open(p.substring(1));
                    HashMap<String, String> h = new HashMap<>(); h.put("Access-Control-Allow-Origin", "*"); h.put("Cache-Control", "no-cache");
                    return new WebResourceResponse(mime(p), null, 200, "OK", h, in);
                } catch (Exception e) { return new WebResourceResponse("text/plain", null, 404, "Not Found", new HashMap<String, String>(), null); }
            }
        });
        web.setBackgroundColor(0xff000000);
        setContentView(web);
        hideBars();
        web.loadUrl("https://" + HOST + "/index.html");
    }

    static String mime(String p) {
        if (p.endsWith(".html")) return "text/html"; if (p.endsWith(".js")) return "text/javascript";
        if (p.endsWith(".glb")) return "model/gltf-binary"; if (p.endsWith(".json")) return "application/json";
        if (p.endsWith(".mp3")) return "audio/mpeg"; if (p.endsWith(".ogg")) return "audio/ogg";
        if (p.endsWith(".webp")) return "image/webp"; if (p.endsWith(".jpg")) return "image/jpeg"; if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".woff2")) return "font/woff2"; return "application/octet-stream";
    }

    void hideBars() {
        web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
    }

    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) hideBars(); }
    @Override public void onBackPressed() { web.evaluateJavascript("try{__appBack()}catch(e){}", null); }
    @Override protected void onPause() { super.onPause(); web.onPause(); web.evaluateJavascript("try{__appPause()}catch(e){}", null); }
    @Override protected void onResume() { super.onResume(); web.onResume(); web.evaluateJavascript("try{__appResume()}catch(e){}", null); }
}
