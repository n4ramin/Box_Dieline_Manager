/**
 * راستی‌آزمایی PART 8 — Security + Performance + Responsive + UX
 *
 * امنیت (پروب واقعی روی dev server):
 * - Path Traversal روی /api/files/[id]
 * - شناسه‌های خراب (تگ اسکریپت، ۵۰۰ کاراکتر) روی چند Route
 * - XSS: قالب با payload اسکریپت → خروجی HTML صفحه هیچ رخداد خامی ندارد
 * - نام فایل مخرب (../..\) → originalName بدون مسیر
 * - SVG مخرب: DOCTYPE/ENTITY → 400؛ script/external-href → Sanitize شده سرو می‌شود
 * - آپلود حجیم (۲۱MB) → 413؛ مغایرت پسوند/MIME → 400؛ JSON خراب → 400 نه 500
 * - هدرهای امنیتی روی صفحات و نبودن X-Powered-By
 * UX/Responsive:
 * - وجود loading.tsx برای همهٔ صفحات dynamic (فایل‌سنجی)
 * - صفحات اصلی 200 و بدون نشت storagePath
 * پاک‌سازی: فقط داده‌های ساخته‌شدهٔ همین اسکریپت حذف می‌شود (دادهٔ واقعی کاربر دست نمی‌خورد).
 *
 * اجرا: bun scripts/verify-part8-security-responsive.ts
 */
import { mkdir, writeFile, unlink } from "node:fs/promises";
import path from "node:path";

import { PrismaClient } from "@prisma/client"

const db = new PrismaClient()
const BASE = "http://localhost:3000"
const TMP_DIR = path.join(process.cwd(), ".zscripts", "part8-tmp")
const TEST_CODE_PREFIX = "P8VERIFY"

let failures = 0
function assert(condition: boolean, label: string, extra?: unknown): void {
  if (condition) {
    console.log(`  PASS  ${label}`)
  } else {
    failures += 1
    console.error(`  FAIL  ${label}${extra !== undefined ? ` → ${typeof extra === "string" ? extra : JSON.stringify(extra)}` : ""}`)
  }
}

async function apiJson(
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  pathName: string,
  body?: BodyInit,
  contentType?: string,
): Promise<{ status: number; body: Record<string, unknown> | null; headers: Headers }> {
  const response = await fetch(`${BASE}${pathName}`, {
    method,
    body,
    headers: contentType ? { "Content-Type": contentType } : undefined,
    signal: AbortSignal.timeout(60_000),
  })
  let parsed: Record<string, unknown> | null = null
  try {
    parsed = (await response.json()) as Record<string, unknown>
  } catch {
    parsed = null
  }
  return { status: response.status, body: parsed, headers: response.headers }
}

async function getPage(pathName: string): Promise<{ status: number; html: string; headers: Headers }> {
  const response = await fetch(`${BASE}${pathName}`, { signal: AbortSignal.timeout(60_000) })
  return { status: response.status, html: await response.text(), headers: response.headers }
}

function templateData(data: unknown): Record<string, unknown> {
  if (typeof data === "object" && data !== null && "id" in data) {
    return data as Record<string, unknown>
  }
  return {}
}

/** شمارش رخداد رشتهٔ خام در HTML صفحه (بدون تفاوت حروف) */
function countOccurrences(haystack: string, needle: string): number {
  let count = 0
  let position = haystack.indexOf(needle)
  while (position !== -1) {
    count += 1
    position = haystack.indexOf(needle, position + 1)
  }
  return count
}

