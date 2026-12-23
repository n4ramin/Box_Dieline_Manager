package com.boxdieline.manager

import android.app.Application
import android.webkit.WebView

/**
 * کلاس Application — مقداردهی اولیهٔ WebView و تنظیمات سراسری.
 */
class BoxApp : Application() {
    override fun onCreate() {
        super.onCreate()
        // دیباگ WebView فقط در نسخهٔ debug فعال است
        if (BuildConfig.DEBUG) {
            WebView.setWebContentsDebuggingEnabled(true)
        }
    }
}
