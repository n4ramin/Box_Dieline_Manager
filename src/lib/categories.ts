/**
 * لایهٔ دسترسی به دادهٔ دسته‌بندی‌ها — Box Dieline Manager (PART 7)
 *
 * همهٔ عملیات CRUD دسته‌بندی از این لایه عبور می‌کنند تا:
 * 1. گارد «حذف دسته‌بندی دارای قالب» در یک نقطه اعمال شود (۴۰۹ با تعداد واقعی)،
 * 2. تداخل نام یکتا (P2002) به خطای دامنه‌ای ۴۰۹ با پیام فارسی نگاشت شود،
 * 3. Route Handler ها نازک بمانند و فقط concerns مربوط به HTTP را مدیریت کنند.
 */
import { Prisma } from "@prisma/client";

import { ApiError } from "@/lib/api";
import { db } from "@/lib/db";
import type { CategoryWithTemplateCount } from "@/lib/types";
import type { CategoryInput } from "@/lib/validation";

/** فهرست کامل دسته‌بندی‌ها با تعداد واقعی قالب‌های مرتبط — مرتب الفبایی */
export async function listCategories(): Promise<CategoryWithTemplateCount[]> {
  return db.category.findMany({
    include: { _count: { select: { templates: true } } },
    orderBy: { name: "asc" },
  });
}

/** دریافت یک دسته‌بندی با تعداد قالب‌ها — در صورت عدم وجود خطای ۴۰۴ */
export async function getCategoryById(id: string): Promise<CategoryWithTemplateCount> {
  const category = await db.category.findUnique({
    where: { id },
    include: { _count: { select: { templates: true } } },
  });
  if (!category) {
    throw new ApiError(404, "دسته‌بندی مورد نظر یافت نشد");
  }
  return category;
}

/** نگاشت خطای یکتا بودن نام دسته‌بندی به ۴۰۹ با پیام فارسی */
function mapUniqueViolation(error: unknown): never | void {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  ) {
    throw new ApiError(409, "دسته‌بندی‌ای با این نام از قبل وجود دارد", {
      name: ["دسته‌بندی‌ای با این نام از قبل وجود دارد"],
    });
  }
}

/** ثبت دسته‌بندی جدید — نام تکراری با ۴۰۹ رد می‌شود */
export async function createCategory(input: CategoryInput): Promise<CategoryWithTemplateCount> {
  try {
    const category = await db.category.create({ data: { name: input.name } });
    return { ...category, _count: { templates: 0 } };
  } catch (error) {
    mapUniqueViolation(error);
    throw error;
  }
}

/** ویرایش نام دسته‌بندی — ۴۰۴ ناموجود و ۴۰۹ نام تکراری */
export async function updateCategory(id: string, input: CategoryInput): Promise<CategoryWithTemplateCount> {
  try {
    return await db.category.update({
      where: { id },
      data: { name: input.name },
      include: { _count: { select: { templates: true } } },
    });
  } catch (error) {
    mapUniqueViolation(error);
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      throw new ApiError(404, "دسته‌بندی مورد نظر یافت نشد");
    }
    throw error;
  }
}

/**
 * حذف دسته‌بندی — گارد واقعی: دسته‌بندیِ دارای قالب حذف نمی‌شود (۴۰۹ همراه با
 * تعداد واقعی قالب‌ها) تا رابطهٔ قالب‌ها حفظ بماند؛ کاربر باید ابتدا قالب‌ها را
 * ویرایش یا حذف کند. رفتار جایگزین (جداسازی خودکار SetNull در سطح DB) عمداً
 * از این مسیر استفاده نمی‌شود تا هیچ قالبی بی‌اطلاع از دسته‌بندی جدا نشود.
 */
export async function deleteCategory(id: string): Promise<CategoryWithTemplateCount> {
  const templateCount = await db.template.count({ where: { categoryId: id } });
  if (templateCount > 0) {
    throw new ApiError(
      409,
      `این دسته‌بندی به ${templateCount.toLocaleString("fa-IR")} قالب متصل است؛ برای حذف، ابتدا قالب‌های مرتبط را حذف کنید یا دسته‌بندی آن‌ها را تغییر دهید`,
    );
  }

  try {
    return await db.category.delete({
      where: { id },
      include: { _count: { select: { templates: true } } },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      throw new ApiError(404, "دسته‌بندی مورد نظر یافت نشد");
    }
    throw error;
  }
}
