package app.malabridge;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Collections;

/**
 * Serves the bundled web app from the APK's assets; sends every other link to the browser.
 * Also answers /__fetch?url=https://… by fetching a feed natively (news RSS), because most
 * news sites don't allow pages to read their feeds directly (CORS). No cookies are sent.
 */
final class AssetClient extends WebViewClient {
    private final Activity activity;

    AssetClient(Activity activity) {
        this.activity = activity;
    }

    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
        Uri u = req.getUrl();
        if (!MainActivity.HOST.equals(u.getHost())) return null; // public APIs go to the network as usual
        String path = u.getPath();
        if (path == null || path.equals("/")) path = "/index.html";
        if (path.contains("..")) return notFound();
        if (path.equals("/__fetch")) return fetchFeed(u.getQueryParameter("url"), req.getMethod());
        try {
            InputStream in = activity.getAssets().open("www" + path);
            String mime = mime(path);
            return new WebResourceResponse(mime, mime.equals("image/png") ? null : "utf-8", in);
        } catch (IOException e) {
            return notFound();
        }
    }

    @Override
    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
        Uri u = req.getUrl();
        if (MainActivity.HOST.equals(u.getHost())) return false;
        try {
            activity.startActivity(new Intent(Intent.ACTION_VIEW, u));
        } catch (Exception ignored) { /* no browser installed */ }
        return true;
    }

    private static final int MAX_BYTES = 3 * 1024 * 1024;

    /** GET an https feed natively and hand the text back to the page. */
    private static WebResourceResponse fetchFeed(String target, String method) {
        if (target == null || !target.startsWith("https://") || !"GET".equals(method)) return error(400, "Bad Request");
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(target).openConnection();
            c.setConnectTimeout(10000);
            c.setReadTimeout(12000);
            c.setInstanceFollowRedirects(true);
            c.setUseCaches(false);
            c.setRequestProperty("User-Agent", "MalaBridge/" + BuildInfo.VERSION + " (Android; +https://github.com/MalaBridge/migrant-dashboard-app)");
            c.setRequestProperty("Accept", "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.5");
            int code = c.getResponseCode();
            if (code < 200 || code >= 300) return error(502, "Upstream " + code);
            if (!c.getURL().getProtocol().equals("https")) return error(502, "Redirected off https");
            InputStream in = c.getInputStream();
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n, total = 0;
            while ((n = in.read(buf)) != -1) {
                total += n;
                if (total > MAX_BYTES) return error(502, "Too large");
                out.write(buf, 0, n);
            }
            in.close();
            return new WebResourceResponse("text/xml", "utf-8", 200, "OK",
                Collections.singletonMap("Cache-Control", "no-store"), new ByteArrayInputStream(out.toByteArray()));
        } catch (Exception e) {
            return error(502, "Fetch failed");
        } finally {
            if (c != null) c.disconnect();
        }
    }

    private static WebResourceResponse error(int code, String reason) {
        return new WebResourceResponse("text/plain", "utf-8", code, reason, null, new ByteArrayInputStream(new byte[0]));
    }

    private static WebResourceResponse notFound() {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, null);
    }

    private static String mime(String p) {
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".js")) return "text/javascript"; // required for ES modules
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".json") || p.endsWith(".webmanifest")) return "application/json";
        return "application/octet-stream";
    }
}
