/**
 * API فهرست و ثبت دسته‌بندی‌ها — Box Dieline Manager (PART 7)
 *
 * GET  /api/categories → فهرست کامل با تعداد واقعی قالب‌های مرتبط
 * POST /api/categories → ثبت دسته‌بندی جدید (نام تکراری → 409)
 */
import type { NextRequest } from "next/server";

import { handleApiError, jsonSuccess, readJsonBody } from "@/lib/api";
import { createCategory, listCategories } from "@/lib/categories";
import { categoryInputSchema } from "@/lib/validation";

export async function GET() {
  try {
    const categories = await listCategories();
    return jsonSuccess(categories);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await readJsonBody(request);
    const input = categoryInputSchema.parse(body);
    const category = await createCategory(input);
    return jsonSuccess(category, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
