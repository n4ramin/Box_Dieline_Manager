/**
 * E2E Verification — PART 7 (Archive + Categories + Settings)
 * Box Dieline Manager
 *
 * همهٔ ادعاها روی dev server واقعی (HTTP) + دیتابیس واقعی (Prisma) اجرا می‌شوند.
 * هیچ Mock یا دادهٔ ساختگی‌ای وجود ندارد؛ داده‌های آزمون با API واقعی ساخته و
 * در پایان کاملاً پاک می‌شوند.
 *
 * اجرا: bun scripts/verify-part7-archive-categories-settings.ts
 */
import { PrismaClient } from "@prisma/client"

const BASE = process.env.VERIFY_BASE_URL ?? "http://localhost:3000"
const db = new PrismaClient()

let passed = 0
let failed = 0
const failures: string[] = []

function ok(condition: boolean, label: string): void {
  if (condition) {
    passed++
    console.log(`  ✓ ${label}`)
  } else {
    failed++
    failures.push(label)
    console.error(`  ✗ ${label}`)
  }
}

interface ApiEnvelope<T> {
  success: boolean
  data?: T
  error?: string
  fieldErrors?: Record<string, string[]>
}

async function api<T>(
  path: string,
  init?: RequestInit,
): Promise<{ status: number; body: ApiEnvelope<T> | null }> {
  const response = await fetch(`${BASE}${path}`, init)
  const body = (await response.json().catch(() => null)) as ApiEnvelope<T> | null
  return { status: response.status, body }
}

function jsonRequest(method: string, payload: unknown): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  }
}

