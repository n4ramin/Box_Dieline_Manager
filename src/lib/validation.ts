/**
 * قواعد اعتبارسنجی (Zod) — Box Dieline Manager
 *
 * این اسکیم‌ها منبع واحد حقیقت (Single Source of Truth) برای
 * اعتبارسنجی ورودی‌ها در فرم‌ها (React Hook Form) و Route Handler ها هستند.
 *
 * محدودیت‌ها بر اساس Specification رفتاری برنامه تعریف شده‌اند:
 * ابعاد جعبه بر حسب میلی‌متر (عدد مثبت) و فایل‌های خط‌برش SVG/PNG/JPG/PDF.
 */
import { z } from "zod";

import { DEFAULT_ORDER_STATUS, DEFAULT_TEMPLATE_STATUS, INVOICE_STATUSES, ORDER_STATUSES, TEMPLATE_STATUSES } from "@/lib/constants";

/** الگوی شناسه‌های تولیدشده توسط Prisma (cuid) */
export const CUID_ID_PATTERN = /^c[a-z0-9]{20,32}$/i;

/** اسکیم وضعیت قالب — فقط مقادیر مجاز چرخه عمر */
export const templateStatusSchema = z.enum(TEMPLATE_STATUSES, {
  message: "وضعیت قالب معتبر نیست",
});

/** رشتهٔ متنی اختیاری/پاک‌شدنی — رشتهٔ خالی و null هر دو به null تبدیل می‌شوند */
function nullableTextSchema(max: number, message: string) {
  return z
    .string()
    .trim()
    .max(max, message)
    .transform((value) => (value === "" ? null : value))
    .nullable()
    .optional();
}

/** بعد جعبه (اختیاری در ویرایش) — عددی مثبت بر حسب میلی‌متر */
function dimensionSchema(label: string) {
  return z
    .number()
    .positive(`${label} باید عددی بزرگ‌تر از صفر باشد`)
    .max(MAX_DIMENSION_MM, `${label} نمی‌تواند بیشتر از ${MAX_DIMENSION_MM} میلی‌متر باشد`)
    .optional();
}

/** شناسهٔ اختیاری/پاک‌شدنی با اعتبارسنجی فرمت cuid — رشتهٔ خالی به null تبدیل می‌شود */
function nullableIdSchema(message: string) {
  return z
    .string()
    .trim()
    .transform((value) => (value === "" ? null : value))
    .refine((value) => value === null || CUID_ID_PATTERN.test(value), message)
    .nullable()
    .optional();
}

/**
 * فیلد قیمت‌گذاری اختیاری قالب (PART ۱۲) — عددی نامنفی؛
 * null یعنی «نرخ اختصاصی ندارد» و محاسبه از پیش‌فرض کارگاه استفاده می‌کند.
 */
function optionalTemplatePricingSchema(label: string, max: number) {
  return z
    .number({ message: `${label} باید عدد معتبر باشد` })
    .nonnegative(`${label} نمی‌تواند منفی باشد`)
    .max(max, `${label} بیش از حد مجاز است`)
    .nullable()
    .optional();
}

/** نرخ پیش‌فرض قیمت‌گذاری در تنظیمات — عددی نامنفی (صفر = بدون پیش‌فرض)؛ undefined یعنی بدون تغییر */
function pricingDefaultSchema(label: string, max: number) {
  return z
    .number({ message: `${label} باید عدد معتبر باشد` })
    .nonnegative(`${label} نمی‌تواند منفی باشد`)
    .max(max, `${label} بیش از حد مجاز است`)
    .optional();
}

/** عدد اعشاری اختیاری از ورودی متنی فرم — رشتهٔ خالی به null تبدیل می‌شود (سقف عددی قابل تنظیم) */
function optionalPriceFromInput(label: string, max: number = MAX_PRICE_VALUE) {
  return z
    .string()
    .transform((value) => {
      const normalized = normalizeDigits(value.trim());
      return normalized === "" ? null : Number(normalized);
    })
    .pipe(
      z
        .number({ message: `${label} باید عدد معتبر باشد` })
        .nonnegative(`${label} نمی‌تواند منفی باشد`)
        .max(max, `${label} بیش از حد مجاز است`)
        .nullable(),
    );
}

/** نرخ پیش‌فرض قیمت‌گذاری از ورودی متنی فرم — رشتهٔ خالی یعنی صفر (بدون پیش‌فرض) */
function pricingDefaultFromInput(label: string, max: number) {
  return z
    .string()
    .transform((value) => {
      const normalized = normalizeDigits(value.trim());
      return normalized === "" ? "0" : normalized;
    })
    .transform((value) => Number(value))
    .refine((value) => Number.isFinite(value), `${label} باید عدد معتبر باشد`)
    .pipe(
      z
        .number({ message: `${label} باید عدد معتبر باشد` })
        .nonnegative(`${label} نمی‌تواند منفی باشد`)
        .max(max, `${label} بیش از حد مجاز است`),
    );
}

/** پسوندهای مجاز فایل خط‌برش */
export const DIELINE_ACCEPTED_EXTENSIONS = ["svg", "png", "jpg", "jpeg", "pdf"] as const;
export type DielineExtension = (typeof DIELINE_ACCEPTED_EXTENSIONS)[number];

/** MIME Type های مجاز فایل خط‌برش */
export const DIELINE_ACCEPTED_MIME_TYPES = [
  "image/svg+xml",
  "image/png",
  "image/jpeg",
  "application/pdf",
] as const;

/** حداکثر حجم فایل خط‌برش: ۲۰ مگابایت */
export const DIELINE_MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024;

/** حداکثر طول مجاز رشته‌های متنی */
export const MAX_NAME_LENGTH = 120;
export const MAX_CODE_LENGTH = 60;
export const MAX_NOTE_LENGTH = 2000;

/** بیشینه ابعاد جعبه بر حسب میلی‌متر (۱۰ متر) */
export const MAX_DIMENSION_MM = 10_000;

