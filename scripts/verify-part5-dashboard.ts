/**
 * راستی‌آزمایی PART 5 — Dashboard
 *
 * دو لایهٔ واقعی آزموده می‌شود:
 * 1. SSR واقعی صفحهٔ /dashboard در برابر SQLite: حالت خالی (صفرهای واقعی)،
 *    آمار شمارشی پس از درج واقعی، «قالب‌های اخیر»، «فعالیت‌های اخیر» و لینک‌ها
 * 2. دیتابیس واقعی: تطابق شمارش‌ها با COUNT مستقیم Prisma و پاک‌سازی کامل دیسک/DB
 *
 * هیچ داده ساختگی‌ای استفاده نمی‌شود؛ دادهٔ آزمایشی از API واقعی ساخته و در
 * پایان به‌طور کامل حذف می‌شود (DB و Storage خالی می‌مانند).
 *
 * اجرا: bun scripts/verify-part5-dashboard.ts   (روی dev server پورت 3000)
 */
import { readdirSync } from "node:fs"
import path from "node:path"

import { PrismaClient } from "@prisma/client"

const db = new PrismaClient()
const BASE = process.env.VERIFY_BASE_URL ?? "http://localhost:3000"
const PREFIX = "P5VERIFY"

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

async function uploadPng(templateId: string): Promise<void> {
  const pngBytes = Buffer.from(TINY_PNG_BASE64, "base64")
  const form = new FormData()
  form.set("file", new Blob([new Uint8Array(pngBytes)], { type: "image/png" }), "dieline-p5.png")
  const response = await fetch(`${BASE}/api/templates/${templateId}/file`, {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(30_000),
  })
  if (response.status !== 201) {
    throw new Error(`آپلود فایل آزمایشی ناموفق بود: ${response.status}`)
  }
}

function storageFileCount(): number {
  const dir = path.join(process.cwd(), "storage", "dieline-files")
  try {
    return readdirSync(dir).filter((entry) => entry !== ".gitkeep").length
  } catch {
    return 0
  }
}

