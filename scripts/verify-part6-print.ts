/**
 * راستی‌آزمایی PART 6 — Printing
 *
 * دو لایهٔ واقعی آزموده می‌شود:
 * 1. SSR واقعی صفحات چاپ (/print/template/[id] و /print/templates) روی SQLite:
 *    چاپ تک‌قالب، چاپ همه/فیلترشده، فیلترهای whitelist، 404 واقعی، حالت خالی،
 *    وجود پیش‌نمایش فایل از مسیر عمومی و عدم نشت مسیرهای داخلی دیسک
 * 2. دیتابیس واقعی: تطابق نتایج با COUNT مستقیم Prisma و پاک‌سازی کامل
 *
 * هیچ داده ساختگی‌ای استفاده نمی‌شود؛ دادهٔ آزمایشی از API واقعی ساخته و در
 * پایان به‌طور کامل حذف می‌شود (DB و Storage خالی می‌مانند).
 *
 * اجرا: bun scripts/verify-part6-print.ts   (روی dev server پورت 3000)
 */
import { readdirSync } from "node:fs"
import path from "node:path"

import { PrismaClient } from "@prisma/client"

const db = new PrismaClient()
const BASE = process.env.VERIFY_BASE_URL ?? "http://localhost:3000"
const PREFIX = "P6VERIFY"

const TINY_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="

let failures = 0
function assert(condition: boolean, label: string, extra?: unknown): void {
  if (condition) {
    console.log(`  PASS  ${label}`)
  } else {
    failures += 1
    console.error(`  FAIL  ${label}${extra !== undefined ? ` → ${JSON.stringify(extra).slice(0, 300)}` : ""}`)
  }
}

async function getHtml(pathname: string): Promise<{ status: number; html: string }> {
  const response = await fetch(`${BASE}${pathname}`, { signal: AbortSignal.timeout(30_000) })
  const html = await response.text()
  return { status: response.status, html }
}

/** DOM واقعی صفحه — بدون payloadهای اسکریپت */
function domOf(html: string): string {
  return html.replace(/<script[\s\S]*?<\/script>/g, "")
}

/** متن نرمال‌شدهٔ DOM */
function textOf(html: string): string {
  return domOf(html)
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/\s+/g, " ")
}

async function createTemplate(input: Record<string, unknown>): Promise<string> {
  const response = await fetch(`${BASE}/api/templates`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
    signal: AbortSignal.timeout(30_000),
  })
  const body = (await response.json()) as { success: boolean; data?: { id: string } }
  if (response.status !== 201 || !body.success || !body.data) {
    throw new Error(`ساخت قالب آزمایشی ناموفق بود: ${response.status}`)
  }
  return body.data.id
}

async function deleteTemplateViaApi(id: string): Promise<void> {
  const response = await fetch(`${BASE}/api/templates/${id}`, {
    method: "DELETE",
    signal: AbortSignal.timeout(30_000),
  })
  if (response.status !== 200) {
    throw new Error(`حذف قالب آزمایشی ${id} ناموفق بود: ${response.status}`)
  }
}

async function uploadPng(templateId: string): Promise<string> {
  const pngBytes = Buffer.from(TINY_PNG_BASE64, "base64")
  const form = new FormData()
  form.set("file", new Blob([new Uint8Array(pngBytes)], { type: "image/png" }), "dieline-p6.png")
  const response = await fetch(`${BASE}/api/templates/${templateId}/file`, {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(30_000),
  })
  const body = (await response.json()) as { success: boolean; data?: { id: string } }
  if (response.status !== 201 || !body.success || !body.data) {
    throw new Error(`آپلود فایل آزمایشی ناموفق بود: ${response.status}`)
  }
  return body.data.id
}

function storageFileCount(): number {
  const dir = path.join(process.cwd(), "storage", "dieline-files")
  try {
    return readdirSync(dir).filter((entry) => entry !== ".gitkeep").length
  } catch {
    return 0
  }
}

