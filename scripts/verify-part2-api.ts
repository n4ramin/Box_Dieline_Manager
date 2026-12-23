/**
 * راستی‌آزمایی کامل API قالب‌ها — PART 2
 *
 * همهٔ مسیرهای CRUD در برابر dev server واقعی (SQLite واقعی) آزموده می‌شوند:
 * هر ادعا هم در سطح پاسخ HTTP و هم در سطح رکورد دیتابیس کنترل می‌شود.
 * در پایان همهٔ رکوردهای آزمایشی حذف می‌شوند تا دیتابیس تمیز بماند.
 *
 * اجرا: bun scripts/verify-part2-api.ts
 */
import { PrismaClient } from "@prisma/client"

const db = new PrismaClient()
const BASE = "http://localhost:3000"
const TEST_CODE_PREFIX = "P2VERIFY"

interface ApiEnvelopeSuccess<T> { success: true; data: T }
interface ApiEnvelopeFailure { success: false; error: string; fieldErrors?: Record<string, string[]> }
type Envelope<T> = ApiEnvelopeSuccess<T> | ApiEnvelopeFailure

interface TemplateDto {
  id: string
  name: string
  code: string | null
  quantity: number | null
  length: number
  width: number
  height: number
  note: string | null
  status: string
  categoryId: string | null
  fileName: string | null
  fileType: string | null
  fileSize: number | null
  createdAt: string
  updatedAt: string
  category: { id: string; name: string } | null
}

let failures = 0
function assert(condition: boolean, label: string, extra?: unknown): void {
  if (condition) {
    console.log(`  PASS  ${label}`)
  } else {
    failures += 1
    console.error(`  FAIL  ${label}${extra !== undefined ? ` → ${JSON.stringify(extra)}` : ""}`)
  }
}

async function api(
  method: "GET" | "POST" | "PATCH" | "DELETE",
  path: string,
  body?: unknown,
): Promise<{ status: number; json: unknown }> {
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(30_000),
  })
  let json: unknown = null
  try {
    json = await response.json()
  } catch {
    json = null
  }
  return { status: response.status, json }
}

