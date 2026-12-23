/**
 * API فایل خط‌برش یک قالب — Box Dieline Manager
 *
 * GET  /api/templates/[id]/file  → متادیتای فایل پیوست (۴۰۴ یعنی قالب فایل ندارد)
 * POST /api/templates/[id]/file  → آپلود/جایگزینی واقعی فایل (multipart/form-data, field: "file")
 *
 * اعتبارسنجی سمت سرور: حجم، پسوند، MIME و Magic Bytes؛ SVG پیش از ذخیره Sanitize می‌شود.
 */
import type { NextRequest } from "next/server";

import { ApiError, handleApiError, jsonSuccess } from "@/lib/api";
import { getDielineFileForTemplate, saveDielineFile, toDielineFileDto } from "@/lib/files";
import { getTemplateById } from "@/lib/templates";
import { DIELINE_MAX_FILE_SIZE_BYTES, idParamSchema } from "@/lib/validation";

interface TemplateFileRouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, context: TemplateFileRouteContext) {
  try {
    const { id } = await context.params;
    const templateId = idParamSchema.parse(id);
    await getTemplateById(templateId);

    const file = await getDielineFileForTemplate(templateId);
    if (!file) {
      throw new ApiError(404, "فایلی برای این قالب ثبت نشده است");
    }
    return jsonSuccess(toDielineFileDto(file));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest, context: TemplateFileRouteContext) {
  try {
    const { id } = await context.params;
    const templateId = idParamSchema.parse(id);

    // گارد پیش از تجزیهٔ کامل بدنه: بدنهٔ multipart حتی بزرگ‌تر از سقف مجاز نباشد
    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (!Number.isFinite(contentLength) || contentLength > DIELINE_MAX_FILE_SIZE_BYTES + 2048) {
      throw new ApiError(413, "حجم ارسالی بیش از حد مجاز است");
    }

    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      throw new ApiError(400, "بدنهٔ درخواست باید multipart/form-data معتبر باشد");
    }

    const file = formData.get("file");
    if (!(file instanceof File)) {
      throw new ApiError(400, "فیلد file در فرم ارسال نشده است", {
        file: ["انتخاب فایل الزامی است"],
      });
    }

    const saved = await saveDielineFile(templateId, file);
    return jsonSuccess(toDielineFileDto(saved), { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
