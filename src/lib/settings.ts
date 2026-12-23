/**
 * لایهٔ تنظیمات برنامه — Box Dieline Manager (PART 7)
 *
 * تنظیمات در یک رکورد تکی (Setting با id=1) نگهداری می‌شود و فقط تنظیماتی که
 * مصرف‌کنندهٔ واقعی دارند اینجا وجود دارند: مشخصات کارگاه که در هدر/فوتر اسناد
 * چاپ (/print/*) نمایش داده می‌شوند. هیچ Toggle نمایشی‌ای وجود ندارد.
 *
 * نکته: خواندن تنظیمات هرگز چیزی در دیتابیس نمی‌نویسد — اگر رکورد هنوز ساخته
 * نشده باشد، مقادیر پیش‌فرض (خالی) برگردانده می‌شود و خروجی چاپ بدون نام کارگاه
 * صادر می‌شود؛ رکورد فقط با اولین ذخیرهٔ واقعی ساخته می‌شود.
 */
import { db } from "@/lib/db";
import type { PricingDefaults } from "@/lib/pricing";
import type { SettingsUpdateInput } from "@/lib/validation";

export type { PricingDefaults } from "@/lib/pricing";

/** مشخصات کارگاه — مقادیر خالی یعنی «تنظیم نشده» و در چاپ نمایش داده نمی‌شوند */
export interface WorkshopProfile {
  workshopName: string;
  workshopPhone: string;
  workshopAddress: string;
}

/** رکورد تنظیمات به‌همراه زمان آخرین به‌روزرسانی واقعی (در صورت وجود) */
export interface WorkshopProfileRecord extends WorkshopProfile {
  updatedAt: Date | null;
}

/** مقادیر پیش‌فرض وقتی رکورد تنظیمات هنوز ساخته نشده باشد */
const DEFAULT_PROFILE: WorkshopProfile = {
  workshopName: "",
  workshopPhone: "",
  workshopAddress: "",
};

/** نرخ‌های پیش‌فرض قیمت‌گذاری وقتی رکورد تنظیمات هنوز ساخته نشده باشد */
const DEFAULT_PRICING: PricingDefaults = {
  defaultMaterialPrice: 0,
  defaultLaborCost: 0,
  defaultProfitPercent: 0,
};

const SETTINGS_ROW_ID = 1;

/** خواندن تنظیمات کارگاه — بدون نوشتن در دیتابیس (Read-only) */
export async function getWorkshopProfile(): Promise<WorkshopProfile> {
  const row = await db.setting.findUnique({ where: { id: SETTINGS_ROW_ID } });
  if (!row) {
    return { ...DEFAULT_PROFILE };
  }
  return {
    workshopName: row.workshopName,
    workshopPhone: row.workshopPhone,
    workshopAddress: row.workshopAddress,
  };
}

/** خواندن تنظیمات به‌همراه زمان آخرین به‌روزرسانی واقعی برای نمایش در صفحهٔ تنظیمات */
export async function getWorkshopProfileRecord(): Promise<WorkshopProfileRecord> {
  const row = await db.setting.findUnique({ where: { id: SETTINGS_ROW_ID } });
  if (!row) {
    return { ...DEFAULT_PROFILE, updatedAt: null };
  }
  return {
    workshopName: row.workshopName,
    workshopPhone: row.workshopPhone,
    workshopAddress: row.workshopAddress,
    updatedAt: row.updatedAt,
  };
}

/**
 * ذخیرهٔ تنظیمات کارگاه (به‌روزرسانی جزئی) — فیلدهای ارسال‌نشده تغییر نمی‌کنند
 * و رشتهٔ خالی مقدار قبلی را پاک می‌کند؛ رکورد تکی در اولین ذخیره ساخته می‌شود.
 */
export async function saveWorkshopProfile(input: SettingsUpdateInput): Promise<WorkshopProfile> {
  const row = await db.setting.upsert({
    where: { id: SETTINGS_ROW_ID },
    update: {
      ...(input.workshopName !== undefined ? { workshopName: input.workshopName } : {}),
      ...(input.workshopPhone !== undefined ? { workshopPhone: input.workshopPhone } : {}),
      ...(input.workshopAddress !== undefined ? { workshopAddress: input.workshopAddress } : {}),
    },
    create: {
      id: SETTINGS_ROW_ID,
      workshopName: input.workshopName ?? "",
      workshopPhone: input.workshopPhone ?? "",
      workshopAddress: input.workshopAddress ?? "",
    },
  });

  return {
    workshopName: row.workshopName,
    workshopPhone: row.workshopPhone,
    workshopAddress: row.workshopAddress,
  };
}

/** خواندن نرخ‌های پیش‌فرض قیمت‌گذاری — بدون نوشتن در دیتابیس (Read-only) */
export async function getPricingDefaults(): Promise<PricingDefaults> {
  const row = await db.setting.findUnique({ where: { id: SETTINGS_ROW_ID } });
  if (!row) {
    return { ...DEFAULT_PRICING };
  }
  return {
    defaultMaterialPrice: row.defaultMaterialPrice,
    defaultLaborCost: row.defaultLaborCost,
    defaultProfitPercent: row.defaultProfitPercent,
  };
}

/**
 * ذخیرهٔ نرخ‌های پیش‌فرض قیمت‌گذاری (به‌روزرسانی جزئی) —
 * با همان رکورد تکی تنظیمات؛ رکورد در اولین ذخیرهٔ واقعی ساخته می‌شود.
 * توجه: تغییر پیش‌فرض‌ها قیمتِ محاسبه‌شدهٔ ذخیره‌شدهٔ قالب‌های قبلی را
 * retroactive تغییر نمی‌دهد (قیمت در ذخیرهٔ بعدی هر قالب به‌روز می‌شود).
 */
export async function savePricingDefaults(input: {
  defaultMaterialPrice?: number;
  defaultLaborCost?: number;
  defaultProfitPercent?: number;
}): Promise<PricingDefaults> {
  const row = await db.setting.upsert({
    where: { id: SETTINGS_ROW_ID },
    update: {
      ...(input.defaultMaterialPrice !== undefined ? { defaultMaterialPrice: input.defaultMaterialPrice } : {}),
      ...(input.defaultLaborCost !== undefined ? { defaultLaborCost: input.defaultLaborCost } : {}),
      ...(input.defaultProfitPercent !== undefined ? { defaultProfitPercent: input.defaultProfitPercent } : {}),
    },
    create: {
      id: SETTINGS_ROW_ID,
      defaultMaterialPrice: input.defaultMaterialPrice ?? 0,
      defaultLaborCost: input.defaultLaborCost ?? 0,
      defaultProfitPercent: input.defaultProfitPercent ?? 0,
    },
  });

  return {
    defaultMaterialPrice: row.defaultMaterialPrice,
    defaultLaborCost: row.defaultLaborCost,
    defaultProfitPercent: row.defaultProfitPercent,
  };
}
