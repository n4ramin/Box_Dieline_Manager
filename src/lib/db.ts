import { PrismaClient } from "@prisma/client"

/**
 * نمونه سراسری Prisma Client
 *
 * در حالت توسعه از globalThis استفاده می‌شود تا با Hot Reload هر بار
 * اتصال جدیدی به SQLite ساخته نشود.
 */
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  })

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db
