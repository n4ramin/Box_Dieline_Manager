/**
 * موتور قیمت‌گذاری قالب جعبه — Box Dieline Manager (PART 12)
 *
 * فرمول specification:
 *   مساحت تقریبی = 2 * (L*W + L*H + W*H) / 1_000_000 * quantity   (متر مربع؛ ابعاد میلی‌متر)
 *   قیمت         = (مساحت * materialPrice + laborCost) * (1 + profit / 100)
 *
 * این توابع خالص‌اند (بدون I/O) و هم سمت سرور (محاسبهٔ calculatedPrice در لایهٔ داده)
 * و هم سمت کلاینت (پیش‌نمایش زندهٔ فرم) با همین یک منطق محاسبه می‌کنند تا هیچ‌گاه
 * دو نتیجهٔ متفاوت از یک ورودی تولید نشود.
 */

/** نرخ‌های مؤثر قیمت‌گذاری (پس از ترکیب نرخ اختصاصی قالب با پیش‌فرض کارگاه) */
export interface PricingRates {
  materialPricePerM2: number;
  laborCost: number;
  profitPercent: number;
}

/**
 * نرخ‌های پیش‌فرض قیمت‌گذاری کارگاه (در رکورد تکی Setting ذخیره می‌شود)؛
 * این نوع اینجا تعریف شده تا موتور قیمت‌گذاری بدون وابستگی به لایهٔ تنظیمات کار کند
 * و lib/settings.ts آن را re-export می‌کند.
 */
export interface PricingDefaults {
  defaultMaterialPrice: number;
  defaultLaborCost: number;
  defaultProfitPercent: number;
}

/** نرخ‌های اختصاصی قالب — هر فیلد می‌تواند null باشد (یعنی از پیش‌فرض کارگاه استفاده شود) */
export interface TemplatePricingOverrides {
  materialPricePerM2: number | null;
  laborCost: number | null;
  profitPercent: number | null;
}

/**
 * مساحت تقریبی ورق مصرفی جعبه‌های راست‌گوشه بر حسب متر مربع.
 * ابعاد بر حسب میلی‌متر و تعداد عددی مثبت است؛ خروجی همیشه عدد متناهی است.
 */
export function calculateAreaM2(length: number, width: number, height: number, quantity: number): number {
  const areaPerUnitMm2 = 2 * (length * width + length * height + width * height);
  return (areaPerUnitMm2 / 1_000_000) * quantity;
}

/**
 * قیمت نهایی بر اساس فرمول specification — همهٔ ورودی‌ها باید اعداد متناهی و نامنفی باشند.
 * خروجی می‌تواند اعشاری باشد؛ گرد کردن نمایش (نه محاسبه) وظیفهٔ لایهٔ نمایش است.
 */
export function calculatePrice(
  length: number,
  width: number,
  height: number,
  quantity: number,
  materialPricePerM2: number,
  laborCost: number,
  profitPercent: number,
): number {
  for (const [label, value] of [
    ["length", length],
    ["width", width],
    ["height", height],
    ["quantity", quantity],
    ["materialPricePerM2", materialPricePerM2],
    ["laborCost", laborCost],
    ["profitPercent", profitPercent],
  ] as const) {
    if (!Number.isFinite(value) || value < 0) {
      throw new Error(`قیمت‌گذاری با ورودی نامعتبر ممکن نیست: ${label}=${value}`);
    }
  }

  const areaM2 = calculateAreaM2(length, width, height, quantity);
  return (areaM2 * materialPricePerM2 + laborCost) * (1 + profitPercent / 100);
}

/**
 * ترکیب نرخ‌های اختصاصی قالب با پیش‌فرض‌های کارگاه —
 * هر نرخِ null (تنظیم‌نشده) با نرخ پیش‌فرض کارگاه جایگزین می‌شود.
 */
export function resolveEffectiveRates(overrides: TemplatePricingOverrides, defaults: PricingDefaults): PricingRates {
  return {
    materialPricePerM2: overrides.materialPricePerM2 ?? defaults.defaultMaterialPrice,
    laborCost: overrides.laborCost ?? defaults.defaultLaborCost,
    profitPercent: overrides.profitPercent ?? defaults.defaultProfitPercent,
  };
}

/** مبنای تعداد برای قیمت قالب — قالبِ بدون تعداد، قیمتِ تک جعبه می‌گیرد (رفتار اعلام‌شده) */
export const TEMPLATE_PRICING_FALLBACK_QUANTITY = 1;

/**
 * قیمت محاسبه‌شدهٔ ذخیره‌شوندهٔ قالب — در هر ثبت/ویرایش واقعی از ورودی‌های پس از
 * اعمال تغییرها محاسبه و به‌عنوان snapshot ذخیره می‌شود.
 *
 * قاعدهٔ صادقانه: اگر نرخ مؤثر مواد و اجرت هر دو صفر باشند، هیچ قیمت واقعی
 * پیکربندی نشده است و null برگردانده می‌شود (UI «—» نشان می‌دهد)؛ عدد صفرِ ساختگی
 * هرگز به‌عنوان قیمت ذخیره یا نمایش داده نمی‌شود.
 *
 * مقدار برگشتی: قیمت کل اجرای «quantity» جعبه (quantity خالی → تک جعبه) یا null.
 */
export function computeTemplateCalculatedPrice(
  dimensions: { length: number; width: number; height: number },
  quantity: number | null,
  overrides: TemplatePricingOverrides,
  defaults: PricingDefaults,
): number | null {
  const rates = resolveEffectiveRates(overrides, defaults);
  const quantityBasis = quantity ?? TEMPLATE_PRICING_FALLBACK_QUANTITY;
  const price = calculatePrice(
    dimensions.length,
    dimensions.width,
    dimensions.height,
    quantityBasis,
    rates.materialPricePerM2,
    rates.laborCost,
    rates.profitPercent,
  );
  return price > 0 ? price : null;
}

/** گرد کردن قیمت واحد برای پیش‌پر کردن فیلد سفارش — حداکثر ۲ رقم اعشار، بدون artifacts اعشاری */
export function roundUnitPrice(value: number): number {
  return Math.round(value * 100) / 100;
}
