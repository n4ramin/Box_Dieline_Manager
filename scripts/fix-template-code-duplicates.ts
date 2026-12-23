/**
 * اصلاح دادهٔ پیش از migration یکتایی کد قالب (PART 14)
 *
 * دادهٔ فعلی یک تخلف یکتایی دارد: دو قالب با کد «ry8kj» (RAMIN و @).
 * این اسکریپت دقیقاً همان قرارداد «کپی قالب» برنامه (PART 11) را اعمال می‌کند:
 *  1) رشتهٔ خالی → NULL (کد خالی مجاز است و در قید UNIQUE مشکلی ندارد)،
 *  2) در هر گروه کد تکراری، قدیمی‌ترین رکورد (createdAt, id) کد را نگه می‌دارد
 *     و بقیه پسوند «-2»، «-3»… می‌گیرند.
 * اجرای دوباره بی‌خطر است (idempotent): بدون تخلف، هیچ ردیفی تغییر نمی‌کند.
 */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

type Row = { id: string; code: string };

async function main(): Promise<void> {
  const before = await db.template.findMany({
    select: { id: true, name: true, code: true, createdAt: true },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  console.log("BEFORE:", before.map((t) => `${t.name}:${t.code ?? "—"}`).join(" | "));

  // ۱) رشتهٔ خالی → NULL
  const emptied = await db.$executeRawUnsafe(`UPDATE "box_templates" SET "code" = NULL WHERE "code" = ''`);
  console.log(`normalized empty codes to NULL: ${emptied}`);

  // ۲) رفع تخلف گروهی با پسوند یکتا (قدیمی‌ترین نگه داشته می‌شود)
  const duplicates = await db.$queryRawUnsafe<Row[]>(`
    SELECT "code" FROM "box_templates"
    WHERE "code" IS NOT NULL AND "code" != ''
    GROUP BY "code" HAVING COUNT(*) > 1
  `);
  const duplicateCodes = duplicates.map((row) => row.code);
  console.log("duplicate code groups:", duplicateCodes.length === 0 ? "none" : duplicateCodes.join("، "));

  for (const code of duplicateCodes) {
    const group = await db.template.findMany({
      where: { code },
      select: { id: true, name: true, createdAt: true },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });
    // اولین (قدیمی‌ترین) رکورد کد را نگه می‌دارد؛ بقیه پسوند یکتا می‌گیرند
    for (let index = 1; index < group.length; index += 1) {
      const candidate = group[index];
      let suffix = 2;
      // در برخورد با کد موجود دیگری، پسوند ادامه می‌یابد تا یکتا شود
      for (;;) {
        const proposed = `${code}-${suffix}`;
        const taken = await db.template.findFirst({ where: { code: proposed }, select: { id: true } });
        if (!taken) {
          const updated = await db.template.update({
            where: { id: candidate.id },
            data: { code: proposed },
            select: { name: true, code: true },
          });
          console.log(`renamed "${candidate.name}": ${code} → ${updated.code}`);
          break;
        }
        suffix += 1;
      }
    }
  }

  const after = await db.template.findMany({
    select: { name: true, code: true },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  console.log("AFTER:", after.map((t) => `${t.name}:${t.code ?? "—"}`).join(" | "));
}

main()
  .then(() => db.$disconnect())
  .catch(async (error: unknown) => {
    console.error("FIX FAILED:", error instanceof Error ? error.message : error);
    await db.$disconnect();
    process.exit(1);
  });