/** بیشینهٔ مبلغ مالی معتبر (قیمت واحد/کل سفارش و نرخ‌های قیمت‌گذاری) */
export const MAX_PRICE_VALUE = 1_000_000_000_000;

/** بیشینهٔ درصد سود مجاز قیمت‌گذاری (حاشیهٔ سود بالا اما محدود و whitelist شده) */
export const MAX_PROFIT_PERCENT = 1000;

/** ابعاد جعبه — هر سه مقدار الزامی و مثبت هستند */
export const boxDimensionsSchema = z.object({
  length: z.number().positive("طول باید عددی بزرگ‌تر از صفر باشد").max(
    MAX_DIMENSION_MM,
    `طول نمی‌تواند بیشتر از ${MAX_DIMENSION_MM} میلی‌متر باشد`,
  ),
  width: z.number().positive("عرض باید عددی بزرگ‌تر از صفر باشد").max(
    MAX_DIMENSION_MM,
    `عرض نمی‌تواند بیشتر از ${MAX_DIMENSION_MM} میلی‌متر باشد`,
  ),
  height: z.number().positive("ارتفاع باید عددی بزرگ‌تر از صفر باشد").max(
    MAX_DIMENSION_MM,
    `ارتفاع نمی‌تواند بیشتر از ${MAX_DIMENSION_MM} میلی‌متر باشد`,
  ),
});

/** ورودی ثبت قالب جدید — فیلدهای متن با رشتهٔ خالی به null نرمال‌سازی می‌شوند */
export const templateCreateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "نام یا کد جعبه الزامی است")
    .max(MAX_NAME_LENGTH, `نام نمی‌تواند بیشتر از ${MAX_NAME_LENGTH} کاراکتر باشد`),
  code: nullableTextSchema(MAX_CODE_LENGTH, `کد قالب نمی‌تواند بیشتر از ${MAX_CODE_LENGTH} کاراکتر باشد`),
  quantity: z
    .number()
    .int("تعداد سفارش باید عدد صحیح باشد")
    .nonnegative("تعداد سفارش نمی‌تواند منفی باشد")
    .max(1_000_000_000, "تعداد سفارش بیش از حد مجاز است")
    .nullable()
    .optional(),
  ...boxDimensionsSchema.shape,
  // قیمت‌گذاری اختیاری (PART ۱۲) — null یعنی استفاده از پیش‌فرض کارگاه
  materialPricePerM2: optionalTemplatePricingSchema("نرخ مقوا", MAX_PRICE_VALUE),
  laborCost: optionalTemplatePricingSchema("اجرت", MAX_PRICE_VALUE),
  profitPercent: optionalTemplatePricingSchema("درصد سود", MAX_PROFIT_PERCENT),
  note: nullableTextSchema(MAX_NOTE_LENGTH, `یادداشت نمی‌تواند بیشتر از ${MAX_NOTE_LENGTH} کاراکتر باشد`),
  status: templateStatusSchema.default(DEFAULT_TEMPLATE_STATUS),
  categoryId: nullableIdSchema("شناسه دسته‌بندی معتبر نیست"),
});

export type TemplateCreateInput = z.infer<typeof templateCreateSchema>;

/** ورودی ویرایش قالب — همهٔ فیلدها اختیاری؛ ارسال null مقدار فیلد را پاک می‌کند */
export const templateUpdateSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "نام یا کد جعبه الزامی است")
      .max(MAX_NAME_LENGTH, `نام نمی‌تواند بیشتر از ${MAX_NAME_LENGTH} کاراکتر باشد`)
      .optional(),
    code: nullableTextSchema(MAX_CODE_LENGTH, `کد قالب نمی‌تواند بیشتر از ${MAX_CODE_LENGTH} کاراکتر باشد`),
    quantity: z
      .number()
      .int("تعداد سفارش باید عدد صحیح باشد")
      .nonnegative("تعداد سفارش نمی‌تواند منفی باشد")
      .max(1_000_000_000, "تعداد سفارش بیش از حد مجاز است")
      .nullable()
      .optional(),
    length: dimensionSchema("طول"),
    width: dimensionSchema("عرض"),
    height: dimensionSchema("ارتفاع"),
    // قیمت‌گذاری اختیاری (PART ۱۲) — null نرخ اختصاصی را پاک می‌کند (بازگشت به پیش‌فرض کارگاه)
    materialPricePerM2: optionalTemplatePricingSchema("نرخ مقوا", MAX_PRICE_VALUE),
    laborCost: optionalTemplatePricingSchema("اجرت", MAX_PRICE_VALUE),
    profitPercent: optionalTemplatePricingSchema("درصد سود", MAX_PROFIT_PERCENT),
    note: nullableTextSchema(MAX_NOTE_LENGTH, `یادداشت نمی‌تواند بیشتر از ${MAX_NOTE_LENGTH} کاراکتر باشد`),
    status: templateStatusSchema.optional(),
    categoryId: nullableIdSchema("شناسه دسته‌بندی معتبر نیست"),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "حداقل یک فیلد برای به‌روزرسانی الزامی است",
    path: [],
  });

export type TemplateUpdateInput = z.infer<typeof templateUpdateSchema>;

/** فیلدهای مجاز مرتب‌سازی فهرست قالب‌ها (whitelist — مرتب‌سازی دلخواه SQL ممکن نیست) */
export const TEMPLATE_SORT_FIELDS = ["createdAt", "name", "quantity"] as const;
export type TemplateSortField = (typeof TEMPLATE_SORT_FIELDS)[number];

export const templateSortFieldSchema = z.enum(TEMPLATE_SORT_FIELDS, {
  message: "فیلد مرتب‌سازی معتبر نیست",
});
export const templateSortDirSchema = z.enum(["asc", "desc"], {
  message: "جهت مرتب‌سازی معتبر نیست",
});

/** مرز عددی اختیاری فیلتر ابعادی (از/تا) — عدد مثبت بر حسب میلی‌متر (پارامتر کوئری → coerce) */
function dimensionBoundSchema(label: string) {
  return z.coerce
    .number({ message: `${label} باید عدد معتبر باشد` })
    .positive(`${label} باید عددی بزرگ‌تر از صفر باشد`)
    .max(MAX_DIMENSION_MM, `${label} نمی‌تواند بیشتر از ${MAX_DIMENSION_MM} میلی‌متر باشد`)
    .optional();
}

