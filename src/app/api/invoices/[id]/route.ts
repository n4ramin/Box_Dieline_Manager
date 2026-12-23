/**
 * API یک فاکتور مشخص — Box Dieline Manager (PART 14)
 *
 * GET    /api/invoices/[id] → دریافت فاکتور با مشتری و سفارش متصل
 * PATCH  /api/invoices/[id] → ویرایش جزئی (وضعیت، مبلغ، تاریخ صدور، یادداشت)؛
 *                             شماره فاکتور و مشتری/سفارش متصل تغییرناپذیرند
 * DELETE /api/invoices/[id] → حذف واقعی؛ فاکتور پرداخت‌شده با ۴۰۹ مسدود است
 *
 * شناسهٔ نامعتبر → 400 و شناسهٔ معتبر ولی ناموجود → 404
 */
import type { NextRequest } from "next/server";

import { handleApiError, jsonSuccess, readJsonBody } from "@/lib/api";
import { deleteInvoice, getInvoiceById, updateInvoice } from "@/lib/invoices";
import { idParamSchema, invoiceUpdateSchema } from "@/lib/validation";

interface InvoiceRouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, context: InvoiceRouteContext) {
  try {
    const { id } = await context.params;
    const invoiceId = idParamSchema.parse(id);
    const invoice = await getInvoiceById(invoiceId);
    return jsonSuccess(invoice);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest, context: InvoiceRouteContext) {
  try {
    const { id } = await context.params;
    const invoiceId = idParamSchema.parse(id);

    const body = await readJsonBody(request);
    const input = invoiceUpdateSchema.parse(body);

    const invoice = await updateInvoice(invoiceId, input);
    return jsonSuccess(invoice);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: NextRequest, context: InvoiceRouteContext) {
  try {
    const { id } = await context.params;
    const invoiceId = idParamSchema.parse(id);
    const invoice = await deleteInvoice(invoiceId);
    return jsonSuccess(invoice);
  } catch (error) {
    return handleApiError(error);
  }
}
