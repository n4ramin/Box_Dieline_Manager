/**
 * Verify PART 13 — Import/Export + تنظیمات کامل خروجی چاپ
 *
 * پوشش ادعاها:
 *  1) تنظیمات چاپ: GET پیش‌فرض، PUT جزئی واقعی (خوانش مستقیم DB)، PUT نامعتبر ۴۰۰، PUT خالی ۴۰۰
 *  2) درون‌ریزی واقعی اکسل (ExcelJS در خود اسکریپت): موفق با دستهٔ جدید و ارقام فارسی،
 *     محاسبهٔ واقعی قیمت با نرخ‌های پیش‌فرض، رد کامل فایل نامعتبر (هیچ رکوردی وارد نشود)،
 *     پسوند نامعتبر، فایل خالی، سقف ردیف
 *  3) برون‌بری اکسل: تجزیهٔ واقعی خروجی و تطبیق با DB | CSV با BOM | ZIP با اکسل+CSV+فایل واقعی خط‌برش بایت‌به‌بایت
 *  4) Toggleها روی صفحهٔ چاپ واقعی: هر بخش خاموش → از HTML سند حذف | hideEmptyFields | متن سفارشی | قیمت/مشتری صادقانه
 *  5) بازنشانی و پاک‌سازی کامل دادهٔ آزمون (DB = دادهٔ کاربر مثل قبل)
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import ExcelJS from "exceljs";
import JSZip from "jszip";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const BASE = process.env.VERIFY_BASE_URL ?? "http://localhost:3000";
const STORAGE_ROOT = process.env.DIELINE_STORAGE_DIR ?? join(process.cwd(), "storage", "dieline-files");

let passed = 0;
let failed = 0;
const createdTemplateIds: string[] = [];
const createdCategoryIds: string[] = [];

function check(name: string, condition: boolean, detail?: string): void {
  if (condition) {
    passed += 1;
    console.log(`  ✓ ${name}`);
  } else {
    failed += 1;
    console.error(`  ✗ ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

interface ApiResponseJson {
  success: boolean;
  error?: string;
  fieldErrors?: Record<string, string[]>;
  data?: Record<string, unknown>;
}

async function api(method: string, path: string, body?: unknown): Promise<{ status: number; body: ApiResponseJson }> {
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = (await response.json().catch(() => null)) as ApiResponseJson | null;
  return { status: response.status, body: json ?? { success: false, error: "پاسخ JSON نیست" } };
}

const IMPORT_COLUMNS = ["name", "code", "length", "width", "height", "quantity", "note", "category"] as const;

async function xlsxFromRows(rows: Array<Record<string, string | number | null>>): Promise<Uint8Array> {
  const tableRows = rows.map((row) => IMPORT_COLUMNS.map((column) => row[column] ?? null));
  return xlsxFromTable([...IMPORT_COLUMNS], tableRows);
}

async function xlsxFromTable(
  header: string[],
  rows: Array<Array<string | number | null>>,
): Promise<Uint8Array> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("قالب‌ها");
  sheet.addRow(header);
  for (const row of rows) sheet.addRow(row);
  const buffer = await workbook.xlsx.writeBuffer();
  return new Uint8Array(buffer as ArrayBuffer);
}

async function importFile(fileName: string, bytes: Uint8Array): Promise<{ status: number; body: ApiResponseJson }> {
  const formData = new FormData();
  formData.append("file", new Blob([bytes as unknown as BlobPart]), fileName);
  const response = await fetch(`${BASE}/api/templates/import`, { method: "POST", body: formData });
  const json = (await response.json().catch(() => null)) as ApiResponseJson | null;
  return { status: response.status, body: json ?? { success: false, error: "پاسخ JSON نیست" } };
}

async function getJson(path: string): Promise<{ status: number; body: ApiResponseJson; bytes?: Uint8Array; headers?: Headers }> {
  const response = await fetch(`${BASE}${path}`);
  const headers = response.headers;
  if (headers.get("content-type")?.includes("json")) {
    const json = (await response.json().catch(() => null)) as ApiResponseJson | null;
    return { status: response.status, body: json ?? { success: false, error: "پاسخ JSON نیست" }, headers };
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  return { status: response.status, body: { success: true }, bytes, headers };
}

const PRINT_TOGGLE_KEYS = [
  "showPageTitle", "showManagementSubtitle", "showTopPrintMeta",
  "showTemplateName", "showTemplateCode", "showStatusBadge",
  "showDimensions", "showOrderQuantity", "showCategory", "showCreatedDate",
  "showDescription", "showDielineSection", "showDielinePreview", "showDielineFileName",
  "showDielineFileType", "showDielineFileSize",
  "showCustomer", "showPrice",
  "showFooterPrintDate", "showFooterBranding", "showFooterVersion",
] as const;

function allOff(): Record<string, boolean> {
  return Object.fromEntries(PRINT_TOGGLE_KEYS.map((key) => [key, false]));
}

async function main(): Promise<void> {
  console.log("— بخش ۱: تنظیمات چاپ (GET/PUT/اعتبارسنجی/DB مستقیم) —");
  const initial = await api("GET", "/api/settings/print");
  check("GET /api/settings/print → 200", initial.status === 200 && initial.body.success === true);
  check("بدون رکورد: پیش‌فرض‌ها (showPageTitle=true, showCustomer=false)", initial.body.data?.showPageTitle === true && initial.body.data?.showCustomer === false);
  check("بدون رکورد: updatedAt=null", initial.body.data?.updatedAt === null);

  const put1 = await api("PUT", "/api/settings/print", { showPageTitle: false, customHeaderText: "سفارشی سربرگ آزمون" });
  check("PUT جزئی → 200", put1.status === 200 && put1.body.success === true);
  const dbRow1 = await db.printSettings.findUnique({ where: { id: "print-settings" } });
  check("خوانش مستقیم DB: showPageTitle=false ذخیره شد", dbRow1?.showPageTitle === false);
  check("خوانش مستقیم DB: customHeaderText ذخیره شد", dbRow1?.customHeaderText === "سفارشی سربرگ آزمون");
  check("بقیهٔ Toggleها دست‌نخورده (showTemplateCode=true)", dbRow1?.showTemplateCode === true);
  check("updatedAt واقعی ثبت شد", dbRow1?.updatedAt instanceof Date);

  const putInvalid = await api("PUT", "/api/settings/print", { showPageTitle: "بله" });
  check("PUT مقدار نامعتبر → ۴۰۰", putInvalid.status === 400);
  const putEmpty = await api("PUT", "/api/settings/print", {});
  check("PUT بدنهٔ خالی → ۴۰۰", putEmpty.status === 400);

  console.log("— بخش ۲: درون‌ریزی واقعی اکسل —");
  // نرخ‌های پیش‌فرض برای آزمون محاسبهٔ واقعی قیمت — مقدار قبلی اول ذخیره می‌شود
  const prevSetting = await db.setting.findUnique({ where: { id: 1 } });
  const pricingPut = await api("PUT", "/api/settings", {
    defaultMaterialPrice: 8500,
    defaultLaborCost: 500000,
    defaultProfitPercent: 20,
  });
  check("تنظیم نرخ‌های پیش‌فرض برای آزمون قیمت → 200", pricingPut.status === 200, JSON.stringify(pricingPut.body).slice(0, 150));

  const validRows = [
    { name: "آزمون-واردات-۱", code: "IMP-1", length: 100, width: 200, height: 150, quantity: 1000, note: "ردیف معتبر اول", category: "دستهٔ تست ۱۳" },
    { name: "آزمون-واردات-۲", code: null, length: "۱۲۳", width: 45, height: 60, quantity: null, note: null, category: null },
    { name: "آزمون-واردات-۳", code: "IMP-3", length: 210, width: 140, height: 80, quantity: 500, note: null, category: "دستهٔ تست ۱۳" },
  ];
  const validBytes = await xlsxFromRows(validRows);
  const importOk = await importFile("templates.xlsx", validBytes);
  check("درون‌ریزی فایل معتبر → ۲۰۱", importOk.status === 201, JSON.stringify(importOk.body).slice(0, 200));
  const summary = importOk.body.data as { importedCount?: number; createdCategoryNames?: string[] } | undefined;
  check("خلاصه: ۳ قالب وارد شد", summary?.importedCount === 3);
  check("خلاصه: دستهٔ جدید ساخته شد", summary?.createdCategoryNames?.includes("دستهٔ تست ۱۳") === true);

  const imported = await db.template.findMany({
    where: { name: { startsWith: "آزمون-واردات" } },
    include: { category: true, dielineFile: true },
  });
  for (const row of imported) createdTemplateIds.push(row.id);
  check("۳ رکورد واقعی در DB", imported.length === 3);
  const row1 = imported.find((row) => row.name === "آزمون-واردات-۱");
  check("دسته‌بندی متصل شد", row1?.category?.name === "دستهٔ تست ۱۳");
  const newCategory = row1?.category ?? null;
  if (newCategory) createdCategoryIds.push(newCategory.id);
  // قیمت: مساحت=۲×(100×200+100×150+200×150)/1e6×1000=130 مترمربع؛ قیمت=(130×8500+500000)×۱٫۲=۱٬۹۲۶٬۰۰۰
  check("محاسبهٔ واقعی قیمت از نرخ‌های پیش‌فرض (۱٬۹۲۶٬۰۰۰)", row1?.calculatedPrice === 1_926_000, `دریافت‌شده: ${String(row1?.calculatedPrice)}`);
  check("ارقام فارسی «۱۲۳» به ۱۲۳ نرمال شد", imported.find((row) => row.name === "آزمون-واردات-۲")?.length === 123);
  check("کد خالی → null", imported.find((row) => row.name === "آزمون-واردات-۲")?.code === null);
  check("دستهٔ تکراری دوباره ساخته نشد (هر دو به یک دسته)", imported.filter((row) => row.categoryId === (newCategory?.id ?? "")).length === 2);

  const beforeInvalid = await db.template.count();
  const invalidBytes = await xlsxFromRows([
    { name: "آزمون-بد-۱", code: null, length: 100, width: 50, height: 40, quantity: null, note: null, category: null },
    { name: "آزمون-بد-۲", code: null, length: 0, width: 50, height: 40, quantity: null, note: null, category: null },
  ]);
  const importBad = await importFile("bad.xlsx", invalidBytes);
  check("فایل با ردیف نامعتبر → ۴۰۰", importBad.status === 400);
  check("پیام خطا شامل شمارهٔ ردیف است", (importBad.body.fieldErrors?.rows ?? []).some((message) => message.includes("۳")));
  check("هیچ رکوردی وارد نشد (all-or-nothing)", (await db.template.count()) === beforeInvalid);

  const csvBytes = new TextEncoder().encode("not an excel");
  const importWrong = await importFile("wrong.csv", csvBytes);
  check("پسوند غیر از xlsx → ۴۰۰", importWrong.status === 400);

  const importEmpty = await importFile("empty.xlsx", new Uint8Array(0));
  check("فایل خالی → ۴۰۰", importEmpty.status === 400 || importEmpty.status === 413);

  const manyRows: Array<Array<string | number | null>> = [];
  for (let index = 0; index < 1001; index++) {
    manyRows.push([`ردیف-${index}`, null, 100, 50, 40, null, null, null]);
  }
  const importTooMany = await importFile("many.xlsx", await xlsxFromTable([...IMPORT_COLUMNS], manyRows));
  check("بیش از ۱۰۰۰ ردیف → ۴۰۰", importTooMany.status === 400);

  console.log("— بخش ۳: برون‌بری اکسل/CSV/ZIP —");
  const totalTemplates = await db.template.count();
  const exportExcel = await getJson("/api/templates/export?format=excel");
  check("برون‌بری اکسل → ۲۰۰ با Content-Type درست", exportExcel.status === 200 && exportExcel.headers?.get("content-type")?.includes("spreadsheetml") === true);
  check("Content-Disposition نام فایل دارد", (exportExcel.headers?.get("content-disposition") ?? "").includes(".xlsx"));

  const parsedWorkbook = new ExcelJS.Workbook();
  const parsed = await parsedWorkbook.xlsx.load(exportExcel.bytes as unknown as ArrayBuffer);
  const exportSheet = parsed.worksheets[0];
  const headerValues = exportSheet?.getRow(1).values;
  check("هدر خروجی ستون‌های استاندارد است", JSON.stringify((headerValues as unknown[]).slice(1)) === JSON.stringify(["name", "code", "length", "width", "height", "quantity", "note", "category"]));
  check("تعداد ردیف خروجی = تعداد قالب‌های DB", (exportSheet?.rowCount ?? 0) - 1 === totalTemplates, `${exportSheet?.rowCount} در برابر ${totalTemplates}`);
  const raminRowValues: unknown[] | null = await (async () => {
    let found: unknown[] | null = null;
    exportSheet?.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      const values = row.values as unknown[];
      if (values[1] === "RAMIN") found = values;
    });
    return found;
  })();
  // جست‌وجوی داینامیک RAMIN (ترتیب نام‌ها با دادهٔ کاربر می‌تواند تغییر کند)
  check("دادهٔ واقعی قالب در خروجی (RAMIN)", raminRowValues !== null && Number(raminRowValues[3]) === 15);

  const exportCsvResponse = await fetch(`${BASE}/api/templates/export?format=zip`);
  const zipBytes = new Uint8Array(await exportCsvResponse.arrayBuffer());
  check("برون‌بری ZIP → ۲۰۰ با Content-Type zip", exportCsvResponse.status === 200 && exportCsvResponse.headers.get("content-type") === "application/zip");
  const zip = await JSZip.loadAsync(zipBytes);
  const zipNames = Object.keys(zip.files);
  const zipExcelName = zipNames.find((name) => name.endsWith(".xlsx") && !name.startsWith("dieline-files/"));
  const zipCsvName = zipNames.find((name) => name.endsWith(".csv"));
  check("ZIP شامل اکسل است", zipExcelName !== undefined);
  check("ZIP شامل CSV است", zipCsvName !== undefined);
  const zipCsvText = zipCsvName ? await zip.file(zipCsvName)?.async("string") : undefined;
  check("CSV با BOM شروع می‌شود", zipCsvText?.startsWith("\uFEFF") === true);
  check("CSV شامل RAMIN است", zipCsvText?.includes("RAMIN") === true);
  const dielineEntries = zipNames.filter((name) => name.startsWith("dieline-files/") && !zip.files[name].dir);
  const raminFile = await db.template.findFirst({ where: { name: "RAMIN" }, include: { dielineFile: true } });
  check("فایل واقعی خط‌برش داخل ZIP است", raminFile?.dielineFile ? dielineEntries.length === 1 : dielineEntries.length === 0);
  if (raminFile?.dielineFile && dielineEntries[0]) {
    const entryBytes = await zip.file(dielineEntries[0])?.async("uint8array");
    const diskBytes = new Uint8Array(readFileSync(join(STORAGE_ROOT, raminFile.dielineFile.storagePath)));
    check("بایت‌به‌بایت برابر فایل روی دیسک", entryBytes !== undefined && entryBytes.length === diskBytes.length && entryBytes.every((byte, index) => byte === diskBytes[index]));
  }

  const exportBad = await getJson("/api/templates/export?format=pdf");
  check("قالب نامعتبر خروجی → ۴۰۰", exportBad.status === 400);

  console.log("— بخش ۴: Toggleها روی صفحهٔ چاپ واقعی —");
  const raminId = raminFile?.id ?? "";
  const pageResponse = await fetch(`${BASE}/print/template/${raminId}`);
  const defaultHtml = await pageResponse.text();
  check("صفحهٔ چاپ با پیش‌فرض‌ها → ۲۰۰", pageResponse.status === 200);
  check("عنوان سند نمایش داده می‌شود", defaultHtml.includes("برگهٔ مشخصات قالب"));
  check("زیرعنوان مدیریت نمایش داده می‌شود", defaultHtml.includes("مدیریت قالب و خط‌برش جعبه"));
  check("نام قالب/کد/بج وضعیت/توضیحات/فایل دیده می‌شوند", defaultHtml.includes("print-template-name") && defaultHtml.includes("ry8kj") && defaultHtml.includes("print-status") && defaultHtml.includes("توضیحات") && defaultHtml.includes("print-preview"));
  check("فوتر کامل است (برندینگ+نسخه+تاریخ چاپ)", defaultHtml.includes("چاپ‌شده در") && defaultHtml.includes("نسخه"));

  const offAll = { ...allOff() };
  const putOff = await api("PUT", "/api/settings/print", offAll);
  check("PUT همهٔ Toggleها خاموش → ۲۰۰", putOff.status === 200);
  const offResponse = await fetch(`${BASE}/print/template/${raminId}`);
  const offHtml = await offResponse.text();
  check("عنوان سند حذف شد", !offHtml.includes("print-doc-title"));
  check("متای تاریخ چاپ حذف شد", !offHtml.includes("تاریخ چاپ"));
  check("نام قالب حذف شد", !offHtml.includes("print-template-name"));
  check("بج وضعیت حذف شد", !offHtml.includes("print-status"));
  check("جدول ابعاد حذف شد", !offHtml.includes("print-info-grid"));
  check("توضیحات حذف شد", !offHtml.includes("توضیحات"));
  check("بخش فایل خط‌برش حذف شد", !offHtml.includes("print-preview"));
  check("فوتر کلاً حذف شد", !offHtml.includes("print-sheet-footer"));

  const putCustom = await api("PUT", "/api/settings/print", { showPageTitle: true, customHeaderText: "خط سفارشی سربرگ ۱۳" });
  check("PUT متن سفارشی سربرگ → ۲۰۰", putCustom.status === 200);
  const customResponse = await fetch(`${BASE}/print/template/${raminId}`);
  const customHtml = await customResponse.text();
  check("متن سفارشی در سند چاپ ظاهر شد", customHtml.includes("خط سفارشی سربرگ ۱۳"));

  // قیمت و مشتری: RAMIN قیمت null و سفارشی ندارد → صادقانه نمایش داده نمی‌شود
  const putPriceCustomer = await api("PUT", "/api/settings/print", { showPrice: true, showCustomer: true, showDimensions: true, showTemplateName: true });
  check("PUT showPrice/showCustomer → ۲۰۰", putPriceCustomer.status === 200);
  const priceHtml = await (await fetch(`${BASE}/print/template/${raminId}`)).text();
  check("قالب بدون قیمت: ردیف قیمت چاپ نمی‌شود (صادقانه)", !priceHtml.includes("قیمت کل"));
  check("قالب بدون مشتری: ردیف مشتری چاپ نمی‌شود (صادقانه)", !priceHtml.includes("مشتری</dt>"));

  // قالب واردشدهٔ ۱ قیمت واقعی دارد → با showPrice ردیف قیمت می‌آید
  if (row1) {
    const pricedHtml = await (await fetch(`${BASE}/print/template/${row1.id}`)).text();
    check("قالب قیمت‌دار: ردیف قیمت نمایش داده می‌شود", pricedHtml.includes("قیمت کل") && pricedHtml.includes("۱٬۹۲۶٬۰۰۰"));
  }

  // hideEmptyFields: قالب بدون کد/تعداد/دسته/توضیحات — فیلدهای خالی کلاً حذف شوند
  const putHideEmpty = await api("PUT", "/api/settings/print", { hideEmptyFields: true, showTemplateCode: true, showOrderQuantity: true, showCategory: true, showDescription: true });
  check("PUT hideEmptyFields → ۲۰۰", putHideEmpty.status === 200);
  const emptyRow = imported.find((row) => row.name === "آزمون-واردات-۲");
  if (emptyRow) {
    const emptyHtml = await (await fetch(`${BASE}/print/template/${emptyRow.id}`)).text();
    check("کد خالی کلاً حذف شد", !emptyHtml.includes("کد قالب"));
    check("تعداد خالی کلاً حذف شد", !emptyHtml.includes("تعداد سفارش"));
    check("دستهٔ خالی کلاً حذف شد", !emptyHtml.includes("دسته‌بندی"));
  }
  const raminHideHtml = await (await fetch(`${BASE}/print/template/${raminId}`)).text();
  check("کدِ دارای مقدار با hideEmptyFields همچنان نمایش داده می‌شود", raminHideHtml.includes("کد قالب"));

  console.log("— بخش ۵: بازنشانی و پاک‌سازی —");
  const putReset = await api("PUT", "/api/settings/print", {
    ...Object.fromEntries(PRINT_TOGGLE_KEYS.map((key) => [key, true])),
    showCustomer: false,
    showPrice: false,
    hideEmptyFields: false,
    customHeaderText: null,
    customFooterText: null,
  });
  check("بازنشانی به پیش‌فرض → ۲۰۰", putReset.status === 200);
  const afterReset = await api("GET", "/api/settings/print");
  check("پس از بازنشانی: مقادیر پیش‌فرض", afterReset.body.data?.showPageTitle === true && afterReset.body.data?.customHeaderText === null);

  for (const id of createdTemplateIds) {
    await api("DELETE", `/api/templates/${id}`);
  }
  for (const id of createdCategoryIds) {
    await api("DELETE", `/api/categories/${id}`);
  }
  // baseline دادهٔ کاربر: ۲ قالب واقعی (RAMIN و @) — اگر کاربر قالب جدید اضافه کند این عدد باید به‌روز شود
  check("قالب‌های آزمون حذف شدند", (await db.template.count()) === 2 && (await db.template.findFirst({ where: { name: { startsWith: "آزمون-واردات" } } })) === null);
  check("دستهٔ آزمون حذف شد", (await db.category.count({ where: { name: "دستهٔ تست ۱۳" } })) === 0);
  check("فایل کاربر سالم ماند", (await db.dielineFile.count()) === 1);

  await db.printSettings.deleteMany({});
  // بازگردانی نرخ‌های پیش‌فرض به مقدار پیش از آزمون —
  // اگر از قبل رکورد تنظیمات وجود نداشت، رکورد ساخته‌شدهٔ آزمون (بدون دادهٔ پروفایل کاربر) حذف می‌شود
  if (prevSetting) {
    await db.setting.update({
      where: { id: 1 },
      data: {
        defaultMaterialPrice: prevSetting.defaultMaterialPrice,
        defaultLaborCost: prevSetting.defaultLaborCost,
        defaultProfitPercent: prevSetting.defaultProfitPercent,
      },
    });
  } else {
    const current = await db.setting.findUnique({ where: { id: 1 } });
    if (current && current.workshopName === "" && current.workshopPhone === "" && current.workshopAddress === "") {
      await db.setting.delete({ where: { id: 1 } });
    }
  }
  check("رکورد print_settings به حالت پیش از آزمون بازگشت (حذف کامل)", (await db.printSettings.count()) === 0);
  const restoredSetting = await db.setting.findUnique({ where: { id: 1 } });
  check("نرخ‌های پیش‌فرض به مقدار قبل از آزمون بازگشت", (restoredSetting?.defaultMaterialPrice ?? 0) === (prevSetting?.defaultMaterialPrice ?? 0));

  console.log(`\nنتیجه: ${passed} موفق / ${failed} ناموفق`);
  if (failed > 0) process.exit(1);
}

main()
  .catch((error) => {
    console.error("خطای اسکریپت:", error);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