/**
 * پارامترهای کوئری فهرست قالب‌ها (GET /api/templates)
 * فیلتر ابعادی اختیاری (PART 11): برای هر بعد، از/تا مستقل همدیگر را پوشش می‌دهند
 * و با بقیهٔ فیلترها (q/status/categoryId) ترکیب AND می‌شوند.
 */
export const templateListQuerySchema = z
  .object({
    status: templateStatusSchema.optional(),
    categoryId: z
      .string()
      .trim()
      .regex(CUID_ID_PATTERN, "شناسه دسته‌بندی معتبر نیست")
      .optional(),
    q: z
      .string()
      .trim()
      .min(1, "عبارت جست‌وجو نمی‌تواند خالی باشد")
      .max(MAX_NAME_LENGTH, `عبارت جست‌وجو نمی‌تواند بیشتر از ${MAX_NAME_LENGTH} کاراکتر باشد`)
      .optional(),
    minLength: dimensionBoundSchema("حداقل طول"),
    maxLength: dimensionBoundSchema("حداکثر طول"),
    minWidth: dimensionBoundSchema("حداقل عرض"),
    maxWidth: dimensionBoundSchema("حداکثر عرض"),
    minHeight: dimensionBoundSchema("حداقل ارتفاع"),
    maxHeight: dimensionBoundSchema("حداکثر ارتفاع"),
    sortBy: templateSortFieldSchema.default("createdAt"),
    sortDir: templateSortDirSchema.default("desc"),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
  })
  .refine(
    (value) => !(value.minLength !== undefined && value.maxLength !== undefined && value.minLength > value.maxLength),
    { message: "طول «از» نمی‌تواند بزرگ‌تر از «تا» باشد", path: ["minLength"] },
  )
  .refine(
    (value) => !(value.minWidth !== undefined && value.maxWidth !== undefined && value.minWidth > value.maxWidth),
    { message: "عرض «از» نمی‌تواند بزرگ‌تر از «تا» باشد", path: ["minWidth"] },
  )
  .refine(
    (value) => !(value.minHeight !== undefined && value.maxHeight !== undefined && value.minHeight > value.maxHeight),
    { message: "ارتفاع «از» نمی‌تواند بزرگ‌تر از «تا» باشد", path: ["minHeight"] },
  );

export type TemplateListQuery = z.infer<typeof templateListQuerySchema>;

/** تبدیل ارقام فارسی/عربی ورودی فرم به لاتین برای فیلدهای عددی */
export function normalizeDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
}

/** عدد الزامی از ورودی متنی فرم — رشتهٔ خالی و ورودی غیرعددی با پیام فارسی رد می‌شود */
function requiredNumberFromInput(label: string) {
  return z
    .string({ message: `${label} الزامی است` })
    .refine((value) => normalizeDigits(value.trim()) !== "", `${label} الزامی است`)
    .transform((value) => Number(normalizeDigits(value.trim())))
    .refine((value) => Number.isFinite(value), `${label} باید عدد معتبر باشد`)
    .pipe(
      z
        .number({ message: `${label} باید عدد معتبر باشد` })
        .positive(`${label} باید عددی بزرگ‌تر از صفر باشد`)
        .max(MAX_DIMENSION_MM, `${label} نمی‌تواند بیشتر از ${MAX_DIMENSION_MM} میلی‌متر باشد`),
    );
}

/** عدد صحیح اختیاری از ورودی متنی فرم — رشتهٔ خالی به null تبدیل می‌شود */
function optionalIntegerFromInput(label: string) {
  return z
    .string()
    .transform((value) => {
      const normalized = normalizeDigits(value.trim());
      return normalized === "" ? null : Number(normalized);
    })
    .pipe(
      z
        .number({ message: `${label} باید عدد معتبر باشد` })
        .int(`${label} باید عدد صحیح باشد`)
        .nonnegative(`${label} نمی‌تواند منفی باشد`)
        .max(1_000_000_000, "تعداد سفارش بیش از حد مجاز است")
        .nullable(),
    );
}

/** متن اختیاری فرم — رشتهٔ خالی به null تبدیل می‌شود */
function optionalTextFromInput(max: number, message: string) {
  return z
    .string()
    .trim()
    .max(max, message)
    .transform((value) => (value === "" ? null : value));
}

/**
 * اسکیم فرم ثبت/ویرایش قالب — ورودی‌های متنی Input را به عدد/null تبدیل می‌کند.
 * خروجی این اسکیم دقیقاً هم‌شکل ورودی templateCreateSchema است تا API دوباره
 * اعتبارسنجی مستقل خودش را انجام دهد (اعتبارسنجی سمت کلاینت فقط بازخورد سریع است).
 */
export const templateFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "نام یا کد جعبه الزامی است")
    .max(MAX_NAME_LENGTH, `نام نمی‌تواند بیشتر از ${MAX_NAME_LENGTH} کاراکتر باشد`),
  code: optionalTextFromInput(MAX_CODE_LENGTH, `کد قالب نمی‌تواند بیشتر از ${MAX_CODE_LENGTH} کاراکتر باشد`),
  quantity: optionalIntegerFromInput("تعداد سفارش"),
  length: requiredNumberFromInput("طول"),
  width: requiredNumberFromInput("عرض"),
  height: requiredNumberFromInput("ارتفاع"),
  note: optionalTextFromInput(MAX_NOTE_LENGTH, `یادداشت نمی‌تواند بیشتر از ${MAX_NOTE_LENGTH} کاراکتر باشد`),
  status: templateStatusSchema,
  categoryId: z
    .string()
    .transform((value) => value.trim())
    .transform((value) => (value === "" ? null : value))
    .refine((value) => value === null || CUID_ID_PATTERN.test(value), "شناسه دسته‌بندی معتبر نیست"),
  // قیمت‌گذاری اختیاری فرم (PART ۱۲) — خالی = null = استفاده از پیش‌فرض کارگاه
  materialPricePerM2: optionalPriceFromInput("نرخ مقوا", MAX_PRICE_VALUE),
  laborCost: optionalPriceFromInput("اجرت", MAX_PRICE_VALUE),
  profitPercent: optionalPriceFromInput("درصد سود", MAX_PROFIT_PERCENT),
});

