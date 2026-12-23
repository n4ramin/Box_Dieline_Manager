/**
 * API کپی قالب — Box Dieline Manager (PART 11)
 *
 * POST /api/templates/[id]/duplicate → ساخت رکورد جدید واقعی از قالب موجود
 *
 * منطق کپی در لایهٔ داده (lib/templates.ts) انجام می‌شود:
 * نام «کپی - {نام اصلی}»، کد یکتای جدید برای قالبِ دارای کد، کپی فیزیکی فایل
 * خط‌برش روی دیسک و رکورد فایل جدید در همان تراکنش.
 *
 * شناسهٔ نامعتبر (غیر cuid) → 400 و شناسهٔ معتبر ولی ناموجود → 404.
 * پاسخ با وضعیت 201، قالب تازه‌ساخته‌شده به‌همراه دسته‌بندی است.
 */
import type { NextRequest } from "next/server";

import { handleApiError, jsonSuccess } from "@/lib/api";
import { duplicateTemplate } from "@/lib/templates";
import { idParamSchema } from "@/lib/validation";

interface TemplateRouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(_request: NextRequest, context: TemplateRouteContext) {
  try {
    const { id } = await context.params;
    const templateId = idParamSchema.parse(id);
    const template = await duplicateTemplate(templateId);
    return jsonSuccess(template, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