async function main(): Promise<void> {
  console.log("== پاک‌سازی اولیهٔ رکوردهای آزمایشی احتمالی ==")
  await db.template.deleteMany({ where: { code: { startsWith: TEST_CODE_PREFIX } } })
  await db.category.deleteMany({ where: { name: { startsWith: TEST_CODE_PREFIX } } })
  assert((await db.template.count()) === 0, "دیتابیس پیش از شروع خالی است (templates)")
  assert((await db.category.count()) === 0, "دیتابیس پیش از شروع خالی است (categories)")

  console.log("== T1: POST /api/templates — ثبت قالب معتبر ==")
  const t1 = await api("POST", "/api/templates", {
    name: "جعبه تست PART 2",
    code: `${TEST_CODE_PREFIX}-T1`,
    quantity: 500,
    length: 240,
    width: 130,
    height: 90,
    note: "قالب آزمایشی راستی‌آزمایی — در پایان حذف می‌شود",
  })
  const t1body = t1.json as Envelope<TemplateDto>
  assert(t1.status === 201, "کد وضعیت 201", t1)
  assert(t1body.success === true, "پوشش success:true", t1body)
  assert(
    t1body.success && t1body.data.status === "ACTIVE",
    "وضعیت پیش‌فرض ACTIVE",
    t1body,
  )
  const createdId = t1body.success ? t1body.data.id : ""
  const inDb = createdId ? await db.template.findUnique({ where: { id: createdId } }) : null
  assert(inDb !== null, "رکورد واقعاً در SQLite ذخیره شده است")
  assert(inDb?.name === "جعبه تست PART 2", "مقدار name در دیتابیس درست است")
  assert(inDb?.length === 240 && inDb.width === 130 && inDb.height === 90, "ابعاد در دیتابیس درست است")

  console.log("== T2: GET /api/templates — فهرست ==")
  const t2 = await api("GET", "/api/templates")
  const t2body = t2.json as Envelope<{ items: TemplateDto[]; total: number; page: number; pageSize: number; pageCount: number }>
  assert(t2.status === 200 && t2body.success === true, "کد 200 و success", t2)
  assert(t2body.success && t2body.data.total === 1, "total برابر ۱", t2body)
  assert(t2body.success && t2body.data.items[0]?.id === createdId, "قالب ساخته‌شده در فهرست هست")

  console.log("== T3: GET ?q= — جست‌وجوی متنی ==")
  const t3 = await api("GET", "/api/templates?q=" + encodeURIComponent("تست PART"))
  const t3body = t3.json as Envelope<{ total: number }>
  assert(t3.status === 200 && t3body.success && t3body.data.total === 1, "جست‌وجو نتیجهٔ درست داد", t3body)
  const t3miss = await api("GET", "/api/templates?q=" + encodeURIComponent("موجود-نیست-xyz"))
  const t3missBody = t3miss.json as Envelope<{ total: number }>
  assert(t3miss.status === 200 && t3missBody.success && t3missBody.data.total === 0, "جست‌وجوی بی‌نتیجه total=0", t3missBody)

  console.log("== T4: GET ?status= — فیلتر وضعیت ==")
  const t4 = await api("GET", "/api/templates?status=DRAFT")
  const t4body = t4.json as Envelope<{ total: number }>
  assert(t4.status === 200 && t4body.success && t4body.data.total === 0, "فیلتر DRAFT روی قالب ACTIVE خالی است", t4body)
  const t4hit = await api("GET", "/api/templates?status=ACTIVE")
  const t4hitBody = t4hit.json as Envelope<{ total: number }>
  assert(t4hitBody.success && t4hitBody.data.total === 1, "فیلتر ACTIVE قالب را می‌بیند", t4hitBody)

  console.log("== T5: GET /api/templates/[id] — دریافت تک‌رکورد ==")
  const t5 = await api("GET", `/api/templates/${createdId}`)
  const t5body = t5.json as Envelope<TemplateDto>
  assert(t5.status === 200 && t5body.success && t5body.data.id === createdId, "دریافت تک‌رکورد موفق", t5)

  console.log("== T6: شناسهٔ با فرمت نامعتبر → 400 ==")
  const t6 = await api("GET", "/api/templates/not-a-valid-id!!")
  const t6body = t6.json as Envelope<never>
  assert(t6.status === 400 && t6body.success === false, "کد 400 برای شناسهٔ نامعتبر", t6)

  console.log("== T7: شناسهٔ معتبر-but-ناموجود → 404 ==")
  const t7 = await api("GET", "/api/templates/c00000000000000000000000x")
  const t7body = t7.json as Envelope<never>
  assert(t7.status === 404 && t7body.success === false, "کد 404 برای رکورد ناموجود", t7)

  console.log("== T8: POST نامعتبر (نام خالی، بعد منفی) → 400 + fieldErrors ==")
  const t8 = await api("POST", "/api/templates", { name: "", length: -5, width: 10, height: 10 })
  const t8body = t8.json as Envelope<never> & { fieldErrors?: Record<string, string[]> }
  assert(t8.status === 400, "کد 400", t8body)
  assert(Array.isArray(t8body.fieldErrors?.name) && t8body.fieldErrors.name.length > 0, "خطای فیلد name برگشت", t8body)
  assert(Array.isArray(t8body.fieldErrors?.length) && t8body.fieldErrors.length.length > 0, "خطای فیلد length برگشت", t8body)

  console.log("== T9: POST با JSON خراب → 400 ==")
  const badJsonResponse = await fetch(`${BASE}/api/templates`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{this is not json",
    signal: AbortSignal.timeout(30_000),
  })
  const t9body = (await badJsonResponse.json()) as Envelope<never>
  assert(badJsonResponse.status === 400 && t9body.success === false, "کد 400 برای JSON خراب", t9body)

  console.log("== T10: POST با status غیرمجاز → 400 ==")
  const t10 = await api("POST", "/api/templates", {
    name: "تست وضعیت غلط",
    length: 10,
    width: 10,
    height: 10,
    status: "SOMETHING_ELSE",
  })
  const t10body = t10.json as Envelope<never> & { fieldErrors?: Record<string, string[]> }
  assert(t10.status === 400 && Array.isArray(t10body.fieldErrors?.status), "خطای فیلد status برگشت", t10body)

  console.log("== T11: PATCH — ویرایش جزئی نام و وضعیت ==")
  const t11 = await api("PATCH", `/api/templates/${createdId}`, {
    name: "جعبه تست ویرایش‌شده",
    status: "DRAFT",
  })
  const t11body = t11.json as Envelope<TemplateDto>
  assert(t11.status === 200 && t11body.success, "کد 200", t11body)
  assert(
    t11body.success && t11body.data.name === "جعبه تست ویرایش‌شده" && t11body.data.status === "DRAFT",
    "نام و وضعیت در پاسخ به‌روز است",
    t11body,
  )
  const afterPatch = await db.template.findUnique({ where: { id: createdId } })
  assert(afterPatch?.status === "DRAFT", "وضعیت در SQLite واقعاً ذخیره شد", afterPatch)

  console.log("== T12: PATCH با بدنهٔ خالی → 400 ==")
  const t12 = await api("PATCH", `/api/templates/${createdId}`, {})
  const t12body = t12.json as Envelope<never>
  assert(t12.status === 400 && t12body.success === false, "کد 400 برای بدنهٔ خالی", t12body)

  console.log("== T13: PATCH code:null — پاک شدن فیلد اختیاری ==")
  const t13 = await api("PATCH", `/api/templates/${createdId}`, { code: null })
  const t13body = t13.json as Envelope<TemplateDto>
  assert(t13.status === 200 && t13body.success && t13body.data.code === null, "code در پاسخ null شد", t13body)
  const afterClear = await db.template.findUnique({ where: { id: createdId } })
  assert(afterClear?.code === null, "code در SQLite واقعاً null شد", afterClear)

  console.log("== T14: رابطهٔ Category ==")
  const category = await db.category.create({ data: { name: `${TEST_CODE_PREFIX}-CAT` } })
  const t14 = await api("POST", "/api/templates", {
    name: "جعبه با دسته‌بندی",
    code: `${TEST_CODE_PREFIX}-T14`,
    length: 100,
    width: 100,
    height: 100,
    categoryId: category.id,
  })
  const t14body = t14.json as Envelope<TemplateDto>
  assert(t14.status === 201 && t14body.success, "ثبت قالب با categoryId موفق", t14)
  assert(
    t14body.success && t14body.data.category !== null && t14body.data.category.id === category.id,
    "دسته‌بندی در پاسخ include شده است",
    t14body,
  )
  const categoryIdMissing = await api("POST", "/api/templates", {
    name: "جعبه با دستهٔ غیرواقعی",
    length: 100,
    width: 100,
    height: 100,
    categoryId: "c00000000000000000000000x",
  })
  const categoryIdMissingBody = categoryIdMissing.json as Envelope<never> & { fieldErrors?: Record<string, string[]> }
  assert(
    categoryIdMissing.status === 400 && Array.isArray(categoryIdMissingBody.fieldErrors?.categoryId),
    "categoryId ناموجود → 400 با خطای فیلد",
    categoryIdMissingBody,
  )
  const t14clear = await api("PATCH", `/api/templates/${t14body.success ? t14body.data.id : ""}`, { categoryId: null })
  const t14clearBody = t14clear.json as Envelope<TemplateDto>
  assert(
    t14clear.status === 200 && t14clearBody.success && t14clearBody.data.categoryId === null,
    "حذف دسته‌بندی با categoryId:null (SetNull رفتار می‌کند)",
    t14clearBody,
  )

  console.log("== T15: صفحه‌بندی ==")
  await api("POST", "/api/templates", {
    name: "جعبه صفحه‌بندی ۲",
    code: `${TEST_CODE_PREFIX}-P2`,
    length: 100,
    width: 100,
    height: 100,
  })
  await api("POST", "/api/templates", {
    name: "جعبه صفحه‌بندی ۳",
    code: `${TEST_CODE_PREFIX}-P3`,
    length: 100,
    width: 100,
    height: 100,
  })
  const t15 = await api("GET", "/api/templates?pageSize=2&page=2")
  const t15body = t15.json as Envelope<{ items: TemplateDto[]; total: number; pageCount: number }>
  assert(
    t15body.success && t15body.data.total === 4 && t15body.data.items.length === 2 && t15body.data.pageCount === 2,
    "total=4 و صفحهٔ ۲ دقیقاً ۲ آیتم و pageCount=2",
    t15body,
  )

  console.log("== T16: DELETE — حذف واقعی ==")
  const t16 = await api("DELETE", `/api/templates/${createdId}`)
  const t16body = t16.json as Envelope<TemplateDto>
  assert(t16.status === 200 && t16body.success && t16body.data.id === createdId, "حذف موفق با پاسخ رکورد", t16)
  const t16gone = await api("GET", `/api/templates/${createdId}`)
  assert(t16gone.status === 404, "بعد از حذف، GET برمی‌گرداند 404", t16gone.status)
  const dbAfterDelete = await db.template.findUnique({ where: { id: createdId } })
  assert(dbAfterDelete === null, "رکورد واقعاً از SQLite حذف شده است")

  console.log("== پاک‌سازی نهایی و اطمینان از خالی بودن دیتابیس ==")
  await db.template.deleteMany({ where: { code: { startsWith: TEST_CODE_PREFIX } } })
  await db.category.deleteMany({ where: { name: { startsWith: TEST_CODE_PREFIX } } })
  assert((await db.template.count()) === 0, "دیتابیس در پایان خالی است (templates)")
  assert((await db.category.count()) === 0, "دیتابیس در پایان خالی است (categories)")

  if (failures > 0) {
    console.error(`\nنتیجه: ${failures} ادعا شکست خورد`)
    process.exit(1)
  }
  console.log("\nنتیجه: همهٔ ادعاها موفق — CRUD کامل، Validation و Error Handling واقعی تأیید شد")
}

main()
  .catch((error) => {
    console.error("SCRIPT FAILED:", error)
    process.exit(1)
  })
  .finally(() => db.$disconnect())