/** ورودی خام فرم (همهٔ فیلدها رشته‌ای، همان‌طور که از Input ها می‌آیند) */
export type TemplateFormInput = z.input<typeof templateFormSchema>;
/** خروجی اعتبارسنجی‌شدهٔ فرم — اعداد واقعی و متن‌های خالی null */
export type TemplateFormOutput = z.output<typeof templateFormSchema>;

/** ورودی ثبت/ویرایش دسته‌بندی */
export const categoryInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "نام دسته‌بندی الزامی است")
    .max(MAX_NAME_LENGTH, `نام دسته‌بندی نمی‌تواند بیشتر از ${MAX_NAME_LENGTH} کاراکتر باشد`),
});

export type CategoryInput = z.infer<typeof categoryInputSchema>;

/** حداکثر طول فیلدهای تنظیمات کارگاه */
export const MAX_WORKSHOP_NAME_LENGTH = 120;
export const MAX_WORKSHOP_PHONE_LENGTH = 40;
export const MAX_WORKSHOP_ADDRESS_LENGTH = 300;

/**
 * ورودی PUT /api/settings — به‌روزرسانی جزئی؛ فیلد ارسال‌نشده تغییر نمی‌کند و
 * رشتهٔ خالی مقدار قبلی را پاک می‌کند. مصرف‌کنندگان واقعی:
 * 1) مشخصات کارگاه در هدر/فوتر اسناد چاپ (/print/*)،
 * 2) نرخ‌های پیش‌فرض قیمت‌گذاری (PART ۱۲) برای قالب‌هایی که نرخ اختصاصی ندارند.
 */
export const settingsUpdateSchema = z
  .object({
    workshopName: z
      .string()
      .trim()
      .max(
        MAX_WORKSHOP_NAME_LENGTH,
        `نام کارگاه نمی‌تواند بیشتر از ${MAX_WORKSHOP_NAME_LENGTH} کاراکتر باشد`,
      )
      .optional(),
    workshopPhone: z
      .string()
      .trim()
      .max(
        MAX_WORKSHOP_PHONE_LENGTH,
        `تلفن کارگاه نمی‌تواند بیشتر از ${MAX_WORKSHOP_PHONE_LENGTH} کاراکتر باشد`,
      )
      .optional(),
    workshopAddress: z
      .string()
      .trim()
      .max(
        MAX_WORKSHOP_ADDRESS_LENGTH,
        `آدرس کارگاه نمی‌تواند بیشتر از ${MAX_WORKSHOP_ADDRESS_LENGTH} کاراکتر باشد`,
      )
      .optional(),
    // قیمت‌گذاری پیش‌فرض (PART ۱۲)
    defaultMaterialPrice: pricingDefaultSchema("نرخ پیش‌فرض مقوا", MAX_PRICE_VALUE),
    defaultLaborCost: pricingDefaultSchema("اجرت پیش‌فرض", MAX_PRICE_VALUE),
    defaultProfitPercent: pricingDefaultSchema("درصد سود پیش‌فرض", MAX_PROFIT_PERCENT),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "حداقل یک فیلد برای به‌روزرسانی الزامی است",
    path: [],
  });

export type SettingsUpdateInput = z.infer<typeof settingsUpdateSchema>;

/**
 * اسکیم فرم تنظیمات کارگاه — همهٔ فیلدها همیشه ارسال می‌شوند؛
 * خروجی آن با settingsUpdateSchema هم‌شکل است (اعتبارسنجی نهایی با API).
 */
export const workshopSettingsFormSchema = z.object({
  workshopName: z
    .string()
    .trim()
    .max(
      MAX_WORKSHOP_NAME_LENGTH,
      `نام کارگاه نمی‌تواند بیشتر از ${MAX_WORKSHOP_NAME_LENGTH} کاراکتر باشد`,
    ),
  workshopPhone: z
    .string()
    .trim()
    .max(
      MAX_WORKSHOP_PHONE_LENGTH,
      `تلفن کارگاه نمی‌تواند بیشتر از ${MAX_WORKSHOP_PHONE_LENGTH} کاراکتر باشد`,
    ),
  workshopAddress: z
    .string()
    .trim()
    .max(
      MAX_WORKSHOP_ADDRESS_LENGTH,
      `آدرس کارگاه نمی‌تواند بیشتر از ${MAX_WORKSHOP_ADDRESS_LENGTH} کاراکتر باشد`,
    ),
  // قیمت‌گذاری پیش‌فرض (PART ۱۲) — خالی = صفر = بدون پیش‌فرض
  defaultMaterialPrice: pricingDefaultFromInput("نرخ پیش‌فرض مقوا", MAX_PRICE_VALUE),
  defaultLaborCost: pricingDefaultFromInput("اجرت پیش‌فرض", MAX_PRICE_VALUE),
  defaultProfitPercent: pricingDefaultFromInput("درصد سود پیش‌فرض", MAX_PROFIT_PERCENT),
});

export type WorkshopSettingsFormInput = z.input<typeof workshopSettingsFormSchema>;
export type WorkshopSettingsFormOutput = z.output<typeof workshopSettingsFormSchema>;

/** اعتبارسنجی شناسه در مسیرهای API — فقط فرمت cuid پذیرفته می‌شود */
export const idParamSchema = z.string().trim().regex(CUID_ID_PATTERN, "شناسه معتبر نیست");

/* ------------------------------------------------------------------ */
/* مشتری‌ها و سفارش‌ها (PART 10)                                       */
/* ------------------------------------------------------------------ */

