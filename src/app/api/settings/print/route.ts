/**
 * API تنظیمات خروجی چاپ — Box Dieline Manager (PART 13)
 *
 * GET /api/settings/print → وضعیت همهٔ Toggleهای برگهٔ چاپ (بدون رکورد = پیش‌فرض‌ها)
 * PUT /api/settings/print → به‌روزرسانی جزئی Toggleها + متن سفارشی سربرگ/پاورقی
 *
 * ذخیره با upsert قطعی روی رکورد تکی انجام می‌شود؛ خواندن هرگز نمی‌نویسد.
 */
import type { NextRequest } from "next/server";

import { handleApiError, jsonSuccess, readJsonBody } from "@/lib/api";
import { getPrintSettingsRecord, savePrintSettings } from "@/lib/print";
import { printSettingsUpdateSchema } from "@/lib/validation";

export async function GET() {
  try {
    const settings = await getPrintSettingsRecord();
    return jsonSuccess(settings);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await readJsonBody(request);
    const input = printSettingsUpdateSchema.parse(body);
    const saved = await savePrintSettings(input);
    return jsonSuccess(saved);
  } catch (error) {
    return handleApiError(error);
  }
}
