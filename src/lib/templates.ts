/**
 * لایهٔ دسترسی به دادهٔ قالب‌ها — Box Dieline Manager
 *
 * تمام عملیات CRUD قالب از این لایه عبور می‌کنند تا:
 * 1. شرط‌ها و Include های Prisma در یک نقطه متمرکز بمانند،
 * 2. خطاهای دامنه‌ای (رکورد ناموجود، دسته‌بندی ناموجود) با کد HTTP مشخص
 *    به‌صورت ApiError پرتاب شوند،
 * 3. Route Handler ها نازک بمانند و فقط concerns مربوط به HTTP را مدیریت کنند.
 */
import { randomUUID } from "node:crypto";
import { copyFile, unlink } from "node:fs/promises";

import { Prisma } from "@prisma/client";

import { ApiError } from "@/lib/api";
import { db } from "@/lib/db";
import { resolveStoragePath } from "@/lib/files";
import { computeTemplateCalculatedPrice } from "@/lib/pricing";
import { getPricingDefaults } from "@/lib/settings";
import type { TemplateListResult, TemplateOption, TemplateWithCategory } from "@/lib/types";
import {
  MAX_CODE_LENGTH,
  MAX_NAME_LENGTH,
  type TemplateCreateInput,
  type TemplateListQuery,
  type TemplateSortField,
  type TemplateUpdateInput,
} from "@/lib/validation";

const TEMPLATE_WITH_CATEGORY_INCLUDE = { category: true } satisfies Prisma.TemplateInclude;

/** سقف تلاش برای ساخت کد یکتای کپی (پسوندهای متوالی روی P2002) */
const TEMPLATE_CODE_RETRY_LIMIT = 5;

/** پیام فارسی استاندارد تکراری بودن کد قالب — در فرم روی فیلد code نمایش داده می‌شود */
const TEMPLATE_CODE_TAKEN_MESSAGE = "این کد قبلاً برای قالب دیگری ثبت شده است؛ کد دیگری وارد کنید";

/**
 * گارد یکتایی کد قالب (PART 14) — کد غیرخالی نباید تکراری باشد؛ null (بدون کد) همیشه مجاز است.
 * پیش‌بررسی با پیام فارسی ۴۰۹ انجام می‌شود و P2002 قید دیتابیس، تور ایمنی رقابت هم‌زمان است.
 */
async function assertTemplateCodeAvailable(code: string | null, excludeTemplateId?: string): Promise<void> {
  if (code === null) return;
  const existing = await db.template.findUnique({ where: { code }, select: { id: true } });
  if (existing && existing.id !== excludeTemplateId) {
    throw new ApiError(409, TEMPLATE_CODE_TAKEN_MESSAGE, { code: [TEMPLATE_CODE_TAKEN_MESSAGE] });
  }
}

/** Include فهرست — دسته‌بندی + شناسهٔ فایل پیوست (برای سلول «فایل خط‌برش» جدول) */
const TEMPLATE_LIST_INCLUDE = { category: true, dielineFile: { select: { id: true } } } satisfies Prisma.TemplateInclude;

/** ساخت orderBy نوع‌امن از فیلد و جهت whitelist‌شده — با tiebreaker شناسه برای صفحه‌بندی پایدار */
function buildOrderBy(sortBy: TemplateSortField, sortDir: "asc" | "desc"): Prisma.TemplateOrderByWithRelationInput[] {
  switch (sortBy) {
    case "name":
      return [{ name: sortDir }, { id: "asc" }];
    case "quantity":
      return [{ quantity: sortDir }, { id: "asc" }];
    case "createdAt":
      return [{ createdAt: sortDir }, { id: "asc" }];
  }
}

/** بررسی وجود دسته‌بندی پیش از ارجاع — خطای ۴۰۰ صریح به‌جای خطای خام FK */
async function ensureCategoryExists(categoryId: string): Promise<void> {
  const category = await db.category.findUnique({
    where: { id: categoryId },
    select: { id: true },
  });
  if (!category) {
    throw new ApiError(400, "دسته‌بندی انتخاب‌شده وجود ندارد", {
      categoryId: ["دسته‌بندی انتخاب‌شده وجود ندارد"],
    });
  }
}

/** شرط بازهٔ اختیاری یک بعد (از/تا) — فقط مرزهای ارسالی اعمال می‌شوند */
function dimensionRangeFilter(
  min: number | undefined,
  max: number | undefined,
): Prisma.FloatFilter | undefined {
  if (min === undefined && max === undefined) return undefined;
  return { ...(min !== undefined ? { gte: min } : {}), ...(max !== undefined ? { lte: max } : {}) };
}

