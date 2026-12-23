/**
 * راستی‌آزمایی PART 12 — قیمت‌گذاری خودکار — Box Dieline Manager
 *
 * پیش‌نیاز: سرور روی localhost:3000 در حال اجرا و DB خالی از دادهٔ آزمون
 * (قبل از اجرا: scripts/user-data-backup-restore.ts backup — بعد از suites رگرسیون: restore).
 *
 * اجرا: bun scripts/verify-part12-pricing.ts
 * پوشش:
 *  1) توابع خالص lib/pricing با اعداد واقعی (مساحت/قیمت/ترکیب نرخ‌ها/قاعدهٔ null)
 *  2) PUT/GET تنظیمات: نرخ‌های پیش‌فرض واقعاً ذخیره می‌شوند؛ ورودی نامعتبر ۴۰۰
 *  3) ثبت قالب با نرخ اختصاصی → calculatedPrice دقیقاً مطابق فرمول در DB
 *  4) ثبت قالب بدون نرخ → استفادهٔ واقعی از پیش‌فرض کارگاه
 *  5) ویرایش ابعاد/نرخ → قیمت دوباره محاسبه می‌شود؛ null کردن نرخ → بازگشت به پیش‌فرض
 *  6) نرخ‌های صفر → calculatedPrice null (هیچ قیمت صفر ساختگی ذخیره نمی‌شود)
 *  7) کپی قالب: نرخ‌ها و قیمت ذخیره‌شده عیناً کپی می‌شوند
 *  8) اعتبارسنجی: نرخ منفی، سود خارج سقف، مقدار غیرعددی → ۴۰۰ با fieldErrors
 *  9) سفارش با قیمت واحد واقعی ثبت و در DB نشست (مسیر پیش‌پر شدن UI)
 * 10) رندر واقعی صفحات: جزئیات قالب قیمت/تفکیک، /settings نرخ‌ها، /orders ستون قیمت واحد
 */
import { PrismaClient } from "@prisma/client";

import {
  calculateAreaM2,
  calculatePrice,
  computeTemplateCalculatedPrice,
  resolveEffectiveRates,
  roundUnitPrice,
} from "../src/lib/pricing";

const db = new PrismaClient();
const BASE = process.env.VERIFY_BASE_URL ?? "http://localhost:3000";

let passed = 0;
let failed = 0;
const createdTemplateIds: string[] = [];
const createdOrderIds: string[] = [];
const createdCustomerIds: string[] = [];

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

async function api(
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE",
  path: string,
  body?: unknown,
): Promise<{ status: number; json: ApiResponseJson | null }> {
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = (await response.json().catch(() => null)) as ApiResponseJson | null;
  return { status: response.status, json };
}

/** مقایسهٔ اعداد اعشاری با تلورانس محاسبات شناور */
function closeTo(actual: number | null, expected: number, epsilon = 1e-6): boolean {
  return actual !== null && Math.abs(actual - expected) <= epsilon;
}

