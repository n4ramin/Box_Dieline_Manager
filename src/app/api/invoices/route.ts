/**
 * API فاکتورها — Box Dieline Manager (PART 14)
 *
 * GET  /api/invoices  → فهرست صفحه‌بندی‌شده با فیلتر وضعیت/جست‌وجو/مرتب‌سازی
 * POST /api/invoices  → صدور فاکتور جدید؛ شمارهٔ یکتا (INV-1001…) توسط سرور تولید می‌شود
 *                       و وضعیت همیشه «پرداخت‌نشده» است
 */
import type { NextRequest } from "next/server";

import { handleApiError, jsonSuccess, readJsonBody } from "@/lib/api";
import { createInvoice, listInvoices } from "@/lib/invoices";
import { invoiceCreateSchema, invoiceListQuerySchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  try {
    const searchParams = new URL(request.url).searchParams;

    // پارامترهای خالی نادیده گرفته می‌شوند تا مقادیر پیش‌فرض اعمال شود
    const rawQuery: Record<string, string> = {};
    for (const [key, value] of searchParams.entries()) {
      if (value !== "") rawQuery[key] = value;
    }

    const query = invoiceListQuerySchema.parse(rawQuery);
    const result = await listInvoices(query);
    return jsonSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await readJsonBody(request);
    const input = invoiceCreateSchema.parse(body);
    const invoice = await createInvoice(input);
    return jsonSuccess(invoice, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
