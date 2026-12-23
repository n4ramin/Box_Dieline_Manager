/**
 * API برون‌بری قالب‌ها — Box Dieline Manager (PART 13)
 *
 * GET /api/templates/export?format=excel → فایل XLSX همهٔ قالب‌ها (شیت راست‌به‌چپ)
 * GET /api/templates/export?format=zip   → ZIP شامل اکسل + CSV + فایل‌های واقعی خط‌برش
 *
 * برون‌بری شامل همهٔ قالب‌ها (حتی بایگانی‌شده) است — سند کامل، سند واقعی است.
 * فایل‌های خط‌برش داخل ZIP همان بایت‌های واقعی روی دیسک‌اند.
 */
import type { NextRequest } from "next/server";

import { handleApiError } from "@/lib/api";
import { buildTemplatesExcel, buildTemplatesZip } from "@/lib/exchange";
import { templateExportFormatSchema } from "@/lib/validation";

/** هدر استاندارد دانلود — نام فارسی با filename* UTF-8 و fallback لاتین */
function downloadHeaders(fileName: string, contentType: string): Headers {
  const headers = new Headers();
  headers.set("Content-Type", contentType);
  headers.set(
    "Content-Disposition",
    `attachment; filename="${fileName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
  );
  headers.set("Cache-Control", "no-store");
  return headers;
}

export async function GET(request: NextRequest) {
  try {
    const format = templateExportFormatSchema.parse(
      request.nextUrl.searchParams.get("format") ?? "",
    );

    if (format === "excel") {
      const excel = await buildTemplatesExcel();
      return new Response(excel.bytes as unknown as BodyInit, {
        status: 200,
        headers: downloadHeaders(excel.fileName, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
      });
    }

    const zip = await buildTemplatesZip();
    return new Response(zip.bytes as unknown as BodyInit, {
      status: 200,
      headers: downloadHeaders(zip.fileName, "application/zip"),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
