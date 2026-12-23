package com.boxdieline.manager.web

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient

/**
 * مدیریت ناوبری WebView:
 * - لینک‌های همون میزبان داخل اپ باز می‌شوند.
 * - لینک‌های بیرونی با مرورگر سیستم باز می‌شوند.
 * - خطای بارگذاری → نمایش صفحهٔ خطا با دکمهٔ تلاش مجدد.
 */
class BoxWebViewClient(
    private val context: Context,
    private val onError: (String) -> Unit,
    private val onPageLoaded: () -> Unit,
) : WebViewClient() {

    @SuppressLint("NewApi")
    override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
        val url = request.url.toString()
        val host = Uri.parse(url).host
        val appHost = Uri.parse(view.url ?: "").host
        return if (host != null && host == appHost) {
            false // داخل همان اپ
        } else {
            // لینک بیرونی — مرورگر سیستم
            runCatching {
                context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
            }
            true
        }
    }

    override fun onPageStarted(view: WebView, url: String, favicon: Bitmap?) {
        super.onPageStarted(view, url, favicon)
    }

    override fun onPageFinished(view: WebView, url: String) {
        super.onPageFinished(view, url)
        onPageLoaded()
    }

    override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
        super.onReceivedError(view, request, error)
        if (request.isForMainFrame) {
            onError(error.description?.toString() ?: "خطای شبکه")
        }
    }
}
