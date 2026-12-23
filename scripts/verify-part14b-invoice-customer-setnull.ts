/**
 * Verify PART 14-B — رابطهٔ حذف مشتری روی فاکتور: Cascade → SetNull
 *
 * سناریوی واقعی و کامل:
 *  1. مشتری واقعی + فاکتور واقعی روی همان مشتری ساخته می‌شود (API واقعی)؛
 *  2. فهرست/جزئیات/چاپ پیش از حذف، نام مشتری واقعی را نشان می‌دهند؛
 *  3. مشتری از طریق API واقعی حذف می‌شود؛
 *  4. در دیتابیس مستقیماً بررسی می‌شود که فاکتور باقی مانده و customerId آن null شده
 *     و بقیهٔ فیلدها (شماره/مبلغ/وضعیت) دست‌نخورده‌اند؛
 *  5. API جزئیات، مشتری null را برمی‌گرداند؛
 *  6. فهرست/جزئیات/چاپ پس از حذف، «مشتری حذف‌شده» را رندر می‌کنند — بدون کرش،
 *     بدون «undefined» خام و بدون نام مشتری حذف‌شده؛
 *  7. صدور فاکتور تازه همچنان مشتری الزامی دارد (۴۰۰ بدون مشتری)؛
 *  8. در پایان همهٔ دادهٔ آزمون پاک می‌شود و baseline دادهٔ کاربر (قالب‌های واقعی)
 *     دقیقاً باز می‌گردد.
 */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const BASE = process.env.VERIFY_BASE_URL ?? "http://localhost:3000";

let passed = 0;
let failed = 0;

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

/**
 * «undefined» خامِ قابل مشاهده — payload داخلی React RSC («$undefined» درون تگ‌های script)
 * استثنا می‌شود؛ فقط متن واقعی رندرشده در بدنهٔ صفحه باید بررسی شود.
 */
function hasVisibleUndefined(html: string): boolean {
  const withoutScripts = html.replace(/<script[\s\S]*?<\/script>/g, "");
  return /undefined/.test(withoutScripts) || />undefined</.test(html);
}

const CUSTOMER_NAME = "مشتری آزمون ۱۴ب";
const DELETED_LABEL = "مشتری حذف‌شده";
const TEST_NOTE = "یادداشت آزمون ۱۴ب";

/**
 * پیش‌پاک‌سازی بقایای اجرای قبلی (idempotency) — فقط دادهٔ آزمون این suite با
 * پیشوند/یادداشت مشخص؛ دادهٔ واقعی کاربر هرگز دست نمی‌خورد. حذف مستقیم DB است
 * (زیرساخت تست) تا فاکتور PAID باقیمانده از اجرای شکسته هم پاک شود.
 */
async function preClean(): Promise<void> {
  const leftoverInvoices = await db.invoice.findMany({ where: { note: TEST_NOTE }, select: { id: true } });
  for (const inv of leftoverInvoices) {
    await db.invoice.delete({ where: { id: inv.id } }).catch(() => null);
  }
  const leftoverCustomers = await db.customer.findMany({ where: { name: CUSTOMER_NAME }, select: { id: true } });
  for (const customer of leftoverCustomers) {
    const attached = await db.invoice.findMany({ where: { customerId: customer.id }, select: { id: true } });
    for (const inv of attached) {
      await db.invoice.delete({ where: { id: inv.id } }).catch(() => null);
    }
    await db.customer.delete({ where: { id: customer.id } }).catch(() => null);
  }
}