/** حداکثر طول مجاز فیلدهای مشتری */
export const MAX_CUSTOMER_PHONE_LENGTH = 40;
export const MAX_CUSTOMER_COMPANY_LENGTH = 120;

/** اسکیم وضعیت سفارش — فقط مقادیر مجاز چرخهٔ کاری */
export const orderStatusSchema = z.enum(ORDER_STATUSES, {
  message: "وضعیت سفارش معتبر نیست",
});

/** ورودی ثبت مشتری جدید — فیلدهای متنی اختیاری با رشتهٔ خالی به null نرمال‌سازی می‌شوند */
export const customerCreateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "نام مشتری الزامی است")
    .max(MAX_NAME_LENGTH, `نام مشتری نمی‌تواند بیشتر از ${MAX_NAME_LENGTH} کاراکتر باشد`),
  phone: nullableTextSchema(MAX_CUSTOMER_PHONE_LENGTH, `تلفن نمی‌تواند بیشتر از ${MAX_CUSTOMER_PHONE_LENGTH} کاراکتر باشد`),
  company: nullableTextSchema(MAX_CUSTOMER_COMPANY_LENGTH, `نام شرکت نمی‌تواند بیشتر از ${MAX_CUSTOMER_COMPANY_LENGTH} کاراکتر باشد`),
  note: nullableTextSchema(MAX_NOTE_LENGTH, `یادداشت نمی‌تواند بیشتر از ${MAX_NOTE_LENGTH} کاراکتر باشد`),
});

export type CustomerCreateInput = z.infer<typeof customerCreateSchema>;

/** ورودی ویرایش مشتری — همهٔ فیلدها اختیاری؛ ارسال null مقدار فیلد را پاک می‌کند */
export const customerUpdateSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "نام مشتری الزامی است")
      .max(MAX_NAME_LENGTH, `نام مشتری نمی‌تواند بیشتر از ${MAX_NAME_LENGTH} کاراکتر باشد`)
      .optional(),
    phone: nullableTextSchema(MAX_CUSTOMER_PHONE_LENGTH, `تلفن نمی‌تواند بیشتر از ${MAX_CUSTOMER_PHONE_LENGTH} کاراکتر باشد`),
    company: nullableTextSchema(MAX_CUSTOMER_COMPANY_LENGTH, `نام شرکت نمی‌تواند بیشتر از ${MAX_CUSTOMER_COMPANY_LENGTH} کاراکتر باشد`),
    note: nullableTextSchema(MAX_NOTE_LENGTH, `یادداشت نمی‌تواند بیشتر از ${MAX_NOTE_LENGTH} کاراکتر باشد`),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "حداقل یک فیلد برای به‌روزرسانی الزامی است",
    path: [],
  });

export type CustomerUpdateInput = z.infer<typeof customerUpdateSchema>;

/** مبلغ اختیاری سفارش — عددی نامنفی؛ null آن را پاک می‌کند */
function optionalPriceSchema(label: string) {
  return z
    .number({ message: `${label} باید عدد معتبر باشد` })
    .nonnegative(`${label} نمی‌تواند منفی باشد`)
    .max(MAX_PRICE_VALUE, `${label} بیش از حد مجاز است`)
    .nullable()
    .optional();
}

/** تاریخ تحویل اختیاری — رشتهٔ ISO (یا yyyy-mm-dd) به Date تبدیل و رشتهٔ خالی به null تبدیل می‌شود */
function optionalDueDateSchema() {
  return z
    .string()
    .trim()
    .transform((value) => (value === "" ? null : value))
    .refine((value) => value === null || !Number.isNaN(new Date(value).getTime()), "تاریخ تحویل معتبر نیست")
    .transform((value) => (value === null ? null : new Date(value)))
    .nullable()
    .optional();
}

/** ورودی ثبت سفارش جدید — شماره سفارش هرگز ورودی کاربر نیست و سرور تولید می‌کند */
export const orderCreateSchema = z.object({
  customerId: z
    .string()
    .trim()
    .min(1, "انتخاب مشتری الزامی است")
    .refine((value) => CUID_ID_PATTERN.test(value), "شناسه مشتری معتبر نیست"),
  templateId: nullableIdSchema("شناسه قالب معتبر نیست"),
  quantity: z
    .number({ message: "تعداد الزامی است" })
    .int("تعداد باید عدد صحیح باشد")
    .positive("تعداد باید عددی بزرگ‌تر از صفر باشد")
    .max(1_000_000_000, "تعداد بیش از حد مجاز است"),
  unitPrice: optionalPriceSchema("قیمت واحد"),
  totalPrice: optionalPriceSchema("مبلغ کل"),
  status: orderStatusSchema.default(DEFAULT_ORDER_STATUS),
  dueDate: optionalDueDateSchema(),
  note: nullableTextSchema(MAX_NOTE_LENGTH, `یادداشت نمی‌تواند بیشتر از ${MAX_NOTE_LENGTH} کاراکتر باشد`),
});

export type OrderCreateInput = z.infer<typeof orderCreateSchema>;

/** ورودی ویرایش سفارش — همهٔ فیلدها اختیاری؛ شماره سفارش قابل تغییر نیست */
export const orderUpdateSchema = z
  .object({
    customerId: z
      .string()
      .trim()
      .refine((value) => CUID_ID_PATTERN.test(value), "شناسه مشتری معتبر نیست")
      .optional(),
    templateId: nullableIdSchema("شناسه قالب معتبر نیست"),
    quantity: z
      .number()
      .int("تعداد باید عدد صحیح باشد")
      .positive("تعداد باید عددی بزرگ‌تر از صفر باشد")
      .max(1_000_000_000, "تعداد بیش از حد مجاز است")
      .optional(),
    unitPrice: optionalPriceSchema("قیمت واحد"),
    totalPrice: optionalPriceSchema("مبلغ کل"),
    status: orderStatusSchema.optional(),
    dueDate: optionalDueDateSchema(),
    note: nullableTextSchema(MAX_NOTE_LENGTH, `یادداشت نمی‌تواند بیشتر از ${MAX_NOTE_LENGTH} کاراکتر باشد`),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "حداقل یک فیلد برای به‌روزرسانی الزامی است",
    path: [],
  });

