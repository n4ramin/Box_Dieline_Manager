# نسخهٔ اندروید

اپ اندروید یک پوستهٔ سبک (WebView) حول همین وب‌اپلیکیشن است: تمام قابلیت‌ها از طریق
سرور اجرا می‌شوند و اپ فقط نمایش، آپلود فایل و ناوبری را مدیریت می‌کند.

## ساختار ماژولار

```
android/
├── README.md
├── settings.gradle.kts
├── build.gradle.kts          ← نسخه‌های AGP/Kotlin
├── gradle.properties
├── .gitignore
└── app/
    ├── build.gradle.kts      ← تنظیمات ماژول app (minSdk 24، targetSdk 35)
    ├── proguard-rules.pro
    └── src/main/
        ├── AndroidManifest.xml
        ├── java/com/boxdieline/manager/
        │   ├── MainActivity.kt        ← ناوبری، back، pull-to-refresh
        │   ├── config/Config.kt       ← آدرس سرور + SharedPreferences
        │   ├── web/BoxWebViewClient.kt
        │   ├── web/BoxWebChromeClient.kt  ← انتخاب فایل برای آپلود
        │   └── util/NetworkUtils.kt
        └── res/
            ├── layout/activity_main.xml
            ├── values/strings.xml, colors.xml, themes.xml
            └── mipmap-anydpi-v26/     ← آیکون اپ (vector)
```

## تنظیم آدرس سرور

اپ به یک آدرس نیاز دارد. دو راه:

1. **زمان build (پیشنهادی):** در `android/app/build.gradle.kts` مقدار
   `buildConfigField("String", "APP_URL", ...)` را تغییر دهید.
2. **زمان اجرا:** اگر آدرس خالی باشد، اپ در اولین اجرا یک صفحهٔ تنظیم نشان می‌دهد
   و آدرس را در SharedPreferences ذخیره می‌کند.

## ساخت APK

### راه ۱ — خودکار با GitHub Actions (پیشنهادی)

1. در گیت‌هاب، یک tag بسازید: `git tag v1.0.0 && git push origin v1.0.0`
2. ورک‌فلو `.github/workflows/android-apk.yml` اجرا می‌شود.
3. APK ساخته‌شده در بخش **Releases** همان tag قرار می‌گیرد و قابل دانلود است.

> اجرای دستی هم ممکن است: Actions → Android APK → Run workflow.

### راه ۲ — دستی

```bash
cd android
gradle assembleDebug
# خروجی: android/app/build/outputs/apk/debug/app-debug.apk
```

## نصب APK

فایل APK را از Releases دانلود و روی گوشی نصب کنید (اجازهٔ «نصب از منابع ناشناس» لازم است).

## امضا

APK فعلی با کلید دیباگ امضا می‌شود (برای نصب و تست کافی است).
برای انتشار در فروشگاه‌ها کلید رسمی بسازید و در Secrets گیت‌هاب قرار دهید
(`KEYSTORE_BASE64`، `KEYSTORE_PASSWORD`، `KEY_ALIAS`، `KEY_PASSWORD`)
و بخش signing در `android/app/build.gradle.kts` را فعال کنید.
