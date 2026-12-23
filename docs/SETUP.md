# نصب و اجرا

## پیش‌نیازها

- Node.js 20+ یا Bun 1.4+
- Prisma CLI (همراه وابستگی‌ها نصب می‌شود)

## نصب

```bash
bun install        # یا npm install
```

پس از نصب، اسکریپت `postinstall` فایل `public/pdf.worker.min.mjs` را از پکیج `pdfjs-dist` می‌سازد
(این فایل تولیدی است و در گیت ذخیره نمی‌شود).

## پایگاه‌داده

```bash
bun run db:migrate   # ساخت/به‌روزرسانی db/custom.db با Prisma Migrate
bun run db:generate  # تولید کلاینت Prisma
```

## اجرا در حالت توسعه

```bash
bun run dev
```

سایت روی `http://localhost:3000` بالا می‌آید. ریشه (`/`) به داشبورد می‌رود.

## ساخت نسخهٔ production

```bash
bun run build
bun run start
```

## پشتیبان‌گیری از داده‌های کاربر

داده‌ها فقط روی همان سیستم هستند (پایگاه‌دادهٔ SQLite + فایل‌های آپلودشده). برای بکاپ:

```bash
bun run backup    # فایل بکاپ در پوشهٔ backups/ ساخته می‌شود
bun run restore   # بازگردانی بکاپ
```

> **مهم:** این داده‌ها عمداً در گیت‌هاب قرار نمی‌گیرند (حریم خصوصی مشتری‌ها).
> در سیستم جدید پس از `git clone` کافی است `db:migrate` اجرا شود؛ داده‌ها با `bun run restore` برمی‌گردند.

## بررسی کیفیت

```bash
bun run typecheck   # TypeScript
bun run lint        # ESLint
bun run test:api    # تست سریع API
```

## رفع مشکلات رایج

| مشکل | راه‌حل |
| --- | --- |
| پورت 3000 اشغال است | `bun run dev -- -p 3001` |
| خطای Prisma بعد از pull | `bun run db:generate` |
| فایل worker PDF پیدا نشد | `node scripts/sync-pdf-worker.mjs` |
| صفحه سفید/500 در پیش‌نمایش | اجرای مجدد `bun run dev`؛ لاگ در `dev.log` |
