package com.mawaflix.app;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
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
   The app also does full screen: it hides the bars, turns the phone to
   landscape and lets a video (YouTube, Drive) fill the screen, like YouTube.
   If the phone has no working WebView, the app shows a message and a
   button that opens the site in the phone's browser instead of crashing. */
public class MainActivity extends Activity {

    private static final String HOME = "https://isudipto.github.io/mawaflix/";
    private WebView web;
    private FrameLayout root;
    private View customView;
    private WebChromeClient.CustomViewCallback customCallback;
    private WebChromeClient chrome;
    private boolean appFullscreen;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        root = new FrameLayout(this);
        setContentView(root);
        try {
            web = buildWebView(root, state);
        } catch (Throwable problem) {
            showFallback(root, problem);
        }
    }

    private WebView buildWebView(FrameLayout parent, Bundle state) {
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

        chrome = new WebChromeClient() {
            /* A video or an embedded player asked for full screen. */
            @Override
            public void onShowCustomView(View custom, CustomViewCallback callback) {
                if (customView != null) {
                    callback.onCustomViewHidden();
                    return;
                }
                customView = custom;
                customCallback = callback;
                parent.addView(custom, new FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT, Gravity.CENTER));
                applyFullscreen(true);
            }

            @Override
            public void onHideCustomView() {
                hideCustomView();
            }

            /* Allow protected media so Drive and YouTube players can play. */
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        try {
                            request.grant(request.getResources());
                        } catch (Throwable ignored) {
                            /* Deny by doing nothing. */
                        }
                    }
                });
            }
        };

        try {
            view.setWebChromeClient(chrome);
        } catch (Throwable ignored) {
            /* Not needed for the site to work. */
        }
        view.addJavascriptInterface(new AppBridge(), "MawaApp");

        parent.addView(view);
        if (state == null) view.loadUrl(HOME);
        else view.restoreState(state);
        return view;
    }

    /* The web page calls this when its own full screen button is tapped. */
    private class AppBridge {
        @JavascriptInterface
        public void setFullscreen(final boolean on) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (on) {
                        applyFullscreen(true);
                    } else if (customView == null) {
                        applyFullscreen(false);
                    } else {
                        appFullscreen = false;
                    }
                }
            });
        }
    }

    /* Turn the screen to landscape and hide the bars, or go back. */
    private void applyFullscreen(boolean on) {
        appFullscreen = on;
        try {
            setRequestedOrientation(on
                    ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
                    : ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
        } catch (Throwable ignored) {
            /* Some phones refuse the request; the video still plays. */
        }
        View decor = getWindow().getDecorView();
        if (on) {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN
                    | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            if (Build.VERSION.SDK_INT >= 19) {
                decor.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                        | View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
            }
        } else {
            getWindow().clearFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN
                    | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            decor.setSystemUiVisibility(View.SYSTEM_UI_FLAG_VISIBLE);
        }
    }

    private void hideCustomView() {
        if (customView == null) return;
        root.removeView(customView);
        customView = null;
        if (customCallback != null) {
            customCallback.onCustomViewHidden();
            customCallback = null;
        }
        applyFullscreen(appFullscreen);
    }

    private void showFallback(FrameLayout parent, Throwable problem) {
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

        parent.removeAllViews();
        parent.addView(box);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        if (web != null) web.saveState(out);
    }

    @Override
    public void onBackPressed() {
        if (customView != null) {
            hideCustomView();
            return;
        }
        if (appFullscreen) {
            applyFullscreen(false);
            if (web != null) web.evaluateJavascript("window.MawaPlayerExit && window.MawaPlayerExit()", null);
            return;
        }
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }
}
