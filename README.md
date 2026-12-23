# مدیریت قالب جعبه — Box Dieline Manager

نرم‌افزار مدیریت کارگاه چاپ و قطع کارتن: قالب‌های جعبه، خط‌برش، مشتریان، سفارش‌ها و فاکتورها.

## قابلیت‌ها

- **قالب‌های جعبه:** ثبت قالب با کد یکتا، دسته‌بندی، جست‌وجو، آرشیو و بازیابی.
- **خط‌برش:** آپلود SVG/PNG/JPG/PDF، پیش‌نمایش امن، مدیریت فایل‌ها.
- **مشتریان و سفارش‌ها:** ثبت مشتری، سفارش با ابعاد و تعداد، محاسبهٔ قیمت خودکار.
- **فاکتورها:** شمارهٔ خودکار INV-1001+، وضعیت پرداخت، چاپ A4.
- **چاپ:** برگهٔ A4 قالب و فاکتور با تنظیمات سربرگ/فوتر و توگل‌های عمومی/اختصاصی.
- **واردات/صادرات:** انتقال قالب‌ها با Excel.
- **داشبورد:** آمار واقعی و وضعیت سیستم.

## اجرا

```bash
bun install
bun run db:migrate
bun run dev        # http://localhost:3000
```

جزئیات بیشتر: [docs/SETUP.md](docs/SETUP.md)

## ساختار

```
src/app        صفحات و REST API (Next.js App Router)
src/components کامپوننت‌های UI به تفکیک ماژول
src/lib        منطق تجاری (قیمت‌گذاری، فایل‌ها، چاپ، آمار)
prisma/        اسکیمای Prisma + Migrations
android/       نسخهٔ اندروید (Kotlin + WebView)
docs/          مستندات کامل
scripts/       اسکریپت‌های تست و نگهداری
```

معماری کامل: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)

## نسخهٔ اندروید

پروژهٔ اندروید در `android/` قرار دارد. APK با GitHub Actions ساخته و در
[Releases](https://github.com/ramin00542/Box_Dieline_Manager/releases) منتشر می‌شود.

راهنما: [docs/ANDROID.md](docs/ANDROID.md)

## مستندات

- [تاریخچهٔ تغییرات](docs/CHANGELOG.md)
- [نقشهٔ راه](docs/ROADMAP.md)
- [راهنمای پلاگین‌ها](docs/PLUGINS.md)

## نکتهٔ داده‌ها

پایگاه‌دادهٔ SQLite و فایل‌های آپلودشدهٔ کاربر در گیت ذخیره نمی‌شوند (حریم خصوصی).
در نصب جدید پس از clone فقط `bun run db:migrate` لازم است.
