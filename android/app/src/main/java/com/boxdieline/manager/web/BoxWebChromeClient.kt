package com.boxdieline.manager.web

import android.net.Uri
import android.webkit.ValueCallback
import android.webkit.WebChromeClient

/**
 * پشتیبانی از انتخاب فایل در WebView — برای آپلود خط‌برش (SVG/PNG/JPG/PDF).
 * MainActivity نتیجه را از ActivityResult دریافت و به callback می‌دهد.
 */
class BoxWebChromeClient(
    private val onFileChooser: (ValueCallback<Array<Uri>>) -> Unit,
) : WebChromeClient() {

    override fun onShowFileChooser(
        webView: android.webkit.WebView,
        filePathCallback: ValueCallback<Array<Uri>>,
        fileChooserParams: FileChooserParams,
    ): Boolean {
        onFileChooser(filePathCallback)
        return true
    }
}
