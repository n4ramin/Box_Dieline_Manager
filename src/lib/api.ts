/**
 * ابزارهای مشترک Route Handler ها — Box Dieline Manager
 *
 * پاسخ استاندارد همهٔ API ها با پوشش { success, data | error } برگردانده می‌شود
 * و خطاها به‌صورت متمرکز به کد HTTP درست نگاشت می‌شوند؛ جزئیات داخلی سرور
 * (مثل پیام خطاهای Prisma یا Stack Trace) هرگز به کلاینت نشت نمی‌کند.
 */
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";

import type { ApiFailure, ApiSuccess } from "@/lib/types";

/** خطای دامنه‌ای با کد HTTP مشخص — توسط لایهٔ داده و Route Handler ها استفاده می‌شود */
export class ApiError extends Error {
  readonly status: number;
  readonly fieldErrors?: Record<string, string[]>;

  constructor(status: number, message: string, fieldErrors?: Record<string, string[]>) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

/** پاسخ موفق با پوشش استاندارد */
export function jsonSuccess<T>(data: T, init?: ResponseInit): NextResponse<ApiSuccess<T>> {
  return NextResponse.json<ApiSuccess<T>>({ success: true, data }, init);
}

/** پاسخ خطا با پوشش استاندارد */
export function jsonError(
  status: number,
  error: string,
  fieldErrors?: Record<string, string[]>,
): NextResponse<ApiFailure> {
  const body: ApiFailure = fieldErrors ? { success: false, error, fieldErrors } : { success: false, error };
  return NextResponse.json<ApiFailure>(body, { status });
}

/** تبدیل خطاهای Zod به ساختار fieldErrors — بر اساس issues خام و بدون مقدار undefined */
function extractFieldErrors(error: ZodError): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    if (issue.path.length === 0) continue;
    const field = issue.path.map(String).join(".");
    (fieldErrors[field] ??= []).push(issue.message);
  }
  return fieldErrors;
}

/**
 * نگاشت متمرکز خطاها به پاسخ HTTP:
 * - ApiError       → کد و پیام خودش
 * - ZodError       → 400 همراه با خطاهای فیلدبه‌فیلد
 * - P2002 (unique) → 409 (تکراری؛ لایه‌های داده پیش‌بینی‌شده‌اش را با پیام دقیق‌تر می‌گیرند)
 * - P2003 (FK)     → 400 (مثلاً categoryId ناموجود در اثر رقابت)
 * - P2025          → 404
 * - سایر خطاها     → 500 با پیام عمومی (خطای واقعی فقط در لاگ سرور)
 */
export function handleApiError(error: unknown): NextResponse<ApiFailure> {
  if (error instanceof ApiError) {
    return jsonError(error.status, error.message, error.fieldErrors);
  }

  if (error instanceof ZodError) {
    return jsonError(400, "داده‌های ارسالی نامعتبر است", extractFieldErrors(error));
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return jsonError(409, "این رکورد با مقداری تکراری قابل ذخیره نیست");
    }
    if (error.code === "P2003") {
      return jsonError(400, "مقدار ارسالی با رکوردهای مرتبط همخوانی ندارد");
    }
    if (error.code === "P2025") {
      return jsonError(404, "رکورد مورد نظر یافت نشد");
    }
  }

  console.error("[API] خطای غیرمنتظره:", error);
  return jsonError(500, "خطای غیرمنتظره سرور");
}

/** خواندن بدنهٔ JSON درخواست با خطای ۴۰۰ واقعی در صورت خرابی JSON */
export async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiError(400, "بدنهٔ درخواست باید JSON معتبر باشد");
  }
}
