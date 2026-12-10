package com.kuyruk.app;

import android.animation.ArgbEvaluator;
import android.animation.ValueAnimator;
import android.app.Activity;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.text.Editable;
import android.text.InputFilter;
import android.text.InputType;
import android.text.TextWatcher;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.Window;
import android.view.inputmethod.InputMethodManager;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.util.HashMap;
import java.util.Locale;

public class MainActivity extends Activity {

    // Renkler: [üst, alt] gradyan
    private static final int[] NEUTRAL = {0xFF1B2333, 0xFF0B0F17};
    private static final int[] AJET    = {0xFF2F86FF, 0xFF0A3A8C};
    private static final int[] THY     = {0xFFFF3B4A, 0xFF8E0A16};
    private static final int[] UNKNOWN = {0xFF5B6372, 0xFF2A2F38};

    private final HashMap<String, String> data = new HashMap<>();
    private final HashMap<String, String> types = new HashMap<>();
    private GradientDrawable bg;
    private int[] current = NEUTRAL.clone();
    private ValueAnimator anim;

    private EditText input;
    private TextView airline, detail, hint;
    private LinearLayout card;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        loadData();

        bg = new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, current.clone());
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER_HORIZONTAL);
        root.setBackground(bg);
        root.setPadding(dp(24), dp(64), dp(24), dp(24));

        TextView title = text("KUYRUK SORGU", 14, 0xB3FFFFFF, true);
        title.setLetterSpacing(0.35f);
        root.addView(title);

        TextView sub = text("Son 3 harfi gir", 16, 0x80FFFFFF, false);
        sub.setPadding(0, dp(6), 0, dp(40));
        root.addView(sub);

        // "TC-" ön eki + giriş kutusu
        LinearLayout row = new LinearLayout(this);
        row.setGravity(Gravity.CENTER);
        TextView prefix = text("TC-", 44, 0x66FFFFFF, true);
        prefix.setTypeface(Typeface.create(Typeface.MONOSPACE, Typeface.BOLD));
        row.addView(prefix);

        input = new EditText(this);
        input.setTextSize(TypedValue.COMPLEX_UNIT_SP, 44);
        input.setTypeface(Typeface.create(Typeface.MONOSPACE, Typeface.BOLD));
        input.setTextColor(Color.WHITE);
        input.setHintTextColor(0x33FFFFFF);
        input.setHint("___");
        input.setGravity(Gravity.CENTER);
        input.setLetterSpacing(0.15f);
        input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_CHARACTERS
                | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS | InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD);
        input.setFilters(new InputFilter[]{new InputFilter.AllCaps(), new InputFilter.LengthFilter(3)});
        input.setMinEms(3);
        GradientDrawable box = new GradientDrawable();
        box.setCornerRadius(dp(18));
        box.setColor(0x1FFFFFFF);
        box.setStroke(dp(2), 0x40FFFFFF);
        input.setBackground(box);
        input.setPadding(dp(18), dp(10), dp(18), dp(10));
        row.addView(input);
        root.addView(row);

        // Sonuç kartı
        card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setGravity(Gravity.CENTER);
        GradientDrawable cardBg = new GradientDrawable();
        cardBg.setCornerRadius(dp(28));
        cardBg.setColor(0x26FFFFFF);
        cardBg.setStroke(dp(1), 0x33FFFFFF);
        card.setBackground(cardBg);
        card.setPadding(dp(24), dp(28), dp(24), dp(28));
        LinearLayout.LayoutParams cp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        cp.topMargin = dp(48);
        card.setLayoutParams(cp);

        airline = text("", 52, Color.WHITE, true);
        detail = text("", 18, 0xCCFFFFFF, false);
        detail.setPadding(0, dp(6), 0, 0);
        card.addView(airline);
        card.addView(detail);
        card.setAlpha(0f);
        root.addView(card);

        View spacer = new View(this);
        root.addView(spacer, new LinearLayout.LayoutParams(1, 0, 1f));

        hint = text(data.size() + " uçak kayıtlı  ·  Ekrana dokun: temizle", 13, 0x66FFFFFF, false);
        root.addView(hint);
        root.setOnClickListener(v -> reset());

        setContentView(root);
        styleWindow();

        input.addTextChangedListener(new TextWatcher() {
            public void beforeTextChanged(CharSequence s, int a, int c, int d) {}
            public void onTextChanged(CharSequence s, int a, int c, int d) {}
            public void afterTextChanged(Editable s) { lookup(s.toString()); }
        });
        input.requestFocus();
    }

    private void lookup(String code) {
        if (code.length() < 3) {
            animateTo(NEUTRAL);
            card.animate().alpha(0f).setDuration(150).start();
            return;
        }
        String who = data.get(code);
        String type = types.containsKey(code) ? "  ·  " + types.get(code) : "";
        if ("AJET".equals(who)) {
            show(AJET, "AJet", "TC-" + code + type);
        } else if ("THY".equals(who)) {
            show(THY, "THY", "TC-" + code + type);
        } else {
            show(UNKNOWN, "?", "TC-" + code + " listede yok");
        }
    }

    private void show(int[] colors, String big, String small) {
        animateTo(colors);
        airline.setText(big);
        detail.setText(small);
        card.setScaleX(0.9f);
        card.setScaleY(0.9f);
        card.animate().alpha(1f).scaleX(1f).scaleY(1f).setDuration(260).start();
    }

    private void reset() {
        input.setText("");
        input.requestFocus();
        InputMethodManager imm = (InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
        imm.showSoftInput(input, InputMethodManager.SHOW_IMPLICIT);
    }

    private void animateTo(int[] target) {
        if (anim != null) anim.cancel();
        final int[] from = current.clone();
        final ArgbEvaluator ev = new ArgbEvaluator();
        anim = ValueAnimator.ofFloat(0f, 1f);
        anim.setDuration(350);
        anim.addUpdateListener(a -> {
            float f = (float) a.getAnimatedValue();
            current[0] = (int) ev.evaluate(f, from[0], target[0]);
            current[1] = (int) ev.evaluate(f, from[1], target[1]);
            bg.setColors(current.clone());
            styleWindow();
        });
        anim.start();
    }

    private void styleWindow() {
        if (Build.VERSION.SDK_INT >= 21) {
            Window w = getWindow();
            w.setStatusBarColor(current[0]);
            w.setNavigationBarColor(current[1]);
        }
    }

    private void loadData() {
        try (BufferedReader r = new BufferedReader(new InputStreamReader(getAssets().open("ucaklar.csv"), "UTF-8"))) {
            String line;
            while ((line = r.readLine()) != null) {
                line = line.trim();
                if (line.isEmpty() || line.startsWith("#")) continue;
                String[] p = line.split("[,;\\t]");
                if (p.length < 2) continue;
                String reg = p[0].trim().toUpperCase(Locale.ROOT).replace("TC-", "");
                if (reg.length() > 3) reg = reg.substring(reg.length() - 3);
                data.put(reg, p[1].trim().toUpperCase(Locale.ROOT));
                if (p.length > 2) types.put(reg, p[2].trim());
            }
        } catch (Exception ignored) {}
    }

    private TextView text(String s, int sp, int color, boolean bold) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setTextColor(color);
        t.setGravity(Gravity.CENTER);
        if (bold) t.setTypeface(Typeface.create("sans-serif-black", Typeface.NORMAL));
        return t;
    }

    private int dp(int v) {
        return (int) (v * getResources().getDisplayMetrics().density + 0.5f);
    }
}
