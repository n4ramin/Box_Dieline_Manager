/**
 * راستی‌آزمایی کامل File Management — PART 3
 *
 * آپلود/بازیابی/جایگزینی/حذف واقعی روی dev server و دیسک و SQLite:
 * - هر ۵ فرمت مجاز با فایل‌های واقعی (PNG/JPEG با sharp، PDF معتبر با xref، SVG)
 * - Sanitize شدن SVG مخرب
 * - رد شدن فایل‌های نامعتبر (امضای غلط، پسوند غلط، فایل خالی، حجیم، DOCTYPE)
 * - پاک‌سازی کامل در پایان (DB و دیسک)
 *
 * اجرا: bun scripts/verify-part3-files.ts
 */
import { mkdir, readdir, readFile, unlink } from "node:fs/promises";
import path from "node:path";

import { PrismaClient } from "@prisma/client"
import sharp from "sharp";

const db = new PrismaClient()
const BASE = "http://localhost:3000"
const STORAGE_DIR = path.join(process.cwd(), "storage", "dieline-files")
const TEST_CODE_PREFIX = "P3VERIFY"

let failures = 0
function assert(condition: boolean, label: string, extra?: unknown): void {
  if (condition) {
    console.log(`  PASS  ${label}`)
  } else {
    failures += 1
    console.error(`  FAIL  ${label}${extra !== undefined ? ` → ${typeof extra === "string" ? extra : JSON.stringify(extra)}` : ""}`)
  }
}

async function storageFileCount(): Promise<number> {
  try {
    return (await readdir(STORAGE_DIR)).length
  } catch {
    return -1
  }
}

async function apiJson(
  method: "GET" | "POST" | "DELETE",
  pathName: string,
  body?: FormData,
): Promise<{ status: number; body: Record<string, unknown> | null; headers: Headers }> {
  const response = await fetch(`${BASE}${pathName}`, {
    method,
    body: method === "POST" && body ? body : undefined,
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

async function createTemplate(name: string): Promise<string> {
  const response = await fetch(`${BASE}/api/templates`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, code: `${TEST_CODE_PREFIX}-${Math.random().toString(36).slice(2, 8)}`, length: 100, width: 80, height: 50 }),
  })
  const json = (await response.json()) as { data: { id: string } }
  return json.data.id
}

async function uploadFile(templateId: string, fileName: string, mimeType: string, bytes: Uint8Array): Promise<{ status: number; body: Record<string, unknown> | null; headers: Headers }> {
  const formData = new FormData()
  formData.append("file", new File([bytes as BlobPart], fileName, { type: mimeType }))
  return apiJson("POST", `/api/templates/${templateId}/file`, formData)
}

function getFileDto(body: Record<string, unknown> | null): { id: string; originalName: string; mimeType: string; size: number; kind: string; storagePathAbsent: boolean } | null {
  if (!body || body.success !== true || typeof body.data !== "object" || body.data === null) return null
  const data = body.data as Record<string, unknown>
  return {
    id: String(data.id ?? ""),
    originalName: String(data.originalName ?? ""),
    mimeType: String(data.mimeType ?? ""),
    size: Number(data.size ?? 0),
    kind: String(data.kind ?? ""),
    storagePathAbsent: !("storagePath" in data) && !("previewPath" in data),
  }
}

