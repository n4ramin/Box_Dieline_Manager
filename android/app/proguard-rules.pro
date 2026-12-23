# قواعد ProGuard — فعلاً minify غیرفعال است؛ این فایل برای فعال‌سازی بعدی آماده است
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
