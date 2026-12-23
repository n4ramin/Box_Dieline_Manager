/**
 * API یک دسته‌بندی مشخص — Box Dieline Manager (PART 7)
 *
 * GET    /api/categories/[id] → دریافت دسته‌بندی با تعداد واقعی قالب‌ها
 * PATCH  /api/categories/[id] → ویرایش نام (نام تکراری → 409)
 * DELETE /api/categories/[id] → حذف؛ دسته‌بندیِ دارای قالب با 409 (به‌همراه تعداد) رد می‌شود
 *
 * شناسهٔ نامعتبر → 400 و شناسهٔ معتبر ولی ناموجود → 404
 */
import type { NextRequest } from "next/server";

import { handleApiError, jsonSuccess, readJsonBody } from "@/lib/api";
import { deleteCategory, getCategoryById, updateCategory } from "@/lib/categories";
import { categoryInputSchema, idParamSchema } from "@/lib/validation";

interface CategoryRouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, context: CategoryRouteContext) {
  try {
    const { id } = await context.params;
    const categoryId = idParamSchema.parse(id);
    const category = await getCategoryById(categoryId);
    return jsonSuccess(category);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest, context: CategoryRouteContext) {
  try {
    const { id } = await context.params;
    const categoryId = idParamSchema.parse(id);

    const body = await readJsonBody(request);
    const input = categoryInputSchema.parse(body);

    const category = await updateCategory(categoryId, input);
    return jsonSuccess(category);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: NextRequest, context: CategoryRouteContext) {
  try {
    const { id } = await context.params;
    const categoryId = idParamSchema.parse(id);
    const category = await deleteCategory(categoryId);
    return jsonSuccess(category);
  } catch (error) {
    return handleApiError(error);
  }
}
