/**
 * لایهٔ درون‌ریزی/برون‌بری قالب‌ها — Box Dieline Manager (PART 13)
 *
 * Excel Import:  POST /api/templates/import  (فایل XLSX واقعی با کتابخانهٔ ExcelJS)
 * Excel Export:  GET  /api/templates/export?format=excel  (همهٔ قالب‌ها، شیت راست‌به‌چپ)
 * ZIP Export:    GET  /api/templates/export?format=zip    (اکسل + CSV + فایل‌های واقعی خط‌برش)
 *
 * اصول:
 * - همهٔ ردیف‌ها پیش از هر نوشتنی با همان Zod اعتبارسنجی می‌شوند؛ اگر حتی یک ردیف
 *   نامعتبر باشد هیچ چیز وارد نمی‌شود (خطای ۴۰۰ با شمارهٔ ردیف و خطای هر فیلد).
 * - دسته‌بندیِ ناموجود در همان تراکنش ساخته می‌شود (اعلام‌شده در UI).
 * - (PART 14) یکتایی کد قالب: ردیفی که کدش با ردیف دیگری از همان فایل یا با قالب
 *   موجود در دیتابیس تکراری باشد، همان ردیف در گزارش خطای ردیف‌به‌ردیف رد می‌شود و
 *   مطابق رفتار all-or-nothing هیچ قالبی وارد نمی‌شود.
 * - فایل‌های خط‌برش در ZIP همان بایت‌های واقعی روی دیسک‌اند، نه دادهٔ ساختگی.
 */
import ExcelJS from "exceljs";
import JSZip from "jszip";

import { ApiError } from "@/lib/api";
import { db } from "@/lib/db";
import { readStoredFileBytes } from "@/lib/files";
import { computeTemplateCalculatedPrice } from "@/lib/pricing";
import { getPricingDefaults } from "@/lib/settings";
import type { TemplateImportSummary } from "@/lib/types";
import {
  IMPORT_MAX_ROWS,
  templateImportRowSchema,
  type TemplateImportRow,
} from "@/lib/validation";

/** ستون‌های الزامی و اختیاری فایل درون‌ریزی/برون‌بری (مطابق Specification) */
export const EXCHANGE_COLUMNS = [
  "name",
  "code",
  "length",
  "width",
  "height",
  "quantity",
  "note",
  "category",
] as const;

const REQUIRED_COLUMNS = ["name", "length", "width", "height"] as const;

