package app.malabridge;

import android.app.Activity;
import android.os.Bundle;
import android.webkit.WebSettings;
import android.webkit.WebView;

/**
 * MalaBridge for Android: the web app, bundled inside the APK and shown in a WebView.
 * Files are served from a private https origin (so ES modules and storage work) straight
 * out of the APK's assets: the app opens offline. Every other link opens in the browser.
 */
public class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    private static final int BG = 0xFF11121B;
    private WebView web;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(BG);
        getWindow().setNavigationBarColor(BG);

        web = new WebView(this);
        web.setBackgroundColor(BG);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);          // settings + cached data (localStorage)
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportMultipleWindows(false);    // target=_blank lands in shouldOverrideUrlLoading
        s.setMediaPlaybackRequiresUserGesture(true);

        web.setWebViewClient(new AssetClient(this));

        if (state != null) web.restoreState(state);
        else web.loadUrl("https://" + HOST + "/index.html");
        setContentView(web);
    }

    /** Back closes an open panel first; otherwise leaves the app. */
    @Override
    public void onBackPressed() {
        web.evaluateJavascript(
            "(function(){var d=document.querySelector('dialog[open]');if(d){d.close();return true}return false})()",
            new BackCallback(this));
    }

    /** Called by BackCallback when no panel was open. */
    void leave() {
        super.onBackPressed();
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    protected void onDestroy() {
        if (web != null) web.destroy();
        super.onDestroy();
    }
}
