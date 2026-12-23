/**
 * API بازگردانی قالب از بایگانی — Box Dieline Manager (PART 7)
 *
 * POST /api/templates/[id]/restore → خروج واقعی قالب از بایگانی (ARCHIVED → ACTIVE)
 *
 * شناسهٔ نامعتبر → 400، ناموجود → 404، قالبِ در بایگانی نبودن → 409.
 * رفتار اعلام‌شده: وضعیت پس از بازگردانی «فعال» می‌شود و archivedAt پاک می‌گردد.
 */
import type { NextRequest } from "next/server";

import { handleApiError, jsonSuccess } from "@/lib/api";
import { restoreTemplate } from "@/lib/templates";
import { idParamSchema } from "@/lib/validation";

interface TemplateRouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(_request: NextRequest, context: TemplateRouteContext) {
  try {
    const { id } = await context.params;
    const templateId = idParamSchema.parse(id);
    const template = await restoreTemplate(templateId);
    return jsonSuccess(template);
  } catch (error) {
    return handleApiError(error);
  }
}
