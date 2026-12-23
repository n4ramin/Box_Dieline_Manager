/**
 * راستی‌آزمایی PART 4 — Templates UI + Search + Detail
 *
 * دو لایه واقعی آزموده می‌شود:
 * 1. API فهرست (Sort / جست‌وجوی category / فیلتر / صفحه‌بندی) روی سرور + SQLite واقعی
 * 2. HTML واقعی صفحات SSR (/templates و /templates/[id]) — فیلتر، مرتب‌سازی،
 *    جزئیات، وضعیت‌های خالی/خطا، صفحهٔ 404 اختصاصی و عدم نشت مسیرهای داخلی دیسک
 *
 * در پایان همهٔ داده‌های آزمایشی حذف می‌شوند (DB و Storage خالی می‌مانند).
 *
 * اجرا:
 *   bun scripts/verify-part4-ui.ts                                    → روی dev server پورت 3000
 *   VERIFY_BASE_URL=http://localhost:3100 VERIFY_CHECK_FLIGHT=1 \ 
 *     bun scripts/verify-part4-ui.ts                                   → روی build تولیدی
 * (در production ادعای سخت‌گیرانه‌تر بررسی flight payload هم فعال می‌شود؛ در dev
 *  ردیف‌های profiler ری‌اکت داده‌های سرور را در استریم جاسازی می‌کنند که artifacts
 *  توسعه هستند و در build تولیدی وجود ندارند.)
 */
import { readdir } from "node:fs/promises"
import path from "node:path"

import { PrismaClient } from "@prisma/client"

const db = new PrismaClient()
const BASE = process.env.VERIFY_BASE_URL ?? "http://localhost:3000"
const CHECK_FLIGHT = process.env.VERIFY_CHECK_FLIGHT === "1"
const PREFIX = "P4VERIFY"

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

interface ListEnvelope {
  success: boolean
  data?: {
    items: Array<{ id: string; name: string; quantity: number | null; dielineFile: { id: string } | null }>
    total: number
    pageCount: number
  }
}

async function getJson(path: string): Promise<{ status: number; json: unknown }> {
  const response = await fetch(`${BASE}${path}`, { signal: AbortSignal.timeout(30_000) })
  let json: unknown = null
  try {
    json = await response.json()
  } catch {
    json = null
  }
  return { status: response.status, json }
}

/** دریافت HTML واقعی صفحه (SSR) */
async function getHtml(path: string): Promise<{ status: number; html: string }> {
  const response = await fetch(`${BASE}${path}`, { signal: AbortSignal.timeout(30_000) })
  const html = await response.text()
  return { status: response.status, html }
}

/** DOM واقعی صفحه — بدون payloadهای اسکریپت (همان چیزی که بدون JS رندر می‌شود) */
function domOf(html: string): string {
  return html.replace(/<script[\s\S]*?<\/script>/g, "")
}

/** متن نرمال‌شدهٔ DOM — کامنت‌های مرز متنِ ری‌اکت و فاصله‌های اضافی حذف می‌شود */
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

