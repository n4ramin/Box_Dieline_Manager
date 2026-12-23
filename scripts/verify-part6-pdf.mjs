/**
 * راستی‌آزمایی واقعی A4 و Page Break خروجی چاپ (PART 6)
 *
 * Playwright با preferCSSPageSize: true — یعنی اندازهٔ کاغذ از قاعدهٔ
 * @page { size: A4 } در print.css گرفته می‌شود (نه تنظیم ابزار).
 * سپس MediaBox و تعداد صفحات PDF تولیدشده بررسی می‌شود:
 * - /print/templates با ۳ قالب → ۳ صفحهٔ A4 (هر قالب یک صفحه = Page Break درست)
 * - /print/template/[id] → ۱ صفحهٔ A4
 * - وجود XObject تصویر در PDF → پیش‌نمایش فایل واقعاً در چاپ آمده است
 */
import { createRequire } from "node:module"
import { readFileSync } from "node:fs"

const requireFromGlobal = createRequire("/home/z/.npm-global/lib/node_modules/")
const { chromium } = requireFromGlobal("playwright")

const BASE = "http://localhost:3000"
const ID_WITH_PNG = process.argv[2]
const ID_WITH_PDF = process.argv[3]

let failures = 0
function assert(condition, label, extra) {
  if (condition) {
    console.log(`  PASS  ${label}`)
  } else {
    failures += 1
    console.error(`  FAIL  ${label}${extra !== undefined ? ` → ${JSON.stringify(extra).slice(0, 200)}` : ""}`)
  }
}

function analyzePdf(path) {
  const buffer = readFileSync(path)
  const text = buffer.toString("latin1")
  const pages = (text.match(/\/Type \/Page[^s]/g) || []).length
  const mediaBox = text.match(/MediaBox\s*\[([^\]]+)\]/)?.[1]?.trim() ?? ""
  const hasImage = text.includes("/Subtype /Image") || text.includes("/Subtype/Image")
  return { pages, mediaBox, hasImage, bytes: buffer.length }
}

/** A4 = 595×842pt (با گرد شدن اعشار مجاز) — MediaBox [x0 y0 width height] */
function isA4(mediaBox) {
  const parts = mediaBox.split(/\s+/).map(Number)
  const w = parts[2]
  const h = parts[3]
  return (
    Number.isFinite(w) && Number.isFinite(h) &&
    Math.abs(w - 595) < 3 && Math.abs(h - 842) < 3
  )
}

const browser = await chromium.launch()
const page = await browser.newPage()

console.log("== PDF چاپ گروهی (۳ قالب) با preferCSSPageSize ==")
await page.goto(`${BASE}/print/templates`, { waitUntil: "networkidle" })
await page.waitForFunction(
  () => {
    const assets = [...document.querySelectorAll("[data-print-asset]")]
    return assets.length > 0 && assets.every((a) => a.getAttribute("data-print-ready") === "true")
  },
  { timeout: 30_000 },
)
await page.pdf({
  path: ".zscripts/verify-part6-print-a4.pdf",
  preferCSSPageSize: true,
  printBackground: true,
})
const group = analyzePdf(".zscripts/verify-part6-print-a4.pdf")
assert(isA4(group.mediaBox), "اندازهٔ کاغذ از @page CSS = A4 (595×842pt)", group.mediaBox)
assert(group.pages === 3, "۳ قالب → ۳ صفحه (Page Break صحیح، بدون ادغام/صفحهٔ اضافه)", group.pages)

console.log("== PDF چاپ تک‌قالب با فایل PNG ==")
await page.goto(`${BASE}/print/template/${ID_WITH_PNG}`, { waitUntil: "networkidle" })
await page.waitForFunction(
  () => {
    const assets = [...document.querySelectorAll("[data-print-asset]")]
    return assets.length > 0 && assets.every((a) => a.getAttribute("data-print-ready") === "true")
  },
  { timeout: 30_000 },
)
await page.pdf({
  path: ".zscripts/verify-part6-print-single.pdf",
  preferCSSPageSize: true,
  printBackground: true,
})
const single = analyzePdf(".zscripts/verify-part6-print-single.pdf")
assert(isA4(single.mediaBox), "برگهٔ تک‌قالب A4", single.mediaBox)
assert(single.pages === 1, "برگهٔ تک‌قالب → ۱ صفحه", single.pages)
assert(single.hasImage, "پیش‌نمایش PNG واقعاً در PDF چاپ شده (XObject تصویر)")

console.log("== PDF چاپ تک‌قالب با فایل PDF (Canvas پی‌دی‌اف‌جی‌اس) ==")
await page.goto(`${BASE}/print/template/${ID_WITH_PDF}`, { waitUntil: "networkidle" })
await page.waitForFunction(
  () => {
    const assets = [...document.querySelectorAll("[data-print-asset]")]
    return assets.length > 0 && assets.every((a) => a.getAttribute("data-print-ready") === "true")
  },
  { timeout: 30_000 },
)
await page.pdf({
  path: ".zscripts/verify-part6-print-pdf-file.pdf",
  preferCSSPageSize: true,
  printBackground: true,
})
const pdfFile = analyzePdf(".zscripts/verify-part6-print-pdf-file.pdf")
assert(isA4(pdfFile.mediaBox), "برگهٔ قالب دارای فایل PDF، A4", pdfFile.mediaBox)
assert(pdfFile.pages === 1, "برگهٔ PDF → ۱ صفحه", pdfFile.pages)
assert(pdfFile.hasImage, "Canvas رندرشدهٔ PDF.js در خروجی چاپ تصویر شده است")

await browser.close()

console.log(
  failures === 0
    ? "\nنتیجه: A4 و Page Break و چاپ پیش‌نمایش‌ها در PDF واقعی تأیید شد."
    : `\nنتیجه: ${failures} ادعا FAIL شد.`,
)
process.exit(failures === 0 ? 0 : 1)
