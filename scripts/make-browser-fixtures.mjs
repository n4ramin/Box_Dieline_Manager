/** ساخت فایل‌های آزمایشی واقعی برای تست مرورگر — خروجی در .zscripts/testfiles/ */
import { mkdirSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const OUT = path.join(process.cwd(), ".zscripts", "testfiles");
mkdirSync(OUT, { recursive: true });

await sharp({ create: { width: 320, height: 200, channels: 3, background: { r: 230, g: 244, b: 240 } } })
  .composite([
    {
      input: Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200"><rect x="8" y="8" width="304" height="184" fill="none" stroke="#0f766e" stroke-width="4"/><rect x="40" y="40" width="240" height="120" fill="none" stroke="#134e4a" stroke-width="2" stroke-dasharray="6 4"/></svg>`,
      ),
    },
  ])
  .png()
  .toFile(path.join(OUT, "browser-test.png"));

const content = "BT /F1 16 Tf 20 60 Td (Dieline PDF Preview) Tj ET";
const objects = [
  "<< /Type /Catalog /Pages 2 0 R >>",
  "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
  "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 260 120] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
  `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
  "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
];
let pdf = "%PDF-1.4\n";
const offsets = [];
objects.forEach((body, index) => {
  offsets.push(pdf.length);
  pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
});
const xrefStart = pdf.length;
pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
for (const offset of offsets) pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

await import("node:fs").then((fs) => fs.promises.writeFile(path.join(OUT, "browser-test.pdf"), Buffer.from(pdf, "binary")));

console.log("fixtures ready:", OUT);