async function main(): Promise<void> {
  console.log("== پاک‌سازی اولیهٔ داده‌های آزمایشی احتمالی (از طریق API واقعی) ==")
  const leftovers = await db.template.findMany({
    where: { code: { startsWith: PREFIX } },
    select: { id: true },
  })
  for (const row of leftovers) await deleteTemplateViaApi(row.id)
  await db.category.deleteMany({ where: { name: { startsWith: PREFIX } } })
  assert((await db.template.count()) === 0, "دیتابیس پیش از شروع خالی است (templates)")
  assert((await db.category.count()) === 0, "دیتابیس پیش از شروع خالی است (categories)")
  assert((await db.dielineFile.count()) === 0, "دیتابیس پیش از شروع خالی است (files)")
  assert(storageFileCount() === 0, "Storage پیش از شروع خالی است")

  // نرمال‌سازی پیش‌شرط تنظیمات چاپ (PART 13): رکورد واقعی کاربر ممکن است Toggleهایی
  // خاموش کرده باشد (انتخاب مشروع کاربر)؛ برای تعیین‌بودن سند آزمون، پیش‌فرض‌های
  // اسکیما اعمال و رکورد واقعی در پایان دقیقاً بازگردانی می‌شود.
  const originalPrintSettings = await db.printSettings.findUnique({ where: { id: "print-settings" } })
  const printDefaults = {
    showPageTitle: true, showManagementSubtitle: true, showTopPrintMeta: true,
    showTemplateName: true, showTemplateCode: true, showStatusBadge: true,
    showDimensions: true, showOrderQuantity: true, showCategory: true,
    showCreatedDate: true, showDescription: true, showDielineSection: true,
    showDielinePreview: true, showDielineFileName: true, showDielineFileType: true,
    showDielineFileSize: true, showCustomer: false, showPrice: false,
    showFooterPrintDate: true, showFooterBranding: true, showFooterVersion: true,
    hideEmptyFields: false, customHeaderText: null, customFooterText: null,
  }
  await db.printSettings.upsert({
    where: { id: "print-settings" },
    update: { ...printDefaults },
    create: { id: "print-settings", ...printDefaults },
  })

  console.log("== A: حالت خالی واقعی ==")
  const emptyAll = await getHtml("/print/templates")
  assert(emptyAll.status === 200, "GET /print/templates (خالی) → 200", emptyAll.status)
  const emptyAllText = textOf(emptyAll.html)
  assert(emptyAllText.includes("قالبی برای چاپ وجود ندارد"), "حالت خالی چاپ گروهی صادقانه است")
  assert(!emptyAllText.includes("برگهٔ چاپ قالب"), "در حالت خالی هیچ برگهٔ ساختگی‌ای رندر نمی‌شود")

  const emptySingle = await getHtml("/print/template/cm nonexistent")
  assert(emptySingle.status === 404, "شناسهٔ نامعتبر (فضا) → 404 واقعی", emptySingle.status)

  console.log("== B: درج واقعی داده از طریق API — ۱ دسته + ۳ قالب + ۱ فایل ==")
  const cat = await db.category.create({ data: { name: `${PREFIX}-دسته-چاپ` } })
  const idAlpha = await createTemplate({
    name: `${PREFIX} جعبه آلفا`,
    code: `${PREFIX}-A`,
    quantity: 250,
    length: 350,
    width: 350,
    height: 50,
    note: "برش با خط‌چین داخلی؛ تست چاپ تک‌قالب.",
    categoryId: cat.id,
  })
  await createTemplate({
    name: `${PREFIX} جعبه بتا`,
    code: `${PREFIX}-B`,
    quantity: 1000,
    length: 220,
    width: 110,
    height: 90,
    status: "DRAFT",
  })
  await createTemplate({
    name: `${PREFIX} جعبه بایگانی`,
    code: `${PREFIX}-C`,
    quantity: 90,
    length: 500,
    width: 400,
    height: 300,
    status: "ARCHIVED",
  })
  const fileId = await uploadPng(idAlpha)

  console.log("== C: چاپ تک‌قالب — SSR واقعی ==")
  const single = await getHtml(`/print/template/${idAlpha}`)
  assert(single.status === 200, "GET /print/template/[id] → 200", single.status)
  const singleText = textOf(single.html)
  const singleDom = domOf(single.html)
  assert(singleText.includes("برگهٔ مشخصات قالب"), "عنوان سند «برگهٔ مشخصات قالب» هست")
  assert(singleText.includes(`${PREFIX} جعبه آلفا`), "نام قالب از DB واقعی نمایش داده می‌شود")
  assert(singleText.includes(`${PREFIX}-A`), "کد قالب نمایش داده می‌شود")
  assert(singleText.includes("۳۵۰"), "ابعاد با ارقام فارسی نمایش داده می‌شود")
  assert(singleText.includes("۲۵۰"), "تعداد سفارش نمایش داده می‌شود")
  assert(singleText.includes("برش با خط‌چین داخلی"), "توضیحات قالب نمایش داده می‌شود")
  assert(singleText.includes(`${PREFIX}-دسته-چاپ`), "دسته‌بندی قالب نمایش داده می‌شود")
  assert(singleText.includes("فعال"), "وضعیت قالب نمایش داده می‌شود")
  assert(
    singleDom.includes(`src="/api/files/${fileId}"`),
    "پیش‌نمایش فایل از Route عمومی /api/files سرو می‌شود",
  )
  assert(singleDom.includes("تاریخ چاپ"), "هدر سند شامل تاریخ چاپ است")
  assert(singleDom.includes("نسخه"), "فوتر سند شامل شناسهٔ برنامه است")
  assert(!singleDom.includes("storage"), "DOM چاپ هیچ مسیر دیسکی افشا نمی‌کند")
  assert(singleDom.includes('dir="rtl"'), "سند چاپ RTL است")

  const singleMissing = await getHtml("/print/template/ckaaaaaaaaaaaaaaaaaaaaaaaa")
  assert(singleMissing.status === 404, "قالب ناموجود با cuid معتبر → 404 واقعی", singleMissing.status)

  console.log("== D: چاپ همه — همهٔ وضعیت‌ها، ترتیب الفبایی ==")
  const allPrint = await getHtml("/print/templates")
  assert(allPrint.status === 200, "GET /print/templates (۳ قالب) → 200", allPrint.status)
  const allText = textOf(allPrint.html)
  const allDom = domOf(allPrint.html)
  assert(allText.includes("آلفا"), "چاپ همه شامل آلفا است")
  assert(allText.includes("بتا"), "چاپ همه شامل بتا است")
  assert(allText.includes("بایگانی"), "چاپ همه شامل بایگانی‌شده است (همهٔ وضعیت‌ها)")
  assert(allText.includes("۳ قالب آمادهٔ چاپ"), "تعداد واقعی برگه‌ها اعلام می‌شود")
  assert(allDom.includes("همهٔ وضعیت‌ها"), "توضیح فیلتر فعال در هدر سند هست")
  const idxAlpha = allText.indexOf(`${PREFIX} جعبه آلفا`)
  const idxBeta = allText.indexOf(`${PREFIX} جعبه بتا`)
  const idxArch = allText.indexOf(`${PREFIX} جعبه بایگانی`)
  // ترتیب الفبایی فارسی: «آلفا» (آ) < «بایگانی» (ب‌ا) < «بتا» (ب‌ت)
  assert(
    idxAlpha !== -1 && idxAlpha < idxArch && idxArch < idxBeta,
    "ترتیب برگه‌ها الفبایی (بر اساس نام) است",
    { idxAlpha, idxArch, idxBeta },
  )
  assert(!allDom.includes("storage"), "DOM چاپ گروهی هیچ مسیر دیسکی افشا نمی‌کند")

  console.log("== E: چاپ فیلترشده — status/q با whitelist ==")
  const draftPrint = await getHtml("/print/templates?status=DRAFT")
  const draftText = textOf(draftPrint.html)
  assert(draftPrint.status === 200, "GET /print/templates?status=DRAFT → 200", draftPrint.status)
  assert(draftText.includes("بتا"), "چاپ فیلترشده شامل بتا (DRAFT) است")
  assert(!draftText.includes("آلفا") && !draftText.includes("بایگانی"), "فیلتر وضعیت واقعی اعمال شده است")
  assert(draftText.includes("وضعیت: پیش‌نویس"), "توضیح فیلتر وضعیت در سند هست")

  const qPrint = await getHtml(`/print/templates?q=${encodeURIComponent(`${PREFIX}-A`)}`)
  const qText = textOf(qPrint.html)
  assert(qPrint.status === 200, "GET /print/templates?q= → 200", qPrint.status)
  assert(qText.includes("آلفا"), "جست‌وجوی کد در چاپ گروهی کار می‌کند")
  assert(!qText.includes("بتا"), "فیلتر جست‌وجو واقعی است")

  const invalidPrint = await getHtml("/print/templates?status=(SELECT%20sqlite_version())")
  assert(
    invalidPrint.status === 200 && textOf(invalidPrint.html).includes("۳ قالب آمادهٔ چاپ"),
    "پارامتر status دست‌کاری‌شده نادیده گرفته می‌شود (بدون 500، همهٔ قالب‌ها)",
    invalidPrint.status,
  )

  const dbDraftCount = await db.template.count({ where: { status: "DRAFT" } })
  assert(dbDraftCount === 1, "تطابق با COUNT مستقیم DB برای DRAFT=1", dbDraftCount)

  console.log("== F: پاک‌سازی کامل از طریق API واقعی ==")
  const seeded = await db.template.findMany({
    where: { code: { startsWith: PREFIX } },
    select: { id: true },
  })
  for (const row of seeded) await deleteTemplateViaApi(row.id)
  await db.category.deleteMany({ where: { name: { startsWith: PREFIX } } })

  assert((await db.template.count()) === 0, "پس از پاک‌سازی: ۰ قالب")
  assert((await db.dielineFile.count()) === 0, "پس از پاک‌سازی: ۰ فایل (Cascade)")
  assert((await db.category.count()) === 0, "پس از پاک‌سازی: ۰ دسته‌بندی")
  assert(storageFileCount() === 0, "پس از پاک‌سازی: Storage خالی (حذف واقعی از دیسک)")

  // بازگردانی دقیق رکورد واقعی تنظیمات چاپ کاربر (یا حذف اگر از قبل رکوردی نبود)
  if (originalPrintSettings === null) {
    await db.printSettings.deleteMany({ where: { id: "print-settings" } })
  } else {
    const restored: Record<string, unknown> = { ...originalPrintSettings }
    delete restored.id
    delete restored.updatedAt
    await db.printSettings.update({ where: { id: "print-settings" }, data: restored })
  }

  const finalPage = await getHtml("/print/templates")
  assert(
    finalPage.status === 200 && textOf(finalPage.html).includes("قالبی برای چاپ وجود ندارد"),
    "صفحهٔ چاپ پس از پاک‌سازی به حالت خالی واقعی برگشت",
  )

  console.log(
    failures === 0
      ? `\nنتیجه: همهٔ ادعاها PASS — سیستم چاپ روی دادهٔ واقعی تأیید شد.`
      : `\nنتیجه: ${failures} ادعا FAIL شد.`,
  )
  await db.$disconnect()
  process.exit(failures === 0 ? 0 : 1)
}

main().catch(async (error) => {
  console.error("خطای اجرای اسکریپت:", error)
  await db.$disconnect()
  process.exit(1)
})