export type OrderUpdateInput = z.infer<typeof orderUpdateSchema>;

/** پارامترهای کوئری فهرست سفارش‌ها (GET /api/orders) */
export const orderListQuerySchema = z.object({
  status: orderStatusSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export type OrderListQuery = z.infer<typeof orderListQuerySchema>;

/* ----- اسکیم‌های فرم (سمت کلاینت) — خروجی هم‌شکل ورودی API است ----- */

/** تاریخ اختیاری از Input نوع date — رشتهٔ خالی به null تبدیل می‌شود */
function optionalDateFromInput(invalidMessage = "تاریخ تحویل معتبر نیست") {
  return z
    .string()
    .trim()
    .transform((value) => (value === "" ? null : value))
    .refine((value) => value === null || !Number.isNaN(new Date(value).getTime()), invalidMessage)
    .transform((value) => (value === null ? null : new Date(value)))
    .nullable();
}

/**
 * تعداد الزامی سفارش از ورودی متنی فرم — عدد صحیح بزرگ‌تر از صفر؛
 * برخلاف ابعاد جعبه، سقف آن ۱۰,۰۰۰ نیست و تا یک میلیارد پذیرفته می‌شود.
 */
function requiredOrderQuantityFromInput() {
  return z
    .string({ message: "تعداد الزامی است" })
    .refine((value) => normalizeDigits(value.trim()) !== "", "تعداد الزامی است")
    .transform((value) => Number(normalizeDigits(value.trim())))
    .refine((value) => Number.isFinite(value), "تعداد باید عدد معتبر باشد")
    .pipe(
      z
        .number({ message: "تعداد باید عدد معتبر باشد" })
        .int("تعداد باید عدد صحیح باشد")
        .positive("تعداد باید عددی بزرگ‌تر از صفر باشد")
        .max(1_000_000_000, "تعداد بیش از حد مجاز است"),
    );
}

/** اسکیم فرم ثبت/ویرایش مشتری */
export const customerFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "نام مشتری الزامی است")
    .max(MAX_NAME_LENGTH, `نام مشتری نمی‌تواند بیشتر از ${MAX_NAME_LENGTH} کاراکتر باشد`),
  phone: optionalTextFromInput(MAX_CUSTOMER_PHONE_LENGTH, `تلفن نمی‌تواند بیشتر از ${MAX_CUSTOMER_PHONE_LENGTH} کاراکتر باشد`),
  company: optionalTextFromInput(MAX_CUSTOMER_COMPANY_LENGTH, `نام شرکت نمی‌تواند بیشتر از ${MAX_CUSTOMER_COMPANY_LENGTH} کاراکتر باشد`),
  note: optionalTextFromInput(MAX_NOTE_LENGTH, `یادداشت نمی‌تواند بیشتر از ${MAX_NOTE_LENGTH} کاراکتر باشد`),
});

export type CustomerFormInput = z.input<typeof customerFormSchema>;
export type CustomerFormOutput = z.output<typeof customerFormSchema>;

/** اسکیم فرم ثبت/ویرایش سفارش — خروجی دقیقاً هم‌شکل ورودی orderCreateSchema/updateSchema است */
export const orderFormSchema = z.object({
  customerId: z
    .string()
    .trim()
    .min(1, "انتخاب مشتری الزامی است")
    .refine((value) => CUID_ID_PATTERN.test(value), "شناسه مشتری معتبر نیست"),
  templateId: z
    .string()
    .trim()
    .transform((value) => (value === "" ? null : value))
    .refine((value) => value === null || CUID_ID_PATTERN.test(value), "شناسه قالب معتبر نیست"),
  quantity: requiredOrderQuantityFromInput(),
  unitPrice: optionalPriceFromInput("قیمت واحد"),
  totalPrice: optionalPriceFromInput("مبلغ کل"),
  status: orderStatusSchema,
  dueDate: optionalDateFromInput(),
  note: optionalTextFromInput(MAX_NOTE_LENGTH, `یادداشت نمی‌تواند بیشتر از ${MAX_NOTE_LENGTH} کاراکتر باشد`),
});

export type OrderFormInput = z.input<typeof orderFormSchema>;
export type OrderFormOutput = z.output<typeof orderFormSchema>;

/* ------------------------------------------------------------------ */
/* فاکتورها (PART 14)                                                 */
/* ------------------------------------------------------------------ */

/** اسکیم وضعیت فاکتور — فقط مقادیر مجاز چرخهٔ مالی */
export const invoiceStatusSchema = z.enum(INVOICE_STATUSES, {
  message: "وضعیت فاکتور معتبر نیست",
});

/** مبلغ الزامی فاکتور — عددی مثبت (صفر مبلغِ واقعی نیست و رد می‌شود) */
function invoiceAmountSchema(label: string) {
  return z
    .number({ message: `${label} الزامی است` })
    .positive(`${label} باید عددی بزرگ‌تر از صفر باشد`)
    .max(MAX_PRICE_VALUE, `${label} بیش از حد مجاز است`);
}

/** مبلغ الزامی فاکتور از ورودی متنی فرم — رشتهٔ خالی با پیام فارسی رد می‌شود */
function requiredAmountFromInput(label: string) {
  return z
    .string({ message: `${label} الزامی است` })
    .refine((value) => normalizeDigits(value.trim()) !== "", `${label} الزامی است`)
    .transform((value) => Number(normalizeDigits(value.trim())))
    .refine((value) => Number.isFinite(value), `${label} باید عدد معتبر باشد`)
    .pipe(invoiceAmountSchema(label));
}

/** تاریخ صدور اختیاری — رشتهٔ ISO (یا yyyy-mm-dd) به Date تبدیل و خالی به null؛
 *  خالی یعنی زمان صدور واقعی (اکنون) که سرور ثبت می‌کند */
