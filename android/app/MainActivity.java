package com.mawaflix.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

/* MawaFlix app shell: opens the live site in a WebView.
   If the phone has no working WebView, the app shows a message and a
   button that opens the site in the phone's browser instead of crashing. */
public class MainActivity extends Activity {

    private static final String HOME = "https://isudipto.github.io/mawaflix/";
    private WebView web;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout root = new FrameLayout(this);
        setContentView(root);
        try {
            web = buildWebView(root, state);
        } catch (Throwable problem) {
            showFallback(root, problem);
        }
    }

    private WebView buildWebView(FrameLayout root, Bundle state) {
        WebView view = new WebView(this);
        view.setBackgroundColor(Color.parseColor("#08090d"));
        view.setOverScrollMode(View.OVER_SCROLL_NEVER);
        view.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        WebSettings settings = view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setSupportZoom(false);
        settings.setAllowFileAccess(false);

        view.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String host = uri.getHost();
                if (host != null && host.endsWith("github.io")) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                } catch (Throwable ignored) {
                    return true;
                }
                return true;
            }
        });
        try {
            view.setWebChromeClient(new WebChromeClient());
        } catch (Throwable ignored) {
            /* Not needed for the site to work. */
        }

        root.addView(view);
        if (state == null) view.loadUrl(HOME);
        else view.restoreState(state);
        return view;
    }

    private void showFallback(FrameLayout root, Throwable problem) {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setBackgroundColor(Color.parseColor("#08090d"));
        int pad = (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, 24, getResources().getDisplayMetrics());
        box.setPadding(pad, pad, pad, pad);
        box.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        TextView title = new TextView(this);
        title.setText("MawaFlix cannot start");
        title.setTextColor(Color.WHITE);
        title.setTextSize(20);
        box.addView(title);

        TextView detail = new TextView(this);
        String message = problem.getClass().getSimpleName() + ": " + String.valueOf(problem.getMessage());
        detail.setText(message + "\n\nThe phone's WebView may be missing or switched off. "
                + "Update Android System WebView, or open the site in the browser.");
        detail.setTextColor(Color.parseColor("#aeb0ba"));
        detail.setTextSize(13);
        detail.setPadding(0, pad / 2, 0, pad);
        box.addView(detail);

        Button open = new Button(this);
        open.setText("Open in browser");
        open.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(HOME)));
                } catch (Throwable ignored) {
                    /* Nothing else to try. */
                }
            }
        });
        box.addView(open);

        root.removeAllViews();
        root.addView(box);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        if (web != null) web.saveState(out);
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }
}
