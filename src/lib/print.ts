/**
 * لایهٔ دادهٔ چاپ — Box Dieline Manager (PART 6 + PART 13)
 *
 * صفحات چاپ (/print/*) دادهٔ خود را فقط از این لایه می‌خوانند تا:
 * 1. خروجی چاپ همیشه از دادهٔ واقعی SQLite باشد (هیچ داده ساختگی‌ای وجود ندارد)،
 * 2. انتخاب فیلدها صریح باشد و مسیرهای داخلی دیسک (storagePath/previewPath)
 *    هرگز به صفحات چاپ نشت نکنند — پیش‌نمایش فایل فقط از Route عمومی
 *    /api/files/[id] سرو می‌شود،
 * 3. چاپ گروهی بدون صفحه‌بندی، همهٔ نتایج مطابق فیلتر را برگرداند (برخلاف
 *    فهرست UI که pageSize دارد) — سند چاپی ناقص، سند غیرواقعی است.
 * 4. (PART 13) تنظیمات Toggle هر بخش برگه از رکورد تکی PrintSettings خوانده
 *    و ذخیره می‌شود؛ خواندن هرگز نمی‌نویسد — بدون رکورد، پیش‌فرض‌های Schema برگردانده می‌شود.
 *
 * معنای جست‌وجو (q) عمداً با lib/templates.ts یکسان نگه داشته شده است:
 * name / code / note / نام دسته‌بندی.
 */
import { db } from "@/lib/db";
import { getDielineFileKind } from "@/lib/files";
import type { PrintSettingsDto, PrintSettingsRecord, PrintableTemplate, PrintableTemplatesFilter } from "@/lib/types";
import { PRINT_SETTINGS_DEFAULTS, type TemplateStatusValue } from "@/lib/constants";
import type { PrintSettingsUpdateInput } from "@/lib/validation";
import type { Prisma } from "@prisma/client"

/** انتخاب صریح فیلدهای فایل — بدون storagePath/previewPath */
const PRINT_FILE_SELECT = {
  id: true,
  templateId: true,
  originalName: true,
  mimeType: true,
  size: true,
  createdAt: true,
} satisfies Prisma.DielineFileSelect

/** شناسهٔ ثابت رکورد تکی تنظیمات چاپ — upsert قطعی و مقاوم به رقابت */
const PRINT_SETTINGS_ROW_ID = "print-settings";

/** رکورد تنظیمات چاپ را به DTO نگاشت می‌کند */
function mapPrintSettings(row: {
  showPageTitle: boolean;
  showManagementSubtitle: boolean;
  showTopPrintMeta: boolean;
  showTemplateName: boolean;
  showTemplateCode: boolean;
  showStatusBadge: boolean;
  showDimensions: boolean;
  showOrderQuantity: boolean;
  showCategory: boolean;
  showCreatedDate: boolean;
  showDescription: boolean;
  showDielineSection: boolean;
  showDielinePreview: boolean;
  showDielineFileName: boolean;
  showDielineFileType: boolean;
  showDielineFileSize: boolean;
  showCustomer: boolean;
  showPrice: boolean;
  showFooterPrintDate: boolean;
  showFooterBranding: boolean;
  showFooterVersion: boolean;
  hideEmptyFields: boolean;
  customHeaderText: string | null;
  customFooterText: string | null;
}): PrintSettingsDto {
  return {
    showPageTitle: row.showPageTitle,
    showManagementSubtitle: row.showManagementSubtitle,
    showTopPrintMeta: row.showTopPrintMeta,
    showTemplateName: row.showTemplateName,
    showTemplateCode: row.showTemplateCode,
    showStatusBadge: row.showStatusBadge,
    showDimensions: row.showDimensions,
    showOrderQuantity: row.showOrderQuantity,
    showCategory: row.showCategory,
    showCreatedDate: row.showCreatedDate,
    showDescription: row.showDescription,
    showDielineSection: row.showDielineSection,
    showDielinePreview: row.showDielinePreview,
    showDielineFileName: row.showDielineFileName,
    showDielineFileType: row.showDielineFileType,
    showDielineFileSize: row.showDielineFileSize,
    showCustomer: row.showCustomer,
    showPrice: row.showPrice,
    showFooterPrintDate: row.showFooterPrintDate,
    showFooterBranding: row.showFooterBranding,
    showFooterVersion: row.showFooterVersion,
    hideEmptyFields: row.hideEmptyFields,
    customHeaderText: row.customHeaderText,
    customFooterText: row.customFooterText,
  };
}

/** خواندن تنظیمات چاپ — بدون نوشتن در دیتابیس؛ بدون رکورد = پیش‌فرض‌ها */
export async function getPrintSettingsRecord(): Promise<PrintSettingsRecord> {
  const row = await db.printSettings.findUnique({ where: { id: PRINT_SETTINGS_ROW_ID } });
  if (!row) {
    return { ...PRINT_SETTINGS_DEFAULTS, updatedAt: null };
  }
  return { ...mapPrintSettings(row), updatedAt: row.updatedAt };
}