function optionalIssuedAtSchema() {
  return z
    .string()
    .trim()
    .transform((value) => (value === "" ? null : value))
    .refine((value) => value === null || !Number.isNaN(new Date(value).getTime()), "تاریخ صدور معتبر نیست")
    .transform((value) => (value === null ? null : new Date(value)))
    .nullable()
    .optional();
}

/** ورودی صدور فاکتور جدید — شماره فاکتور و وضعیت هرگز ورودی کاربر نیست؛ سرور تنظیم می‌کند */
export const invoiceCreateSchema = z.object({
  customerId: z
    .string()
    .trim()
    .min(1, "انتخاب مشتری الزامی است")
    .refine((value) => CUID_ID_PATTERN.test(value), "شناسه مشتری معتبر نیست"),
  orderId: nullableIdSchema("شناسه سفارش معتبر نیست"),
  amount: invoiceAmountSchema("مبلغ فاکتور"),
  issuedAt: optionalIssuedAtSchema(),
  note: nullableTextSchema(MAX_NOTE_LENGTH, `یادداشت نمی‌تواند بیشتر از ${MAX_NOTE_LENGTH} کاراکتر باشد`),
});

export type InvoiceCreateInput = z.infer<typeof invoiceCreateSchema>;

/** ورودی ویرایش فاکتور — شماره فاکتور و مشتری/سفارش متصل تغییرناپذیرند؛
 *  تغییر اتصال سفارش یعنی صدور فاکتور تازه (اعلام‌شده در UI) */
export const invoiceUpdateSchema = z
  .object({
    amount: invoiceAmountSchema("مبلغ فاکتور").optional(),
    status: invoiceStatusSchema.optional(),
    issuedAt: optionalIssuedAtSchema(),
    note: nullableTextSchema(MAX_NOTE_LENGTH, `یادداشت نمی‌تواند بیشتر از ${MAX_NOTE_LENGTH} کاراکتر باشد`),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "حداقل یک فیلد برای به‌روزرسانی الزامی است",
    path: [],
  });

export type InvoiceUpdateInput = z.infer<typeof invoiceUpdateSchema>;

/** فیلدهای مجاز مرتب‌سازی فهرست فاکتورها (whitelist) */
export const INVOICE_SORT_FIELDS = ["createdAt", "issuedAt", "amount"] as const;
export type InvoiceSortField = (typeof INVOICE_SORT_FIELDS)[number];

export const invoiceSortFieldSchema = z.enum(INVOICE_SORT_FIELDS, {
  message: "فیلد مرتب‌سازی معتبر نیست",
});
export const invoiceSortDirSchema = z.enum(["asc", "desc"], {
  message: "جهت مرتب‌سازی معتبر نیست",
});

