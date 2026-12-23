/**
 * لایهٔ آمار داشبورد — Box Dieline Manager
 *
 * تمام مقادیر با کوئری واقعی Prisma/SQLite خوانده می‌شوند؛ هیچ عدد یا رویداد
 * ساختگی‌ای تولید نمی‌شود. جدول ActivityLog در دیتابیس وجود ندارد، بنابراین
 * «فعالیت‌های اخیر» صرفاً از timestampهای واقعی رکوردهای Template و DielineFile
 * استخراج می‌شوند (ایجاد/ویرایش قالب و بارگذاری فایل) و در نبود داده، خروجی
 * واقعاً خالی است.
 */
import { db } from "@/lib/db"
import type {
  DashboardActivityItem,
  DashboardStats,
  RecentTemplateItem,
} from "@/lib/types"

/** تعداد قالب‌های اخیر داشبورد */
export const RECENT_TEMPLATES_LIMIT = 5

/** سقف رویدادهای «فعالیت‌های اخیر» داشبورد */
export const RECENT_ACTIVITIES_LIMIT = 8

/** آمار شمارشی داشبورد — هر مقدار یک COUNT واقعی روی SQLite است */
export async function getDashboardStats(): Promise<DashboardStats> {
  const [templateCount, activeCount, draftCount, archivedCount, fileCount, categoryCount] =
    await Promise.all([
      db.template.count(),
      db.template.count({ where: { status: "ACTIVE" } }),
      db.template.count({ where: { status: "DRAFT" } }),
      db.template.count({ where: { status: "ARCHIVED" } }),
      db.dielineFile.count(),
      db.category.count(),
    ])

  return { templateCount, activeCount, draftCount, archivedCount, fileCount, categoryCount }
}

/** آخرین قالب‌های ثبت‌شده بر اساس createdAt واقعی دیتابیس */
export async function getRecentTemplates(
  limit: number = RECENT_TEMPLATES_LIMIT,
): Promise<RecentTemplateItem[]> {
  const rows = await db.template.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      name: true,
      code: true,
      status: true,
      createdAt: true,
      category: { select: { name: true } },
      dielineFile: { select: { id: true } },
    },
  })

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    code: row.code,
    status: row.status,
    categoryName: row.category?.name ?? null,
    hasFile: row.dielineFile !== null,
    createdAt: row.createdAt,
  }))
}

/**
 * رویدادهای اخیر مرتبط با قالب‌ها — فقط از دادهٔ واقعی موجود:
 * - ایجاد قالب: Template.createdAt
 * - ویرایش قالب: Template.updatedAt (Prisma @updatedAt فقط با تغییر واقعی به‌روز می‌شود؛
 *   رویداد فقط وقتی اضافه می‌شود که updatedAt واقعاً بعد از createdAt باشد)
 * - بارگذاری فایل خط‌برش: DielineFile.createdAt (جایگزینی فایل هم رکورد جدید با
 *   createdAt تازه می‌سازد، بنابراین این timestamp واقعیِ آخرین بارگذاری است)
 */
export async function getRecentActivities(
  limit: number = RECENT_ACTIVITIES_LIMIT,
): Promise<DashboardActivityItem[]> {
  const rows = await db.template.findMany({
    orderBy: { updatedAt: "desc" },
    // کاندیداهای بیش از سقف نمایش تا پس از ساخت همهٔ رویدادهای هر قالب،
    // رویدادهای تازه‌تر از دست نروند
    take: Math.max(limit, 10),
    select: {
      id: true,
      name: true,
      createdAt: true,
      updatedAt: true,
      dielineFile: { select: { createdAt: true } },
    },
  })

  const events: DashboardActivityItem[] = []

  for (const row of rows) {
    events.push({
      key: `${row.id}:created`,
      templateId: row.id,
      templateName: row.name,
      action: "template_created",
      at: row.createdAt,
    })

    if (row.updatedAt.getTime() > row.createdAt.getTime()) {
      events.push({
        key: `${row.id}:updated`,
        templateId: row.id,
        templateName: row.name,
        action: "template_updated",
        at: row.updatedAt,
      })
    }

    if (row.dielineFile) {
      events.push({
        key: `${row.id}:file`,
        templateId: row.id,
        templateName: row.name,
        action: "file_uploaded",
        at: row.dielineFile.createdAt,
      })
    }
  }

  return events.sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, limit)
}
