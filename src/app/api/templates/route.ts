/**
 * API قالب‌ها — Box Dieline Manager
 *
 * GET  /api/templates  → فهرست صفحه‌بندی‌شده با فیلتر status/categoryId و جست‌وجوی q
 * POST /api/templates  → ثبت قالب جدید (ذخیرهٔ واقعی در SQLite)
 */
import type { NextRequest } from "next/server";

import { handleApiError, jsonSuccess, readJsonBody } from "@/lib/api";
import { createTemplate, listTemplates } from "@/lib/templates";
import { templateCreateSchema, templateListQuerySchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  try {
    const searchParams = new URL(request.url).searchParams;

    // پارامترهای خالی نادیده گرفته می‌شوند تا مقادیر پیش‌فرض اعمال شود
    const rawQuery: Record<string, string> = {};
    for (const [key, value] of searchParams.entries()) {
      if (value !== "") rawQuery[key] = value;
    }

    const query = templateListQuerySchema.parse(rawQuery);
    const result = await listTemplates(query);
    return jsonSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await readJsonBody(request);
    const input = templateCreateSchema.parse(body);
    const template = await createTemplate(input);
    return jsonSuccess(template, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