/**
 * فهرست صفحه‌بندی‌شدهٔ قالب‌ها با فیلتر وضعیت، دسته‌بندی، مرتب‌سازی، جست‌وجوی متنی
 * (name / code / note / نام دسته‌بندی) و فیلتر ابعادی از/تا برای طول/عرض/ارتفاع
 * (PART 11) — همهٔ شرط‌ها با هم AND می‌شوند. گزینهٔ excludeArchived فقط برای UI
 * فهرست اصلی است تا بایگانی‌شده‌ها در نمای پیش‌فرض دیده نشوند (صفحهٔ بایگانی مستقل است).
 */
export async function listTemplates(
  query: TemplateListQuery & { excludeArchived?: boolean },
): Promise<TemplateListResult> {
  const lengthFilter = dimensionRangeFilter(query.minLength, query.maxLength);
  const widthFilter = dimensionRangeFilter(query.minWidth, query.maxWidth);
  const heightFilter = dimensionRangeFilter(query.minHeight, query.maxHeight);

  const where: Prisma.TemplateWhereInput = {
    ...(query.excludeArchived && query.status === undefined ? { status: { not: "ARCHIVED" } } : {}),
    ...(query.status !== undefined ? { status: query.status } : {}),
    ...(query.categoryId !== undefined ? { categoryId: query.categoryId } : {}),
    ...(lengthFilter !== undefined ? { length: lengthFilter } : {}),
    ...(widthFilter !== undefined ? { width: widthFilter } : {}),
    ...(heightFilter !== undefined ? { height: heightFilter } : {}),
    ...(query.q !== undefined
      ? {
          OR: [
            { name: { contains: query.q } },
            { code: { contains: query.q } },
            { note: { contains: query.q } },
            { category: { name: { contains: query.q } } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    db.template.findMany({
      where,
      include: TEMPLATE_LIST_INCLUDE,
      orderBy: buildOrderBy(query.sortBy, query.sortDir),
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    db.template.count({ where }),
  ]);

  return {
    items,
    total,
    page: query.page,
    pageSize: query.pageSize,
    pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
  };
}

/**
 * گزینه‌های انتخاب قالب در فرم سفارش (PART 10) — حداقل فیلدها با خوانش سبک؛
 * calculatedPrice و quantity برای پیش‌پر کردن قیمت واحد سفارش از قالب (PART 12) لازم‌اند.
 * قالب‌های بایگانی‌شده عمداً در فهرست انتخاب نمی‌آیند؛ سفارش جدید کارِ جاری است.
 */
export async function listTemplateOptions(): Promise<TemplateOption[]> {
  const templates = await db.template.findMany({
    where: { status: { not: "ARCHIVED" } },
    select: { id: true, name: true, code: true, quantity: true, calculatedPrice: true },
    orderBy: { name: "asc" },
  });
  return templates;
}

/** دریافت یک قالب با شناسه — در صورت عدم وجود خطای ۴۰۴ */
export async function getTemplateById(id: string): Promise<TemplateWithCategory> {
  const template = await db.template.findUnique({
    where: { id },
    include: TEMPLATE_WITH_CATEGORY_INCLUDE,
  });
  if (!template) {
    throw new ApiError(404, "قالب مورد نظر یافت نشد");
  }
  return template;
}

/** ثبت قالب جدید — با گارد یکتایی کد، اعتبارسنجی دسته‌بندی، invariant بایگانی و محاسبهٔ واقعی قیمت */
export async function createTemplate(input: TemplateCreateInput): Promise<TemplateWithCategory> {
  if (input.categoryId) {
    await ensureCategoryExists(input.categoryId);
  }
  await assertTemplateCodeAvailable(input.code ?? null);

  // قیمت در لحظهٔ ذخیره از نرخ‌های مؤثر (اختصاصی قالب یا پیش‌فرض کارگاه) محاسبه می‌شود
  const pricingDefaults = await getPricingDefaults();
  const calculatedPrice = computeTemplateCalculatedPrice(
    { length: input.length, width: input.width, height: input.height },
    input.quantity ?? null,
    {
      materialPricePerM2: input.materialPricePerM2 ?? null,
      laborCost: input.laborCost ?? null,
      profitPercent: input.profitPercent ?? null,
    },
    pricingDefaults,
  );

  try {
    return await db.template.create({
      data: {
        name: input.name,
        code: input.code ?? null,
        quantity: input.quantity ?? null,
        length: input.length,
        width: input.width,
        height: input.height,
        materialPricePerM2: input.materialPricePerM2 ?? null,
        laborCost: input.laborCost ?? null,
        profitPercent: input.profitPercent ?? null,
        calculatedPrice,
        note: input.note ?? null,
        status: input.status,
        // invariant: قالبی که مستقیماً با وضعیت ARCHIVED ساخته می‌شود زمان بایگانی واقعی دارد
        archivedAt: input.status === "ARCHIVED" ? new Date() : null,
        categoryId: input.categoryId,
      },
      include: TEMPLATE_WITH_CATEGORY_INCLUDE,
    });
  } catch (error) {
    // تور ایمنی رقابت هم‌زمان — قید UNIQUE دیتابیس (پیام همان پیش‌بررسی فارسی)
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new ApiError(409, TEMPLATE_CODE_TAKEN_MESSAGE, { code: [TEMPLATE_CODE_TAKEN_MESSAGE] });
    }
    throw error;
  }
}

/**
 * ویرایش جزئی قالب — فیلدهای ارسالی به‌روزرسانی و null باعث پاک شدن فیلد می‌شود.
 * اگر وضعیت از طریق فرم ویرایش تغییر کند، زمان بایگانی (archivedAt) در همان
 * تراکنش همگام نگه داشته می‌شود تا invariant «ARCHIVED ⇔ archivedAt≠null»
 * هرگز شکسته نشود (جلوگیری از نمایش اشتباه وضعیت‌ها).
 */
export async function updateTemplate(id: string, input: TemplateUpdateInput): Promise<TemplateWithCategory> {
  if (input.categoryId) {
    await ensureCategoryExists(input.categoryId);
  }

  // گارد یکتایی کد پیش از هر نوشتنی؛ رکورد فعلی مستثناست (ثبت همان کد قبلی = بدون تغییر)
  if (input.code !== undefined) {
    await assertTemplateCodeAvailable(input.code ?? null, id);
  }

  try {
    return await db.$transaction(async (tx) => {
      const current = await tx.template.findUnique({
        where: { id },
        // همهٔ فیلدهای مؤثر در محاسبهٔ قیمت خوانده می‌شود تا هر نوشتاری قیمت را همگن کند
        select: {
          status: true,
          length: true,
          width: true,
          height: true,
          quantity: true,
          materialPricePerM2: true,
          laborCost: true,
          profitPercent: true,
        },
      });
      if (!current) {
        throw new ApiError(404, "قالب مورد نظر یافت نشد");
      }

      let archivedAt: Date | null | undefined;
      if (input.status !== undefined) {
        if (input.status === "ARCHIVED" && current.status !== "ARCHIVED") {
          archivedAt = new Date();
        } else if (input.status !== "ARCHIVED" && current.status === "ARCHIVED") {
          archivedAt = null;
        }
      }

      // حالت پس از اعمال تغییرها (undefined یعنی بدون تغییر، null یعنی پاک‌شده) —
      // قیمت همیشه از همین حالت نهایی محاسبه می‌شود تا تغییر ابعاد/تعداد/نرخ، قیمت را به‌روز کند
      const length = input.length ?? current.length;
      const width = input.width ?? current.width;
      const height = input.height ?? current.height;
      const quantity = input.quantity !== undefined ? (input.quantity ?? null) : current.quantity;
      const overrides = {
        materialPricePerM2:
          input.materialPricePerM2 !== undefined ? (input.materialPricePerM2 ?? null) : current.materialPricePerM2,
        laborCost: input.laborCost !== undefined ? (input.laborCost ?? null) : current.laborCost,
        profitPercent:
          input.profitPercent !== undefined ? (input.profitPercent ?? null) : current.profitPercent,
      };
      const pricingDefaults = await getPricingDefaults();
      const calculatedPrice = computeTemplateCalculatedPrice(
        { length, width, height },
        quantity,
        overrides,
        pricingDefaults,
      );

      return tx.template.update({
        // فیلدهای undefined توسط Prisma نادیده گرفته می‌شوند؛ null مقدار را پاک می‌کند
        data: {
          ...input,
          calculatedPrice,
          ...(archivedAt !== undefined ? { archivedAt } : {}),
        },
        where: { id },
        include: TEMPLATE_WITH_CATEGORY_INCLUDE,
      });
    });
  } catch (error) {
    // رقابت: رکورد بین بررسی و به‌روزرسانی حذف شده باشد
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      throw new ApiError(404, "قالب مورد نظر یافت نشد");
    }
    // تور ایمنی رقابت هم‌زمان روی یکتایی کد (پیام همان پیش‌بررسی فارسی)
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ApiError(409, TEMPLATE_CODE_TAKEN_MESSAGE, { code: [TEMPLATE_CODE_TAKEN_MESSAGE] });
    }
    throw error;
  }
}

/**
 * بایگانی واقعی قالب — فقط از وضعیت‌های DRAFT/ACTIVE مجاز است؛
 * قالبِ از قبل بایگانی‌شده با ۴۰۹ رد می‌شود (گارد انتقال وضعیت).
 * آپدیت شرطی اتمی است تا در رقابت هم وضعیت اشتباه ذخیره نشود.
 */
export async function archiveTemplate(id: string): Promise<TemplateWithCategory> {
  try {
    return await db.template.update({
      where: { id, status: { not: "ARCHIVED" } },
      data: { status: "ARCHIVED", archivedAt: new Date() },
      include: TEMPLATE_WITH_CATEGORY_INCLUDE,
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      const exists = await db.template.findUnique({ where: { id }, select: { id: true } });
      if (!exists) {
        throw new ApiError(404, "قالب مورد نظر یافت نشد");
      }
      throw new ApiError(409, "این قالب از قبل بایگانی شده است");
    }
    throw error;
  }
}

/**
 * بازگردانی قالب از بایگانی — فقط از وضعیت ARCHIVED مجاز است (غیر آن → ۴۰۹).
 * رفتار اعلام‌شده: وضعیت پس از بازگردانی «فعال» می‌شود؛ تاریخچهٔ وضعیتِ پیش از
 * بایگانی نگهداری نمی‌شود و به همین صراحت در UI و گزارش اعلام شده است.
 */
export async function restoreTemplate(id: string): Promise<TemplateWithCategory> {
  try {
    return await db.template.update({
      where: { id, status: "ARCHIVED" },
      data: { status: "ACTIVE", archivedAt: null },
      include: TEMPLATE_WITH_CATEGORY_INCLUDE,
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      const exists = await db.template.findUnique({ where: { id }, select: { id: true } });
      if (!exists) {
        throw new ApiError(404, "قالب مورد نظر یافت نشد");
      }
      throw new ApiError(409, "این قالب در بایگانی نیست");
    }
    throw error;
  }
}

/**
 * کپی قالب (PART 11) — رکورد جدید واقعی با شناسه/زمان‌های جدید:
 * - نام: «کپی - {نام اصلی}» (در سقف ۱۲۰ کاراکتر کوتاه می‌شود)
 * - کد: اگر قالب اصلی کد داشته باشد، پسوند یکتای جدید می‌گیرد («X-2»، «X-3»، …).
 *   از PART 14 فیلد code قید UNIQUE دیتابیس دارد؛ انتخاب پسوند همچنان با شمارش
 *   واقعی کدهای موجود داخل همین تراکنش انجام می‌شود و P2002 فقط تور ایمنی
 *   رقابت هم‌زمان است (۴۰۹ صریح به‌جای کد تکراری مخفی).
 *   قالبِ بدون کد، بدون کد کپی می‌شود (چیزی برای یکتاسازی وجود ندارد).
 * - فایل خط‌برش: اگر اصلی فایل داشته باشد، بایت‌به‌بایت روی دیسک با نام جدید کپی می‌شود
 *   و رکورد فایل جدید در همان تراکنش ساخته می‌شود؛ در هر شکست، فایل کپی‌شده بی‌صاحب نمی‌ماند.
 * - بقیهٔ فیلدها (ابعاد، تعداد، یادداشت، دسته‌بندی، وضعیت و زمان بایگانی) عیناً کپی می‌شوند
 *   تا invariant «ARCHIVED ⇔ archivedAt≠null» در کپی هم برقرار بماند.
 */
export async function duplicateTemplate(id: string): Promise<TemplateWithCategory> {
  const original = await db.template.findUnique({
    where: { id },
    include: { ...TEMPLATE_WITH_CATEGORY_INCLUDE, dielineFile: true },
  });
  if (!original) {
    throw new ApiError(404, "قالب مورد نظر یافت نشد");
  }

  // کپی فیزیکی فایل پیش از هر نوشتن در DB — در صورت شکست هیچ تغییری باقی نمی‌ماند
  const sourceFile = original.dielineFile;
  let copiedStorageName: string | null = null;
  if (sourceFile) {
    const dotIndex = sourceFile.storagePath.lastIndexOf(".");
    const extension = dotIndex === -1 ? "" : sourceFile.storagePath.slice(dotIndex);
    copiedStorageName = `${randomUUID()}${extension}`;
    const destinationPath = resolveStoragePath(copiedStorageName);
    try {
      await copyFile(resolveStoragePath(sourceFile.storagePath), destinationPath);
    } catch (error) {
      console.error("[templates] کپی فیزیکی فایل خط‌برش ناموفق بود:", destinationPath, error);
      throw new ApiError(500, "کپی فایل خط‌برش روی دیسک ممکن نشد؛ قالب کپی نشد — بعداً دوباره تلاش کنید");
    }
  }

  const copiedName = ("کپی - " + original.name).slice(0, MAX_NAME_LENGTH);
  const baseCode = original.code;

  try {
    return await db.$transaction(async (tx) => {
      let code: string | null = null;
      if (baseCode !== null) {
        // پسوند یکتا از «-2» شروع می‌شود تا هرگز با کد اصلی برابر نشود؛
        // انتخاب نهایی با شمارش واقعی داخل تراکنش انجام می‌شود
        let candidate: string | null = null;
        for (let attempt = 1; attempt <= TEMPLATE_CODE_RETRY_LIMIT; attempt++) {
          const suffix = `-${attempt + 1}`;
          const proposed = `${baseCode.slice(0, Math.max(1, MAX_CODE_LENGTH - suffix.length))}${suffix}`;
          const taken = await tx.template.count({ where: { code: proposed } });
          if (taken === 0) {
            candidate = proposed;
            break;
          }
        }
        if (candidate === null) {
          throw new ApiError(409, "ساخت کد یکتای جدید برای کپی ممکن نشد؛ دوباره تلاش کنید");
        }
        code = candidate;
      }

      const created = await tx.template.create({
        data: {
          name: copiedName,
          code,
          quantity: original.quantity,
          length: original.length,
          width: original.width,
          height: original.height,
          // نرخ‌ها و قیمتِ محاسبه‌شدهٔ ذخیره‌شده هم عیناً کپی می‌شوند (کپی = همان وضعیت قالب اصلی)
          materialPricePerM2: original.materialPricePerM2,
          laborCost: original.laborCost,
          profitPercent: original.profitPercent,
          calculatedPrice: original.calculatedPrice,
          note: original.note,
          status: original.status,
          archivedAt: original.archivedAt,
          categoryId: original.categoryId,
        },
        include: TEMPLATE_WITH_CATEGORY_INCLUDE,
      });

      if (sourceFile && copiedStorageName) {
        await tx.dielineFile.create({
          data: {
            templateId: created.id,
            originalName: sourceFile.originalName,
            mimeType: sourceFile.mimeType,
            size: sourceFile.size,
            storagePath: copiedStorageName,
            // پیش‌نمایش PDF سمت کلاینت با PDF.js رندر می‌شود (null)؛ تصویر، خود فایل جدید است
            previewPath: sourceFile.mimeType === "application/pdf" ? null : copiedStorageName,
          },
        });
      }

      return created;
    });
  } catch (error) {
    // کپی انجام نشد؛ فایل کپی‌شدهٔ بی‌صاحب روی دیسک نماند
    if (copiedStorageName) {
      const orphanPath = resolveStoragePath(copiedStorageName);
      await unlink(orphanPath).catch((unlinkError: unknown) => {
        console.error("[templates] حذف فایل کپی‌شدهٔ بی‌صاحب ناموفق بود:", orphanPath, unlinkError);
      });
    }
    throw error;
  }
}

/** حذف واقعی قالب — رکورد حذف‌شده بازگردانده می‌شود */
export async function deleteTemplate(id: string): Promise<TemplateWithCategory> {
  try {
    const deleted = await db.template.delete({
      where: { id },
      // فایل پیوست به‌صورت آبشاری از DB حذف می‌شود (onDelete: Cascade)
      include: { ...TEMPLATE_WITH_CATEGORY_INCLUDE, dielineFile: true },
    });

    // پاک‌سازی فایل از دیسک — اگر ناموفق باشد فقط لاگ می‌شود تا حذف قالب بلاک نشود
    const { dielineFile, ...template } = deleted;
    if (dielineFile) {
      const filePath = resolveStoragePath(dielineFile.storagePath);
      await unlink(filePath).catch((error: unknown) => {
        console.error("[templates] حذف فایل پیوست از دیسک ناموفق بود:", filePath, error);
      });
    }

    return template;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      throw new ApiError(404, "قالب مورد نظر یافت نشد");
    }
    throw error;
  }
}