/** نام فایل خروجی‌ها — تاریخ میلادی کوتاه برای یگانگی دانلودها */
function exportBaseName(): string {
  const date = new Date();
  const stamp = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, "0")}${String(date.getDate()).padStart(2, "0")}`;
  return `box-templates-${stamp}`;
}

/** پاک‌سازی نام فایل خط‌برش برای قرارگیری امن داخل ZIP */
function sanitizeFileName(name: string): string {
  const cleaned = name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-").trim();
  return cleaned === "" ? "file" : cleaned;
}

/* ------------------------------------------------------------------ */
/* درون‌ریزی — خواندن و اعتبارسنجی کامل فایل اکسل                      */
/* ------------------------------------------------------------------ */

/** نتیجهٔ خواندن فایل: ردیف‌های معتبر آمادهٔ درج (شمارهٔ ردیف اکسل حفظ شده) */
export interface ParsedImportFile {
  rows: Array<{ rowNumber: number; data: TemplateImportRow }>;
}

/**
 * خواندن واقعی فایل XLSX از بایت‌ها — شیت اول، ردیف اول = هدر.
 * اگر حتی یک ردیف نامعتبر باشد ApiError با فهرست خطای ردیف‌به‌ردیف پرتاب می‌شود.
 */
export async function parseImportWorkbook(bytes: Uint8Array): Promise<ParsedImportFile> {
  const workbook = new ExcelJS.Workbook();
  let loaded: ExcelJS.Workbook;
  try {
    loaded = await workbook.xlsx.load(bytes as unknown as ArrayBuffer);
  } catch {
    throw new ApiError(400, "فایل ارسالی یک فایل اکسل معتبر (.xlsx) نیست");
  }

  const sheet = loaded.worksheets[0];
  if (!sheet) {
    throw new ApiError(400, "فایل اکسل هیچ برگه‌ای ندارد");
  }

  // نگاشت ستون‌ها از هدر واقعی فایل — تطبیق نامهٔ دقیق پس از trim
  const headerRow = sheet.getRow(1);
  const columnIndex = new Map<string, number>();
  for (let col = 1; col <= sheet.columnCount; col++) {
    const cell = headerRow.getCell(col);
    const value = cell.value;
    if (typeof value === "string") {
      const normalized = value.trim().toLowerCase();
      if (normalized !== "" && !columnIndex.has(normalized)) {
        columnIndex.set(normalized, col);
      }
    }
  }

  const missing = REQUIRED_COLUMNS.filter((column) => !columnIndex.has(column));
  if (missing.length > 0) {
    throw new ApiError(
      400,
      `ستون‌های الزامی در ردیف هدر یافت نشد: ${missing.join("، ")}`,
    );
  }

  const cellValue = (row: ExcelJS.Row, key: string): ExcelJS.CellValue => {
    const col = columnIndex.get(key);
    return col === undefined ? null : row.getCell(col).value;
  };

  // خواندن همهٔ ردیف‌های داده — ردیف‌های کاملاً خالی نادیده گرفته می‌شوند
  const candidateRows: Array<{ rowNumber: number; cells: Record<string, ExcelJS.CellValue> }> = [];
  for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber++) {
    const row = sheet.getRow(rowNumber);
    const cells: Record<string, ExcelJS.CellValue> = {};
    let hasAnyValue = false;
    for (const key of EXCHANGE_COLUMNS) {
      const value = cellValue(row, key);
      cells[key] = value;
      if (value !== null && value !== undefined && value !== "") hasAnyValue = true;
    }
    if (hasAnyValue) {
      candidateRows.push({ rowNumber, cells });
    }
  }

  if (candidateRows.length === 0) {
    throw new ApiError(400, "فایل اکسل هیچ ردیف داده‌ای ندارد");
  }
  if (candidateRows.length > IMPORT_MAX_ROWS) {
    throw new ApiError(
      400,
      `تعداد ردیف‌ها بیش از سقف مجاز است (حداکثر ${IMPORT_MAX_ROWS.toLocaleString("fa-IR")} ردیف در هر درون‌ریزی)`,
    );
  }

  // اعتبارسنجی همهٔ ردیف‌ها پیش از هر نوشتنی — any-or-nothing
  const rowErrors: string[] = [];
  const parsedRows: Array<{ rowNumber: number; data: TemplateImportRow }> = [];
  for (const candidate of candidateRows) {
    const result = templateImportRowSchema.safeParse(candidate.cells);
    if (!result.success) {
      for (const issue of result.error.issues) {
        const field = issue.path.length > 0 ? String(issue.path[0]) : "";
        rowErrors.push(`ردیف ${candidate.rowNumber.toLocaleString("fa-IR")}${field ? ` (${field})` : ""}: ${issue.message}`);
      }
      continue;
    }
    parsedRows.push({ rowNumber: candidate.rowNumber, data: result.data });
  }

  // یکتایی کد قالب (PART 14): تکرار داخل فایل یا هم‌نامی با قالب موجود در DB
  // دقیقاً همان ردیف را در گزارش خطا رد می‌کند (و طبق all-or-nothing چیزی وارد نمی‌شود)
  const rowsByCode = new Map<string, Array<{ rowNumber: number; data: TemplateImportRow }>>();
  for (const row of parsedRows) {
    if (row.data.code !== null) {
      const group = rowsByCode.get(row.data.code) ?? [];
      group.push(row);
      rowsByCode.set(row.data.code, group);
    }
  }
  for (const [code, group] of rowsByCode) {
    if (group.length > 1) {
      const rowNumbers = group.map((row) => row.rowNumber.toLocaleString("fa-IR")).join("، ");
      for (const row of group) {
        rowErrors.push(`ردیف ${row.rowNumber.toLocaleString("fa-IR")} (code): کد «${code}» در فایل چندبار آمده است (ردیف‌های ${rowNumbers})`);
      }
    }
  }
  const batchCodes = [...rowsByCode.keys()];
  if (batchCodes.length > 0) {
    const existingTemplates = await db.template.findMany({
      where: { code: { in: batchCodes } },
      select: { code: true },
    });
    const existingCodes = new Set(existingTemplates.map((template) => template.code));
    for (const row of parsedRows) {
      if (row.data.code !== null && existingCodes.has(row.data.code)) {
        rowErrors.push(`ردیف ${row.rowNumber.toLocaleString("fa-IR")} (code): کد «${row.data.code}» قبلاً در سیستم برای قالب دیگری ثبت شده است`);
      }
    }
  }

  if (rowErrors.length > 0) {
    throw new ApiError(400, "فایل درون‌ریزی شامل ردیف نامعتبر است؛ هیچ قالبی وارد نشد", {
      rows: rowErrors,
    });
  }

  return { rows: parsedRows };
}

/**
 * درج واقعی ردیف‌های معتبر در دیتابیس — یک تراکنش واحد؛
 * دسته‌بندی ناموجود در همان تراکنش ساخته می‌شود و قیمت هر قالب با نرخ‌های
 * مؤثر (اختصاصی درون‌ریزی‌شده یا پیش‌فرض کارگاه) محاسبه و ذخیره می‌گردد.
 * یکتایی کد پیش از این مرحله در parseImportWorkbook بررسی شده است؛ P2002 قید
 * دیتابیس فقط در رقابت هم‌زمان ممکن است فعال شود (۴۰۹ متمرکز در handleApiError).
 */
export async function importTemplates(rows: Array<{ rowNumber: number; data: TemplateImportRow }>): Promise<TemplateImportSummary> {
  const pricingDefaults = await getPricingDefaults();

  return db.$transaction(async (tx) => {
    // کش دسته‌بندی‌ها در طول تراکنش — جست‌وجوی تکراری حذف می‌شود
    const categoryCache = new Map<string, string | null>();
    const createdCategoryNames: string[] = [];

    async function resolveCategoryId(name: string): Promise<string | null> {
      const key = name.trim();
      if (categoryCache.has(key)) return categoryCache.get(key) ?? null;
      const existing = await tx.category.findFirst({
        where: { name: key },
        select: { id: true },
      });
      if (existing) {
        categoryCache.set(key, existing.id);
        return existing.id;
      }
      const created = await tx.category.create({ data: { name: key }, select: { id: true, name: true } });
      categoryCache.set(key, created.id);
      createdCategoryNames.push(created.name);
      return created.id;
    }

    for (const { data } of rows) {
      const categoryId = data.category ? await resolveCategoryId(data.category) : null;
      const calculatedPrice = computeTemplateCalculatedPrice(
        { length: data.length, width: data.width, height: data.height },
        data.quantity ?? null,
        {
          // درون‌ریزی نرخ اختصاصی ندارد؛ قیمت از پیش‌فرض کارگاه محاسبه می‌شود
          materialPricePerM2: null,
          laborCost: null,
          profitPercent: null,
        },
        pricingDefaults,
      );
      await tx.template.create({
        data: {
          name: data.name,
          code: data.code ?? null,
          quantity: data.quantity ?? null,
          length: data.length,
          width: data.width,
          height: data.height,
          calculatedPrice,
          note: data.note ?? null,
          status: "ACTIVE",
          archivedAt: null,
          categoryId,
        },
      });
    }

    return { importedCount: rows.length, createdCategoryNames };
  });
}

/* ------------------------------------------------------------------ */
/* برون‌بری — ساخت فایل اکسل، CSV و ZIP از دادهٔ واقعی                  */
/* ------------------------------------------------------------------ */

/** ردیف خروجی — همان ستون‌های Specification */
interface ExportRow {
  name: string;
  code: string | null;
  length: number;
  width: number;
  height: number;
  quantity: number | null;
  note: string | null;
  category: string | null;
}

/** خواندن همهٔ قالب‌ها (شامل بایگانی‌شده) به‌همراه نام دسته‌بندی — مرتب بر اساس نام */
async function loadExportRows(): Promise<ExportRow[]> {
  const templates = await db.template.findMany({
    select: {
      name: true,
      code: true,
      length: true,
      width: true,
      height: true,
      quantity: true,
      note: true,
      category: { select: { name: true } },
    },
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });
  return templates.map((row) => ({
    name: row.name,
    code: row.code,
    length: row.length,
    width: row.width,
    height: row.height,
    quantity: row.quantity,
    note: row.note,
    category: row.category?.name ?? null,
  }));
}

const EXCEL_COLUMN_WIDTHS: Record<(typeof EXCHANGE_COLUMNS)[number], number> = {
  name: 26,
  code: 14,
  length: 12,
  width: 12,
  height: 12,
  quantity: 14,
  note: 40,
  category: 18,
};

/** ساخت واقعی فایل اکسل از همهٔ قالب‌ها — شیت راست‌به‌چپ با هدر بولد */
export async function buildTemplatesExcel(): Promise<{ bytes: Uint8Array; fileName: string }> {
  const rows = await loadExportRows();

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Box Dieline Manager";
  const sheet = workbook.addWorksheet("قالب‌ها", {
    views: [{ rightToLeft: true }],
  });

  sheet.columns = EXCHANGE_COLUMNS.map((key) => ({
    key,
    header: key,
    width: EXCEL_COLUMN_WIDTHS[key],
  }));

  const header = sheet.getRow(1);
  header.font = { bold: true };
  header.commit();

  for (const row of rows) {
    sheet.addRow(row).commit();
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return {
    bytes: new Uint8Array(buffer as ArrayBuffer),
    fileName: `${exportBaseName()}.xlsx`,
  };
}

/** مقدار امن CSV — نقطه‌کاما/گیومه/خط جدید با گیومه‌گذاری محافظت می‌شود */
function csvEscape(value: string | number | null): string {
  if (value === null) return "";
  const text = String(value);
  if (text.includes('"') || text.includes(",") || text.includes("\n") || text.includes("\r")) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

/** ساخت واقعی CSV (UTF-8 با BOM برای سازگاری اکسل فارسی) */
export async function buildTemplatesCsv(): Promise<{ bytes: Uint8Array; fileName: string }> {
  const rows = await loadExportRows();
  const lines: string[] = [EXCHANGE_COLUMNS.join(",")];
  for (const row of rows) {
    lines.push(
      [
        csvEscape(row.name),
        csvEscape(row.code),
        csvEscape(row.length),
        csvEscape(row.width),
        csvEscape(row.height),
        csvEscape(row.quantity),
        csvEscape(row.note),
        csvEscape(row.category),
      ].join(","),
    );
  }
  const encoder = new TextEncoder();
  return {
    bytes: encoder.encode("\uFEFF" + lines.join("\r\n") + "\r\n"),
    fileName: `${exportBaseName()}.csv`,
  };
}

/** ساخت واقعی ZIP — اکسل + CSV + بایت‌به‌بایت فایل‌های واقعی خط‌برش قالب‌ها */
export async function buildTemplatesZip(): Promise<{ bytes: Uint8Array; fileName: string }> {
  const [excel, csv] = await Promise.all([buildTemplatesExcel(), buildTemplatesCsv()]);

  // فایل‌های خط‌برش پیوست همهٔ قالب‌ها — بایت‌های واقعی از دیسک خوانده می‌شود
  const attachments = await db.template.findMany({
    where: { dielineFile: { isNot: null } },
    select: {
      name: true,
      code: true,
      dielineFile: { select: { originalName: true, storagePath: true } },
    },
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });

  const zip = new JSZip();
  zip.file(excel.fileName, excel.bytes);
  zip.file(csv.fileName, csv.bytes);

  const usedNames = new Set<string>([excel.fileName, csv.fileName]);
  for (const template of attachments) {
    const file = template.dielineFile;
    if (!file) continue;

    // نام منحصربه‌فرد داخل ZIP: «{قالب}-{کد}-» + نام اصلی؛ در برخورد، شمارهٔ رشته‌ای
    const base = `${sanitizeFileName(template.name)}${template.code ? `-${sanitizeFileName(template.code)}` : ""}-${sanitizeFileName(file.originalName)}`;
    let entryName = base;
    let counter = 2;
    while (usedNames.has(entryName)) {
      const dot = base.lastIndexOf(".");
      entryName = dot === -1 ? `${base}-${counter}` : `${base.slice(0, dot)}-${counter}${base.slice(dot)}`;
      counter += 1;
    }
    usedNames.add(entryName);

    const bytes = await readStoredFileBytes(file.storagePath);
    zip.file(`dieline-files/${entryName}`, bytes);
  }

  const buffer = await zip.generateAsync({
    type: "uint8array",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });

  return {
    bytes: buffer,
    fileName: `${exportBaseName()}-full.zip`,
  };
}
