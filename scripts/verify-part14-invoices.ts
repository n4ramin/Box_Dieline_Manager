/**
 * Verify PART 14 — یکتاسازی Template Code + سیستم فاکتور واقعی
 *
 * پوشش ادعاها:
 *  بخش الف) یکتایی کد قالب: ۴۰۹ ثبت کد تکراری (ایجاد/ویرایش)، مجاز بودن چند قالبِ
 *  بدون کد، کپی قالب با پسوند یکتا، رد کد تکراری در Import اکسل (داخل فایل و با DB)
 *  و سالم ماندن Import فایل معتبر.
 *  بخش ب) فاکتور: صدور واقعی از سفارش (شمارهٔ خودکار INV-1001/1002)، پیش‌فرض UNPAID
 *  حتی با ارسال status، خطاهای اعتبارسنجی (مشتری/سفارش ناموجود، سفارشِ مشتری دیگر،
 *  مبلغ نامعتبر)، تغییر وضعیت، گارد ۴۰۹ حذف PAID، SetNull سفارش،
 *  SetNull مشتری (PART 14-B: حذف مشتری فاکتور را حذف نمی‌کند و customerId آن null می‌شود)،
 *  فیلتر/جست‌وجوی فهرست، رندر واقعی صفحهٔ چاپ و ۴۰۴/۴۰۰ شناسه‌ها.
 *  در پایان همهٔ دادهٔ آزمون پاک می‌شود.
 */
import ExcelJS from "exceljs";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const BASE = process.env.VERIFY_BASE_URL ?? "http://localhost:3000";

let passed = 0;
let failed = 0;
const createdTemplateIds: string[] = [];
const createdCategoryIds: string[] = [];
let createdCustomerIds: string[] = [];
let createdOrderIds: string[] = [];
let createdInvoiceIds: string[] = [];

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

async function getText(path: string): Promise<{ status: number; html: string }> {
  const response = await fetch(`${BASE}${path}`);
  const html = await response.text().catch(() => "");
  return { status: response.status, html };
}

