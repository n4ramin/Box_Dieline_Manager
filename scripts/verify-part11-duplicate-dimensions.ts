/**
 * راستی‌آزمایی PART 11 — کپی قالب + جست‌وجوی ابعادی — Box Dieline Manager
 *
 * پیش‌نیاز: سرور روی localhost:3000 در حال اجرا و DB خالی (بدون دادهٔ کاربر —
 * قبل از اجرا scripts/user-data-backup-restore.ts backup و بعد از suites رگرسیون restore).
 *
 * اجرا: bun scripts/verify-part11-duplicate-dimensions.ts
 * پوشش: کپی واقعی رکورد (نام/کد یکتا/ابعاد/فایل فیزیکی بایت‌به‌بایت)، گارد ۴۰۰/۴۰۴،
 * invariant بایگانی در کپی، فیلتر ابعادی API (محدوده، شمول مرزها، ترکیب با q/status،
 * خطاهای ۴۰۰) و رندر واقعی صفحات /templates و /templates/[id].
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const BASE = process.env.VERIFY_BASE_URL ?? "http://localhost:3000";
const STORAGE_DIR = path.join(process.cwd(), "storage", "dieline-files");

let passed = 0;
let failed = 0;
const createdTemplateIds: string[] = [];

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
  data?: unknown;
}

interface TemplateJson {
  id: string;
  name: string;
  code: string | null;
  quantity: number | null;
  length: number;
  width: number;
  height: number;
  note: string | null;
  status: string;
  categoryId: string | null;
  createdAt: string;
}

interface TemplateListJson {
  items: TemplateJson[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}

interface FileMetaJson {
  id: string;
  templateId: string;
  originalName: string;
  mimeType: string;
  size: number;
  kind: string;
}

function asTemplate(data: unknown, context: string): TemplateJson {
  if (typeof data !== "object" || data === null) throw new Error(`${context}: دادهٔ نامعتبر`);
  return data as TemplateJson;
}

function asList(data: unknown, context: string): TemplateListJson {
  if (typeof data !== "object" || data === null) throw new Error(`${context}: دادهٔ نامعتبر`);
  return data as TemplateListJson;
}

function asFileMeta(data: unknown, context: string): FileMetaJson {
  if (typeof data !== "object" || data === null) throw new Error(`${context}: دادهٔ نامعتبر`);
  return data as FileMetaJson;
}

async function api(
  method: "GET" | "POST" | "PATCH" | "DELETE",
  endpoint: string,
  body?: unknown,
): Promise<{ status: number; json: ApiResponseJson }> {
  const response = await fetch(`${BASE}${endpoint}`, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = (await response.json().catch(() => null)) as ApiResponseJson | null;
  if (json === null) throw new Error(`پاسخ JSON نامعتبر از ${endpoint}`);
  return { status: response.status, json };
}

async function createTemplate(input: Record<string, unknown>): Promise<TemplateJson> {
  const { status, json } = await api("POST", "/api/templates", input);
  if (status !== 201 || !json.success) throw new Error(`ساخت قالب آزمون ناموفق بود: ${JSON.stringify(json)}`);
  const template = asTemplate(json.data, "createTemplate");
  createdTemplateIds.push(template.id);
  return template;
}

async function duplicate(id: string): Promise<{ status: number; json: ApiResponseJson }> {
  return api("POST", `/api/templates/${id}/duplicate`);
}

/** کپی با ردیابی خودکار شناسهٔ جدید — برای پاکسازی کامل دادهٔ آزمون */
async function duplicateTracked(id: string): Promise<{ status: number; json: ApiResponseJson }> {
  const result = await duplicate(id);
  if (result.status === 201 && result.json.success && typeof result.json.data === "object" && result.json.data !== null) {
    const data = result.json.data as { id?: unknown };
    if (typeof data.id === "string") createdTemplateIds.push(data.id);
  }
  return result;
}

/** PNG واقعی ۱×۱ پیکسل — فیکسچر آزمون فایل (محتوای واقعی، نه Mock) */
const PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

async function uploadPng(templateId: string): Promise<FileMetaJson> {
  const bytes = new Uint8Array(Buffer.from(PNG_BASE64, "base64"));
  const formData = new FormData();
  formData.append("file", new Blob([bytes], { type: "image/png" }), "p11-fixture.png");
  const response = await fetch(`${BASE}/api/templates/${templateId}/file`, {
    method: "POST",
    body: formData,
  });
  const json = (await response.json().catch(() => null)) as ApiResponseJson | null;
  if (json === null || !json.success) throw new Error("آپلود فایل آزمون ناموفق بود");
  return asFileMeta(json.data, "uploadPng");
}

