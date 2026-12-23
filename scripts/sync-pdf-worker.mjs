/**
 * همگام‌سازی Worker کتابخانهٔ PDF.js با نسخهٔ نصب‌شدهٔ pdfjs-dist
 *
 * فایل Worker در build پکیج قرار دارد و باید داخل public/ در دسترس مرورگر باشد
 * تا پیش‌نمایش PDF بدون وابستگی به CDN بیرونی کار کند.
 * نسخهٔ Worker باید دقیقاً با نسخهٔ pdfjs-dist نصب‌شده یکسان باشد؛
 * به همین دلیل این اسکریپت به‌صورت postinstall اجرا می‌شود.
 */
import { copyFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const packageJsonPath = require.resolve("pdfjs-dist/package.json");
const packageDir = path.dirname(packageJsonPath);
const workerSource = path.join(packageDir, "build", "pdf.worker.min.mjs");
const workerTarget = path.join(process.cwd(), "public", "pdf.worker.min.mjs");

if (!existsSync(workerSource)) {
  console.error(`pdf.worker.min.mjs در پکیج pdfjs-dist پیدا نشد: ${workerSource}`);
  process.exit(1);
}

copyFileSync(workerSource, workerTarget);

const version = JSON.parse(require("fs").readFileSync(packageJsonPath, "utf8")).version;
console.log(`PDF.js worker (v${version}) در public/pdf.worker.min.mjs همگام شد.`);