/** خواندن سبک تنظیمات چاپ برای صفحات چاپ */
export async function getPrintSettings(): Promise<PrintSettingsDto> {
  const row = await db.printSettings.findUnique({ where: { id: PRINT_SETTINGS_ROW_ID } });
  if (!row) return { ...PRINT_SETTINGS_DEFAULTS };
  return mapPrintSettings(row);
}

/**
 * ذخیرهٔ به‌روزرسانی جزئی تنظیمات چاپ — upsert قطعی با شناسهٔ ثابت؛
 * فیلدهای ارسال‌نشده بدون تغییر و متن خالیِ سفارشی پاک‌شدنی است.
 */
export async function savePrintSettings(input: PrintSettingsUpdateInput): Promise<PrintSettingsRecord> {
  const update = Object.fromEntries(
    Object.entries(input).filter(([, value]) => value !== undefined),
  );
  const row = await db.printSettings.upsert({
    where: { id: PRINT_SETTINGS_ROW_ID },
    update,
    create: { id: PRINT_SETTINGS_ROW_ID, ...PRINT_SETTINGS_DEFAULTS, ...update },
  });
  return { ...mapPrintSettings(row), updatedAt: row.updatedAt };
}

/** ساختار مشترک ردیف کوئری چاپ (select مشترک هر دو تابع) */
const PRINT_TEMPLATE_SELECT = {
  id: true,
  name: true,
  code: true,
  quantity: true,
  length: true,
  width: true,
  height: true,
  note: true,
  status: true,
  createdAt: true,
  calculatedPrice: true,
  category: { select: { name: true } },
  dielineFile: { select: PRINT_FILE_SELECT },
  // نام مشتریان سفارش‌های متصل — برای Toggle «مشتری» (PART 13)؛ دادهٔ واقعی سفارش‌ها
  orders: { select: { customer: { select: { name: true } } } },
} satisfies Prisma.TemplateSelect

type PrintTemplateRow = Prisma.TemplateGetPayload<{ select: typeof PRINT_TEMPLATE_SELECT }>

/** نگاشت ردیف دیتابیس به DTO چاپ — مشترک بین چاپ تکی و گروهی (بدون تکرار منطق) */
function mapToPrintable(row: PrintTemplateRow): PrintableTemplate {
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    quantity: row.quantity,
    length: row.length,
    width: row.width,
    height: row.height,
    note: row.note,
    status: row.status,
    createdAt: row.createdAt,
    categoryName: row.category?.name ?? null,
    calculatedPrice: row.calculatedPrice,
    // نام یکتای مشتریان سفارش‌های متصل — بدون تکرار و بدون تغییر ترتیب واقعی
    customers: [...new Set(row.orders.map((order) => order.customer.name))],
    file: row.dielineFile
      ? {
          id: row.dielineFile.id,
          templateId: row.dielineFile.templateId,
          originalName: row.dielineFile.originalName,
          mimeType: row.dielineFile.mimeType,
          size: row.dielineFile.size,
          kind: getDielineFileKind(row.dielineFile.mimeType),
          createdAt: row.dielineFile.createdAt.toISOString(),
        }
      : null,
  }
}

function buildPrintWhere(filter: PrintableTemplatesFilter): Prisma.TemplateWhereInput {
  return {
    ...(filter.status !== undefined ? { status: filter.status } : {}),
    ...(filter.categoryId !== undefined ? { categoryId: filter.categoryId } : {}),
    ...(filter.q !== undefined
      ? {
          OR: [
            { name: { contains: filter.q } },
            { code: { contains: filter.q } },
            { note: { contains: filter.q } },
            { category: { name: { contains: filter.q } } },
          ],
        }
      : {}),
  }
}

/**
 * دریافت یک قالب قابل چاپ با دسته‌بندی و فایل پیوست —
 * در صورت ناموجود بودن یا شناسهٔ نامعتبر، null برمی‌گردد (صفحه → 404 واقعی).
 */
export async function getPrintableTemplate(id: string): Promise<PrintableTemplate | null> {
  const row = await db.template.findUnique({
    where: { id },
    select: PRINT_TEMPLATE_SELECT,
  })

  if (!row) return null
  return mapToPrintable(row)
}

/**
 * همهٔ قالب‌های مطابق فیلتر برای چاپ گروهی — بدون صفحه‌بندی؛
 * مرتب‌سازی الفبایی بر اساس نام (با tiebreaker شناسه) برای سند چاپی پایدار.
 */
export async function getPrintableTemplates(
  filter: PrintableTemplatesFilter = {},
): Promise<PrintableTemplate[]> {
  const rows = await db.template.findMany({
    where: buildPrintWhere(filter),
    select: PRINT_TEMPLATE_SELECT,
    orderBy: [{ name: "asc" }, { id: "asc" }],
  })

  return rows.map(mapToPrintable)
}

/** نوع چرخهٔ عمر به‌عنوان مقدار whitelist — برای خواندن محافظه‌کارانهٔ پارامترهای URL چاپ */
export function asTemplateStatus(value: string | undefined): TemplateStatusValue | undefined {
  return value === "DRAFT" || value === "ACTIVE" || value === "ARCHIVED" ? value : undefined
}