async function main(): Promise<void> {
  console.log("== پاک‌سازی اولیهٔ داده‌های آزمایشی احتمالی ==")
  await db.template.deleteMany({ where: { code: { startsWith: PREFIX } } })
  await db.category.deleteMany({ where: { name: { startsWith: PREFIX } } })
  assert((await db.template.count()) === 0, "دیتابیس پیش از شروع خالی است (templates)")
  assert((await db.category.count()) === 0, "دیتابیس پیش از شروع خالی است (categories)")

  console.log("== آماده‌سازی دادهٔ واقعی: ۲ دسته‌بندی + ۴ قالب (از طریق API و DB واقعی) ==")
  const catA = await db.category.create({ data: { name: `${PREFIX}-دسته-الف` } })
  const catB = await db.category.create({ data: { name: `${PREFIX}-دسته-ب` } })

  const idAlpha = await createTemplate({
    name: "جعبه آلفا",
    code: `${PREFIX}-A`,
    quantity: 300,
    length: 200,
    width: 150,
    height: 80,
    note: "یادداشت اختصاصی آلفا",
    categoryId: catA.id,
  })
  const idBeta = await createTemplate({
    name: "جعبه بتا",
    code: `${PREFIX}-B`,
    quantity: 500,
    length: 400,
    width: 300,
    height: 200,
    categoryId: catB.id,
    status: "DRAFT",
  })
  const idGamma = await createTemplate({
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

  console.log("== A: API فهرست — Sort و جست‌وجو ==")
  const sortAsc = await getJson("/api/templates?sortBy=quantity&sortDir=asc")
  const sortAscBody = sortAsc.json as ListEnvelope
  const quantities = sortAscBody.success
    ? (sortAscBody.data?.items.map((item) => item.quantity) ?? [])
    : []
  assert(sortAsc.status === 200 && sortAscBody.success === true, "Sort API وضعیت 200", sortAsc.status)
  assert(
    JSON.stringify(quantities) === JSON.stringify([100, 300, 500, 900]),
    "sortBy=quantity:asc ترتیب واقعی درست",
    quantities,
  )

  const sortDesc = await getJson("/api/templates?sortBy=quantity&sortDir=desc")
  const sortDescBody = sortDesc.json as ListEnvelope
  const quantitiesDesc = sortDescBody.success
    ? (sortDescBody.data?.items.map((item) => item.quantity) ?? [])
    : []
  assert(
    JSON.stringify(quantitiesDesc) === JSON.stringify([900, 500, 300, 100]),
    "sortBy=quantity:desc ترتیب معکوس درست",
    quantitiesDesc,
  )

  const sortInvalid = await getJson("/api/templates?sortBy=(SELECT%20sqlite_version())")
  assert(sortInvalid.status === 400, "sortBy خارج از whitelist → 400 (بدون SQL آزاد)", sortInvalid.status)

  const searchByCategory = await getJson(`/api/templates?q=${encodeURIComponent(`${PREFIX}-دسته-الف`)}`)
  const searchByCategoryBody = searchByCategory.json as ListEnvelope
  assert(
    searchByCategoryBody.success === true && searchByCategoryBody.data?.total === 1 &&
      searchByCategoryBody.data.items[0]?.name === "جعبه آلفا",
    "جست‌وجو روی نام دسته‌بندی واقعی کار می‌کند",
    searchByCategoryBody.data,
  )

  const searchByCode = await getJson(`/api/templates?q=${PREFIX}-B`)
  const searchByCodeBody = searchByCode.json as ListEnvelope
  assert(
    searchByCodeBody.success === true && searchByCodeBody.data?.total === 1 &&
      searchByCodeBody.data.items[0]?.name === "جعبه بتا",
    "جست‌وجو روی کد قالب کار می‌کند",
    searchByCodeBody.data,
  )

  const searchMiss = await getJson("/api/templates?q=هیچ‌چیز-موجود-نیست-12345")
  const searchMissBody = searchMiss.json as ListEnvelope
  assert(
    searchMissBody.success === true && searchMissBody.data?.total === 0,
    "جست‌وجوی بی‌نتیجه total=0",
    searchMissBody.data,
  )

  console.log("== B: آپلود واقعی PNG برای آزمایش نشت مسیر در SSR ==")
  const pngBytes = Buffer.from(TINY_PNG_BASE64, "base64")
  const uploadForm = new FormData()
  uploadForm.set("file", new Blob([new Uint8Array(pngBytes)], { type: "image/png" }), "dieline-alpha.png")
  const uploadResponse = await fetch(`${BASE}/api/templates/${idAlpha}/file`, {
    method: "POST",
    body: uploadForm,
    signal: AbortSignal.timeout(30_000),
  })
  const uploadBody = (await uploadResponse.json()) as {
    success: boolean
    data?: { id: string; originalName: string }
  }
  assert(uploadResponse.status === 201 && uploadBody.success === true, "آپلود PNG آزمایشی 201", uploadResponse.status)
  const uploadedFileId = uploadBody.data?.id ?? ""

  const listWithFile = await getJson("/api/templates?status=ACTIVE")
  const listWithFileBody = listWithFile.json as ListEnvelope
  const alphaItem = listWithFileBody.data?.items.find((item) => item.name === "جعبه آلفا")
  assert(
    alphaItem?.dielineFile?.id === uploadedFileId,
    "فهرست شامل dielineFile.id برای سلول جدول است",
    alphaItem,
  )
  assert(
    JSON.stringify(alphaItem ?? {}).includes("storage") === false,
    "فهرست هیچ مسیر ذخیره‌سازی‌ای افشا نمی‌کند",
  )

  console.log("== S: صفحات SSR واقعی ==")
  const listPage = await getHtml("/templates")
  assert(listPage.status === 200, "GET /templates → 200", listPage.status)
  const listDom = domOf(listPage.html)
  const listText = textOf(listPage.html)
  assert(listText.includes("جعبه آلفا"), "فهرست SSR قالب آلفا را نشان می‌دهد")
  assert(listText.includes("جعبه بتا"), "فهرست SSR قالب بتا را نشان می‌دهد")
  assert(listText.includes("قالب جدید"), "دکمهٔ «قالب جدید» در فهرست هست")
  assert(
    !listText.includes("جعبه بایگانی‌شده"),
    "نمای پیش‌فرض، بایگانی‌شده‌ها را نشان نمی‌دهد (صفحهٔ بایگانی مستقل است)",
  )
  assert(!listDom.includes("storage"), "DOM فهرست هیچ مسیر دیسکی ندارد")

  const archivedFiltered = await getHtml("/templates?status=ARCHIVED")
  assert(
    archivedFiltered.status === 200 && archivedFiltered.html.includes("جعبه بایگانی‌شده"),
    "فیلتر status=ARCHIVED در SSR واقعی کار می‌کند",
  )

  const draftFiltered = await getHtml("/templates?status=DRAFT")
  assert(
    draftFiltered.html.includes("جعبه بتا") && !draftFiltered.html.includes("جعبه آلفا"),
    "فیلتر status=DRAFT فقط پیش‌نویس را نشان می‌دهد",
  )

  const searchPage = await getHtml(`/templates?q=${PREFIX}-B`)
  assert(
    searchPage.html.includes("جعبه بتا") && !searchPage.html.includes("جعبه آلفا"),
    "جست‌وجوی SSR روی کد واقعی است",
  )

  const searchCategoryPage = await getHtml(`/templates?q=${encodeURIComponent(`${PREFIX}-دسته-ب`)}`)
  assert(
    searchCategoryPage.html.includes("جعبه بتا") && !searchCategoryPage.html.includes("جعبه گاما"),
    "جست‌وجوی SSR روی نام دسته‌بندی واقعی است",
  )

  const searchEmptyPage = await getHtml("/templates?q=بی‌نتیجه-کامل-xyz")
  assert(
    searchEmptyPage.html.includes("نتیجه‌ای یافت نشد") && searchEmptyPage.html.includes("نمایش همهٔ قالب‌ها"),
    "حالت خالیِ جست‌وجو + لینک حذف فیلترها رندر می‌شود",
  )

  const categoryFilterPage = await getHtml(`/templates?categoryId=${catA.id}`)
  assert(
    categoryFilterPage.html.includes("جعبه آلفا") && !categoryFilterPage.html.includes("جعبه گاما"),
    "فیلتر دسته‌بندی در SSR واقعی است",
  )

  const sortPageAsc = await getHtml("/templates?sortBy=quantity&sortDir=asc")
  const gammaIndex = sortPageAsc.html.indexOf("جعبه گاما")
  const betaIndex = sortPageAsc.html.indexOf("جعبه بتا")
  assert(
    gammaIndex !== -1 && betaIndex !== -1 && gammaIndex < betaIndex,
    "مرتب‌سازی SSR بر اساس تعداد صعودی است (۱۰۰ قبل از ۵۰۰)",
  )

  const sortPageDesc = await getHtml("/templates?sortBy=quantity&sortDir=desc")
  const gammaIndexDesc = sortPageDesc.html.indexOf("جعبه گاما")
  const betaIndexDesc = sortPageDesc.html.indexOf("جعبه بتا")
  assert(
    betaIndexDesc !== -1 && gammaIndexDesc !== -1 && betaIndexDesc < gammaIndexDesc,
    "مرتب‌سازی SSR نزولی معکوس است",
  )

  const maliciousQuery = await getHtml("/templates?sortBy=(SELECT%20sqlite_version())&status=EVIL&page=abc")
  assert(
    maliciousQuery.status === 200 && maliciousQuery.html.includes("جعبه آلفا"),
    "پارامترهای دست‌کاری‌شدهٔ URL → 200 با مقادیر پیش‌فرض (بدون خطای 500)",
  )

  const paginationPage = await getHtml("/templates?page=1&pageSize=2")
  const paginationText = textOf(paginationPage.html)
  function debugContext(needle: string): string {
    const index = paginationText.indexOf(needle)
    return index === -1
      ? `${JSON.stringify(needle)}: NOT FOUND`
      : `${JSON.stringify(needle)}: ...${JSON.stringify(paginationText.slice(Math.max(0, index - 30), index + 70))}...`
  }
  const debugPagination = [
    `htmlLen=${paginationPage.html.length} textLen=${paginationText.length}`,
    debugContext("در مجموع"),
    debugContext("صفحه"),
    debugContext("قالب"),
  ].join(" | ")
  // نمای پیش‌فرض بایگانی‌شده‌ها را مستثنا می‌کند → از ۴ قالب، ۳ قالب در فهرست اصلی است
  assert(
    paginationPage.status === 200 &&
      paginationText.includes("صفحهٔ ۱ از ۲") &&
      paginationText.includes("در مجموع ۳ قالب"),
    "صفحه‌بندی SSR واقعی (صفحهٔ ۱ از ۲، مجموع ۳ غیر بایگانی)",
    debugPagination,
  )

  console.log("== D: صفحهٔ جزئیات واقعی ==")
  const detailPage = await getHtml(`/templates/${idAlpha}`)
  assert(detailPage.status === 200, "GET /templates/[id] → 200", detailPage.status)
  const detailDom = domOf(detailPage.html)
  const detailText = textOf(detailPage.html)
  assert(detailText.includes("جعبه آلفا"), "نام قالب در جزئیات هست")
  assert(detailText.includes("۲۰۰"), "بعد طول (۲۰۰ mm) در جزئیات هست")
  assert(detailText.includes("یادداشت اختصاصی آلفا"), "یادداشت واقعی در جزئیات هست")
  assert(detailText.includes("فایل خط‌برش"), "بخش فایل خط‌برش رندر شده است")
  assert(detailText.includes("در حال دریافت اطلاعات فایل"), "پنل فایل (کلاینت) در حالت بارگذاری اولیه SSR شده است")
  assert(detailText.includes("تاریخ ثبت"), "اطلاعات ثبت (تاریخ) نمایش داده می‌شود")
  assert(detailText.includes(idAlpha), "شناسهٔ واقعی قالب در جزئیات هست")
  assert(
    !detailDom.includes("storage") && !detailDom.includes("/api/files/"),
    "DOM جزئیات هیچ مسیر دیسکی یا مسیر سرو فایل ندارد",
  )
  if (CHECK_FLIGHT) {
    // در production هیچ ردیف profiler وجود ندارد؛ کل استریم باید عاری از مسیر داخلی باشد
    assert(
      !detailPage.html.includes("storage") && !detailPage.html.includes("/api/files/"),
      "flight payload جزئیات در production هم بدون مسیر داخلی است",
    )
  }

  const invalidDetail = await getHtml("/templates/not-a-cuid-at-all")
  assert(invalidDetail.status === 404, "شناسهٔ نامعتبر → 404", invalidDetail.status)

  const missingDetail = await getHtml("/templates/cxxxxxxxxxxxxxxxxxxxxxxxx")
  assert(
    missingDetail.status === 404 && missingDetail.html.includes("قالب مورد نظر یافت نشد"),
    "شناسهٔ معتبرِ ناموجود → 404 با صفحهٔ اختصاصی",
  )

  console.log("== E: ویرایش واقعی و بازتاب فوری در SSR ==")
  const patchResponse = await fetch(`${BASE}/api/templates/${idBeta}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "جعبه بتا ویرایش‌شده" }),
    signal: AbortSignal.timeout(30_000),
  })
  assert(patchResponse.status === 200, "PATCH قالب بتا → 200", patchResponse.status)

  const listAfterPatch = await getHtml("/templates")
  assert(
    textOf(listAfterPatch.html).includes("جعبه بتا ویرایش‌شده"),
    "نام ویرایش‌شده در فهرست SSR دیده می‌شود",
  )
  const detailAfterPatch = await getHtml(`/templates/${idBeta}`)
  const detailAfterPatchText = textOf(detailAfterPatch.html)
  assert(
    detailAfterPatchText.includes("جعبه بتا ویرایش‌شده") && detailAfterPatchText.includes("پیش‌نویس"),
    "جزئیات SSR پس از ویرایش به‌روز است و وضعیت پیش‌نویس را نشان می‌دهد",
  )

  console.log("== پاک‌سازی نهایی: حذف واقعی همهٔ داده‌های آزمایشی ==")
  for (const templateId of [idAlpha, idBeta, idGamma]) {
    const deleteResponse = await fetch(`${BASE}/api/templates/${templateId}`, {
      method: "DELETE",
      signal: AbortSignal.timeout(30_000),
    })
    if (deleteResponse.status !== 200) {
      failures += 1
      console.error(`  FAIL  حذف قالب آزمایشی ${templateId}`)
    }
  }
  // قالب چهارم (بایگانی) مستقیماً از DB پاک می‌شود؛ رفتار آبشاری فایل در part3 پوشش داده شده
  await db.template.deleteMany({ where: { code: { startsWith: PREFIX } } })
  await db.category.deleteMany({ where: { name: { startsWith: PREFIX } } })

  assert((await db.template.count()) === 0, "در پایان هیچ قالبی در DB نیست")
  assert((await db.category.count()) === 0, "در پایان هیچ دسته‌بندی‌ای در DB نیست")
  assert((await db.dielineFile.count()) === 0, "در پایان هیچ فایلی در DB نیست")

  const storageRoot = process.env.DIELINE_STORAGE_DIR ?? path.join(process.cwd(), "storage", "dieline-files")
  const storageEntries = await readdir(storageRoot)
  assert(storageEntries.length === 0, "پوشهٔ Storage هم در پایان خالی است", storageEntries)

  console.log("")
  if (failures === 0) {
    console.log("✅ نتیجه: همهٔ ادعاهای PART 4 با موفقیت تأیید شدند.")
  } else {
    console.error(`❌ نتیجه: ${failures} ادعا ناموفق بود.`)
    process.exitCode = 1
  }
}

main()
  .catch((error) => {
    console.error("اجرای راستی‌آزمایی با خطای کلی متوقف شد:", error)
    process.exitCode = 1
  })
  .finally(() => db.$disconnect())
