/**
 * درج دادهٔ واقعی برای آزمون مرورگر PART 6 — ۳ قالب (یکی با PNG، یکی با PDF، یکی بدون فایل)
 * خروجی: شناسه‌ها با پیشوند P6B: برای استفاده در agent-browser. پاک‌سازی با کد P6B انجام می‌شود.
 */
import { PrismaClient } from "@prisma/client"
import sharp from "sharp"

const db = new PrismaClient()
const BASE = "http://localhost:3000"
const PREFIX = "P6B"

function buildMinimalPdf(): Uint8Array {
  const content = "BT /F1 14 Tf 20 50 Td (Box Dieline Print Test) Tj ET"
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
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (const offset of offsets) {
    pdf += `${String(offset).padStart(10, "0")} 00000 n \n`
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`
  return new TextEncoder().encode(pdf)
}

async function createTemplate(input: Record<string, unknown>): Promise<string> {
  const response = await fetch(`${BASE}/api/templates`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  })
  const body = (await response.json()) as { success: boolean; data?: { id: string } }
  if (response.status !== 201 || !body.data) throw new Error(`create failed: ${response.status}`)
  return body.data.id
}

async function upload(templateId: string, name: string, mime: string, bytes: Uint8Array): Promise<void> {
  const form = new FormData()
  form.set("file", new Blob([new Uint8Array(bytes)], { type: mime }), name)
  const response = await fetch(`${BASE}/api/templates/${templateId}/file`, { method: "POST", body: form })
  if (response.status !== 201) throw new Error(`upload failed: ${response.status}`)
}

// PNG واقعی تولیدشده توسط sharp (فیکسچر دستی ممکن است بایت‌های میانی‌اش خراب باشد)
const pngBytes: Uint8Array = new Uint8Array(
  await sharp({
    create: { width: 240, height: 160, channels: 3, background: { r: 220, g: 240, b: 237 } },
  })
    .png()
    .toBuffer(),
)

const leftovers = await db.template.findMany({ where: { code: { startsWith: PREFIX } }, select: { id: true } })
for (const row of leftovers) {
  await fetch(`${BASE}/api/templates/${row.id}`, { method: "DELETE" })
}

const idWithPng = await createTemplate({
  name: `${PREFIX} جعبه مقوایی تاشو`,
  code: `${PREFIX}-PNG`,
  quantity: 500,
  length: 300,
  width: 200,
  height: 100,
  note: "چاپ آزمایشی با تصویر PNG خط‌برش. خطوط برش داخلی با ضخامت 0.25mm.",
})
await upload(idWithPng, "dieline-box.png", "image/png", pngBytes)

const idWithPdf = await createTemplate({
  name: `${PREFIX} جعبه پیتزا PDF`,
  code: `${PREFIX}-PDF`,
  quantity: 120,
  length: 450,
  width: 450,
  height: 60,
  status: "ARCHIVED",
  note: "چاپ آزمایشی با فایل PDF خط‌برش (رندر PDF.js روی Canvas).",
})
await upload(idWithPdf, "dieline-pizza.pdf", "application/pdf", buildMinimalPdf())

const idNoFile = await createTemplate({
  name: `${PREFIX} جعبه دستمالی بدون فایل`,
  code: `${PREFIX}-NOFILE`,
  quantity: 2000,
  length: 230,
  width: 110,
  height: 55,
  status: "DRAFT",
})

console.log(JSON.stringify({ idWithPng, idWithPdf, idNoFile }, null, 2))
await db.$disconnect()