async function main(): Promise<void> {
  console.log(`\n== PART 7 E2E — ${BASE} ==\n`)

  // ---------- پیش‌نیاز: دیتابیس خالی ----------
  const initialCounts = {
    templates: await db.template.count(),
    categories: await db.category.count(),
    files: await db.dielineFile.count(),
  }
  ok(initialCounts.templates === 0 && initialCounts.categories === 0 && initialCounts.files === 0,
    "پیش‌نیاز: دیتابیس در شروع خالی است (۰/۰/۰)")

  // ---------- بخش ۱: Category CRUD ----------
  console.log("\n[۱] دسته‌بندی‌ها — CRUD واقعی")

  const listEmpty = await api<unknown[]>("/api/categories")
  ok(listEmpty.status === 200 && listEmpty.body?.success === true && Array.isArray(listEmpty.body.data),
    "GET /api/categories → 200 و آرایهٔ خالی")

  const catInvalid = await api("/api/categories", jsonRequest("POST", { name: "" }))
  ok(catInvalid.status === 400 && catInvalid.body?.success === false,
    "POST دسته‌بندی با نام خالی → 400")
  ok(typeof catInvalid.body?.fieldErrors?.name?.[0] === "string",
    "خطای نام خالی در fieldErrors برگردانده می‌شود")

  const catA = await api<{ id: string; name: string; _count: { templates: number } }>(
    "/api/categories",
    jsonRequest("POST", { name: "جعبه پیتزا" }),
  )
  ok(catA.status === 201 && catA.body?.success === true && typeof catA.body.data?.id === "string",
    "POST دسته‌بندی «جعبه پیتزا» → 201 + شناسه")
  const catAId = catA.body?.data?.id ?? ""

  const catB = await api<{ id: string; name: string }>(
    "/api/categories",
    jsonRequest("POST", { name: "کارتن تاشو" }),
  )
  ok(catB.status === 201 && typeof catB.body?.data?.id === "string",
    "POST دسته‌بندی «کارتن تاشو» → 201")
  const catBId = catB.body?.data?.id ?? ""

  const catDuplicate = await api("/api/categories", jsonRequest("POST", { name: "جعبه پیتزا" }))
  ok(catDuplicate.status === 409 && (catDuplicate.body?.error ?? "").includes("از قبل وجود دارد"),
    "POST نام تکراری → 409 با پیام فارسی")

  const listTwo = await api<{ id: string; name: string; _count: { templates: number } }[]>("/api/categories")
  ok(listTwo.body?.data?.length === 2, "GET فهرست → دو دسته‌بندی")
  ok(listTwo.body?.data?.every((c) => c._count?.templates === 0) === true,
    "شمارش قالب هر دو دسته‌بندی ۰ است")

  const catBadId = await api("/api/categories/not-a-cuid")
  ok(catBadId.status === 400, "GET شناسهٔ نامعتبر → 400")

  const catMissing = await api("/api/categories/c123456789012345678901234")
  ok(catMissing.status === 404, "GET شناسهٔ ناموجود → 404")

  const catRename = await api<{ id: string; name: string }>(
    `/api/categories/${catBId}`,
    jsonRequest("PATCH", { name: "کارتن تاشو صنعتی" }),
  )
  ok(catRename.status === 200 && catRename.body?.data?.name === "کارتن تاشو صنعتی",
    "PATCH تغییر نام → 200 و نام جدید")

  const catRenameDup = await api(`/api/categories/${catBId}`, jsonRequest("PATCH", { name: "جعبه پیتزا" }))
  ok(catRenameDup.status === 409, "PATCH به نام تکراری → 409")

  // اتصال به Template: قالب با categoryId واقعی
  const t1 = await api<{ id: string; name: string; categoryId: string | null; status: string }>(
    "/api/templates",
    jsonRequest("POST", {
      name: "جعبه پیتزا متوسط",
      length: 300,
      width: 300,
      height: 45,
      quantity: 120,
      code: "PIZ-300",
      categoryId: catAId,
    }),
  )
  ok(t1.status === 201 && t1.body?.data?.categoryId === catAId,
    "ثبت قالب با categoryId → 201 و اتصال واقعی به دسته‌بندی")
  const t1Id = t1.body?.data?.id ?? ""

  const catWithCount = await api<{ _count: { templates: number } }>(`/api/categories/${catAId}`)
  ok(catWithCount.body?.data?._count?.templates === 1, "GET دسته‌بندی → تعداد قالب واقعی ۱")

  const catDeleteGuard = await api(`/api/categories/${catAId}`, { method: "DELETE" })
  ok(catDeleteGuard.status === 409 && (catDeleteGuard.body?.error ?? "").includes("۱ قالب"),
    "DELETE دسته‌بندی دارای قالب → 409 با تعداد واقعی در پیام")

  const catDeleteEmpty = await api(`/api/categories/${catBId}`, { method: "DELETE" })
  ok(catDeleteEmpty.status === 200 && catDeleteEmpty.body?.success === true,
    "DELETE دسته‌بندی خالی → 200 (حذف واقعی)")

  const catDeletedMissing = await api(`/api/categories/${catBId}`)
  ok(catDeletedMissing.status === 404, "GET دسته‌بندی حذف‌شده → 404")

  // قالب بدون دسته‌بندی نامعتبر
  const tBadCat = await api("/api/templates", jsonRequest("POST", {
    name: "جعبه بی‌دسته",
    length: 100,
    width: 100,
    height: 20,
    categoryId: "c999999999999999999999999",
  }))
  ok(tBadCat.status === 400, "ثبت قالب با categoryId ناموجود → 400 (رابطه محفوظ)")

  // ---------- بخش ۲: Archive / Restore ----------
  console.log("\n[۲] بایگانی — انتقال وضعیت با گارد")

  const t2 = await api<{ id: string; name: string; status: string }>(
    "/api/templates",
    jsonRequest("POST", { name: "جعبه دستمالکاغذی", length: 220, width: 110, height: 60, status: "DRAFT" }),
  )
  ok(t2.status === 201 && t2.body?.data?.status === "DRAFT", "ثبت قالب دوم (DRAFT) → 201")
  const t2Id = t2.body?.data?.id ?? ""

  const archBadId = await api("/api/templates/not-a-cuid/archive", { method: "POST" })
  ok(archBadId.status === 400, "POST بایگانی شناسهٔ نامعتبر → 400")

  const archMissing = await api("/api/templates/c123456789012345678901234/archive", { method: "POST" })
  ok(archMissing.status === 404, "POST بایگانی قالب ناموجود → 404")

  const arch1 = await api<{ id: string; status: string; archivedAt: string | null }>(
    `/api/templates/${t1Id}/archive`,
    { method: "POST" },
  )
  ok(arch1.status === 200 && arch1.body?.data?.status === "ARCHIVED",
    "بایگانی قالب اول → 200 و وضعیت ARCHIVED")
  ok(typeof arch1.body?.data?.archivedAt === "string",
    "archivedAt واقعی پس از بایگانی ثبت شد")

  const dbT1Arch = await db.template.findUnique({ where: { id: t1Id }, select: { status: true, archivedAt: true } })
  ok(dbT1Arch?.status === "ARCHIVED" && dbT1Arch.archivedAt instanceof Date,
    "DB: status=ARCHIVED و archivedAt≠null (invariant)")

  const archAgain = await api(`/api/templates/${t1Id}/archive`, { method: "POST" })
  ok(archAgain.status === 409 && (archAgain.body?.error ?? "").includes("از قبل بایگانی"),
    "بایگانی مجدد همان قالب → 409 (گارد انتقال وضعیت)")

  const restoreNonArchived = await api(`/api/templates/${t2Id}/restore`, { method: "POST" })
  ok(restoreNonArchived.status === 409 && (restoreNonArchived.body?.error ?? "").includes("بایگانی نیست"),
    "بازگردانی قالبِ در بایگانی نبودن → 409")

  // فهرست اصلی بایگانی‌شده‌ها را نشان نمی‌دهد
  // (تصمیم طراحی PART 4: excludeArchived فقط در لایهٔ UI اعمال می‌شود؛ API همهٔ وضعیت‌ها را شفاف برمی‌گرداند)
  const listDefault = await api<{ items: { id: string }[]; total: number }>("/api/templates")
  ok(listDefault.body?.data?.items?.some((i) => i.id === t1Id) === true,
    "GET /api/templates (API) همهٔ وضعیت‌ها را شفاف برمی‌گرداند (شامل بایگانی‌شده)")
  const listArchived = await api<{ items: { id: string }[]; total: number }>("/api/templates?status=ARCHIVED")
  ok(listArchived.body?.data?.items?.some((i) => i.id === t1Id) === true,
    "GET /api/templates?status=ARCHIVED شامل همان قالب است")

  // invariant از مسیر PATCH عمومی هم حفظ شود
  const patchToArchived = await api<{ status: string; archivedAt: string | null }>(
    `/api/templates/${t2Id}`,
    jsonRequest("PATCH", { status: "ARCHIVED" }),
  )
  ok(patchToArchived.status === 200 && patchToArchived.body?.data?.archivedAt !== null,
    "PATCH عمومی به ARCHIVED → archivedAt ثبت شد (invariant)")

  const patchBackToDraft = await api<{ status: string; archivedAt: string | null }>(
    `/api/templates/${t2Id}`,
    jsonRequest("PATCH", { status: "DRAFT" }),
  )
  ok(patchBackToDraft.status === 200 && patchBackToDraft.body?.data?.archivedAt === null,
    "PATCH عمومی به DRAFT → archivedAt پاک شد (invariant)")

  const restore1 = await api<{ id: string; status: string; archivedAt: string | null }>(
    `/api/templates/${t1Id}/restore`,
    { method: "POST" },
  )
  ok(restore1.status === 200 && restore1.body?.data?.status === "ACTIVE",
    "بازگردانی قالب اول → 200 و وضعیت ACTIVE (رفتار اعلام‌شده)")

  const dbT1Restore = await db.template.findUnique({ where: { id: t1Id }, select: { status: true, archivedAt: true } })
  ok(dbT1Restore?.status === "ACTIVE" && dbT1Restore.archivedAt === null,
    "DB: پس از بازگردانی status=ACTIVE و archivedAt=null")

  const restoreAgain = await api(`/api/templates/${t1Id}/restore`, { method: "POST" })
  ok(restoreAgain.status === 409, "بازگردانی مجدد (فعال) → 409")

  // قالب ساخته‌شده مستقیماً با وضعیت ARCHIVED
  const t3 = await api<{ id: string; status: string; archivedAt: string | null }>(
    "/api/templates",
    jsonRequest("POST", { name: "جعبه آرشیوی مستقیم", length: 150, width: 150, height: 80, status: "ARCHIVED" }),
  )
  ok(t3.status === 201 && t3.body?.data?.archivedAt !== null,
    "ثبت قالب مستقیماً با وضعیت ARCHIVED → archivedAt واقعی (invariant در create)")
  const t3Id = t3.body?.data?.id ?? ""

  // ---------- بخش ۳: Settings ----------
  console.log("\n[۳] تنظیمات — مشخصات کارگاه")

  const settingsDefault = await api<{
    workshopName: string
    workshopPhone: string
    workshopAddress: string
    updatedAt: string | null
  }>("/api/settings")
  ok(settingsDefault.status === 200 && settingsDefault.body?.success === true,
    "GET /api/settings → 200")
  ok(settingsDefault.body?.data?.workshopName === "" && settingsDefault.body?.data?.updatedAt === null,
    "بدون رکورد: مقادیر خالی و updatedAt=null (خواندن چیزی نمی‌نویسد)")

  const settingsRowsBefore = await db.setting.count()
  ok(settingsRowsBefore === 0, "DB: خواندن تنظیمات رکوردی نساخته است")

  const settingsInvalid = await api("/api/settings", jsonRequest("PUT", { workshopName: "x".repeat(121) }))
  ok(settingsInvalid.status === 400 && typeof settingsInvalid.body?.fieldErrors?.workshopName?.[0] === "string",
    "PUT نام ۱۲۱ کاراکتری → 400 + fieldErrors")

  const settingsEmpty = await api("/api/settings", jsonRequest("PUT", {}))
  ok(settingsEmpty.status === 400, "PUT بدنهٔ خالی → 400 (حداقل یک فیلد)")

  const settingsSave = await api<{ workshopName: string; workshopPhone: string; workshopAddress: string }>(
    "/api/settings",
    jsonRequest("PUT", {
      workshopName: "کارگاه جعبه‌سازی آزمون",
      workshopPhone: "021-12345678",
    }),
  )
  ok(settingsSave.status === 200 && settingsSave.body?.data?.workshopName === "کارگاه جعبه‌سازی آزمون",
    "PUT نام + تلفن → 200 و ذخیرهٔ واقعی")

  const dbSettings = await db.setting.findUnique({ where: { id: 1 } })
  ok(dbSettings !== null && dbSettings.workshopName === "کارگاه جعبه‌سازی آزمون" && dbSettings.workshopPhone === "021-12345678",
    "DB: رکورد settings با مقادیر واقعی ساخته شد")
  ok(dbSettings?.workshopAddress === "", "فیلد ارسال‌نشده (آدرس) به پیش‌فرض خالی ماند")

  // رندر واقعی تنظیمات در سند چاپ
  const printHtml = await fetch(`${BASE}/print/templates`).then((r) => r.text())
  ok(printHtml.includes("کارگاه جعبه‌سازی آزمون") === true,
    "صفحهٔ چاپ گروهی نام کارگاه را از تنظیمات نشان می‌دهد")
  ok(printHtml.includes("021-12345678") === true,
    "تلفن کارگاه در فوتر سند چاپ هست")
  ok(printHtml.includes("dir=\"rtl\"") === true, "سند چاپ RTL است")

  const printSingle = await fetch(`${BASE}/print/template/${t1Id}`).then((r) => r.text())
  ok(printSingle.includes("کارگاه جعبه‌سازی آزمون") === true,
    "صفحهٔ چاپ تک‌قالب هم نام کارگاه را نشان می‌دهد")

  const settingsPageHtml = await fetch(`${BASE}/settings`).then((r) => r.text())
  ok(settingsPageHtml.includes("کارگاه جعبه‌سازی آزمون") === true,
    "صفحهٔ تنظیمات مقدار ذخیره‌شده را نمایش می‌دهد")

  const settingsClear = await api<{ workshopName: string }>(
    "/api/settings",
    jsonRequest("PUT", { workshopName: "", workshopPhone: "", workshopAddress: "" }),
  )
  ok(settingsClear.status === 200 && settingsClear.body?.data?.workshopName === "",
    "PUT رشتهٔ خالی → مقادیر پاک شد (پاک‌سازی واقعی)")

  const printHtmlAfterClear = await fetch(`${BASE}/print/templates`).then((r) => r.text())
  ok(printHtmlAfterClear.includes("کارگاه جعبه‌سازی آزمون") === false,
    "پس از پاک‌سازی، نام کارگاه در سند چاپ نیست (رفتار شرطی واقعی)")

  // ---------- بخش ۴: صفحات SSR ----------
  console.log("\n[۴] صفحات SSR — بایگانی و دسته‌بندی‌ها")

  // بایگانی t3 (وضعیت ARCHIVED) باید در صفحهٔ بایگانی با تاریخ بایگانی دیده شود
  const archivePage = await fetch(`${BASE}/archive`).then((r) => r.text())
  ok(archivePage.includes("جعبه آرشیوی مستقیم") === true,
    "صفحهٔ /archive قالب بایگانی‌شده را نشان می‌دهد")
  ok(archivePage.includes("تاریخ بایگانی") === true, "ستون «تاریخ بایگانی» واقعی در جدول هست")
  ok(archivePage.includes("جعبه پیتزا متوسط") === false,
    "قالب فعال (غیربایگانی) در صفحهٔ بایگانی نیست")

  const templatesPage = await fetch(`${BASE}/templates`).then((r) => r.text())
  ok(templatesPage.includes("جعبه آرشیوی مستقیم") === false,
    "فهرست اصلی قالب بایگانی‌شده را نشان نمی‌دهد")
  ok(templatesPage.includes("جعبه پیتزا متوسط") === true,
    "فهرست اصلی قالب فعال را نشان می‌دهد")

  const categoriesPageHtml = await fetch(`${BASE}/categories`).then((r) => r.text())
  ok(categoriesPageHtml.includes("جعبه پیتزا") === true, "صفحهٔ /categories دسته‌بندی واقعی را نشان می‌دهد")
  ok(categoriesPageHtml.includes(`?categoryId=${catAId}`) === true,
    "لینک واقعی شمارش قالب‌ها به فیلتر دسته‌بندی")

  // ---------- بخش ۵: حذف قالب‌های بایگانی مجاز است (با تأیید در UI) ----------
  console.log("\n[۵] حذف قالب بایگانی‌شده")
  const delArchived = await api(`/api/templates/${t3Id}`, { method: "DELETE" })
  ok(delArchived.status === 200, "DELETE قالب بایگانی‌شده → 200 (حذف واقعی با تأیید صریح)")

  // ---------- پاک‌سازی نهایی ----------
  console.log("\n[پاک‌سازی] حذف داده‌های آزمون با API واقعی")
  for (const id of [t1Id, t2Id]) {
    const del = await api(`/api/templates/${id}`, { method: "DELETE" })
    if (!(del.status === 200)) console.error(`  ! حذف قالب ${id} ناموفق بود`)
  }
  for (const id of [catAId]) {
    const del = await api(`/api/categories/${id}`, { method: "DELETE" })
    if (!(del.status === 200)) console.error(`  ! حذف دسته‌بندی ${id} ناموفق بود`)
  }
  // رکورد تنظیمات آزمون حذف می‌شود تا دیتابیس عیناً مثل ابتدا خالی بماند
  await db.setting.deleteMany({})

  const finalCounts = {
    templates: await db.template.count(),
    categories: await db.category.count(),
    files: await db.dielineFile.count(),
    settings: await db.setting.count(),
  }
  ok(
    finalCounts.templates === 0 && finalCounts.categories === 0 && finalCounts.files === 0 && finalCounts.settings === 0,
    "پاک‌سازی کامل: DB ۰ قالب / ۰ دسته‌بندی / ۰ فایل / ۰ تنظیمات",
  )

  // ---------- نتیجه ----------
  console.log(`\n== نتیجه: ${passed} PASS / ${failed} FAIL ==`)
  if (failed > 0) {
    console.error("ادعاهای شکست‌خورده:")
    for (const failure of failures) console.error(`  - ${failure}`)
    process.exitCode = 1
  }
}

main()
  .catch((error) => {
    console.error("خطای اجرای اسکریپت:", error)
    process.exitCode = 1
  })
  .finally(() => db.$disconnect())