async function main(): Promise<void> {
  console.log("— PART 14-B: SetNull مشتری روی فاکتور —\n");

  await preClean();

  // baseline دادهٔ کاربر — در پایان باید دقیقاً بازگردد
  const baseline = {
    templates: await db.template.count(),
    customers: await db.customer.count(),
    invoices: await db.invoice.count(),
  };

  // ۱) مشتری واقعی + فاکتور واقعی
  const customer = await api("POST", "/api/customers", {
    name: CUSTOMER_NAME,
    phone: "09120000000",
  });
  check("ایجاد مشتری واقعی → 201", customer.status === 201);
  const customerId = customer.body.data?.id as string | undefined;
  check("شناسهٔ مشتری برگشت داده شد", typeof customerId === "string" && customerId.length > 0);

  const invoice = await api("POST", "/api/invoices", {
    customerId,
    amount: 15450000,
    note: TEST_NOTE,
  });
  check("صدور فاکتور واقعی روی مشتری → 201", invoice.status === 201);
  const invoiceId = invoice.body.data?.id as string | undefined;
  const invoiceNumber = invoice.body.data?.invoiceNumber as string | undefined;
  check("شمارهٔ فاکتور INV- توسط سرور تولید شد", typeof invoiceNumber === "string" && invoiceNumber.startsWith("INV-"));
  check("پیوند مشتری فاکتور پیش از حذف برقرار است", invoice.body.data?.customerId === customerId);

  if (!invoiceId || !customerId) {
    console.error("دادهٔ آزمون ساخته نشد — ادامه ناممکن است");
    process.exit(1);
  }

  // ۲) رندر پیش از حذف — نام مشتری واقعی
  const listBefore = await getText("/invoices");
  check("فهرست فاکتورها پیش از حذف → 200", listBefore.status === 200);
  check("فهرست پیش از حذف نام مشتری را نشان می‌دهد", listBefore.html.includes(CUSTOMER_NAME));
  const detailBefore = await getText(`/invoices/${invoiceId}`);
  check("جزئیات پیش از حذف → 200 با نام مشتری", detailBefore.status === 200 && detailBefore.html.includes(CUSTOMER_NAME));
  const printBefore = await getText(`/print/invoice/${invoiceId}`);
  check("چاپ پیش از حذف → 200 با نام مشتری", printBefore.status === 200 && printBefore.html.includes(CUSTOMER_NAME));

  // ۳) حذف واقعی مشتری
  const deleteCustomer = await api("DELETE", `/api/customers/${customerId}`);
  check("حذف مشتری صاحب فاکتور → 200", deleteCustomer.status === 200);

  // ۴) بررسی مستقیم دیتابیس
  const orphanDb = await db.invoice.findUnique({ where: { id: invoiceId } });
  check("فاکتور پس از حذف مشتری در دیتابیس باقی مانده است", orphanDb !== null);
  check("customerId فاکتور با SetNull خنثی شده (null)", orphanDb?.customerId === null);
  check(
    "سایر فیلدهای فاکتور دست‌نخورده‌اند (شماره/مبلغ/وضعیت/یادداشت)",
    orphanDb !== null &&
      orphanDb.invoiceNumber === invoiceNumber &&
      orphanDb.amount === 15450000 &&
      orphanDb.status === "UNPAID" &&
      orphanDb.note === TEST_NOTE,
  );
  const customerGone = await db.customer.findUnique({ where: { id: customerId } });
  check("خود مشتری واقعاً حذف شده است", customerGone === null);

  // ۵) API جزئیات — مشتری null
  const detailAfterApi = await api("GET", `/api/invoices/${invoiceId}`);
  check("GET فاکتور پس از حذف مشتری → 200", detailAfterApi.status === 200);
  check("پاسخ API مشتری null را برمی‌گرداند (نه کرش)", detailAfterApi.body.data !== undefined && detailAfterApi.body.data?.customer === null);

  // ۶) رندر پس از حذف — «مشتری حذف‌شده» بدون کرش/undefined
  const listAfter = await getText("/invoices");
  check("فهرست فاکتورها پس از حذف مشتری → 200", listAfter.status === 200);
  check("فهرست برچسب «مشتری حذف‌شده» را رندر می‌کند", listAfter.html.includes(DELETED_LABEL));
  check("فهرست نام مشتری حذف‌شده را دیگر نشان نمی‌دهد", !listAfter.html.includes(CUSTOMER_NAME));
  check("فهرست «undefined» قابل‌مشاهده ندارد", !hasVisibleUndefined(listAfter.html));

  const detailAfter = await getText(`/invoices/${invoiceId}`);
  check("جزئیات پس از حذف مشتری → 200 (بدون کرش)", detailAfter.status === 200);
  check("جزئیات برچسب «مشتری حذف‌شده» را رندر می‌کند", detailAfter.html.includes(DELETED_LABEL));
  check("جزئیات شمارهٔ فاکتور را حفظ کرده است", detailAfter.html.includes(invoiceNumber ?? "___NEVER___"));
  check("جزئیات توضیح سیاست حفظ سند مالی را دارد", detailAfter.html.includes("حذف نمی‌شود"));
  check("جزئیات «undefined» قابل‌مشاهده ندارد", !hasVisibleUndefined(detailAfter.html));
  check("جزئیات لینک مشتریِ حذف‌شده را رندر نمی‌کند", !detailAfter.html.includes(`href="/customers/${customerId}"`));

  const printAfter = await getText(`/print/invoice/${invoiceId}`);
  check("سند چاپ پس از حذف مشتری → 200 (بدون کرش)", printAfter.status === 200);
  check("سند چاپ برچسب «مشتری حذف‌شده» را رندر می‌کند", printAfter.html.includes(DELETED_LABEL));
  check("سند چاپ شمارهٔ فاکتور را دارد", printAfter.html.includes(invoiceNumber ?? "___NEVER___"));
  check("سند چاپ مبلغ را با ارقام فارسی دارد", printAfter.html.includes("۱۵٬۴۵۰٬۰۰۰"));
  check("سند چاپ وضعیت «پرداخت‌نشده» را دارد", printAfter.html.includes("پرداخت‌نشده"));
  check("سند چاپ «undefined» قابل‌مشاهده ندارد", !hasVisibleUndefined(printAfter.html));

  // ۷) مشتری در لحظهٔ صدور همچنان الزامی است
  const noCustomer = await api("POST", "/api/invoices", { amount: 1000 });
  check("صدور فاکتور بدون مشتری → 400 (الزام مشتری در لحظهٔ صدور پابرجاست)", noCustomer.status === 400);

  // ۸) پاک‌سازی — بازگشت دقیق به baseline دادهٔ کاربر
  await api("PATCH", `/api/invoices/${invoiceId}`, { status: "CANCELLED" });
  const deleteInvoice = await api("DELETE", `/api/invoices/${invoiceId}`);
  check("پاک‌سازی: حذف فاکتور آزمون → 200", deleteInvoice.status === 200);

  const after = {
    templates: await db.template.count(),
    customers: await db.customer.count(),
    invoices: await db.invoice.count(),
  };
  check(
    "بازگشت دقیق baseline دادهٔ کاربر (قالب/مشتری/فاکتور)",
    after.templates === baseline.templates && after.customers === baseline.customers && after.invoices === baseline.invoices,
    `t=${after.templates}/${baseline.templates} c=${after.customers}/${baseline.customers} i=${after.invoices}/${baseline.invoices}`,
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
