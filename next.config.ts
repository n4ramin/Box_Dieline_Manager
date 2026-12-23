import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  reactStrictMode: true,
  // هدرهای امنیتی پایه برای همهٔ مسیرها:
  // - nosniff: جلوگیری از MIME-sniffing
  // - Referrer-Policy: نشت URL های داخلی به سایت‌های دیگر محدود می‌شود
  // - Permissions-Policy: دسترسی به سخت‌افزار حساس که برنامه استفاده نمی‌کند بسته می‌شود
  // توجه: هدر محدودکردن iframe (frame-ancestors/X-Frame-Options) عمداً تنظیم نمی‌شود؛
  // پنل پیش‌نمایش این برنامه را در درگاه خود embed می‌کند و هاست میزبانِ آن از این‌جا
  // قابل تشخیص نیست — محدودکردن کورکورانه، پیش‌نمایش را می‌شکند (اعلام‌شده در گزارش).
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
          },
        ],
      },
    ];
  },
  // افشای «X-Powered-By: Next.js» خاموش می‌شود
  poweredByHeader: false,
  // درگاه پیش‌نمایش، مسیرهای صفحه را با ۳۰۱ به شکل «با اسلش» (‎/dashboard/‎) هدایت
  // می‌کند؛ رفتار پیش‌فرض Next (حذف اسلش با ۳۰۸) با آن حلقهٔ بی‌نهایت
  // ERR_TOO_MANY_REDIRECTS می‌ساخت. با این گزینه هر دو شکل مسیر مستقیم سرو
  // می‌شوند (بدون ریدایرکت اضافه روی صفحات و بدون تغییر رفتار مسیرهای API).
  skipTrailingSlashRedirect: true,
  // isomorphic-dompurify (وابسته به jsdom) نباید توسط باندلر در سرور بسته‌بندی شود؛
  // exceljs و jszip (PART 13) هم کتابخانه‌های Node سمت سرورند و خارج از باندل بهتر کار می‌کنند
  serverExternalPackages: ["isomorphic-dompurify", "exceljs", "jszip"],
};

export default nextConfig;