async function main(): Promise<void> {
  console.log(`— راستی‌آزمایی PART 11 روی ${BASE} —`);

  // پیش‌شرط: سلامت سرور (پاسخ این مسیر پوشش استاندارد ندارد؛ قرارداد واقعی: status/database)
  const healthResponse = await fetch(`${BASE}/api/health`);
  const healthJson = (await healthResponse.json().catch(() => null)) as
    | { status?: string; database?: string }
    | null;
  check(
    "پیش‌شرط: سرور و دیتابیس پاسخ می‌دهند",
    healthResponse.status === 200 && healthJson?.status === "ok" && healthJson?.database === "connected",
  );
  if (healthResponse.status !== 200) throw new Error("سرور در دسترس نیست");

  const templateCount = await db.template.count();
  const fileCount = await db.dielineFile.count();
  if (templateCount !== 0 || fileCount !== 0) {
    throw new Error(
      `DB خالی نیست (templates=${templateCount}, files=${fileCount}) — ابتدا بکاپ دادهٔ کاربر گرفته شود`,
    );
  }
  console.log("  ✓ پیش‌شرط: DB خالی است (دادهٔ کاربر در بکاپ است)");

  /* ---------------- بخش الف: کپی قالب ---------------- */

  console.log("\n[الف] کپی قالب — رکورد جدید واقعی");

  const original = await createTemplate({
    name: "آزمون کپی الف",
    code: "P11A",
    quantity: 7,
    length: 100,
    width: 200,
    height: 300,
    note: "یادداشت اصلی",
    status: "ACTIVE",
  });

  const first = await duplicateTracked(original.id);
  check("کپی: وضعیت 201 و success", first.status === 201 && first.json.success === true);
  const copy1 = asTemplate(first.json.data, "copy1");

  check("کپی: شناسهٔ جدید (رکورد واقعی جدید)", copy1.id !== original.id && copy1.id.length > 0);
  check("کپی: نام «کپی - نام اصلی»", copy1.name === "کپی - آزمون کپی الف", `دریافتی: ${copy1.name}`);
  check("کپی: کد یکتای جدید ≠ کد اصلی", copy1.code !== null && copy1.code !== "P11A", `دریافتی: ${copy1.code}`);
  check("کپی: کد پیش‌بینی‌پذیر «P11A-2»", copy1.code === "P11A-2", `دریافتی: ${copy1.code}`);
  check("کپی: کد در سقف ۶۰ کاراکتر", copy1.code !== null && copy1.code.length <= 60);
  check(
    "کپی: ابعاد عیناً کپی شده",
    copy1.length === 100 && copy1.width === 200 && copy1.height === 300,
  );
  check("کپی: تعداد و یادداشت عیناً کپی شده", copy1.quantity === 7 && copy1.note === "یادداشت اصلی");
  check("کپی: وضعیت ACTIVE حفظ شده", copy1.status === "ACTIVE");

  const copy1InDb = await db.template.findUnique({ where: { id: copy1.id } });
  check(
    "کپی: رکورد در DB مستقیماً خوانده می‌شود",
    copy1InDb !== null && copy1InDb.code === "P11A-2" && copy1InDb.createdAt > new Date(original.createdAt),
  );
  const codeUniqueness = await db.template.count({ where: { code: "P11A-2" } });
  check("کپی: کد جدید در DB یکتاست (count=1)", codeUniqueness === 1);

  // کپی دوباره از همان اصلی → پسوند بعدی چون «-2» اکنون اشغال است
  const second = await duplicateTracked(original.id);
  const copy2 = asTemplate(second.json.data, "copy2");
  check("کپی دوم: کد یکتای بعدی «P11A-3»", second.status === 201 && copy2.code === "P11A-3", `دریافتی: ${copy2.code}`);

  // کپی قالب بدون کد → بدون کد می‌ماند (فیلد اختیاری؛ چیزی برای یکتاسازی نیست)
  const noCode = await createTemplate({ name: "آزمون بدون کد", length: 10, width: 20, height: 30 });
  const noCodeCopyRes = await duplicateTracked(noCode.id);
  const noCodeCopy = asTemplate(noCodeCopyRes.json.data, "noCodeCopy");
  check("کپی بدون‌کد: 201 و کد null", noCodeCopyRes.status === 201 && noCodeCopy.code === null);
  check("کپی بدون‌کد: نام پیشوند دارد", noCodeCopy.name === "کپی - آزمون بدون کد");

  // کپی قالب با نام ۱۲۰ کاراکتری → سقف نام حفظ می‌شود
  const longName = "ن".repeat(120);
  const longTemplate = await createTemplate({ name: longName, length: 40, width: 50, height: 60 });
  const longCopyRes = await duplicateTracked(longTemplate.id);
  const longCopy = asTemplate(longCopyRes.json.data, "longCopy");
  check(
    "کپی نام‌بلند: طول ≤ ۱۲۰ و پیشوند «کپی - »",
    longCopyRes.status === 201 && longCopy.name.length === 120 && longCopy.name.startsWith("کپی - "),
    `طول دریافتی: ${longCopy.name.length}`,
  );

  // کپی قالب بایگانی‌شده → invariant بایگانی در کپی هم برقرار می‌ماند
  const archived = await createTemplate({
    name: "P11ARC-اصلی",
    length: 70,
    width: 80,
    height: 90,
    status: "ARCHIVED",
  });
  const archivedInDb = await db.template.findUnique({ where: { id: archived.id } });
  check("بایگانی: archivedAt اصلی ثبت شده", archivedInDb !== null && archivedInDb.archivedAt !== null);
  const archivedCopyRes = await duplicateTracked(archived.id);
  const archivedCopy = asTemplate(archivedCopyRes.json.data, "archivedCopy");
  const archivedCopyInDb = await db.template.findUnique({ where: { id: archivedCopy.id } });
  check(
    "کپی بایگانی: وضعیت ARCHIVED + archivedAt≠null (invariant)",
    archivedCopy.status === "ARCHIVED" &&
      archivedCopyInDb !== null &&
      archivedCopyInDb.archivedAt !== null,
  );
  // نمای پیش‌فرض API بایگانی را پنهان نمی‌کند (این رفتار صفحه است) — ادعا در سطح صفحه سنجیده می‌شود
  const archivedDefaultPage = await fetch(`${BASE}/templates?q=P11ARC`);
  const archivedDefaultBody = await archivedDefaultPage.text();
  check(
    "کپی بایگانی: از فهرست پیش‌فرض صفحه پنهان است",
    archivedDefaultPage.status === 200 &&
      !archivedDefaultBody.includes("P11ARC-اصلی") &&
      !archivedDefaultBody.includes("کپی - P11ARC-اصلی"),
  );
  const archivedFilteredPage = await fetch(`${BASE}/templates?status=ARCHIVED&q=P11ARC`);
  const archivedFilteredBody = await archivedFilteredPage.text();
  check(
    "کپی بایگانی: در فیلتر ARCHIVED صفحه هر دو رکورد نمایان‌اند",
    archivedFilteredPage.status === 200 &&
      archivedFilteredBody.includes("P11ARC-اصلی") &&
      archivedFilteredBody.includes("کپی - P11ARC-اصلی"),
  );

  // گاردهای کپی
  const invalidId = await duplicate("not-a-cuid");
  check("کپی: شناسهٔ نامعتبر → 400", invalidId.status === 400 && invalidId.json.success === false);
  const missingId = await duplicate("c0000000000000000000000000");
  check("کپی: شناسهٔ معتبرِ ناموجود → 404", missingId.status === 404 && missingId.json.success === false);

  /* ---------------- بخش ب: کپی فایل خط‌برش ---------------- */

  console.log("\n[ب] کپی فایل خط‌برش — کپی فیزیکی بایت‌به‌بایت");

  const uploaded = await uploadPng(original.id);
  check("آپلود فیکسچر PNG واقعی: 201", uploaded.size === Buffer.from(PNG_BASE64, "base64").byteLength);

  const fileCopyRes = await duplicateTracked(original.id);
  const fileCopy = asTemplate(fileCopyRes.json.data, "fileCopy");

  const originalFile = await db.dielineFile.findUnique({ where: { templateId: original.id } });
  const copiedFile = await db.dielineFile.findUnique({ where: { templateId: fileCopy.id } });
  check("کپی فایل: رکورد فایل جدید ساخته شد", copiedFile !== null);
  if (originalFile && copiedFile) {
    check(
      "کپی فایل: متادیتا عیناً کپی شده (نام/MIME/حجم)",
      copiedFile.originalName === originalFile.originalName &&
        copiedFile.mimeType === originalFile.mimeType &&
        copiedFile.size === originalFile.size,
    );
    check(
      "کپی فایل: مسیر ذخیره‌سازی جدید (فایل مشترک نیست)",
      copiedFile.storagePath !== originalFile.storagePath,
    );
    check(
      "کپی فایل: پیش‌نمایش تصویر به فایلِ جدید اشاره می‌کند",
      copiedFile.previewPath === copiedFile.storagePath,
    );
    const originalBytes = await readFile(path.join(STORAGE_DIR, originalFile.storagePath));
    const copiedBytes = await readFile(path.join(STORAGE_DIR, copiedFile.storagePath));
    check("کپی فایل: بایت‌های روی دیسک کاملاً یکسان", originalBytes.equals(copiedBytes));
  }

  const fileMeta = await api("GET", `/api/templates/${fileCopy.id}/file`);
  const fileMetaJson = asFileMeta(fileMeta.json.data, "fileMeta");
  check(
    "کپی فایل: متادیتای عمومی فایل کپی از API خوانده می‌شود",
    fileMeta.status === 200 && fileMetaJson.originalName === "p11-fixture.png",
  );

  /* ---------------- بخش ج: فیلتر ابعادی ---------------- */

  console.log("\n[ج] فیلتر ابعادی — API و ترکیب با جست‌وجو");

  await createTemplate({ name: "DIMTST-A", code: "P11D1", length: 100, width: 200, height: 300 });
  await createTemplate({ name: "DIMTST-B", code: "P11D2", length: 150, width: 250, height: 350 });
  await createTemplate({ name: "DIMTST-C", code: "P11D3", length: 200, width: 300, height: 400 });

  const all = asList((await api("GET", "/api/templates?q=DIMTST&pageSize=100")).json.data, "all");
  check("بذر ابعادی: ۳ قالب DIMTST", all.total === 3, `دریافتی: ${all.total}`);
  const idsOf = (list: TemplateListJson): Set<string> => new Set(list.items.map((item) => item.id));
  const expectedIds = (predicate: (t: TemplateJson) => boolean): Set<string> =>
    new Set(all.items.filter(predicate).map((item) => item.id));

  async function expectDimensionQuery(
    queryString: string,
    expected: Set<string>,
    label: string,
  ): Promise<void> {
    const result = asList((await api("GET", `/api/templates?${queryString}`)).json.data, label);
    const actual = idsOf(result);
    const same =
      actual.size === expected.size && [...expected].every((id) => actual.has(id)) && result.total === expected.size;
    check(label, same, `انتظار=${expected.size}، دریافتی=${result.total}`);
  }

  // مرز شمول (gte/lte شامل خود مرز) و بازه‌های مستقل هر بعد
  await expectDimensionQuery("q=DIMTST&minLength=150", expectedIds((t) => t.length >= 150), "ابعاد: minLength=150 (شامل مرز)");
  await expectDimensionQuery("q=DIMTST&maxLength=150", expectedIds((t) => t.length <= 150), "ابعاد: maxLength=150 (شامل مرز)");
  await expectDimensionQuery("q=DIMTST&minLength=100&maxLength=150", expectedIds((t) => t.length >= 100 && t.length <= 150), "ابعاد: طول از ۱۰۰ تا ۱۵۰");
  await expectDimensionQuery("q=DIMTST&minWidth=250", expectedIds((t) => t.width >= 250), "ابعاد: minWidth=250");
  await expectDimensionQuery("q=DIMTST&maxWidth=200", expectedIds((t) => t.width <= 200), "ابعاد: maxWidth=200");
  await expectDimensionQuery("q=DIMTST&minHeight=350", expectedIds((t) => t.height >= 350), "ابعاد: minHeight=350");
  await expectDimensionQuery("q=DIMTST&maxHeight=300", expectedIds((t) => t.height <= 300), "ابعاد: maxHeight=300");
  await expectDimensionQuery(
    "q=DIMTST&minLength=120&maxLength=180&minWidth=200&maxWidth=260",
    expectedIds((t) => t.length >= 120 && t.length <= 180 && t.width >= 200 && t.width <= 260),
    "ابعاد: ترکیب طول+عرض (هم‌زمان)",
  );
  await expectDimensionQuery(
    "q=DIMTST&status=ACTIVE&minLength=150",
    expectedIds((t) => t.status === "ACTIVE" && t.length >= 150),
    "ابعاد: ترکیب با status",
  );
  await expectDimensionQuery("q=DIMTST-A&minLength=100", expectedIds((t) => t.name.includes("DIMTST-A")), "ابعاد: ترکیب با جست‌وجوی متنی q");
  await expectDimensionQuery("q=DIMTST&minLength=50&maxLength=450&minWidth=50&maxWidth=450&minHeight=50&maxHeight=450", idsOf(all), "ابعاد: هر ۶ مرز هم‌زمان (همه)");

  // خطاهای اعتبارسنجی واقعی
  const reversedLength = await api("GET", "/api/templates?minLength=200&maxLength=100");
  check(
    "ابعاد: از>تا → 400 با خطای فیلد",
    reversedLength.status === 400 &&
      reversedLength.json.fieldErrors?.minLength?.[0]?.includes("بزرگ‌تر") === true,
    JSON.stringify(reversedLength.json),
  );
  const reversedWidth = await api("GET", "/api/templates?minWidth=300&maxWidth=200");
  check("ابعاد: عرض از>تا → 400", reversedWidth.status === 400);
  const reversedHeight = await api("GET", "/api/templates?minHeight=10&maxHeight=5");
  check("ابعاد: ارتفاع از>تا → 400", reversedHeight.status === 400);
  const zero = await api("GET", "/api/templates?minLength=0");
  check("ابعاد: مقدار صفر → 400", zero.status === 400);
  const negative = await api("GET", "/api/templates?minWidth=-5");
  check("ابعاد: مقدار منفی → 400", negative.status === 400);
  const notNumber = await api("GET", "/api/templates?minLength=abc");
  check("ابعاد: مقدار غیرعددی → 400", notNumber.status === 400);
  const overLimit = await api("GET", "/api/templates?maxHeight=20000");
  check("ابعاد: بیش از سقف ۱۰۰۰۰ → 400", overLimit.status === 400);

  /* ---------------- بخش د: صفحات ---------------- */

  console.log("\n[د] صفحات — رندر واقعی فیلتر و کپی");

  const filteredHtml = await fetch(`${BASE}/templates?q=DIMTST&minLength=150&maxLength=180`);
  const filteredBody = await filteredHtml.text();
  check("صفحه: /templates با فیلتر ابعادی → 200", filteredHtml.status === 200);
  check(
    "صفحه: فقط DIMTST-B در بازهٔ طول ۱۵۰–۱۸۰ نمایش داده می‌شود",
    filteredBody.includes("DIMTST-B") && !filteredBody.includes("DIMTST-A") && !filteredBody.includes("DIMTST-C"),
  );
  check("صفحه: پنل ابعاد با پارامتر فعال باز است", filteredBody.includes("dimension-filter-panel"));

  const plainHtml = await fetch(`${BASE}/templates`);
  const plainBody = await plainHtml.text();
  check("صفحه: دکمهٔ «ابعاد» در نوار ابزار حاضر است", plainHtml.status === 200 && plainBody.includes("ابعاد"));

  const detailHtml = await fetch(`${BASE}/templates/${copy1.id}`);
  const detailBody = await detailHtml.text();
  check(
    "صفحه: جزئیات کپی → 200 با نام «کپی - » و دکمهٔ کپی",
    detailHtml.status === 200 && detailBody.includes("کپی - ") && detailBody.includes("کپی قالب"),
  );

  /* ---------------- بخش هـ: پاکسازی دادهٔ آزمون ---------------- */

  console.log("\n[هـ] پاکسازی دادهٔ آزمون");

  for (const id of createdTemplateIds) {
    const deleted = await api("DELETE", `/api/templates/${id}`);
    if (deleted.status !== 200) {
      throw new Error(`حذف قالب آزمون ${id} ناموفق بود: ${JSON.stringify(deleted.json)}`);
    }
  }
  check("پاکسازی: همهٔ قالب‌های آزمون حذف شدند", (await db.template.count()) === 0);
  check("پاکسازی: همهٔ رکوردهای فایل حذف شدند", (await db.dielineFile.count()) === 0);
  const storageFiles = (await readdir(STORAGE_DIR)).filter((name) => name !== ".gitkeep");
  check("پاکسازی: دیسک Storage بدون فایل بی‌صاحب", storageFiles.length === 0, `باقی‌مانده: ${storageFiles.join("، ")}`);

  console.log(`\nنتیجهٔ PART 11: ${passed} PASS / ${failed} FAIL`);
  if (failed > 0) process.exitCode = 1;
}

main()
  .catch(async (error: unknown) => {
    console.error("خطای اجرای اسکریپت:", error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
