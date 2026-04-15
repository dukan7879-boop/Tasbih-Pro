package com.graphicshop786.multitoolpro;

import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.view.KeyEvent;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private static final String TAG = "TasbihMainActivity";
    private boolean volumeCounting = true;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Allow the app to show over the lock screen so volume keys work
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        } else {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
                    | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
                    | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
                    | WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD);
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        // Register the TasbihNative interface when the app resumes
        WebView webView = getBridge().getWebView();
        if (webView != null) {
            webView.addJavascriptInterface(new TasbihNativeInterface(), "TasbihNative");
            Log.d(TAG, "TasbihNative interface added");
        }
    }

    // JavaScript Interface for React communication
    public class TasbihNativeInterface {
        @JavascriptInterface
        public void setVolumeCounting(boolean enabled) {
            Log.d(TAG, "setVolumeCounting: " + enabled);
            volumeCounting = enabled;
        }

        @JavascriptInterface
        public String getAppVersion() {
            try {
                return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
            } catch (Exception e) {
                return "1.0.0";
            }
        }

        @JavascriptInterface
        public String getAppId() {
            return getPackageName();
        }

        @JavascriptInterface
        public void onJSReady() {
            Log.d(TAG, "JS Ready signal received");
        }

        // Stubs for other methods called in App.jsx
        @JavascriptInterface public void setSound(boolean enabled) {}
        @JavascriptInterface public void setVibration(boolean enabled) {}
        @JavascriptInterface public void setLimit(int limit) {}
        @JavascriptInterface public void setReminder(int h, int m, String msg) {}
        @JavascriptInterface public void cancelReminder(int h, int m) {}
        // Removed increment() to avoid blocking JS logic in App.jsx
    }

    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (volumeCounting) {
            if (keyCode == KeyEvent.KEYCODE_VOLUME_UP || keyCode == KeyEvent.KEYCODE_VOLUME_DOWN) {
                if (event.getRepeatCount() == 0) {
                    Log.d(TAG, "Volume key pressed: " + keyCode);
                    final WebView webView = getBridge().getWebView();
                    if (webView != null) {
                        webView.post(new Runnable() {
                            @Override
                            public void run() {
                                webView.evaluateJavascript("window.JSBridge.increment();", null);
                            }
                        });
                    }
                }
                return true; // Prevent default volume change behavior
            }
        }
        return super.onKeyDown(keyCode, event);
    }
}
