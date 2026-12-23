/**
 * API بایگانی قالب — Box Dieline Manager (PART 7)
 *
 * POST /api/templates/[id]/archive → بایگانی واقعی قالب (DRAFT/ACTIVE → ARCHIVED)
 *
 * شناسهٔ نامعتبر → 400، ناموجود → 404، بایگانیِ از قبل انجام‌شده → 409.
 * پاسخ، قالب به‌روزشده با دسته‌بندی است؛ زمان بایگانی واقعی (archivedAt) ثبت می‌شود.
 */
import type { NextRequest } from "next/server";

import { handleApiError, jsonSuccess } from "@/lib/api";
import { archiveTemplate } from "@/lib/templates";
import { idParamSchema } from "@/lib/validation";

interface TemplateRouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(_request: NextRequest, context: TemplateRouteContext) {
  try {
    const { id } = await context.params;
    const templateId = idParamSchema.parse(id);
    const template = await archiveTemplate(templateId);
    return jsonSuccess(template);
  } catch (error) {
    return handleApiError(error);
  }
}
