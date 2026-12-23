package com.boxdieline.manager

import android.os.Bundle
import android.view.View
import android.webkit.WebSettings
import android.webkit.WebView
import android.widget.EditText
import androidx.activity.addCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.isVisible
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout
import com.boxdieline.manager.config.Config
import com.boxdieline.manager.web.BoxWebChromeClient
import com.boxdieline.manager.web.BoxWebViewClient

/**
 * فعالیت اصلی — میزبان WebView.
 *
 * - اگر آدرس سرور تنظیم نشده باشد، صفحهٔ تنظیم نشان داده می‌شود.
 * - دکمهٔ back در WebView کار می‌کند (ناوبری داخل اپ).
 * - pull-to-refresh صفحه را دوباره بارگذاری می‌کند.
 * - انتخاب فایل (آپلود خط‌برش) پشتیبانی می‌شود.
 */
class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var swipeRefresh: SwipeRefreshLayout
    private lateinit var errorView: View
    private var fileCallback: android.webkit.ValueCallback<Array<android.net.Uri>>? = null

    private val fileChooserLauncher =
        registerForActivityResult(ActivityResultContracts.GetContent()) { uri ->
            fileCallback?.onReceiveValue(if (uri != null) arrayOf(uri) else null)
            fileCallback = null
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        webView = findViewById(R.id.webView)
        swipeRefresh = findViewById(R.id.swipeRefresh)
        errorView = findViewById(R.id.errorView)

        setupWebView()
        setupBackHandling()
        setupSwipeRefresh()
        findViewById<View>(R.id.retryButton).setOnClickListener { loadApp() }

        if (Config.isConfigured(this)) {
            loadApp()
        } else {
            showSetupDialog()
        }
    }

    private fun setupWebView() {
        with(webView.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = false
            cacheMode = WebSettings.LOAD_DEFAULT
            setSupportZoom(true)
            builtInZoomControls = true
            displayZoomControls = false
        }
        webView.webViewClient = BoxWebViewClient(
            context = this,
            onError = { message ->
                swipeRefresh.isRefreshing = false
                errorView.isVisible = true
                webView.isVisible = false
            },
            onPageLoaded = { swipeRefresh.isRefreshing = false },
        )
        webView.webChromeClient = BoxWebChromeClient { callback ->
            fileCallback = callback
            fileChooserLauncher.launch("*/*")
        }
    }

    private fun setupBackHandling() {
        onBackPressedDispatcher.addCallback(this) {
            if (webView.canGoBack() && webView.isVisible) {
                webView.goBack()
            } else {
                isEnabled = false
                onBackPressedDispatcher.onBackPressed()
            }
        }
    }

    private fun setupSwipeRefresh() {
        swipeRefresh.setOnRefreshListener { loadApp() }
        swipeRefresh.setColorSchemeResources(R.color.teal_accent)
    }

    private fun loadApp() {
        val url = Config.getServerUrl(this)
        if (url.isBlank()) {
            showSetupDialog()
            return
        }
        errorView.isVisible = false
        webView.isVisible = true
        webView.loadUrl(url)
    }

    /** صفحهٔ تنظیم آدرس سرور — فقط بار اول (یا وقتی آدرس پاک شده). */
    private fun showSetupDialog() {
        val input = EditText(this).apply {
            hint = getString(R.string.setup_hint)
            inputType = android.text.InputType.TYPE_TEXT_VARIATION_URI
            setText(Config.getServerUrl(this@MainActivity))
        }
        AlertDialog.Builder(this)
            .setTitle(R.string.setup_title)
            .setMessage(R.string.setup_message)
            .setView(input)
            .setCancelable(false)
            .setPositiveButton(R.string.setup_save) { _, _ ->
                val url = Config.normalize(input.text.toString())
                Config.setServerUrl(this, url)
                loadApp()
            }
            .show()
    }

    override fun onDestroy() {
        webView.destroy()
        super.onDestroy()
    }
}
