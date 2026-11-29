package com.dandik.filmler;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.Uri;
import android.os.Bundle;
import android.os.Message;
import android.provider.MediaStore;
import android.view.KeyEvent;
import android.view.View;
import android.view.Window;
import android.webkit.CookieManager;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/**
 * Dandikfilmler'in canlı sürümünü (claude.ai üzerindeki uygulama) tam ekran açan ince kabuk.
 * Ortak veritabanı, sinema odası ve diğer çevrimiçi özellikler doğrudan oradan çalışır;
 * Claude hesabıyla bir kez giriş yapılır, oturum telefonda saklanır.
 */
public class MainActivity extends Activity {

    private static final String APP_URL = "https://claude.ai/artifact/XezP5H5tumCxbGrZ4C3U8d";
    private static final int REQ_FILE = 41;

    private WebView web;
    private ValueCallback<Uri[]> fileCallback;
    private boolean showingError = false;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Window w = getWindow();
        w.setStatusBarColor(Color.parseColor("#12151D"));
        w.setNavigationBarColor(Color.parseColor("#12151D"));

        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#12151D"));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setLayerType(View.LAYER_TYPE_HARDWARE, null);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setJavaScriptCanOpenWindowsAutomatically(true);
        s.setSupportMultipleWindows(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setTextZoom(100);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setOffscreenPreRaster(true);
        // Gömülü tarayıcı işaretini ("wv") kaldır: giriş sayfaları normal Chrome gibi davranır.
        s.setUserAgentString(s.getUserAgentString().replace("; wv", ""));

        CookieManager cm = CookieManager.getInstance();
        cm.setAcceptCookie(true);
        cm.setAcceptThirdPartyCookies(web, true);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                String scheme = u.getScheme() == null ? "" : u.getScheme();
                if (scheme.equals("http") || scheme.equals("https")) {
                    if (isInternal(u.getHost())) return false;
                    if (req.isForMainFrame()) { openExternal(u); return true; }
                    return false;
                }
                openExternal(u);
                return true;
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError err) {
                if (req.isForMainFrame()) showOffline();
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                CookieManager.getInstance().flush();
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = cb;
                Intent pick = p.createIntent();
                Intent chooser;
                if (p.isCaptureEnabled()) {
                    chooser = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                } else {
                    chooser = Intent.createChooser(pick, "Görsel seç");
                }
                try {
                    startActivityForResult(chooser, REQ_FILE);
                } catch (ActivityNotFoundException e) {
                    try { startActivityForResult(pick, REQ_FILE); }
                    catch (ActivityNotFoundException e2) { fileCallback = null; return false; }
                }
                return true;
            }

            // window.open (ör. Google'da afiş arama) telefonun tarayıcısında açılır.
            @Override
            public boolean onCreateWindow(WebView view, boolean isDialog, boolean userGesture, Message resultMsg) {
                WebView tmp = new WebView(MainActivity.this);
                tmp.setWebViewClient(new WebViewClient() {
                    @Override
                    public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                        Uri u = r.getUrl();
                        if (isInternal(u.getHost())) web.loadUrl(u.toString());
                        else openExternal(u);
                        v.destroy();
                        return true;
                    }
                });
                WebView.WebViewTransport t = (WebView.WebViewTransport) resultMsg.obj;
                t.setWebView(tmp);
                resultMsg.sendToTarget();
                return true;
            }

            @Override
            public void onPermissionRequest(PermissionRequest request) {
                request.deny();
            }
        });

        web.setDownloadListener((url, ua, cd, mime, len) -> openExternal(Uri.parse(url)));

        // Bağlantı geri gelince hata ekranından otomatik dön.
        ConnectivityManager conn = getSystemService(ConnectivityManager.class);
        if (conn != null) {
            conn.registerDefaultNetworkCallback(new ConnectivityManager.NetworkCallback() {
                @Override
                public void onAvailable(Network network) {
                    runOnUiThread(() -> { if (showingError) load(); });
                }
            });
        }

        if (savedInstanceState != null) web.restoreState(savedInstanceState);
        else load();
    }

    private void load() {
        showingError = false;
        web.loadUrl(APP_URL);
    }

    private static boolean isInternal(String host) {
        if (host == null) return false;
        return host.equals("claude.ai") || host.endsWith(".claude.ai")
                || host.endsWith("claudeusercontent.com") || host.endsWith("anthropic.com")
                || host.equals("accounts.google.com")
                || host.equals("appleid.apple.com");
    }

    private void openExternal(Uri u) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, u)); }
        catch (ActivityNotFoundException ignored) { }
    }

    private void showOffline() {
        showingError = true;
        String html = "<!doctype html><meta name=viewport content='width=device-width,initial-scale=1'>"
                + "<body style=\"margin:0;height:100vh;display:grid;place-items:center;background:#12151D;color:#ECE5D8;font-family:sans-serif;text-align:center\">"
                + "<div style='padding:24px'><div style='font-size:11px;letter-spacing:.2em;color:#A39C8E'>DANDIKFILMLER</div>"
                + "<p style='font-size:20px;margin:12px 0 6px'>İnternet bağlantısı yok</p>"
                + "<p style='color:#A39C8E;font-size:14px;margin:0 0 20px'>Bağlantı gelince kendiliğinden açılacak.</p>"
                + "<button onclick=\"location.href='" + APP_URL + "'\" style=\"border:0;border-radius:999px;padding:12px 24px;background:#E9E1D1;color:#1E2A4A;font-size:15px;font-weight:700\">Yeniden dene</button></div>";
        web.loadDataWithBaseURL(null, html, "text/html", "utf-8", null);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == REQ_FILE && fileCallback != null) {
            Uri[] result = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
            fileCallback.onReceiveValue(result);
            fileCallback = null;
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (keyCode == KeyEvent.KEYCODE_BACK) {
            if (!showingError && web.canGoBack()) { web.goBack(); return true; }
            moveTaskToBack(true);
            return true;
        }
        return super.onKeyDown(keyCode, event);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    protected void onPause() {
        super.onPause();
        web.onPause();
        CookieManager.getInstance().flush();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }
}
