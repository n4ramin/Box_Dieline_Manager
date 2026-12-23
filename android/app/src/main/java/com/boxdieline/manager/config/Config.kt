package com.boxdieline.manager.config

import android.content.Context
import com.boxdieline.manager.BuildConfig

/**
 * پیکربندی اپ — آدرس سرور و ذخیرهٔ تنظیمات.
 *
 * ترتیب اولویت آدرس:
 * 1. مقدار ذخیره‌شده در SharedPreferences (از صفحهٔ تنظیم اولین اجرا)
 * 2. فیلد APP_URL از build (قابل تنظیم در app/build.gradle.kts)
 */
object Config {
    private const val PREFS_NAME = "box_prefs"
    private const val KEY_SERVER_URL = "server_url"

    /** آدرس فعلی سرور (رشتهٔ خالی = تنظیم نشده). */
    fun getServerUrl(context: Context): String {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val stored = prefs.getString(KEY_SERVER_URL, null)?.trim().orEmpty()
        return normalize(stored.ifEmpty { BuildConfig.APP_URL })
    }

    fun setServerUrl(context: Context, url: String) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit().putString(KEY_SERVER_URL, url.trim()).apply()
    }

    fun isConfigured(context: Context): Boolean = getServerUrl(context).isNotBlank()

    /** افزودن scheme و حذف اسلش انتهایی برای یکدستی. */
    fun normalize(raw: String): String {
        var url = raw.trim()
        if (url.isEmpty()) return ""
        if (!url.startsWith("http://") && !url.startsWith("https://")) {
            url = "https://$url"
        }
        return url.trimEnd('/')
    }
}