/** برچسب aria-label کارت آماری: «عنوان: عدد — مقصد» */
function statLabel(title: string, faValue: string): string {
  return `${title}: ${faValue} —`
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

  console.log("== A: حالت خالی واقعی — داشبورد با صفرهای واقعی ==")
  const emptyPage = await getHtml("/dashboard")
  assert(emptyPage.status === 200, "GET /dashboard (خالی) → 200", emptyPage.status)
  const emptyText = textOf(emptyPage.html)
  const emptyDom = domOf(emptyPage.html)

  assert(emptyText.includes("نمای کلی سیستم"), "عنوان داشبورد رندر شده است")
  assert(
    emptyText.includes(statLabel("کل قالب‌ها", "۰")),
    "کارت «کل قالب‌ها» = صفر واقعی",
  )
  assert(
    emptyText.includes(statLabel("قالب‌های فعال", "۰")),
    "کارت «قالب‌های فعال» = صفر واقعی",
  )
  assert(
    emptyText.includes(statLabel("پیش‌نویس‌ها", "۰")),
    "کارت «پیش‌نویس‌ها» = صفر واقعی",
  )
  assert(
    emptyText.includes(statLabel("بایگانی‌شده", "۰")),
    "کارت «بایگانی‌شده» = صفر واقعی",
  )
  assert(
    emptyText.includes(statLabel("فایل‌های خط‌برش", "۰")),
    "کارت «فایل‌های خط‌برش» = صفر واقعی",
  )
  assert(
    emptyText.includes(statLabel("دسته‌بندی‌ها", "۰")),
    "کارت «دسته‌بندی‌ها» = صفر واقعی",
  )
  assert(emptyText.includes("هنوز قالبی ثبت نشده است"), "حالت خالی «قالب‌های اخیر» صادقانه است")
  assert(emptyText.includes("فعالیتی ثبت نشده است"), "حالت خالی «فعالیت‌های اخیر» صادقانه است")
  assert(!emptyText.includes("ایجاد شد"), "در حالت خالی هیچ رویداد ساختگی‌ای نیست")
  assert(emptyDom.includes('href="/templates"'), "لینک واقعی به /templates وجود دارد")
  assert(emptyDom.includes('href="/templates?status=ACTIVE"'), "لینک فیلتر فعال واقعی است")
  assert(emptyDom.includes('href="/templates?status=DRAFT"'), "لینک فیلتر پیش‌نویس واقعی است")
  assert(emptyDom.includes('href="/archive"'), "لینک واقعی به /archive وجود دارد")
  assert(emptyDom.includes('href="/categories"'), "لینک واقعی به /categories وجود دارد")
  assert(!emptyDom.includes("storage"), "DOM داشبورد خالی هیچ مسیر دیسکی افشا نمی‌کند")

  console.log("== B: درج واقعی داده از طریق API — ۲ دسته‌بندی + ۴ قالب + ۱ فایل ==")
  const catA = await db.category.create({ data: { name: `${PREFIX}-دسته-الف` } })
  await db.category.create({ data: { name: `${PREFIX}-دسته-ب` } })

  const idAlpha = await createTemplate({
    name: "جعبه آلفا",
    code: `${PREFIX}-A`,
    quantity: 300,
    length: 200,
    width: 150,
    height: 80,
    categoryId: catA.id,
  })
  const idBeta = await createTemplate({
    name: "جعبه بتا",
    code: `${PREFIX}-B`,
    quantity: 500,
    length: 400,
    width: 300,
    height: 200,
    status: "DRAFT",
  })
  await createTemplate({
    name: "جعبه گاما",
    code: `${PREFIX}-C`,
    quantity: 100,
    length: 100,
    width: 100,
    height: 100,
  })
  await createTemplate({
    name: "جعبه بایگانی‌شده",
    code: `${PREFIX}-D`,
    quantity: 900,
    length: 500,
    width: 400,
    height: 300,
    status: "ARCHIVED",
  })
  await uploadPng(idAlpha)

  console.log("== C: تطابق آمار داشبورد با COUNT مستقیم دیتابیس ==")
  const [dbTotal, dbActive, dbDraft, dbArchived, dbFiles, dbCategories] = await Promise.all([
    db.template.count(),
    db.template.count({ where: { status: "ACTIVE" } }),
    db.template.count({ where: { status: "DRAFT" } }),
    db.template.count({ where: { status: "ARCHIVED" } }),
    db.dielineFile.count(),
    db.category.count(),
  ])
  assert(
    [dbTotal, dbActive, dbDraft, dbArchived, dbFiles, dbCategories].join(",") === "4,2,1,1,1,2",
    "COUNT مستقیم DB: کل/فعال/پیش‌نویس/بایگانی/فایل/دسته = 4/2/1/1/1/2",
    [dbTotal, dbActive, dbDraft, dbArchived, dbFiles, dbCategories],
  )

  const dataPage = await getHtml("/dashboard")
  assert(dataPage.status === 200, "GET /dashboard (با داده) → 200", dataPage.status)
  const dataText = textOf(dataPage.html)
  const dataDom = domOf(dataPage.html)

  assert(dataText.includes(statLabel("کل قالب‌ها", "۴")), "کارت «کل قالب‌ها» = ۴ واقعی")
  assert(dataText.includes(statLabel("قالب‌های فعال", "۲")), "کارت «قالب‌های فعال» = ۲ واقعی")
  assert(dataText.includes(statLabel("پیش‌نویس‌ها", "۱")), "کارت «پیش‌نویس‌ها» = ۱ واقعی")
  assert(dataText.includes(statLabel("بایگانی‌شده", "۱")), "کارت «بایگانی‌شده» = ۱ واقعی")
  assert(dataText.includes(statLabel("فایل‌های خط‌برش", "۱")), "کارت «فایل‌های خط‌برش» = ۱ واقعی")
  assert(dataText.includes(statLabel("دسته‌بندی‌ها", "۲")), "کارت «دسته‌بندی‌ها» = ۲ واقعی")

  console.log("== D: قالب‌های اخیر — داده و لینک واقعی ==")
  assert(dataText.includes("جعبه آلفا"), "«قالب‌های اخیر» شامل آلفا است")
  assert(dataText.includes("جعبه بتا"), "«قالب‌های اخیر» شامل بتا است")
  assert(dataText.includes("جعبه گاما"), "«قالب‌های اخیر» شامل گاما است")
  assert(dataText.includes("جعبه بایگانی‌شده"), "«قالب‌های اخیر» شامل بایگانی‌شده است")
  for (const [id, label] of [
    [idAlpha, "آلفا"],
    [idBeta, "بتا"],
  ] as const) {
    assert(
      dataDom.includes(`href="/templates/${id}"`),
      `لینک جزئیات واقعی برای قالب ${label} در DOM هست`,
    )
  }
  assert(dataText.includes("فعال"), "Badge وضعیت «فعال» در قالب‌های اخیر هست")
  assert(dataText.includes("پیش‌نویس"), "Badge وضعیت «پیش‌نویس» در قالب‌های اخیر هست")
  assert(dataText.includes("بایگانی‌شده"), "Badge وضعیت «بایگانی‌شده» در قالب‌های اخیر هست")
  assert(dataText.includes(`${PREFIX}-دسته-الف`), "نام دسته‌بندی واقعی کنار قالب نمایش داده شده است")

  console.log("== E: فعالیت‌های اخیر — فقط رویدادهای واقعی ==")
  assert(dataText.includes("قالب «جعبه آلفا» ایجاد شد"), "رویداد واقعی ایجاد آلفا")
  assert(dataText.includes("قالب «جعبه بتا» ایجاد شد"), "رویداد واقعی ایجاد بتا")
  assert(dataText.includes("قالب «جعبه گاما» ایجاد شد"), "رویداد واقعی ایجاد گاما")
  assert(dataText.includes("قالب «جعبه بایگانی‌شده» ایجاد شد"), "رویداد واقعی ایجاد بایگانی‌شده")
  assert(
    dataText.includes("فایل خط‌برش برای «جعبه آلفا» بارگذاری شد"),
    "رویداد واقعی بارگذاری فایل آلفا",
  )
  assert(!dataText.includes("ویرایش شد"), "پیش از هیچ PATCH، رویداد ویرایش وجود ندارد")
  assert(!dataDom.includes("storage"), "DOM داشبورد (با داده) هیچ مسیر دیسکی افشا نمی‌کند")

  console.log("== F: ویرایش واقعی قالب → رویداد و به‌روز شدن آمار ==")
  const patchResponse = await fetch(`${BASE}/api/templates/${idBeta}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: "ACTIVE" }),
    signal: AbortSignal.timeout(30_000),
  })
  assert(patchResponse.status === 200, "PATCH وضعیت بتا → 200", patchResponse.status)

  const patchedPage = await getHtml("/dashboard")
  const patchedText = textOf(patchedPage.html)
  assert(patchedPage.status === 200, "GET /dashboard بعد از PATCH → 200", patchedPage.status)
  assert(
    patchedText.includes(statLabel("قالب‌های فعال", "۳")),
    "آمار فعال بعد از ویرایش واقعی = ۳",
  )
  assert(
    patchedText.includes(statLabel("پیش‌نویس‌ها", "۰")),
    "آمار پیش‌نویس بعد از ویرایش واقعی = ۰",
  )
  assert(
    patchedText.includes("قالب «جعبه بتا» ویرایش شد"),
    "رویداد «ویرایش شد» از timestamp واقعی updatedAt ساخته شد",
  )
  const updatedIdx = patchedText.indexOf("قالب «جعبه بتا» ویرایش شد")
  const uploadedIdx = patchedText.indexOf("فایل خط‌برش برای «جعبه آلفا» بارگذاری شد")
  assert(
    updatedIdx !== -1 && uploadedIdx !== -1 && updatedIdx < uploadedIdx,
    "ترتیب رویدادها بر اساس زمان واقعی است (ویرایش بتا جدیدتر از بارگذاری آلفا)",
  )

  console.log("== G: پاک‌سازی کامل از طریق API واقعی ==")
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

  const finalPage = await getHtml("/dashboard")
  const finalText = textOf(finalPage.html)
  assert(finalPage.status === 200, "GET /dashboard (پایانی) → 200", finalPage.status)
  assert(finalText.includes(statLabel("کل قالب‌ها", "۰")), "داشبورد پایانی به صفر واقعی برگشت")
  assert(finalText.includes("هنوز قالبی ثبت نشده است"), "حالت خالی پایانی واقعی است")
  assert(finalText.includes("فعالیتی ثبت نشده است"), "فهرست فعالیت‌ها به حالت خالی واقعی برگشت")

  console.log(
    failures === 0
      ? `\nنتیجه: همهٔ ادعاها PASS — داشبورد روی دادهٔ واقعی تأیید شد.`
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