/** ساخت PDF تک‌صفحه‌ای معتبر با جدول xref صحیح */
function buildMinimalPdf(): Uint8Array {
  const content = "BT /F1 14 Tf 20 50 Td (Box Dieline Test) Tj ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 220 110] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ]
  let pdf = "%PDF-1.4\n"
  const offsets: number[] = []
  objects.forEach((body, index) => {
    offsets.push(pdf.length)
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`
  })
  const xrefStart = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n`
  pdf += "0000000000 65535 f \n"
  for (const offset of offsets) {
    pdf += `${String(offset).padStart(10, "0")} 00000 n \n`
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`
  return new TextEncoder().encode(pdf)
}

const CLEAN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 60" width="100" height="60"><rect x="2" y="2" width="96" height="56" fill="none" stroke="#111" stroke-width="2"/><circle cx="50" cy="30" r="18" fill="#e6f7f4"/><use href="#dot"/><defs><circle id="dot" cx="20" cy="15" r="3" fill="#333"/></defs></svg>`

const MALICIOUS_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="40"><script>alert("xss")</script><rect width="80" height="40" onload="alert(1)" fill="#fff"/><a xlink:href="javascript:alert(2)"><text x="4" y="20">click</text></a><a href="https://evil.example"><text x="4" y="35">evil</text></a><foreignObject><body><img src="x" onerror="alert(3)"/></body></foreignObject></svg>`

async function main(): Promise<void> {
  console.log("== ساخت فایل‌های آزمایشی واقعی ==")
  const pngBytes = new Uint8Array(await sharp({ create: { width: 240, height: 160, channels: 3, background: { r: 220, g: 240, b: 237 } } }).png().toBuffer())
  const jpegBytes = new Uint8Array(await sharp({ create: { width: 240, height: 160, channels: 3, background: { r: 240, g: 220, b: 220 } } }).jpeg({ quality: 80 }).toBuffer())
  const pdfBytes = buildMinimalPdf()
  const svgBytes = new TextEncoder().encode(CLEAN_SVG)
  const textBytes = new TextEncoder().encode("just a text file pretending to be an image")
  const exeBytes = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00, 0x04, 0x00])
  const oversizeBytes = new Uint8Array(21 * 1024 * 1024)
  oversizeBytes[0] = 0x89; oversizeBytes[1] = 0x50; oversizeBytes[2] = 0x4e; oversizeBytes[3] = 0x47
  console.log(`  PNG=${pngBytes.length}B JPEG=${jpegBytes.length}B PDF=${pdfBytes.length}B SVG=${svgBytes.length}B oversize=${oversizeBytes.length}B`)

  console.log("== پاک‌سازی اولیه ==")
  await db.template.deleteMany({ where: { code: { startsWith: TEST_CODE_PREFIX } } })
  // اگر دایرکتوری Storage موجود نباشد (محیط تازه) خودش ساخته می‌شود تا پیش‌نیاز قطعی باشد
  await mkdir(STORAGE_DIR, { recursive: true })
  for (const fileName of await readdir(STORAGE_DIR)) {
    await unlink(path.join(STORAGE_DIR, fileName)).catch(() => undefined)
  }
  assert((await db.dielineFile.count()) === 0, "جدول dieline_files خالی است")
  assert((await storageFileCount()) === 0, "دایرکتوری Storage خالی است")

  console.log("== F1: آپلود PNG واقعی ==")
  const templateId = await createTemplate("قالب آزمون فایل PART 3")
  assert(templateId.length > 0, "قالب آزمون ساخته شد")

  const noFileMeta = await apiJson("GET", `/api/templates/${templateId}/file`)
  assert(noFileMeta.status === 404, "پیش از آپلود، متادیتای فایل ۴۰۴ است", noFileMeta.status)

  const uploadPng = await uploadFile(templateId, "box-dieline.png", "image/png", pngBytes)
  const pngDto = getFileDto(uploadPng.body)
  assert(uploadPng.status === 201, "آپلود PNG → 201", uploadPng.body)
  assert(pngDto?.originalName === "box-dieline.png", "نام اصلی فایل درست ذخیره شد", pngDto)
  assert(pngDto?.mimeType === "image/png" && pngDto?.kind === "image", "نوع و kind درست است", pngDto)
  assert(pngDto?.storagePathAbsent === true, "مسیر داخلی دیسک در پاسخ افشا نشده است", pngDto)

  const dbFile = pngDto ? await db.dielineFile.findUnique({ where: { id: pngDto.id } }) : null
  assert(dbFile !== null && dbFile.templateId === templateId, "رکورد فایل در SQLite به قالب متصل است")
  const diskBytes = dbFile ? await readFile(path.join(STORAGE_DIR, dbFile.storagePath)) : null
  assert(diskBytes !== null && Buffer.compare(Buffer.from(pngBytes), diskBytes) === 0, "بایت‌های روی دیسک دقیقاً با فایل آپلودی یکی است")

  const served = await fetch(`${BASE}/api/files/${pngDto?.id ?? ""}`)
  const servedBytes = new Uint8Array(await served.arrayBuffer())
  assert(served.status === 200 && served.headers.get("content-type") === "image/png", "GET فایل → 200 با Content-Type درست")
  assert(Buffer.compare(Buffer.from(pngBytes), Buffer.from(servedBytes)) === 0, "محتوای سرو‌شده دقیقاً همان فایل است")
  assert(served.headers.get("x-content-type-options") === "nosniff", "هدر nosniff سرو می‌شود")
  const downloadHeaders = (await fetch(`${BASE}/api/files/${pngDto?.id ?? ""}?download=1`)).headers
  assert(downloadHeaders.get("content-disposition")?.startsWith("attachment") === true, "حالت دانلود → Content-Disposition: attachment")

  console.log("== F2: بازیابی ID نامعتبر/ناموجود ==")
  const badId = await apiJson("GET", "/api/files/not-a-cuid!!")
  assert(badId.status === 400, "شناسهٔ غیر cugid → 400", badId.status)
  const missingId = await apiJson("GET", "/api/files/c00000000000000000000000x")
  assert(missingId.status === 404, "شناسهٔ ناموجود → 404", missingId.status)

  console.log("== F3: جایگزینی فایل با JPEG (فایل قبلی باید از دیسک حذف شود) ==")
  const filesBeforeReplace = await storageFileCount()
  const uploadJpeg = await uploadFile(templateId, "box-dieline.jpg", "image/jpeg", jpegBytes)
  const jpegDto = getFileDto(uploadJpeg.body)
  assert(uploadJpeg.status === 201 && jpegDto?.mimeType === "image/jpeg", "آپلود JPEG → 201", uploadJpeg.body)
  assert((await db.dielineFile.count({ where: { templateId } })) === 1, "فقط یک رکورد فایل برای قالب وجود دارد")
  assert((await storageFileCount()) === 1, "فایل قبلی از دیسک حذف شد و فقط فایل جدید مانده است", { filesBeforeReplace })
  const oldFileGone = await apiJson("GET", `/api/files/${pngDto?.id ?? ""}`)
  assert(oldFileGone.status === 404, "فایل قدیمی دیگر قابل بازیابی نیست", oldFileGone.status)

  console.log("== F4: SVG تمیز و SVG مخرب ==")
  const uploadSvg = await uploadFile(templateId, "dieline.svg", "image/svg+xml", svgBytes)
  const svgDto = getFileDto(uploadSvg.body)
  assert(uploadSvg.status === 201 && svgDto?.mimeType === "image/svg+xml", "آپلود SVG تمیز → 201", uploadSvg.body)

  const uploadMalicious = await uploadFile(templateId, "evil.svg", "image/svg+xml", new TextEncoder().encode(MALICIOUS_SVG))
  const maliciousDto = getFileDto(uploadMalicious.body)
  assert(uploadMalicious.status === 201, "SVG مخرب رد نشد بلکه پاک‌سازی شد (sanitize)", uploadMalicious.body)
  const maliciousServed = await fetch(`${BASE}/api/files/${maliciousDto?.id ?? ""}`)
  const maliciousText = await maliciousServed.text()
  const maliciousCsp = maliciousServed.headers.get("content-security-policy") ?? ""
  assert(!/<script/i.test(maliciousText), "تگ script حذف شده است")
  assert(!/onload\s*=/i.test(maliciousText), "اتریبوت onload حذف شده است")
  assert(!/javascript:/i.test(maliciousText), "URL از نوع javascript: حذف شده است")
  assert(!/foreignObject/i.test(maliciousText), "foreignObject حذف شده است")
  // xmlns="http://www.w3.org/2000/svg" مشروع است؛ فقط href بیرونی واقعی نباید مانده باشد
  assert(!/(xlink:href|href)\s*=\s*["']\s*(https?:|\/\/)/i.test(maliciousText), "لینک بیرونی حذف شده است")
  assert(!/evil\.example/i.test(maliciousText), "دامنهٔ مخرب در خروجی نیست")
  assert(/<svg[\s>]/i.test(maliciousText), "ساختار SVG سالم حفظ شده است")
  assert(maliciousCsp.includes("sandbox"), "SVG با CSP sandbox سرو می‌شود", maliciousCsp)

  console.log("== F5: PDF واقعی ==")
  const uploadPdf = await uploadFile(templateId, "dieline-layout.pdf", "application/pdf", pdfBytes)
  const pdfDto = getFileDto(uploadPdf.body)
  assert(uploadPdf.status === 201 && pdfDto?.mimeType === "application/pdf" && pdfDto?.kind === "pdf", "آپلود PDF → 201 و kind=pdf", uploadPdf.body)
  const pdfDbFile = pdfDto ? await db.dielineFile.findUnique({ where: { id: pdfDto.id } }) : null
  assert(pdfDbFile !== null && pdfDbFile.previewPath === null, "برای PDF پیش‌نمایش سمت کلاینت (previewPath=null)")
  const pdfServed = await fetch(`${BASE}/api/files/${pdfDto?.id ?? ""}`)
  const pdfServedText = new TextDecoder().decode(await pdfServed.arrayBuffer())
  assert(pdfServed.status === 200 && pdfServedText.startsWith("%PDF-"), "PDF بازیابی‌شده با %PDF- شروع می‌شود")

  console.log("== F6: رد فایل‌های نامعتبر ==")
  const signatureMismatch = await uploadFile(templateId, "fake.jpg", "image/jpeg", pngBytes)
  assert(signatureMismatch.status === 400, "بایت‌های PNG با پسوند jpg → 400 (Magic Bytes)", signatureMismatch.body)
  const exeAsPng = await uploadFile(templateId, "virus.png", "image/png", exeBytes)
  assert(exeAsPng.status === 400, "بایت‌های EXE با پسوند png → 400", exeAsPng.body)
  const textFile = await uploadFile(templateId, "note.txt", "text/plain", textBytes)
  assert(textFile.status === 400, "پسوند txt → 400", textFile.body)
  const emptyFile = await uploadFile(templateId, "empty.png", "image/png", new Uint8Array(0))
  assert(emptyFile.status === 400, "فایل خالی → 400", emptyFile.body)
  const doctypeSvg = await uploadFile(templateId, "entities.svg", "image/svg+xml", new TextEncoder().encode(`<!DOCTYPE svg [<!ENTITY xxe "boom">]><svg xmlns="http://www.w3.org/2000/svg">&xxe;</svg>`))
  assert(doctypeSvg.status === 400, "SVG با DOCTYPE/ENTITY → 400", doctypeSvg.body)
  const mimeMismatch = await uploadFile(templateId, "box.png", "application/pdf", pngBytes)
  assert(mimeMismatch.status === 400, "پسوند png با MIME pdf → 400 (همخوانی پسوند/MIME)", mimeMismatch.body)
  const stillOneFile = await db.dielineFile.count({ where: { templateId } })
  assert(stillOneFile === 1, "هیچ‌کدام از فایل‌های نامعتبر ذخیره نشده‌اند و فایل معتبر سر جایش است", stillOneFile)

  console.log("== F7: خطاهای مسیر آپلود ==")
  const missingTemplate = await uploadFile("c00000000000000000000000x", "x.png", "image/png", pngBytes)
  assert(missingTemplate.status === 404, "آپلود برای قالب ناموجود → 404", missingTemplate.status)
  const noFileField = await apiJson("POST", `/api/templates/${templateId}/file`, new FormData())
  assert(noFileField.status === 400, "بدون فیلد file → 400", noFileField.body)

  console.log("== F8: حذف واقعی فایل ==")
  const deleteFile = await apiJson("DELETE", `/api/files/${pdfDto?.id ?? ""}`)
  assert(deleteFile.status === 200, "DELETE فایل → 200", deleteFile.body)
  assert((await db.dielineFile.count({ where: { templateId } })) === 0, "رکورد فایل از DB حذف شد")
  const fileGone = await apiJson("GET", `/api/files/${pdfDto?.id ?? ""}`)
  assert(fileGone.status === 404, "فایل حذف‌شده دیگر سرو نمی‌شود", fileGone.status)

  console.log("== F9: حذف قالب باید فایل پیوست را هم از دیسک حذف کند ==")
  await uploadFile(templateId, "cascade-check.svg", "image/svg+xml", svgBytes)
  assert((await storageFileCount()) >= 1, "فایل پیوست روی دیسک هست")
  const deleteTemplate = await apiJson("DELETE", `/api/templates/${templateId}`)
  assert(deleteTemplate.status === 200, "حذف قالب → 200", deleteTemplate.body)
  assert((await db.dielineFile.count()) === 0, "رکورد فایل با cascade حذف شد")
  assert((await storageFileCount()) === 0, "فایل از دیسک هم حذف شد (بدون orphan)")

  console.log("== پاک‌سازی نهایی ==")
  assert((await db.template.count()) === 0 && (await db.dielineFile.count()) === 0, "دیتابیس در پایان خالی است")
  assert((await storageFileCount()) === 0, "Storage در پایان خالی است")

  // آخرین درخواست HTTP: فایل حجیم — پاسخ ۴۱۳ بدون مصرف بدنه، اتصال keep-alive را می‌بندد
  // و به همین دلیل این آزمون عمداً در انتهای همهٔ درخواست‌ها اجرا می‌شود.
  console.log("== F10: رد فایل حجیم (آخرین درخواست HTTP) ==")
  const oversize = await uploadFile(await createTemplate("oversize-holder"), "big.png", "image/png", oversizeBytes)
  assert(oversize.status === 400 || oversize.status === 413, "فایل ۲۱ مگابایتی → 400/413", oversize.status)
  await db.template.deleteMany({ where: { code: { startsWith: TEST_CODE_PREFIX } } })

  if (failures > 0) {
    console.error(`\nنتیجه: ${failures} ادعا شکست خورد`)
    process.exit(1)
  }
  console.log("\nنتیجه: همهٔ ادعاها موفق — Upload/Retrieve/Replace/Delete واقعی، Sanitize و Security تأیید شد")
}

main()
  .catch((error) => {
    console.error("SCRIPT FAILED:", error)
    process.exit(1)
  })
  .finally(() => db.$disconnect())
