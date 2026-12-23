/**
 * تست واقعی چرخه داده — insert/show/delete
 * این اسکریپت یک رکورد واقعی می‌سازد، بعد از بررسی مرورگر آن را حذف می‌کند
 * تا دیتابیس تمیز بماند (بدون داده ساختگی).
 */
import { PrismaClient } from "@prisma/client"

const db = new PrismaClient()

async function main() {
  const action = process.argv[2]

  if (action === "insert") {
    const created = await db.template.create({
      data: {
        name: "تست جریان داده — PART 1",
        code: "VERIFY-001",
        length: 220,
        width: 110,
        height: 80,
        quantity: 1000,
        note: "رکورد موقت برای راستی‌آزمایی نمایش داینامیک — بلافاصله حذف می‌شود",
      },
    })
    console.log("INSERTED:", created.id)
  } else if (action === "cleanup") {
    const deleted = await db.template.deleteMany({
      where: { code: "VERIFY-001" },
    })
    console.log("DELETED_COUNT:", deleted.count)
  } else {
    console.log("usage: bun scripts/verify-data-flow.ts insert|cleanup")
    process.exit(1)
  }
}

main()
  .catch((error) => {
    console.error("FAILED:", error instanceof Error ? error.message : error)
    process.exit(1)
  })
  .finally(() => db.$disconnect())