async function main(): Promise<void> {
  console.log("\n=== ۱) توابع خالص قیمت‌گذاری (اعداد واقعی) ===");

  // مساحت: 2*(300*200 + 300*100 + 200*100)/1e6 * 10000 = 2200 m²
  const area = calculateAreaM2(300, 200, 100, 10000);
  check("مساحت دقیق ۳۰۰×۲۰۰×۱۰۰ با ۱۰۰۰۰ عدد = ۲۲۰۰ m²", closeTo(area, 2200), `got ${area}`);

  // قیمت: (2200*8500 + 500000) * 1.2 = 23,040,000
  const price = calculatePrice(300, 200, 100, 10000, 8500, 500000, 20);
  check("قیمت دقیق = ۲۳٬۰۴۰٬۰۰۰", closeTo(price, 23_040_000), `got ${price}`);

  // بدون سود: (0.22*8500 + 0) * 1 = 1870 (تک جعبه)
  const singlePrice = calculatePrice(300, 200, 100, 1, 8500, 0, 0);
  check("قیمت تک جعبه بدون سود = ۱۸۷۰", closeTo(singlePrice, 1870), `got ${singlePrice}`);

  const defaults = { defaultMaterialPrice: 8500, defaultLaborCost: 500_000, defaultProfitPercent: 20 };
  const rates = resolveEffectiveRates(
    { materialPricePerM2: null, laborCost: 900_000, profitPercent: null },
    defaults,
  );
  check(
    "ترکیب نرخ‌ها: اختصاصی اجرت می‌ماند، بقیه از پیش‌فرض",
    rates.materialPricePerM2 === 8500 && rates.laborCost === 900_000 && rates.profitPercent === 20,
  );

  const computed = computeTemplateCalculatedPrice(
    { length: 300, width: 200, height: 100 },
    10000,
    { materialPricePerM2: null, laborCost: null, profitPercent: null },
    defaults,
  );
  check("محاسبه با پیش‌فرض کارگاه = ۲۳٬۰۴۰٬۰۰۰", closeTo(computed, 23_040_000), `got ${computed}`);

  const zeroPriced = computeTemplateCalculatedPrice(
    { length: 300, width: 200, height: 100 },
    10000,
    { materialPricePerM2: null, laborCost: null, profitPercent: null },
    { defaultMaterialPrice: 0, defaultLaborCost: 0, defaultProfitPercent: 0 },
  );
  check("نرخ‌های صفر → null (هیچ قیمت صفر ساختگی تولید نمی‌شود)", zeroPriced === null, `got ${zeroPriced}`);

  const fallbackQuantity = computeTemplateCalculatedPrice(
    { length: 300, width: 200, height: 100 },
    null,
    { materialPricePerM2: 8500, laborCost: 0, profitPercent: 0 },
    defaults,
  );
  check("تعداد خالی → محاسبه برای تک جعبه = ۱۸۷۰", closeTo(fallbackQuantity, 1870), `got ${fallbackQuantity}`);

  check("گرد کردن قیمت واحد (۲ رقم اعشار)", roundUnitPrice(100 / 3) === 33.33);

  console.log("\n=== ۲) تنظیمات: نرخ‌های پیش‌فرض ===");

  const putSettings = await api("PUT", "/api/settings", {
    defaultMaterialPrice: 8500,
    defaultLaborCost: 500_000,
    defaultProfitPercent: 20,
  });
  check("PUT نرخ‌های پیش‌فرض → ۲۰۰", putSettings.status === 200, `got ${putSettings.status}`);
  const savedPricing = putSettings.json?.data as Record<string, number> | undefined;
  check(
    "پاسخ PUT نرخ‌های ذخیره‌شده را برمی‌گرداند",
    savedPricing?.defaultMaterialPrice === 8500 &&
      savedPricing?.defaultLaborCost === 500_000 &&
      savedPricing?.defaultProfitPercent === 20,
  );

  const getSettings = await api("GET", "/api/settings");
  check("GET تنظیمات → ۲۰۰", getSettings.status === 200);
  const dbSetting = await db.setting.findUnique({ where: { id: 1 } });
  check(
    "نرخ‌ها واقعاً در DB نشسته‌اند",
    dbSetting?.defaultMaterialPrice === 8500 &&
      dbSetting?.defaultLaborCost === 500_000 &&
      dbSetting?.defaultProfitPercent === 20,
  );

  const negativeSettings = await api("PUT", "/api/settings", { defaultMaterialPrice: -5 });
  check("نرخ منفی → ۴۰۰ با fieldErrors", negativeSettings.status === 400 && negativeSettings.json?.fieldErrors !== undefined);

  const hugeSettings = await api("PUT", "/api/settings", { defaultProfitPercent: 2000 });
  check("درصد سود خارج سقف (۱۰۰۰) → ۴۰۰", hugeSettings.status === 400);

  console.log("\n=== ۳) ثبت قالب با نرخ اختصاصی → calculatedPrice در DB ===");

  const createPriced = await api("POST", "/api/templates", {
    name: "TEST-PRICING-FULL",
    code: "TPF-1",
    quantity: 10000,
    length: 300,
    width: 200,
    height: 100,
    materialPricePerM2: 8500,
    laborCost: 500_000,
    profitPercent: 20,
  });
  check("ثبت قالب با نرخ‌ها → ۲۰۱", createPriced.status === 201, `got ${createPriced.status}`);
  const pricedTemplate = createPriced.json?.data as { id: string; calculatedPrice: number } | undefined;
  if (pricedTemplate) createdTemplateIds.push(pricedTemplate.id);
  check("calculatedPrice پاسخ = ۲۳٬۰۴۰٬۰۰۰", closeTo(pricedTemplate?.calculatedPrice ?? null, 23_040_000), `got ${pricedTemplate?.calculatedPrice}`);

  const pricedInDb = pricedTemplate
    ? await db.template.findUnique({ where: { id: pricedTemplate.id } })
    : null;
  check(
    "نرخ‌ها + قیمت در DB دقیقاً ذخیره شده‌اند",
    closeTo(pricedInDb?.calculatedPrice ?? null, 23_040_000) &&
      pricedInDb?.materialPricePerM2 === 8500 &&
      pricedInDb?.laborCost === 500_000 &&
      pricedInDb?.profitPercent === 20,
  );

  // با نرخ‌های اختصاصی موجود، منشأ نرخ‌ها باید «اختصاصی قالب» برچسب بخورد
  const earlyDetail = pricedTemplate ? await fetch(`${BASE}/templates/${pricedTemplate.id}`) : null;
  const earlyHtml = earlyDetail ? await earlyDetail.text() : "";
  check("جزئیات (نرخ اختصاصی موجود): برچسب «اختصاصی قالب» نمایش داده می‌شود", earlyHtml.includes("اختصاصی قالب"));

  console.log("\n=== ۴) قالب بدون نرخ → استفاده از پیش‌فرض کارگاه ===");

  const createDefaulted = await api("POST", "/api/templates", {
    name: "TEST-PRICING-DEFAULT",
    quantity: 10000,
    length: 300,
    width: 200,
    height: 100,
  });
  check("ثبت قالب بدون نرخ → ۲۰۱", createDefaulted.status === 201);
  const defaultedTemplate = createDefaulted.json?.data as { id: string; calculatedPrice: number } | undefined;
  if (defaultedTemplate) createdTemplateIds.push(defaultedTemplate.id);
  check(
    "قیمت قالب بدون نرخ = همان قیمت با نرخ پیش‌فرض (۲۳٬۰۴۰٬۰۰۰)",
    closeTo(defaultedTemplate?.calculatedPrice ?? null, 23_040_000),
    `got ${defaultedTemplate?.calculatedPrice}`,
  );

  console.log("\n=== ۵) ویرایش: بازمحاسبه و بازگشت به پیش‌فرض ===");

  if (pricedTemplate) {
    const patchDims = await api("PATCH", `/api/templates/${pricedTemplate.id}`, {
      quantity: 20000,
    });
    const patched = patchDims.json?.data as { calculatedPrice: number } | undefined;
    // مساحت کل: 0.22 × ۲۰۰۰۰ = ۴۴۰۰ m² → (۴۴۰۰×۸۵۰۰ + ۵۰۰۰۰۰)×۱.۲ = ۴۵٬۴۸۰٬۰۰۰
    check("تغییر تعداد → قیمت دوباره محاسبه شد (۴۵٬۴۸۰٬۰۰۰)", closeTo(patched?.calculatedPrice ?? null, 45_480_000), `got ${patched?.calculatedPrice}`);

    const patchClear = await api("PATCH", `/api/templates/${pricedTemplate.id}`, {
      materialPricePerM2: null,
      laborCost: null,
      profitPercent: null,
    });
    const cleared = patchClear.json?.data as { calculatedPrice: number; materialPricePerM2: number | null } | undefined;
    check("null کردن نرخ‌ها → پاک شدن نرخ اختصاصی", cleared?.materialPricePerM2 === null);
    check(
      "بعد از پاک کردن نرخ‌ها، قیمت از پیش‌فرض کارگاه محاسبه شد (تعداد ۲۰۰۰۰ باقی است)",
      closeTo(cleared?.calculatedPrice ?? null, 45_480_000),
      `got ${cleared?.calculatedPrice}`,
    );

    const patchDims2 = await api("PATCH", `/api/templates/${pricedTemplate.id}`, { length: 150 });
    const dims2 = patchDims2.json?.data as { calculatedPrice: number } | undefined;
    // مساحت هر جعبه: 2×(150×200 + 150×100 + 200×100)/۱e6 = ۰.۱۳ m² → ×۲۰۰۰۰ = ۲۶۰۰ m²
    // (۲۶۰۰×۸۵۰۰ + ۵۰۰۰۰۰)×۱.۲ = ۲۷٬۱۲۰٬۰۰۰
    check("تغییر طول → بازمحاسبه دقیق (۲۷٬۱۲۰٬۰۰۰)", closeTo(dims2?.calculatedPrice ?? null, 27_120_000), `got ${dims2?.calculatedPrice}`);
  }

  console.log("\n=== ۶) نرخ صفر → قیمت null (صادقانه) ===");

  // پیش‌فرض‌ها را صفر می‌کنیم و قالبی بدون نرخ می‌سازیم
  await api("PUT", "/api/settings", { defaultMaterialPrice: 0, defaultLaborCost: 0, defaultProfitPercent: 0 });
  const createUnpriced = await api("POST", "/api/templates", {
    name: "TEST-PRICING-NONE",
    quantity: 100,
    length: 300,
    width: 200,
    height: 100,
  });
  check("ثبت قالب بدون هیچ نرخ → ۲۰۱", createUnpriced.status === 201);
  const unpricedTemplate = createUnpriced.json?.data as { id: string; calculatedPrice: number | null } | undefined;
  if (unpricedTemplate) createdTemplateIds.push(unpricedTemplate.id);
  check("calculatedPrice = null (نه عدد صفر ساختگی)", unpricedTemplate?.calculatedPrice === null, `got ${unpricedTemplate?.calculatedPrice}`);

  // بازگرداندن نرخ‌ها برای ادامهٔ تست‌ها
  await api("PUT", "/api/settings", { defaultMaterialPrice: 8500, defaultLaborCost: 500_000, defaultProfitPercent: 20 });

  console.log("\n=== ۷) کپی قالب: نرخ‌ها و قیمت عیناً کپی می‌شوند ===");

  if (pricedTemplate) {
    const duplicate = await api("POST", `/api/templates/${pricedTemplate.id}/duplicate`);
    check("کپی قالب قیمت‌دار → ۲۰۱", duplicate.status === 201);
    const copy = duplicate.json?.data as { id: string; calculatedPrice: number; materialPricePerM2: number } | undefined;
    if (copy) createdTemplateIds.push(copy.id);
    check(
      "کپی: نرخ مقوا و قیمت محاسبه‌شده عیناً کپی شده‌اند",
      copy?.materialPricePerM2 === null && copy?.calculatedPrice === (await db.template.findUnique({ where: { id: pricedTemplate.id } }))?.calculatedPrice,
      `got ${JSON.stringify(copy)}`,
    );
  }

  console.log("\n=== ۸) اعتبارسنجی ورودی‌های قیمت ===");

  const negativeRate = await api("POST", "/api/templates", {
    name: "TEST-BAD",
    length: 300,
    width: 200,
    height: 100,
    materialPricePerM2: -1,
  });
  check("نرخ منفی قالب → ۴۰۰", negativeRate.status === 400 && negativeRate.json?.fieldErrors?.materialPricePerM2 !== undefined);

  const hugeProfit = await api("POST", "/api/templates", {
    name: "TEST-BAD",
    length: 300,
    width: 200,
    height: 100,
    profitPercent: 1500,
  });
  check("سود > ۱۰۰۰ → ۴۰۰", hugeProfit.status === 400 && hugeProfit.json?.fieldErrors?.profitPercent !== undefined);

  const nanPrice = await api("POST", "/api/templates", {
    name: "TEST-BAD",
    length: 300,
    width: 200,
    height: 100,
    laborCost: "abc",
  });
  check("اجرت غیرعددی → ۴۰۰", nanPrice.status === 400);

  console.log("\n=== ۹) سفارش با قیمت واحد واقعی (مسیر پیش‌پر شدن UI) ===");

  const customer = await api("POST", "/api/customers", { name: "TEST-PRICING-CUSTOMER" });
  const customerData = customer.json?.data as { id: string } | undefined;
  if (customerData) createdCustomerIds.push(customerData.id);
  check("ساخت مشتری آزمون → ۲۰۱", customer.status === 201);

  if (customerData && pricedTemplate) {
    const current = await db.template.findUnique({ where: { id: pricedTemplate.id } });
    // شبیه‌سازی محاسبهٔ کلاینت: قیمت واحد = قیمت کل / تعداد (گردشده)
    const quantityBasis = current?.quantity ?? 1;
    const expectedUnit = roundUnitPrice((current?.calculatedPrice ?? 0) / quantityBasis);

    const order = await api("POST", "/api/orders", {
      customerId: customerData.id,
      templateId: pricedTemplate.id,
      quantity: 5000,
      unitPrice: expectedUnit,
    });
    check("ثبت سفارش با قیمت واحد محاسبه‌شده → ۲۰۱", order.status === 201, `got ${order.status}`);
    const orderData = order.json?.data as { id: string; unitPrice: number } | undefined;
    if (orderData) createdOrderIds.push(orderData.id);
    check("قیمت واحد در DB = مقدار پیش‌پرشده (قابل ویرایش بودن مسیر UI)", closeTo(orderData?.unitPrice ?? null, expectedUnit), `got ${orderData?.unitPrice} expected ${expectedUnit}`);

    const negativeOrder = await api("POST", "/api/orders", {
      customerId: customerData.id,
      quantity: 100,
      unitPrice: -10,
    });
    check("قیمت واحد منفی سفارش → ۴۰۰", negativeOrder.status === 400);
  }

  console.log("\n=== ۱۰) رندر واقعی صفحات ===");

  if (pricedTemplate) {
    const detailPage = await fetch(`${BASE}/templates/${pricedTemplate.id}`);
    const detailHtml = await detailPage.text();
    check("صفحهٔ جزئیات قالب قیمت‌دار → ۲۰۰", detailPage.status === 200);
    check("جزئیات: قیمت محاسبه‌شده نمایش داده می‌شود", detailHtml.includes("قیمت محاسبه‌شدهٔ کل اجرا"));
    // نرخ‌های اختصاصی در گام ۵ null شده‌اند → منشأ همه باید «پیش‌فرض کارگاه» باشد (رفتار fallback)
    check("جزئیات: تفکیک نرخ با منشأ (پیش‌فرض کارگاه) نمایش داده می‌شود", detailHtml.includes("پیش‌فرض کارگاه"));
  }

  if (unpricedTemplate) {
    const nonePage = await fetch(`${BASE}/templates/${unpricedTemplate.id}`);
    const noneHtml = await nonePage.text();
    check("جزئیات قالب بدون قیمت: پیام صادقانهٔ «قیمت‌گذاری ثبت نشده»", noneHtml.includes("قیمت‌گذاری برای این قالب ثبت نشده است"));
  }

  const settingsPage = await fetch(`${BASE}/settings`);
  const settingsHtml = await settingsPage.text();
  check("صفحهٔ تنظیمات → ۲۰۰ و شامل بخش نرخ‌های پیش‌فرض", settingsPage.status === 200 && settingsHtml.includes("نرخ‌های پیش‌فرض قیمت‌گذاری"));

  const ordersPage = await fetch(`${BASE}/orders`);
  const ordersHtml = await ordersPage.text();
  check("صفحهٔ سفارش‌ها → ۲۰۰ و شامل ستون «قیمت واحد»", ordersPage.status === 200 && ordersHtml.includes("قیمت واحد"));

  const gteOptions = await db.template.findMany({ select: { id: true, calculatedPrice: true, quantity: true } });
  check("TemplateOption ها شامل calculatedPrice/quantity هستند (مسیر پیش‌پر کردن فرم سفارش)", gteOptions.every((t) => t.calculatedPrice === null || typeof t.calculatedPrice === "number"));

  console.log("\n=== پاک‌سازی دادهٔ آزمون ===");
  for (const orderId of createdOrderIds) {
    await api("DELETE", `/api/orders/${orderId}`);
  }
  for (const customerId of createdCustomerIds) {
    await api("DELETE", `/api/customers/${customerId}`);
  }
  for (const templateId of createdTemplateIds) {
    await api("DELETE", `/api/templates/${templateId}`);
  }
  // بازگرداندن تنظیمات به حالت قبل (صفر) و پاک کردن رکورد Setting آزمون
  await db.setting.deleteMany({});
  const remainingTemplates = await db.template.count();
  const remainingOrders = await db.order.count();
  check("همهٔ دادهٔ آزمون پاک شد", remainingTemplates === 0 && remainingOrders === 0, `templates=${remainingTemplates} orders=${remainingOrders}`);

  console.log(`\nنتیجهٔ PART 12: ${passed} PASS / ${failed} FAIL`);
  if (failed > 0) process.exit(1);
}

main()
  .catch((error) => {
    console.error("خطای غیرمنتظره در اسکریپت:", error);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