/** پارامترهای کوئری فهرست فاکتورها (GET /api/invoices) */
export const invoiceListQuerySchema = z.object({
  status: invoiceStatusSchema.optional(),
  q: z
    .string()
    .trim()
    .min(1, "عبارت جست‌وجو نمی‌تواند خالی باشد")
    .max(MAX_NAME_LENGTH, `عبارت جست‌وجو نمی‌تواند بیشتر از ${MAX_NAME_LENGTH} کاراکتر باشد`)
    .optional(),
  sortBy: invoiceSortFieldSchema.default("createdAt"),
  sortDir: invoiceSortDirSchema.default("desc"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export type InvoiceListQuery = z.infer<typeof invoiceListQuerySchema>;

/** اسکیم فرم صدور فاکتور — خروجی دقیقاً هم‌شکل ورودی invoiceCreateSchema است */
export const invoiceFormSchema = z.object({
  customerId: z
    .string()
    .trim()
    .min(1, "انتخاب مشتری الزامی است")
    .refine((value) => CUID_ID_PATTERN.test(value), "شناسه مشتری معتبر نیست"),
  orderId: z
    .string()
    .trim()
    .transform((value) => (value === "" ? null : value))
    .refine((value) => value === null || CUID_ID_PATTERN.test(value), "شناسه سفارش معتبر نیست"),
  amount: requiredAmountFromInput("مبلغ فاکتور"),
  issuedAt: optionalDateFromInput("تاریخ صدور معتبر نیست"),
  note: optionalTextFromInput(MAX_NOTE_LENGTH, `یادداشت نمی‌تواند بیشتر از ${MAX_NOTE_LENGTH} کاراکتر باشد`),
});

export type InvoiceFormInput = z.input<typeof invoiceFormSchema>;
export type InvoiceFormOutput = z.output<typeof invoiceFormSchema>;

/* ------------------------------------------------------------------ */
/* خروجی چاپ — تنظیمات Toggle هر بخش برگه (PART 13)                    */
/* ------------------------------------------------------------------ */

/** حداکثر طول متن سفارشی سربرگ/پاورقی چاپ */
export const MAX_CUSTOM_PRINT_TEXT_LENGTH = 200;

/** سقف حجم فایل درون‌ریزی اکسل: ۵ مگابایت */
export const IMPORT_MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;

/** سقف تعداد ردیف داده در هر درون‌ریزی (بدون احتساب هدر) */
export const IMPORT_MAX_ROWS = 1000;

/** پسوند مجاز فایل درون‌ریزی */
export const IMPORT_ACCEPTED_EXTENSION = "xlsx" as const;

function optionalPrintToggle() {
  return z.boolean().optional();
}

/**
 * ورودی به‌روزرسانی تنظیمات چاپ — به‌روزرسانی جزئی؛
 * فیلدهای ارسال‌نشده بدون تغییر می‌مانند و متن خالیِ سفارشی، آن را پاک می‌کند.
 */
export const printSettingsUpdateSchema = z
  .object({
    showPageTitle: optionalPrintToggle(),
    showManagementSubtitle: optionalPrintToggle(),
    showTopPrintMeta: optionalPrintToggle(),
    showTemplateName: optionalPrintToggle(),
    showTemplateCode: optionalPrintToggle(),
    showStatusBadge: optionalPrintToggle(),
    showDimensions: optionalPrintToggle(),
    showOrderQuantity: optionalPrintToggle(),
    showCategory: optionalPrintToggle(),
    showCreatedDate: optionalPrintToggle(),
    showDescription: optionalPrintToggle(),
    showDielineSection: optionalPrintToggle(),
    showDielinePreview: optionalPrintToggle(),
    showDielineFileName: optionalPrintToggle(),
    showDielineFileType: optionalPrintToggle(),
    showDielineFileSize: optionalPrintToggle(),
    showCustomer: optionalPrintToggle(),
    showPrice: optionalPrintToggle(),
    showFooterPrintDate: optionalPrintToggle(),
    showFooterBranding: optionalPrintToggle(),
    showFooterVersion: optionalPrintToggle(),
    hideEmptyFields: optionalPrintToggle(),
    customHeaderText: nullableTextSchema(
      MAX_CUSTOM_PRINT_TEXT_LENGTH,
      `متن سفارشی سربرگ نمی‌تواند بیشتر از ${MAX_CUSTOM_PRINT_TEXT_LENGTH} کاراکتر باشد`,
    ),
    customFooterText: nullableTextSchema(
      MAX_CUSTOM_PRINT_TEXT_LENGTH,
      `متن سفارشی پاورقی نمی‌تواند بیشتر از ${MAX_CUSTOM_PRINT_TEXT_LENGTH} کاراکتر باشد`,
    ),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "حداقل یک فیلد برای به‌روزرسانی الزامی است",
    path: [],
  });

export type PrintSettingsUpdateInput = z.infer<typeof printSettingsUpdateSchema>;

/* ------------------------------------------------------------------ */
/* درون‌ریزی/برون‌بری قالب‌ها (PART 13)                                */
/* ------------------------------------------------------------------ */

/** قالب خروجی — اکسل یا ZIP کامل (اکسل + CSV + فایل‌های واقعی خط‌برش) */
export const templateExportFormatSchema = z.enum(["excel", "zip"], {
  message: "قالب خروجی معتبر نیست",
});

/** سلول خام اکسل → فقط اسکالرها مجازند؛ متن بدون تغییر ارقام (محتوای متنی اصیل است) */
function excelCellRaw() {
  return z
    .unknown()
    .refine(
      (value) =>
        value === null ||
        value === undefined ||
        typeof value === "string" ||
        typeof value === "number" ||
        typeof value === "boolean",
      "نوع مقدار سلول معتبر نیست؛ مقدار باید متن یا عدد باشد",
    )
    .transform((value) => {
      if (value === null || value === undefined) return "";
      if (typeof value === "boolean") return value ? "1" : "0";
      return String(value).trim();
    });
}

/** سلول متنی — فقط trim؛ ارقام فارسیِ درون نام/یادداشت محتوای اصیل کاربرند و تغییر نمی‌کنند */
function excelCellText() {
  return excelCellRaw();
}

/** سلول عددی — ارقام فارسی/عربی به لاتین نرمال می‌شوند (هماهنگ با فرم‌ها) */
function excelCellNumberText() {
  return excelCellRaw().transform((value) => normalizeDigits(value));
}

/** سلول متنی الزامی — ردیف خالی مجاز نیست */
function requiredCellText(label: string, max: number) {
  return excelCellText().pipe(
    z
      .string()
      .min(1, `${label} الزامی است`)
      .max(max, `${label} نمی‌تواند بیشتر از ${max} کاراکتر باشد`),
  );
}

/** سلول متنی اختیاری — سلول خالی به null تبدیل می‌شود */
function optionalCellText(label: string, max: number) {
  return excelCellText().pipe(
    z
      .string()
      .transform((value) => (value === "" ? null : value))
      .refine((value) => value === null || value.length <= max, `${label} نمی‌تواند بیشتر از ${max} کاراکتر باشد`),
  );
}

/** سلول عددی الزامی و مثبت — برای ابعاد بر حسب میلی‌متر */
function requiredCellNumber(label: string, max: number) {
  return excelCellNumberText().pipe(
    z
      .string()
      .refine((value) => value !== "", `${label} الزامی است`)
      .refine((value) => value !== "" && Number.isFinite(Number(value)), `${label} باید عدد معتبر باشد`)
      .transform((value) => Number(value))
      .pipe(
        z
          .number()
          .positive(`${label} باید عددی بزرگ‌تر از صفر باشد`)
          .max(max, `${label} نمی‌تواند بیشتر از ${max} باشد`),
      ),
  );
}

/** سلول عدد صحیح اختیاری — سلول خالی به null تبدیل می‌شود (تعداد سفارش) */
function optionalCellInt(label: string, max: number) {
  return excelCellNumberText().pipe(
    z
      .string()
      .transform((value) => (value === "" ? null : value))
      .refine((value) => value === null || Number.isFinite(Number(value)), `${label} باید عدد معتبر باشد`)
      .transform((value) => (value === null ? null : Number(value)))
      .pipe(
        z
          .number()
          .int(`${label} باید عدد صحیح باشد`)
          .nonnegative(`${label} نمی‌تواند منفی باشد`)
          .max(max, `${label} بیش از حد مجاز است`)
          .nullable(),
      ),
  );
}

/**
 * یک ردیف فایل درون‌ریزی — ستون‌های اجباری: name/length/width/height؛
 * ستون‌های اختیاری: code/quantity/note/category (مطابق Specification).
 */
export const templateImportRowSchema = z.object({
  name: requiredCellText("نام یا کد جعبه", MAX_NAME_LENGTH),
  code: optionalCellText("کد قالب", MAX_CODE_LENGTH),
  length: requiredCellNumber("طول", MAX_DIMENSION_MM),
  width: requiredCellNumber("عرض", MAX_DIMENSION_MM),
  height: requiredCellNumber("ارتفاع", MAX_DIMENSION_MM),
  quantity: optionalCellInt("تعداد سفارش", 1_000_000_000),
  note: optionalCellText("یادداشت", MAX_NOTE_LENGTH),
  category: optionalCellText("دسته‌بندی", MAX_NAME_LENGTH),
});

export type TemplateImportRow = z.infer<typeof templateImportRowSchema>;
