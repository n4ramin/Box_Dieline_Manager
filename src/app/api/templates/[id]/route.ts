/**
 * API یک قالب مشخص — Box Dieline Manager
 *
 * GET    /api/templates/[id]  → دریافت کامل یک قالب به‌همراه دسته‌بندی
 * PATCH  /api/templates/[id]  → ویرایش جزئی (فیلدهای ارسالی به‌روزرسانی می‌شوند)
 * DELETE /api/templates/[id]  → حذف واقعی قالب
 *
 * شناسهٔ نامعتبر (غیر cuid) → 400 و شناسهٔ معتبر ولی ناموجود → 404
 */
import type { NextRequest } from "next/server";

import { handleApiError, jsonSuccess, readJsonBody } from "@/lib/api";
import { deleteTemplate, getTemplateById, updateTemplate } from "@/lib/templates";
import { idParamSchema, templateUpdateSchema } from "@/lib/validation";

interface TemplateRouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, context: TemplateRouteContext) {
  try {
    const { id } = await context.params;
    const templateId = idParamSchema.parse(id);
    const template = await getTemplateById(templateId);
    return jsonSuccess(template);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest, context: TemplateRouteContext) {
  try {
    const { id } = await context.params;
    const templateId = idParamSchema.parse(id);

    const body = await readJsonBody(request);
    const input = templateUpdateSchema.parse(body);

    const template = await updateTemplate(templateId, input);
    return jsonSuccess(template);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: NextRequest, context: TemplateRouteContext) {
  try {
    const { id } = await context.params;
    const templateId = idParamSchema.parse(id);
    const template = await deleteTemplate(templateId);
    return jsonSuccess(template);
  } catch (error) {
    return handleApiError(error);
  }
}
