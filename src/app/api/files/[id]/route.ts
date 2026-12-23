/**
 * API بازیابی/حذف فایل خط‌برش — Box Dieline Manager
 *
 * GET    /api/files/[id]              → محتوای واقعی فایل (inline برای پیش‌نمایش)
 * GET    /api/files/[id]?download=1   → همان فایل با Content-Disposition: attachment
 * DELETE /api/files/[id]              → حذف واقعی از دیسک و دیتابیس
 *
 * امنیت سرو کردن:
 * - دسترسی فقط با شناسهٔ cuid موجود در DB (بدون مسیر از ورودی کاربر)
 * - گارد path traversal روی مسیر نهایی
 * - X-Content-Type-Options: nosniff و Cache-Control سخت‌گیرانه
 * - SVG با Content-Security-Policy: sandbox سرو می‌شود (لایهٔ دفاع دوم پس از Sanitize)
 */
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { handleApiError, jsonSuccess } from "@/lib/api";
import {
  buildContentDisposition,
  deleteDielineFile,
  getDielineFileById,
  readStoredFileBytes,
  toDielineFileDto,
} from "@/lib/files";
import { idParamSchema } from "@/lib/validation";

interface FileRouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, context: FileRouteContext) {
  try {
    const { id } = await context.params;
    const fileId = idParamSchema.parse(id);

    const record = await getDielineFileById(fileId);
    const bytes = await readStoredFileBytes(record.storagePath);

    // BodyInit دقیقاً ArrayBuffer می‌خواهد؛ کپی هم‌اندازه تا بافر اضافهٔ Node ارسال نشود
    const body = new ArrayBuffer(bytes.byteLength);
    new Uint8Array(body).set(bytes);

    const download = new URL(request.url).searchParams.get("download") === "1";
    const headers = new Headers({
      "Content-Type": record.mimeType,
      "Content-Length": String(body.byteLength),
      "Content-Disposition": buildContentDisposition(record.originalName, download),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-cache, must-revalidate",
    });
    if (record.mimeType === "image/svg+xml") {
      headers.set("Content-Security-Policy", "sandbox; default-src 'none'; style-src 'unsafe-inline'");
    }

    return new NextResponse(body, { status: 200, headers });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: NextRequest, context: FileRouteContext) {
  try {
    const { id } = await context.params;
    const fileId = idParamSchema.parse(id);
    const deleted = await deleteDielineFile(fileId);
    return jsonSuccess(toDielineFileDto(deleted));
  } catch (error) {
    return handleApiError(error);
  }
}
