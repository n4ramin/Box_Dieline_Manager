# مستندات پروژه — مدیریت قالب جعبه (Box Dieline Manager)

این پوشه شامل همهٔ مستندات پروژه است. هر فایل مسئول یک موضوع است:

| فایل | موضوع |
| --- | --- |
| [SETUP.md](./SETUP.md) | نصب، اجرا، build و پشتیبان‌گیری |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | ساختار ماژولار پروژه و لایه‌ها |
| [CHANGELOG.md](./CHANGELOG.md) | تاریخچهٔ تغییرات، مشکلات رفع‌شده و به‌روزرسانی‌ها |
| [ROADMAP.md](./ROADMAP.md) | کارهای انجام‌نشده و به‌روزرسانی‌های بعدی |
| [ANDROID.md](./ANDROID.md) | نسخهٔ اندروید، ساخت APK و انتشار در Releases |
| [PLUGINS.md](./PLUGINS.md) | راهنمای پلاگین‌های Figma / Canva / GitHub |
| [WORKLOG.md](./WORKLOG.md) | گزارش گام‌به‌گام اجرای پروژه (لاگ کامل) |

## وضعیت فعلی

- نسخهٔ وب: کامل و قابل اجرا (Next.js 16 + Prisma + SQLite).
- نسخهٔ اندروید: پروژهٔ Kotlin + WebView در پوشهٔ `android/` (ساخت APK با GitHub Actions).
- داده‌های کاربر (پایگاه‌داده و فایل‌های آپلودشده) به‌صورت محلی نگهداری می‌شوند و وارد گیت نمی‌شوند.
