/**
 * API درون‌ریزی قالب‌ها از فایل اکسل — Box Dieline Manager (PART 13)
 *
 * POST /api/templates/import  (multipart/form-data, field: "file")
 *
 * رفتار واقعی و اعلام‌شده:
 * - فقط .xlsx تا سقف ۵ مگابایت و ۱۰۰۰ ردیف داده پذیرفته می‌شود.
 * - همهٔ ردیف‌ها پیش از هر نوشتنی اعتبارسنجی می‌شوند؛ اگر حتی یک ردیف نامعتبر
 *   باشد هیچ قالبی وارد نمی‌شود و پاسخ ۴۰۰ فهرست خطای ردیف‌به‌ردیف دارد.
 * - دسته‌بندیِ ناموجود در همان تراکنش ساخته می‌شود.
 * - (PART 14) کد تکراری (داخل فایل یا با دیتابیس) همان ردیف را در گزارش خطا رد می‌کند
 *   و طبق رفتار all-or-nothing هیچ قالبی وارد نمی‌شود.
 */
import type { NextRequest } from "next/server";

import { ApiError, handleApiError, jsonSuccess } from "@/lib/api";
import { importTemplates, parseImportWorkbook } from "@/lib/exchange";
import { IMPORT_ACCEPTED_EXTENSION, IMPORT_MAX_FILE_SIZE_BYTES } from "@/lib/validation";

export async function POST(request: NextRequest) {
  try {
    // گارد پیش از تجزیهٔ کامل بدنه
    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (!Number.isFinite(contentLength) || contentLength > IMPORT_MAX_FILE_SIZE_BYTES + 2048) {
      throw new ApiError(413, "حجم فایل ارسالی بیش از حد مجاز است (حداکثر ۵ مگابایت)");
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
        file: ["انتخاب فایل اکسل الزامی است"],
      });
    }

    const dotIndex = file.name.lastIndexOf(".");
    const extension = dotIndex === -1 ? "" : file.name.slice(dotIndex + 1).toLowerCase();
    if (extension !== IMPORT_ACCEPTED_EXTENSION) {
      throw new ApiError(400, "فقط فایل اکسل با پسوند .xlsx پذیرفته می‌شود", {
        file: ["پسوند فایل باید .xlsx باشد"],
      });
    }
    if (file.size <= 0) {
      throw new ApiError(400, "فایل ارسالی خالی است");
    }
    if (file.size > IMPORT_MAX_FILE_SIZE_BYTES) {
      throw new ApiError(413, "حجم فایل بیش از حد مجاز است (حداکثر ۵ مگابایت)");
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const parsed = await parseImportWorkbook(bytes);
    const summary = await importTemplates(parsed.rows);

    return jsonSuccess(summary, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
