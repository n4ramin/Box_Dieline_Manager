# ساختار پروژه

## نمای کلی

```
Box_Dieline_Manager/
├── src/                     ← کد اصلی وب‌اپلیکیشن
│   ├── app/                 ← صفحات و API (Next.js App Router)
│   │   ├── (main)/          ← صفحات اصلی داخل چیدمان داشبورد
│   │   │   ├── dashboard/       آمار و وضعیت سیستم
│   │   │   ├── templates/       قالب‌های جعبه (فهرست/جزئیات)
│   │   │   ├── archive/         قالب‌های آرشیوشده
│   │   │   ├── categories/      دسته‌بندی‌ها
│   │   │   ├── customers/       مشتریان
│   │   │   ├── orders/          سفارش‌ها
│   │   │   ├── invoices/        فاکتورها
│   │   │   └── settings/        تنظیمات کارگاه و چاپ
│   │   ├── print/           ← صفحات چاپ (A4) قالب و فاکتور
│   │   └── api/             ← REST API (templates, customers, orders, invoices, …)
│   ├── components/          ← کامپوننت‌های UI (به تفکیک ماژول)
│   │   ├── templates/ customers/ orders/ invoices/ categories/
│   │   ├── dashboard/ navigation/ print/ settings/ upload/
│   │   └── ui/              ← اجزای پایه (دکمه، دیالوگ، جدول و…)
│   ├── lib/                 ← منطق تجاری (بدون UI)
│   │   ├── templates.ts customers.ts orders.ts invoices.ts
│   │   ├── pricing.ts files.ts print.ts stats.ts
│   │   └── db.ts validation.ts settings.ts …
│   └── hooks/               ← هوک‌های مشترک React
├── prisma/                  ← اسکیمای Prisma + Migrations
├── scripts/                 ← اسکریپت‌های تست و نگهداری
├── android/                 ← نسخهٔ اندروید (Kotlin + WebView)
├── docs/                    ← مستندات (همین پوشه)
├── db/                      ← پایگاه‌دادهٔ SQLite (محلی — در گیت نیست)
├── storage/                 ← فایل‌های آپلودشده (محلی — در گیت نیست)
└── public/                  ← فایل‌های عمومی
```

## لایه‌ها

1. **صفحات (`src/app`)** — فقط دریافت داده و رندر؛ منطق تجاری در آن‌ها نیست.
2. **API (`src/app/api`)** — اعتبارسنجی ورودی با Zod، پاسخ‌های خطای متمرکز، بدون نشت مسیر دیسک.
3. **منطق تجاری (`src/lib`)** — قیمت‌گذاری، فایل‌ها، چاپ، آمار، اعتبارسنجی. مستقل از UI.
4. **کامپوننت‌ها (`src/components`)** — هر ماژول پوشهٔ خودش را دارد؛ اجزای مشترک در `ui/`.

## قواعد مهم

- **ارقام فارسی** در همهٔ خروجی‌های مالی و تاریخ‌ها.
- **RTL** کامل؛ چیدمان با Tailwind (منطق `start/end`).
- **دادهٔ محلی**: پایگاه‌داده SQLite و فایل‌ها روی همان سیستم؛ بکاپ با `bun run backup`.
- **بدون Auth** (محدودیت اعلام‌شده): برنامه برای کارگاه تک‌کاربره طراحی شده است.

## ماژول‌های اصلی

| ماژول | مسیر | توضیح |
| --- | --- | --- |
| قالب‌ها | `src/lib/templates.ts` + `components/templates` | CRUD قالب جعبه، خط‌برش، کد یکتا، آرشیو |
| دسته‌بندی | `src/lib/categories.ts` | دسته‌های قالب |
| مشتریان | `src/lib/customers.ts` | اطلاعات مشتری + تاریخچه |
| سفارش‌ها | `src/lib/orders.ts` | سفارش با ابعاد و تعداد، قیمت خودکار |
| فاکتورها | `src/lib/invoices.ts` | صدور INV-1001+، وضعیت پرداخت، چاپ A4 |
| قیمت‌گذاری | `src/lib/pricing.ts` | محاسبهٔ قیمت بر ابعاد/تعداد |
| فایل‌ها | `src/lib/files.ts` | آپلود/پیش‌نمایش SVG، PNG، JPG، PDF |
| چاپ | `src/lib/print.ts` + `app/print` | برگهٔ A4 قالب و فاکتور با تنظیمات سربرگ/فوتر |
| تنظیمات | `src/lib/settings.ts` | اطلاعات کارگاه + تنظیمات چاپ |
