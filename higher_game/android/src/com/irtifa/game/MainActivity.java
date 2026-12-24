package com.irtifa.game;

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Oyunu gömülü WebView içinde tam ekran çalıştırır. Ağ izni yoktur. */
public class MainActivity extends Activity {
    private WebView web;
    private boolean awake;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        Window w = getWindow();
        w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams lp = w.getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            w.setAttributes(lp);
        }
        if (Build.VERSION.SDK_INT >= 30) w.setDecorFitsSystemWindows(false);
        createWeb();
        immersive();
    }

    private void createWeb() {
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(11, 7, 7));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setHapticFeedbackEnabled(false);
        web.setLongClickable(true);
        web.setOnLongClickListener(new View.OnLongClickListener() {
            @Override public boolean onLongClick(View v) { return true; }
        });
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        s.setSupportZoom(false);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) { return true; }
            /* Çizim süreci bellek yüzünden kapanırsa uygulama çökmesin, oyun yeniden açılsın. */
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                if (v == web) { v.destroy(); createWeb(); immersive(); }
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(getApplicationContext()), "AndroidBridge");
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
    }

    private void immersive() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.systemBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    private void js(String fn) { web.evaluateJavascript("window." + fn + "&&window." + fn + "()", null); }

    private void sleep() {
        if (!awake) return;
        awake = false;
        js("onAppBackground");
        web.onPause();
        web.pauseTimers();
    }

    private void wake() {
        if (awake) return;
        awake = true;
        web.resumeTimers();
        web.onResume();
        js("onAppForeground");
        immersive();
    }

    @Override protected void onPause() { sleep(); super.onPause(); }
    @Override protected void onStop() { sleep(); super.onStop(); }
    @Override protected void onResume() { super.onResume(); wake(); }
    @Override public void onWindowFocusChanged(boolean has) { super.onWindowFocusChanged(has); if (has) immersive(); }

    @Override
    protected void onDestroy() {
        /* pauseTimers süreç genelidir; yeni etkinlik donuk başlamasın */
        web.resumeTimers();
        web.destroy();
        super.onDestroy();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        web.evaluateJavascript("window.onAndroidBack?window.onAndroidBack():'exit'", new android.webkit.ValueCallback<String>() {
            @Override public void onReceiveValue(String r) { if (r == null || r.contains("exit") || r.equals("null")) finish(); }
        });
    }

    static class Bridge {
        private final Vibrator vib;
        private final SharedPreferences prefs;

        Bridge(Context c) {
            vib = (Vibrator) c.getSystemService(Context.VIBRATOR_SERVICE);
            prefs = c.getSharedPreferences("irtifa", Context.MODE_PRIVATE);
        }

        @JavascriptInterface
        public void vibrate(int ms, int amp) {
            if (vib == null || !vib.hasVibrator() || ms <= 0) return;
            ms = Math.min(ms, 400);
            if (Build.VERSION.SDK_INT >= 26) {
                int a = vib.hasAmplitudeControl() ? Math.max(1, Math.min(255, amp)) : VibrationEffect.DEFAULT_AMPLITUDE;
                vib.vibrate(VibrationEffect.createOneShot(ms, a));
            } else vib.vibrate(ms);
        }

        @JavascriptInterface
        public void saveData(String key, String value) { prefs.edit().putString(key, value).apply(); }

        @JavascriptInterface
        public String loadData(String key) { return prefs.getString(key, ""); }
    }
}
