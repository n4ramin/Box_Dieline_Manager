/**
 * API تنظیمات برنامه — Box Dieline Manager (PART 7)
 *
 * GET /api/settings → مشخصات کارگاه (خواندن واقعی؛ بدون رکورد، مقادیر پیش‌فرض خالی)
 * PUT /api/settings → به‌روزرسانی جزئی مشخصات کارگاه (Zod + upsert رکورد تکی)
 *
 * این تنظیمات تنها تنظیمات واقعی برنامه‌اند و مصرف‌کنندهٔ مستقیم دارند:
 * هدر/فوتر اسناد چاپ (/print/*) نام/تلفن/آدرس کارگاه را نشان می‌دهند.
 */
import type { NextRequest } from "next/server";

import { handleApiError, jsonSuccess, readJsonBody } from "@/lib/api";
import { getWorkshopProfileRecord, savePricingDefaults, saveWorkshopProfile } from "@/lib/settings";
import { settingsUpdateSchema } from "@/lib/validation";

export async function GET() {
  try {
    const profile = await getWorkshopProfileRecord();
    return jsonSuccess(profile);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await readJsonBody(request);
    const input = settingsUpdateSchema.parse(body);
    // هر دو بخش از یک رکورد تکی تنظیمات ذخیره می‌شوند؛ فیلدهای ارسال‌نشده دست‌نخورده می‌مانند
    const [profile, pricing] = await Promise.all([saveWorkshopProfile(input), savePricingDefaults(input)]);
    return jsonSuccess({ ...profile, ...pricing });
  } catch (error) {
    return handleApiError(error);
  }
}
