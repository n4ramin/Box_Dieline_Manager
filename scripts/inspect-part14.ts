/**
 * بازرسی وضعیت دیتابیس پیش از PART 14 — شمارش واقعی رکوردها و بررسی تخلف یکتایی کد قالب
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const templates = await prisma.template.findMany({
    select: { id: true, name: true, code: true, status: true },
    orderBy: { createdAt: "asc" },
  });
  console.log("TEMPLATES:", JSON.stringify(templates, null, 1));

  const nonEmpty = templates.filter((t) => t.code !== null && t.code.trim() !== "");
  const empty = templates.filter((t) => t.code === null || t.code.trim() === "");
  const seen = new Map<string, number>();
  for (const t of nonEmpty) {
    const key = (t.code ?? "").trim();
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  const duplicates = [...seen.entries()].filter(([, count]) => count > 1);
  console.log("NON-EMPTY CODES:", nonEmpty.length, "| EMPTY/NULL CODES:", empty.length);
  console.log("DUPLICATE CODE GROUPS:", duplicates.length ? JSON.stringify(duplicates) : "none");

  const customerCount = await prisma.customer.count();
  const orderCount = await prisma.order.count();
  const dielineCount = await prisma.dielineFile.count();
  const setting = await prisma.setting.findUnique({ where: { id: 1 } });
  console.log("CUSTOMERS:", customerCount, "| ORDERS:", orderCount, "| DIELINE FILES:", dielineCount);
  console.log("SETTING:", JSON.stringify(setting));
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error: unknown) => {
    console.error("INSPECT FAILED:", error instanceof Error ? error.message : error);
    await prisma.$disconnect();
    process.exit(1);
  });
