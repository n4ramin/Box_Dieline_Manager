# نسخهٔ اندروید — مدیریت قالب جعبه

پوستهٔ Kotlin + WebView برای وب‌اپلیکیشن اصلی. تمام قابلیت‌ها از سرور اجرا می‌شوند.

## ساختار

```
app/src/main/java/com/boxdieline/manager/
├── MainActivity.kt        ناوبری، back، pull-to-refresh
├── config/Config.kt       آدرس سرور + ذخیرهٔ تنظیمات
├── web/BoxWebViewClient.kt
├── web/BoxWebChromeClient.kt   انتخاب فایل برای آپلود
└── util/NetworkUtils.kt
```

## تنظیم آدرس سرور

- در `app/build.gradle.kts` فیلد `APP_URL` را تنظیم کنید، یا
- در اولین اجرا آدرس را در صفحهٔ تنظیم وارد کنید (ذخیره در SharedPreferences).

## ساخت

```bash
gradle assembleDebug
# خروجی: app/build/outputs/apk/debug/app-debug.apk
```

ساخت خودکار با GitHub Actions و انتشار در Releases: ب(docs/ANDROID.md).
