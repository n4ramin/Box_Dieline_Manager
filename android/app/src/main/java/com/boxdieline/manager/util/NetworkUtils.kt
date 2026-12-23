package com.boxdieline.manager.util

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities

/** بررسی اتصال شبکه — برای پیام خطای دقیق‌تر. */
object NetworkUtils {
    fun isOnline(context: Context): Boolean {
        val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
            ?: return false
        val caps = cm.getNetworkCapabilities(cm.activeNetwork) ?: return false
        return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
    }
}
