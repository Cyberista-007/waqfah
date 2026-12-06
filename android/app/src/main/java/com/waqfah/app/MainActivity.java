package com.waqfah.app;

import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import java.io.IOException;
import java.io.InputStream;
import java.util.Map;

public class MainActivity extends BridgeActivity {

    private boolean assetExists(String assetPath) {
        try (InputStream is = getAssets().open(assetPath)) {
            return true;
        } catch (IOException e) {
            return false;
        }
    }

    private String resolveDynamicFallbackPath(String path) {
        if (path == null || path.isEmpty() || !path.startsWith("/")) return null;
        // Skip static assets or Next.js internal files
        String lastSegment = path.substring(path.lastIndexOf('/') + 1);
        if (lastSegment.contains(".")) return null;

        String normalized = path.endsWith("/") ? path : path + "/";
        if (assetExists("public" + normalized + "index.html")) {
            return null;
        }

        if (normalized.startsWith("/lectures/") && !normalized.equals("/lectures/")) {
            return "/lectures/default/index.html";
        }
        if (normalized.startsWith("/series/") && !normalized.equals("/series/")) {
            return "/series/default/index.html";
        }
        if (normalized.startsWith("/hadith/") && !normalized.equals("/hadith/")) {
            return "/hadith/default/index.html";
        }
        if (normalized.startsWith("/playlists/") && !normalized.equals("/playlists/")) {
            return "/playlists/default/index.html";
        }
        if (normalized.startsWith("/topics/") && !normalized.equals("/topics/")) {
            return "/topics/default/index.html";
        }
        if (normalized.startsWith("/programs/") && !normalized.equals("/programs/")) {
            if (normalized.endsWith("/lectures/")) return "/programs/default/lectures/index.html";
            if (normalized.endsWith("/series/")) return "/programs/default/series/index.html";
            if (normalized.endsWith("/shorts/")) return "/programs/default/shorts/index.html";
            return "/programs/default/index.html";
        }
        return null;
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().setWebViewClient(new BridgeWebViewClient(getBridge()) {
                @Override
                public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                    Uri url = request != null ? request.getUrl() : null;
                    if (url != null && "localhost".equals(url.getHost()) && request.isForMainFrame()) {
                        final String fallbackPath = resolveDynamicFallbackPath(url.getPath());
                        if (fallbackPath != null) {
                            final Uri fallbackUri = url.buildUpon().path(fallbackPath).clearQuery().build();
                            WebResourceRequest wrappedRequest = new WebResourceRequest() {
                                @Override public Uri getUrl() { return fallbackUri; }
                                @Override public boolean isForMainFrame() { return request.isForMainFrame(); }
                                @Override public boolean isRedirect() { return request.isRedirect(); }
                                @Override public boolean hasGesture() { return request.hasGesture(); }
                                @Override public String getMethod() { return request.getMethod(); }
                                @Override public Map<String, String> getRequestHeaders() { return request.getRequestHeaders(); }
                            };
                            return super.shouldInterceptRequest(view, wrappedRequest);
                        }
                    }
                    return super.shouldInterceptRequest(view, request);
                }
            });

            WebView webView = getBridge().getWebView();
            webView.setLayerType(View.LAYER_TYPE_HARDWARE, null);
            webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
            webView.setVerticalScrollBarEnabled(false);

            WebSettings settings = webView.getSettings();
            settings.setMediaPlaybackRequiresUserGesture(false);
            settings.setDomStorageEnabled(true);
            settings.setDatabaseEnabled(true);
            settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        }

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (getBridge() != null && getBridge().getWebView() != null && getBridge().getWebView().canGoBack()) {
                    getBridge().getWebView().goBack();
                } else {
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                    setEnabled(true);
                }
            }
        });
    }
}