async function main(): Promise<void> {
  console.log("\n[۰] پیش‌شرط: سرور و دادهٔ پیشین")
  const health = await getPage("/api/health")
  assert(health.status === 200, "health endpoint پاسخ 200 می‌دهد")
  // پیش‌پاک‌سازی بقایای احتمالی اجرای قبلی همین اسکریپت (فقط با پیشوند کد آزمون)
  const leftovers = await db.template.findMany({ where: { code: TEST_CODE_PREFIX }, select: { id: true } })
  for (const leftover of leftovers) {
    await fetch(`${BASE}/api/templates/${leftover.id}`, { method: "DELETE" }).catch(() => undefined)
  }
  if (leftovers.length > 0) console.log(`  (پیش‌پاک‌سازی ${leftovers.length} قالب آزمون جامانده از اجرای قبلی)`)
  const beforeTemplates = await db.template.count()
  const beforeFiles = await db.dielineFile.count()

  // ---------- بخش ۱: هدرهای امنیتی ----------
  console.log("\n[۱] هدرهای امنیتی")
  const dash = await getPage("/dashboard")
  assert(dash.status === 200, "صفحه داشبورد 200")
  assert(dash.headers.get("x-content-type-options") === "nosniff", "X-Content-Type-Options: nosniff روی صفحه")
  assert(
    dash.headers.get("referrer-policy") === "strict-origin-when-cross-origin",
    "Referrer-Policy روی صفحه",
  )
  assert((dash.headers.get("permissions-policy") ?? "").includes("camera=()"), "Permissions-Policy روی صفحه")
  assert(dash.headers.get("x-powered-by") === null, "X-Powered-By حذف شده")
  const apiHeaders = await apiJson("GET", "/api/templates?page=1&pageSize=1")
  assert(apiHeaders.headers.get("x-content-type-options") === "nosniff", "nosniff روی API هم هست")
  assert(apiHeaders.headers.get("x-powered-by") === null, "X-Powered-By روی API هم حذف شده")

  // ---------- بخش ۲: Path Traversal و شناسه‌های خراب ----------
  console.log("\n[۲] Path Traversal / شناسه خراب")
  const traversal1 = await apiJson("GET", "/api/files/..%2F..%2F..%2Fetc%2Fpasswd")
  assert(traversal1.status === 400 || traversal1.status === 404, "files با مسیر رمزشده → 400/404", traversal1.status)
  const traversal2 = await fetch(`${BASE}/api/files/../../etc/passwd`).catch(() => null)
  assert(traversal2 !== null && traversal2.status !== 200, "files با مسیر خام → هرگز 200")
  const scriptId = await apiJson("GET", `/api/templates/${encodeURIComponent("<script>alert(1)</script>")}`)
  assert(scriptId.status === 400 || scriptId.status === 404, "شناسهٔ تگ اسکریپت → 400/404", scriptId.status)
  const longId = await apiJson("GET", `/api/templates/${"c".repeat(500)}`)
  assert(longId.status === 400, "شناسهٔ ۵۰۰ کاراکتری → 400", longId.status)
  const badJson = await apiJson("POST", "/api/templates", "{not-valid-json", "application/json")
  assert(badJson.status === 400, "بدنهٔ JSON خراب → 400 (نه 500)", badJson.status)
  const wrongType = await apiJson("POST", "/api/templates", '"just-a-string"', "application/json")
  assert(wrongType.status === 400, "JSON غیرآبجکت → 400", wrongType.status)

  // ---------- بخش ۳: XSS ----------
  console.log("\n[۳] XSS — خروجی صفحه escape می‌شود")
  const xssName = `<script>alert(1)</script><img src=x onerror=alert(2)>`
  const xssCreate = await apiJson(
    "POST",
    "/api/templates",
    JSON.stringify({ name: xssName, code: TEST_CODE_PREFIX, length: 10, width: 20, height: 30 }),
    "application/json",
  )
  assert(xssCreate.status === 201, "ثبت قالب با payload اسکریپت → 201 (ذخیرهٔ بی‌خطر)")
  const xssId = templateData(xssCreate.body?.data).id as string
  const listPage = await getPage("/templates?pageSize=50")
  assert(
    countOccurrences(listPage.html, "<script>alert(1)</script>") === 0,
    "HTML فهرست هیچ تگ اسکریپت خامی از دادهٔ کاربر ندارد",
  )
  assert(
    countOccurrences(listPage.html, "<img src=x onerror") === 0,
    "HTML فهرست هیچ تگ img خامی با onerror ندارد",
  )
  const detailPage = await getPage(`/templates/${xssId}`)
  assert(detailPage.status === 200, "صفحهٔ جزئیات قالبِ payload-دار 200")
  assert(countOccurrences(detailPage.html, "<script>alert(1)</script>") === 0, "جزئیات هم بدون تگ خام")

  // ---------- بخش ۴: فایل — نام مخرب، SVG مخرب، حجم، همخوانی ----------
  console.log("\n[۴] فایل: نام مخرب / SVG مخرب / حجم / همخوانی")
  await mkdir(TMP_DIR, { recursive: true })

  const evilSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><script>alert(1)</script><a xlink:href="https://evil.example"><circle r="4" fill="red"/></a></svg>`
  const evilSvgPath = path.join(TMP_DIR, "evil.svg")
  await writeFile(evilSvgPath, evilSvg, "utf8")

  // نام فایل با مسیر — باید فقط basename تمیزشده ذخیره شود
  const evilBytes = await (await import("node:fs/promises")).readFile(evilSvgPath)
  const maliciousForm = new FormData()
  maliciousForm.append("file", new File([evilBytes as BlobPart], "../../..\\evil-name.svg", { type: "image/svg+xml" }))
  const evilUpload = await fetch(`${BASE}/api/templates/${xssId}/file`, { method: "POST", body: maliciousForm })
  assert(evilUpload.status === 201, "آپلود SVG با نام مخرب → 201 (نام تمیز می‌شود)")
  const evilJson = (await evilUpload.json()) as Record<string, unknown>
  const evilRecord = templateData(evilJson.data)
  const evilFileId = (evilRecord.id as string) ?? ""
  const evilName = String(evilRecord.originalName ?? "")
  assert(!evilName.includes("/") && !evilName.includes("\\") && !evilName.includes(".."), "originalName هیچ کاراکتر مسیری ندارد", evilName)
  const evilServed = await fetch(`${BASE}/api/files/${evilFileId}`)
  const evilServedText = await evilServed.text()
  assert(
    !evilServedText.includes("<script") && !evilServedText.includes("evil.example"),
    "SVG سروشده فاقد script و href بیرونی است (Sanitize واقعی)",
  )
  assert(
    (evilServed.headers.get("content-security-policy") ?? "").includes("sandbox"),
    "SVG با CSP: sandbox سرو می‌شود",
  )

  const doctypeSvg = `<!DOCTYPE svg [<!ENTITY x "x">]><svg xmlns="http://www.w3.org/2000/svg"><text>&x;</text></svg>`
  const doctypeForm = new FormData()
  doctypeForm.append("file", new File([doctypeSvg], "doctype.svg", { type: "image/svg+xml" }))
  const doctypeUpload = await fetch(`${BASE}/api/templates/${xssId}/file`, { method: "POST", body: doctypeForm })
  assert(doctypeUpload.status === 400, "SVG با DOCTYPE/ENTITY → 400", doctypeUpload.status)

  const mismatchForm = new FormData()
  mismatchForm.append(
    "file",
    new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3])], "fake.svg", { type: "image/svg+xml" }),
  )
  const mismatchUpload = await fetch(`${BASE}/api/templates/${xssId}/file`, { method: "POST", body: mismatchForm })
  assert(mismatchUpload.status === 400, "محتوای PNG با پسوند svg → 400 (Magic Bytes)", mismatchUpload.status)

  const bigBytes = new Uint8Array(21 * 1024 * 1024)
  const bigForm = new FormData()
  bigForm.append("file", new File([bigBytes as BlobPart], "big.png", { type: "image/png" }))
  const bigUpload = await fetch(`${BASE}/api/templates/${xssId}/file`, { method: "POST", body: bigForm })
  assert(bigUpload.status === 413 || bigUpload.status === 400, "آپلود ۲۱MB → 413/400", bigUpload.status)

  // ---------- بخش ۵: UX — loading.tsx و صفحات ----------
  console.log("\n[۵] UX: اسکلت بارگذاری و صفحات")
  const loadingFiles = [
    "src/app/(main)/dashboard/loading.tsx",
    "src/app/(main)/templates/(list)/loading.tsx",
    "src/app/(main)/archive/loading.tsx",
    "src/app/(main)/categories/loading.tsx",
    "src/app/(main)/settings/loading.tsx",
  ]
  for (const relative of loadingFiles) {
    const exists = await (await import("node:fs/promises"))
      .access(path.join(process.cwd(), relative))
      .then(() => true)
      .catch(() => false)
    assert(exists, `loading.tsx موجود: ${relative}`)
  }
  for (const page of ["/dashboard", "/templates", "/archive", "/categories", "/settings"]) {
    const result = await getPage(page)
    assert(result.status === 200, `صفحه ${page} بدون خطا 200`)
    assert(!result.html.includes("storage/dieline-files"), `${page}: مسیر دیسک هرگز در HTML نیست`)
  }
  const notFoundCheck = await getPage("/templates/c123456789012345678901234")
  assert(notFoundCheck.status === 404, "جزئیات قالب ناموجود → 404 واقعی HTTP (بدون مرز loading)")

  // ---------- پاک‌سازی (فقط دادهٔ خودِ این اسکریپت) ----------
  console.log("\n[پاک‌سازی]")
  if (evilFileId) {
    const fileDelete = await apiJson("DELETE", `/api/files/${evilFileId}`)
    assert(fileDelete.status === 200, "حذف فایل آزمون")
  }
  if (xssId) {
    const templateDelete = await apiJson("DELETE", `/api/templates/${xssId}`)
    assert(templateDelete.status === 200, "حذف قالب آزمون XSS")
  }
  await unlink(evilSvgPath).catch(() => undefined)
  await (await import("node:fs/promises")).rm(TMP_DIR, { recursive: true, force: true }).catch(() => undefined)

  const afterTemplates = await db.template.count()
  const afterFiles = await db.dielineFile.count()
  assert(afterTemplates === beforeTemplates, `تعداد قالب‌ها به حالت اولیه برگشت (${beforeTemplates} — دادهٔ واقعی دست‌نخورده)`)
  assert(afterFiles === beforeFiles, `تعداد فایل‌ها به حالت اولیه برگشت (${beforeFiles})`)

  console.log(`\n== نتیجه: ${failures === 0 ? "همهٔ ادعاها PASS" : `${failures} ادعا FAIL`} ==`)
  await db.$disconnect()
  if (failures > 0) process.exit(1)
}

void main().catch(async (error: unknown) => {
  console.error("خطای اجرای اسکریپت:", error)
  await db.$disconnect()
  process.exit(1)
})