async function xlsxFromRows(rows: Array<Record<string, string | number | null>>): Promise<Uint8Array> {
  const columns = ["name", "code", "length", "width", "height", "quantity", "note", "category"] as const;
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("قالب‌ها");
  sheet.addRow([...columns]);
  for (const row of rows) {
    sheet.addRow(columns.map((column) => row[column] ?? null));
  }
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

/** حذف امن فاکتور آزمون — PAID اول تغییر وضعیت می‌دهد بعد حذف می‌شود */
async function safeDeleteInvoice(id: string): Promise<void> {
  await api("PATCH", `/api/invoices/${id}`, { status: "CANCELLED" });
  await api("DELETE", `/api/invoices/${id}`);
}

/**
 * پیش‌پاک‌سازی بقایای اجرای قبلی (idempotency) — فقط دادهٔ پیشوند آزمون این suite؛
 * دادهٔ واقعی کاربر (کدهای دیگر) هرگز دست نمی‌خورد.
 */
async function preClean(): Promise<void> {
  const testTemplates = await db.template.findMany({
    where: {
      OR: [
        { code: { startsWith: "DUPT" } },
        { code: { startsWith: "IMPOK" } },
        { code: "IMPD01" },
        { name: { contains: "آزمون" } },
        { name: { contains: "درون‌ریزی" } },
      ],
    },
    select: { id: true },
  });
  const testCustomers = await db.customer.findMany({
    where: { name: { contains: "مشتری آزمون" } },
    select: { id: true },
  });
  for (const customer of testCustomers) {
    const customerInvoices = await db.invoice.findMany({ where: { customerId: customer.id }, select: { id: true } });
    for (const invoice of customerInvoices) await safeDeleteInvoice(invoice.id);
    await db.order.deleteMany({ where: { customerId: customer.id } });
    await db.customer.delete({ where: { id: customer.id } });
  }
  for (const template of testTemplates) {
    await db.template.delete({ where: { id: template.id } });
  }
}

async function main(): Promise<void> {
  await preClean();

  // baseline پیش از آزمون — در پایان باید دقیقاً برقرار باشد (با یا بدون دادهٔ کاربر)
  const baseline = {
    templates: await db.template.count(),
    customers: await db.customer.count(),
    orders: await db.order.count(),
    invoices: await db.invoice.count(),
  };

  console.log("— بخش ۱: یکتایی کد قالب (ایجاد/ویرایش/بدون‌کد) —");

  const tA = await api("POST", "/api/templates", {
    name: "آزمون کد الف",
    code: "DUPT01",
    length: 100,
    width: 80,
    height: 40,
  });
  check("ثبت قالب با کد جدید → 201", tA.status === 201 && tA.body.success === true);
  const templateAId = tA.body.data?.id as string | undefined;
  if (templateAId) createdTemplateIds.push(templateAId);

  const tDup = await api("POST", "/api/templates", {
    name: "آزمون کد تکراری",
    code: "DUPT01",
    length: 100,
    width: 80,
    height: 40,
  });
  check("ثبت کد تکراری → 409", tDup.status === 409, `status=${tDup.status}`);
  check(
    "پیام فارسی واضح کد تکراری",
    tDup.body.error?.includes("قبلاً برای قالب دیگری ثبت شده") === true,
    tDup.body.error,
  );
  check("fieldErrors.code پر شده", Array.isArray(tDup.body.fieldErrors?.code) === true);
  const dupDbCount = await db.template.count({ where: { code: "DUPT01" } });
  check("در DB فقط یک رکورد با این کد است", dupDbCount === 1);

  const tNoCode = await api("POST", "/api/templates", {
    name: "آزمون بدون کد ۱",
    length: 100,
    width: 80,
    height: 40,
  });
  const tNoCode2 = await api("POST", "/api/templates", {
    name: "آزمون بدون کد ۲",
    code: "",
    length: 100,
    width: 80,
    height: 40,
  });
  check("دو قالب بدون کد (null و رشتهٔ خالی) → 201 هر دو", tNoCode.status === 201 && tNoCode2.status === 201);
  const noCodeId = tNoCode.body.data?.id as string | undefined;
  const noCode2Id = tNoCode2.body.data?.id as string | undefined;
  if (noCodeId) createdTemplateIds.push(noCodeId);
  if (noCode2Id) createdTemplateIds.push(noCode2Id);
  const noCode2Db = noCode2Id ? await db.template.findUnique({ where: { id: noCode2Id } }) : null;
  check("رشتهٔ خالی در DB به null نرمال شده", noCode2Db?.code === null);

  console.log("— بخش ۲: ویرایش و کپی با کد یکتا —");

  if (noCodeId) {
    const patchDup = await api("PATCH", `/api/templates/${noCodeId}`, { code: "DUPT01" });
    check("ویرایش به کد تکراری قالب دیگر → 409", patchDup.status === 409, `status=${patchDup.status}`);
    const patchSelf = await api("PATCH", `/api/templates/${noCodeId}`, { code: "DUPT02" });
    check("ویرایش به کد جدید → 200", patchSelf.status === 200);
    const patchSameAgain = await api("PATCH", `/api/templates/${noCodeId}`, { code: "DUPT02" });
    check("ثبت دوبارهٔ همان کد فعلی خودش → 200 (مستثنا)", patchSameAgain.status === 200);
  }

  if (templateAId) {
    const copy1 = await api("POST", `/api/templates/${templateAId}/duplicate`, {});
    check("کپی قالب کددار → 201", copy1.status === 201, `status=${copy1.status}`);
    const copy1Id = copy1.body.data?.id as string | undefined;
    const copy1Code = copy1.body.data?.code as string | null | undefined;
    check("کد کپی پسوند یکتا گرفت (DUPT01-2)", copy1Code === "DUPT01-2", `code=${String(copy1Code)}`);
    if (copy1Id) createdTemplateIds.push(copy1Id);

    const copy2 = await api("POST", `/api/templates/${templateAId}/duplicate`, {});
    const copy2Code = copy2.body.data?.code as string | null | undefined;
    check("کپی دوم پسوند بعدی گرفت (DUPT01-3)", copy2Code === "DUPT01-3", `code=${String(copy2Code)}`);
    const copy2Id = copy2.body.data?.id as string | undefined;
    if (copy2Id) createdTemplateIds.push(copy2Id);

    const distinctCodes = await db.template.count({ where: { code: { startsWith: "DUPT01" } } });
    const uniqueCodes = await db.$queryRawUnsafe<{ c: number | bigint }[]>(
      'SELECT COUNT(DISTINCT "code") AS c FROM "box_templates" WHERE "code" LIKE \'DUPT01%\'',
    );
    const distinctCount = Number(uniqueCodes[0]?.c ?? 0);
    check(
      "همهٔ کدهای DUPT01* در DB یکتا هستند",
      distinctCodes === distinctCount,
      `rows=${distinctCodes} distinct=${distinctCount}`,
    );
  }

  console.log("— بخش ۳: رد کد تکراری در Import اکسل —");

  const badRowsSameFile = await importFile("dup-in-file.xlsx", await xlsxFromRows([
    { name: "درون‌ریزی ۱", code: "IMPD01", length: 100, width: 80, height: 40 },
    { name: "درون‌ریزی ۲", code: "IMPD01", length: 120, width: 90, height: 50 },
  ]));
  check("دو ردیف با کد تکراری در یک فایل → 400", badRowsSameFile.status === 400, `status=${badRowsSameFile.status}`);
  check(
    "گزارش ردیف‌به‌ردیف علت تکرار را می‌گوید",
    JSON.stringify(badRowsSameFile.body.fieldErrors?.rows ?? []).includes("چندبار") === true,
    JSON.stringify(badRowsSameFile.body.fieldErrors?.rows ?? []).slice(0, 200),
  );
  const impdCount = await db.template.count({ where: { code: "IMPD01" } });
  check("هیچ رکوردی از فایل نامعتبر وارد نشد (all-or-nothing)", impdCount === 0);

  const badRowsVsDb = await importFile("dup-vs-db.xlsx", await xlsxFromRows([
    { name: "درون‌ریزی موجود", code: "DUPT02", length: 100, width: 80, height: 40 },
  ]));
  check("کد هم‌نام با دیتابیس → 400", badRowsVsDb.status === 400, `status=${badRowsVsDb.status}`);
  check(
    "پیام «قبلاً در سیستم» در گزارش ردیف",
    JSON.stringify(badRowsVsDb.body.fieldErrors?.rows ?? []).includes("قبلاً در سیستم") === true,
  );

  const goodImport = await importFile("valid.xlsx", await xlsxFromRows([
    { name: "درون‌ریزی سالم", code: "IMPOK1", length: 100, width: 80, height: 40 },
    { name: "درون‌ریزی سالم بدون کد", code: null, length: 110, width: 85, height: 45 },
  ]));
  check("Import فایل معتبر هنوز کار می‌کند → 201", goodImport.status === 201, `status=${goodImport.status}`);
  const importedWithCode = goodImport.status === 201 ? await db.template.findMany({ where: { code: { startsWith: "IMPOK" } } }) : [];
  const importedNoCode = goodImport.status === 201 ? await db.template.findMany({ where: { code: null, name: "درون‌ریزی سالم بدون کد" } }) : [];
  check("دو قالب فایل سالم در DB نشست (یکی کددار + یکی بدون کد)", importedWithCode.length === 1 && importedNoCode.length === 1, `coded=${importedWithCode.length} noCode=${importedNoCode.length}`);
  for (const template of [...importedWithCode, ...importedNoCode]) createdTemplateIds.push(template.id);

  console.log("— بخش ۴: صدور فاکتور واقعی —");

  const cust1 = await api("POST", "/api/customers", { name: "مشتری آزمون فاکتور", phone: "09120000001" });
  check("ثبت مشتری آزمون → 201", cust1.status === 201);
  const customerId = cust1.body.data?.id as string | undefined;
  if (customerId) createdCustomerIds.push(customerId);

  const cust2 = await api("POST", "/api/customers", { name: "مشتری آزمون دوم" });
  const customerId2 = cust2.body.data?.id as string | undefined;
  if (customerId2) createdCustomerIds.push(customerId2);

  const order1 = await api("POST", "/api/orders", {
    customerId,
    quantity: 1000,
    unitPrice: 2500,
    totalPrice: 2500000,
  });
  check("ثبت سفارش آزمون → 201", order1.status === 201);
  const orderId = order1.body.data?.id as string | undefined;
  const orderNumber = order1.body.data?.orderNumber as string | undefined;
  if (orderId) createdOrderIds.push(orderId);

  const inv1 = await api("POST", "/api/invoices", {
    customerId,
    orderId,
    amount: 2500000,
  });
  check("صدور فاکتور متصل به سفارش → 201", inv1.status === 201, `status=${inv1.status}`);
  const invoice1Id = inv1.body.data?.id as string | undefined;
  check("شمارهٔ فاکتور INV-1001 توسط سرور تولید شد", inv1.body.data?.invoiceNumber === "INV-1001", String(inv1.body.data?.invoiceNumber));
  check("وضعیت پیش‌فرض UNPAID است", inv1.body.data?.status === "UNPAID");
  check("سفارش متصل در پاسخ هست", (inv1.body.data?.order as Record<string, unknown> | undefined)?.orderNumber === orderNumber);
  if (invoice1Id) createdInvoiceIds.push(invoice1Id);

  const inv1Db = invoice1Id ? await db.invoice.findUnique({ where: { id: invoice1Id } }) : null;
  check("خوانش مستقیم DB: amount/invoiceNumber واقعی ذخیره شد", inv1Db?.amount === 2500000 && inv1Db?.invoiceNumber === "INV-1001");

  const invForcedStatus = await api("POST", "/api/invoices", {
    customerId,
    amount: 500000,
    status: "PAID",
  });
  check(
    "ارسال status در صدور نادیده گرفته می‌شود (همیشه UNPAID)",
    invForcedStatus.status === 201 && invForcedStatus.body.data?.status === "UNPAID",
  );
  const forcedId = invForcedStatus.body.data?.id as string | undefined;
  check("شمارهٔ بعدی INV-1002 است", invForcedStatus.body.data?.invoiceNumber === "INV-1002", String(invForcedStatus.body.data?.invoiceNumber));
  if (forcedId) createdInvoiceIds.push(forcedId);

  console.log("— بخش ۵: اعتبارسنجی صدور فاکتور —");

  const badCustomer = await api("POST", "/api/invoices", { customerId: "nonexistent", amount: 1000 });
  check("مشتری ناموجود → 400 با fieldErrors.customerId", badCustomer.status === 400 && Array.isArray(badCustomer.body.fieldErrors?.customerId));

  const badOrder = await api("POST", "/api/invoices", { customerId, orderId: "ckzzzzzzzzzzzzzzzzzzzzzzzz", amount: 1000 });
  check("سفارش ناموجود → 400", badOrder.status === 400);

  const order2 = await api("POST", "/api/orders", { customerId: customerId2, quantity: 10, totalPrice: 9000 });
  const orderId2 = order2.body.data?.id as string | undefined;
  if (orderId2) createdOrderIds.push(orderId2);
  const mismatchedOrder = await api("POST", "/api/invoices", { customerId, orderId: orderId2, amount: 1000 });
  check(
    "سفارشِ متعلق به مشتری دیگر → 400 با پیام صریح",
    mismatchedOrder.status === 400 && mismatchedOrder.body.error?.includes("متعلق به این مشتری نیست") === true,
    mismatchedOrder.body.error,
  );

  const zeroAmount = await api("POST", "/api/invoices", { customerId, amount: 0 });
  const negativeAmount = await api("POST", "/api/invoices", { customerId, amount: -5 });
  check("مبلغ صفر و منفی → 400", zeroAmount.status === 400 && negativeAmount.status === 400);

  console.log("— بخش ۶: تغییر وضعیت و گارد حذف PAID —");

  if (invoice1Id) {
    const paid = await api("PATCH", `/api/invoices/${invoice1Id}`, { status: "PAID" });
    check("PATCH وضعیت به PAID → 200", paid.status === 200 && paid.body.data?.status === "PAID");
    const paidDb = await db.invoice.findUnique({ where: { id: invoice1Id } });
    check("خوانش مستقیم DB: status=PAID", paidDb?.status === "PAID");

    const deletePaid = await api("DELETE", `/api/invoices/${invoice1Id}`);
    check("حذف فاکتور پرداخت‌شده → 409", deletePaid.status === 409, `status=${deletePaid.status}`);
    check("پیام گارد مالی صادقانه است", deletePaid.body.error?.includes("قابل حذف نیست") === true, deletePaid.body.error);

    const invalidStatus = await api("PATCH", `/api/invoices/${invoice1Id}`, { status: "REFUNDED" });
    check("وضعیت خارج از whitelist → 400", invalidStatus.status === 400);

    const backUnpaid = await api("PATCH", `/api/invoices/${invoice1Id}`, { status: "UNPAID" });
    check("بازگشت به UNPAID → 200", backUnpaid.status === 200);
    const deleteUnpaid = await api("DELETE", `/api/invoices/${invoice1Id}`);
    check("حذف فاکتور پرداخت‌نشده → 200", deleteUnpaid.status === 200);
    createdInvoiceIds = createdInvoiceIds.filter((id) => id !== invoice1Id);
  }

  console.log("— بخش ۷: SetNull سفارش و SetNull مشتری (PART 14-B) —");

  const setNullInv = await api("POST", "/api/invoices", { customerId, orderId, amount: 2500000 });
  const setNullInvId = setNullInv.body.data?.id as string | undefined;
  if (setNullInvId) createdInvoiceIds.push(setNullInvId);
  if (orderId) {
    await api("DELETE", `/api/orders/${orderId}`);
    createdOrderIds = createdOrderIds.filter((id) => id !== orderId);
    const survived = setNullInvId ? await db.invoice.findUnique({ where: { id: setNullInvId } }) : null;
    check("حذف سفارش فاکتور را حذف نمی‌کند (رکورد باقی است)", survived !== null);
    check("پیوند سفارش با SetNull خنثی شد", survived?.orderId === null);
  }

  const cust3 = await api("POST", "/api/customers", { name: "مشتری آزمون حذف" });
  const customerId3 = cust3.body.data?.id as string | undefined;
  const orphanInv = await api("POST", "/api/invoices", { customerId: customerId3, amount: 7000 });
  const orphanInvId = orphanInv.body.data?.id as string | undefined;
  if (customerId3) createdCustomerIds.push(customerId3);
  if (orphanInvId) createdInvoiceIds.push(orphanInvId);
  if (customerId3) {
    const deleteCustomer = await api("DELETE", `/api/customers/${customerId3}`);
    check("حذف مشتریِ بدون سفارش فعال → 200", deleteCustomer.status === 200);
    const orphanDb = orphanInvId ? await db.invoice.findUnique({ where: { id: orphanInvId } }) : null;
    check("حذف مشتری فاکتور را حذف نمی‌کند (سند مالی باقی است — PART 14-B)", orphanDb !== null);
    check("پیوند مشتری فاکتور با SetNull خنثی شد (customerId = null)", orphanDb?.customerId === null);
    // فاکتور بی‌مشتری در createdInvoiceIds می‌ماند و توسط بخش پاکسازی پایانی حذف می‌شود
    createdCustomerIds = createdCustomerIds.filter((id) => id !== customerId3);
  }

  console.log("— بخش ۸: فهرست، جزئیات و صفحهٔ چاپ —");

  const listAll = await api("GET", "/api/invoices");
  check("GET /api/invoices → 200 با ساختار صفحه‌بندی", listAll.status === 200 && typeof listAll.body.data?.total === "number");

  const listUnpaid = await api("GET", "/api/invoices?status=UNPAID");
  const unpaidItems = (listUnpaid.body.data?.items as Array<Record<string, unknown>>) ?? [];
  check("فیلتر status=UNPAID واقعی است", listUnpaid.status === 200 && unpaidItems.every((item) => item.status === "UNPAID"));

  const listQ = await api("GET", "/api/invoices?q=INV-10");
  check("جست‌وجوی q روی شماره فاکتور کار می‌کند", listQ.status === 200 && ((listQ.body.data?.items as unknown[]) ?? []).length >= 1);

  const listQCustomer = await api("GET", "/api/invoices?q=مشتری آزمون فاکتور");
  check("جست‌وجوی q روی نام مشتری کار می‌کند", listQ.status === 200 && ((listQCustomer.body.data?.items as unknown[]) ?? []).length >= 1);

  const listSort = await api("GET", "/api/invoices?sortBy=amount&sortDir=asc");
  const sortedItems = (listSort.body.data?.items as Array<{ amount: number }>) ?? [];
  check("مرتب‌سازی صعودی مبلغ واقعی است", sortedItems.length >= 2 && sortedItems[0].amount <= sortedItems[sortedItems.length - 1].amount);

  const badQuery = await api("GET", "/api/invoices?status=NOT_A_STATUS");
  check("وضعیت نامعتبر در فهرست → 400", badQuery.status === 400);

  const badId = await api("GET", "/api/invoices/not-a-cuid");
  check("شناسهٔ نامعتبر → 400", badId.status === 400);
  const missingId = await api("GET", "/api/invoices/ckzzzzzzzzzzzzzzzzzzzzzzzz");
  check("شناسهٔ ناموجود → 404", missingId.status === 404);

  const printInvoiceId = setNullInvId ?? createdInvoiceIds[0];
  if (printInvoiceId) {
    const printPage = await getText(`/print/invoice/${printInvoiceId}`);
    check("صفحهٔ چاپ فاکتور → 200", printPage.status === 200);
    check("سند چاپ شمارهٔ فاکتور را دارد", printPage.html.includes("INV-") === true);
    check("سند چاپ نام مشتری واقعی را دارد", printPage.html.includes("مشتری آزمون فاکتور") === true);
    check("سند چاپ عنوان و وضعیت را دارد", printPage.html.includes("فاکتور فروش") === true && printPage.html.includes("پرداخت‌نشده") === true);
    const missingPrint = await getText("/print/invoice/ckzzzzzzzzzzzzzzzzzzzzzzzz");
    check("چاپ فاکتور ناموجود → 404 واقعی", missingPrint.status === 404);
  }

  const listPage = await getText("/invoices");
  check("صفحهٔ /invoices → 200", listPage.status === 200 && listPage.html.includes("فاکتورها") === true);
  if (printInvoiceId) {
    const detailPage = await getText(`/invoices/${printInvoiceId}`);
    check("صفحهٔ جزئیات فاکتور → 200 با شماره", detailPage.status === 200 && detailPage.html.includes("INV-") === true);
  }

  console.log("— پاک‌سازی دادهٔ آزمون —");

  for (const id of createdInvoiceIds) {
    await safeDeleteInvoice(id);
  }
  for (const id of createdOrderIds) {
    await api("DELETE", `/api/orders/${id}`);
  }
  for (const id of createdCustomerIds) {
    await api("DELETE", `/api/customers/${id}`);
  }
  for (const id of createdTemplateIds) {
    await api("DELETE", `/api/templates/${id}`);
  }
  for (const id of createdCategoryIds) {
    await api("DELETE", `/api/categories/${id}`);
  }
  // پیش‌پاک‌سازی نهایی برای شکار هر دادهٔ آزمون باقیمانده (مثل قالب بی‌کدِ درون‌ریزی‌شده)
  await preClean();

  const leftoverInvoices = await db.invoice.count();
  const leftoverOrders = await db.order.count();
  const leftoverCustomers = await db.customer.count();
  const leftoverTemplates = await db.template.count();
  check(
    "پاک‌سازی کامل: همهٔ جدول‌ها به baseline پیش از آزمون برگشتند",
    leftoverInvoices === baseline.invoices &&
      leftoverOrders === baseline.orders &&
      leftoverCustomers === baseline.customers &&
      leftoverTemplates === baseline.templates,
    `t=${leftoverTemplates}/${baseline.templates} c=${leftoverCustomers}/${baseline.customers} o=${leftoverOrders}/${baseline.orders} i=${leftoverInvoices}/${baseline.invoices}`,
  );

  console.log(`\nنتیجه: ${passed} PASS / ${failed} FAIL`);
  if (failed > 0) process.exit(1);
}

main()
  .then(() => db.$disconnect())
  .catch(async (error: unknown) => {
    console.error("VERIFY CRASHED:", error instanceof Error ? error.message : error);
    await db.$disconnect();
    process.exit(1);
  });
