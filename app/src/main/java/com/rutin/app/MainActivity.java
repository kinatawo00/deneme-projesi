package com.rutin.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.location.Address;
import android.location.Geocoder;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Thin shell: the whole UI lives in assets/www and runs inside this WebView.
 * The page only ever loads from the APK; it reaches the network through
 * Bridge.fetch so news feeds without CORS headers can be read too.
 */
public class MainActivity extends Activity {

    private static final String PAGE = "file:///android_asset/www/index.html";
    private static final String USER_AGENT =
            "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) "
                    + "Chrome/126.0.0.0 Mobile Safari/537.36";
    private static final int REQ_LOCATION = 7;
    private static final int MAX_BODY = 4 * 1024 * 1024;
    private static final long FRESH_FIX_MS = 20 * 60 * 1000L;
    private static final long FIX_TIMEOUT_MS = 15 * 1000L;
    private static final Pattern CHARSET = Pattern.compile("charset=\\s*\"?([\\w.:-]+)", Pattern.CASE_INSENSITIVE);
    private static final Pattern XML_ENCODING = Pattern.compile("encoding=[\"']([\\w.:-]+)[\"']", Pattern.CASE_INSENSITIVE);

    private WebView web;
    private final ExecutorService io = Executors.newFixedThreadPool(6);
    private final Handler main = new Handler(Looper.getMainLooper());

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        web = new WebView(this);
        web.setBackgroundColor(Color.TRANSPARENT);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setTextZoom(100);
        s.setSupportZoom(false);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                // Nothing but the bundled page may load in here; links go to the browser.
                Uri uri = request.getUrl();
                if (uri != null && uri.toString().startsWith("file:///android_asset/")) {
                    return false;
                }
                openExternal(uri == null ? null : uri.toString());
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(), "Android");
        setContentView(web);
        web.loadUrl(PAGE);
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.evaluateJavascript("window.onAppResume && window.onAppResume()", null);
    }

    @Override
    public void onBackPressed() {
        // Let the page close an open sheet or step back a tab first.
        web.evaluateJavascript(
                "(window.onAndroidBack && window.onAndroidBack()) ? 'y' : 'n'",
                value -> {
                    if (value == null || !value.contains("y")) {
                        finish();
                    }
                });
    }

    @Override
    protected void onDestroy() {
        io.shutdownNow();
        main.removeCallbacksAndMessages(null);
        super.onDestroy();
    }

    private void callJs(final String js) {
        main.post(() -> {
            if (!isDestroyed()) {
                web.evaluateJavascript(js, null);
            }
        });
    }

    private void openExternal(String url) {
        if (url == null || !(url.startsWith("https://") || url.startsWith("http://"))) {
            return;
        }
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
        } catch (Exception ignored) {
            // no browser installed
        }
    }

    // ---------------------------------------------------------------- network

    private static byte[] readAll(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        if (in == null) {
            return out.toByteArray();
        }
        byte[] buf = new byte[16384];
        int n;
        while ((n = in.read(buf)) != -1) {
            out.write(buf, 0, n);
            if (out.size() > MAX_BODY) {
                throw new IOException("response too large");
            }
        }
        return out.toByteArray();
    }

    private static Charset charsetOf(String contentType, byte[] body) {
        String name = null;
        if (contentType != null) {
            Matcher m = CHARSET.matcher(contentType);
            if (m.find()) {
                name = m.group(1);
            }
        }
        if (name == null) {
            // XML feeds name their encoding in the prolog.
            String head = new String(body, 0, Math.min(body.length, 200), StandardCharsets.ISO_8859_1);
            Matcher m = XML_ENCODING.matcher(head);
            if (m.find()) {
                name = m.group(1);
            }
        }
        try {
            return name == null ? StandardCharsets.UTF_8 : Charset.forName(name);
        } catch (Exception e) {
            return StandardCharsets.UTF_8;
        }
    }

    private void httpGet(String id, String url) {
        int status = 0;
        String body = "";
        HttpURLConnection c = null;
        try {
            if (url == null || !url.startsWith("https://")) {
                throw new IOException("only https is allowed");
            }
            c = (HttpURLConnection) new URL(url).openConnection();
            c.setConnectTimeout(12000);
            c.setReadTimeout(20000);
            c.setInstanceFollowRedirects(true);
            c.setRequestProperty("User-Agent", USER_AGENT);
            c.setRequestProperty("Accept", "*/*");
            c.setRequestProperty("Accept-Language", "tr-TR,tr;q=0.9,en;q=0.6");
            status = c.getResponseCode();
            if (status >= 200 && status < 300) {
                byte[] bytes;
                try (InputStream in = c.getInputStream()) {
                    bytes = readAll(in);
                }
                body = new String(bytes, charsetOf(c.getContentType(), bytes));
            }
        } catch (Exception e) {
            status = 0;
            body = String.valueOf(e.getMessage());
        } finally {
            if (c != null) {
                c.disconnect();
            }
        }
        callJs("window.__native && window.__native(" + JSONObject.quote(id) + "," + status + ","
                + JSONObject.quote(body) + ")");
    }

    // --------------------------------------------------------------- location

    private boolean hasLocationPermission() {
        return checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
                || checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    private void startLocation() {
        if (hasLocationPermission()) {
            locate();
        } else {
            requestPermissions(new String[]{
                    Manifest.permission.ACCESS_COARSE_LOCATION,
                    Manifest.permission.ACCESS_FINE_LOCATION}, REQ_LOCATION);
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode != REQ_LOCATION) {
            return;
        }
        if (hasLocationPermission()) {
            locate();
        } else {
            locationError("denied");
        }
    }

    private void locationError(String reason) {
        callJs("window.__loc && window.__loc({ok:false,reason:" + JSONObject.quote(reason) + "})");
    }

    private static String pickProvider(List<String> enabled) {
        for (String wanted : new String[]{"fused", LocationManager.NETWORK_PROVIDER, LocationManager.GPS_PROVIDER}) {
            if (enabled.contains(wanted)) {
                return wanted;
            }
        }
        return null;
    }

    @SuppressLint("MissingPermission")
    private void locate() {
        final LocationManager lm = (LocationManager) getSystemService(LOCATION_SERVICE);
        if (lm == null) {
            locationError("unavailable");
            return;
        }
        List<String> enabled;
        try {
            enabled = lm.getProviders(true);
        } catch (Exception e) {
            enabled = new ArrayList<>();
        }

        Location best = null;
        for (String p : enabled) {
            try {
                Location l = lm.getLastKnownLocation(p);
                if (l != null && (best == null || l.getTime() > best.getTime())) {
                    best = l;
                }
            } catch (Exception ignored) {
                // provider not usable with the granted precision
            }
        }
        if (best != null && System.currentTimeMillis() - best.getTime() < FRESH_FIX_MS) {
            deliver(best);
            return;
        }

        final String provider = pickProvider(enabled);
        final Location stale = best;
        if (provider == null) {
            if (stale != null) {
                deliver(stale);
            } else {
                locationError("off");
            }
            return;
        }

        // Whichever comes first wins: a fresh fix or the timeout.
        final boolean[] done = {false};
        final Runnable giveUp = () -> {
            if (done[0]) {
                return;
            }
            done[0] = true;
            if (stale != null) {
                deliver(stale);
            } else {
                locationError("timeout");
            }
        };
        main.postDelayed(giveUp, FIX_TIMEOUT_MS);

        try {
            if (Build.VERSION.SDK_INT >= 30) {
                lm.getCurrentLocation(provider, null, getMainExecutor(), loc -> {
                    if (done[0]) {
                        return;
                    }
                    if (loc == null) {
                        main.removeCallbacks(giveUp);
                        giveUp.run();
                        return;
                    }
                    done[0] = true;
                    main.removeCallbacks(giveUp);
                    deliver(loc);
                });
            } else {
                lm.requestSingleUpdate(provider, new LocationListener() {
                    @Override
                    public void onLocationChanged(Location loc) {
                        if (done[0] || loc == null) {
                            return;
                        }
                        done[0] = true;
                        main.removeCallbacks(giveUp);
                        deliver(loc);
                    }

                    @Override
                    public void onStatusChanged(String p, int status, Bundle extras) {
                    }

                    @Override
                    public void onProviderEnabled(String p) {
                    }

                    @Override
                    public void onProviderDisabled(String p) {
                    }
                }, Looper.getMainLooper());
            }
        } catch (Exception e) {
            main.removeCallbacks(giveUp);
            giveUp.run();
        }
    }

    /** Sends the fix to the page, with a place name when the geocoder knows one. */
    private void deliver(final Location loc) {
        final double lat = loc.getLatitude();
        final double lon = loc.getLongitude();
        io.execute(() -> {
            String name = "";
            try {
                List<Address> found = new Geocoder(this, new Locale("tr", "TR")).getFromLocation(lat, lon, 1);
                if (found != null && !found.isEmpty()) {
                    Address a = found.get(0);
                    String district = a.getSubAdminArea() != null ? a.getSubAdminArea() : a.getLocality();
                    String province = a.getAdminArea();
                    if (district != null && province != null && !district.equalsIgnoreCase(province)) {
                        name = district + ", " + province;
                    } else if (district != null) {
                        name = district;
                    } else if (province != null) {
                        name = province;
                    }
                }
            } catch (Exception ignored) {
                // no geocoder backend or no connection: the page shows a generic label
            }
            callJs("window.__loc && window.__loc({ok:true,lat:" + lat + ",lon:" + lon
                    + ",name:" + JSONObject.quote(name) + "})");
        });
    }

    // ----------------------------------------------------------------- bridge

    /** Methods the page can call as window.Android.* */
    private class Bridge {

        /** GETs an https URL; answers through window.__native(id, status, body). */
        @JavascriptInterface
        public void fetch(final String id, final String url) {
            io.execute(() -> httpGet(id, url));
        }

        /** Asks for the device position; answers through window.__loc({...}). */
        @JavascriptInterface
        public void getLocation() {
            main.post(MainActivity.this::startLocation);
        }

        @JavascriptInterface
        public void openUrl(final String url) {
            main.post(() -> openExternal(url));
        }

        @JavascriptInterface
        public void share(final String title, final String url) {
            main.post(() -> {
                try {
                    Intent send = new Intent(Intent.ACTION_SEND);
                    send.setType("text/plain");
                    send.putExtra(Intent.EXTRA_TEXT, title + "\n" + url);
                    startActivity(Intent.createChooser(send, null));
                } catch (Exception ignored) {
                    // nothing can receive the share
                }
            });
        }

        /** Paints the system bars to match the page; icons flip with the colour's brightness. */
        @JavascriptInterface
        public void setBars(final String top, final String bottom) {
            main.post(() -> {
                try {
                    int status = Color.parseColor(top);
                    int nav = Color.parseColor(bottom);
                    getWindow().setStatusBarColor(status);
                    getWindow().setNavigationBarColor(nav);
                    View decor = getWindow().getDecorView();
                    int flags = decor.getSystemUiVisibility();
                    flags = Color.luminance(status) > 0.5f
                            ? flags | View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR
                            : flags & ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                    flags = Color.luminance(nav) > 0.5f
                            ? flags | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
                            : flags & ~View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                    decor.setSystemUiVisibility(flags);
                } catch (IllegalArgumentException ignored) {
                    // bad colour string from the page: keep the current bars
                }
            });
        }
    }
}
