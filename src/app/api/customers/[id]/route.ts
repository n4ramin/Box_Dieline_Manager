/**
 * API یک مشتری مشخص — Box Dieline Manager (PART 10)
 *
 * GET    /api/customers/[id] → دریافت مشتری با تعداد واقعی سفارش کل/فعال
 * PATCH  /api/customers/[id] → ویرایش جزئی فیلدها
 * DELETE /api/customers/[id] → حذف؛ مشتریِ دارای سفارش فعال با 409 (به‌همراه تعداد) رد می‌شود
 *
 * شناسهٔ نامعتبر → 400 و شناسهٔ معتبر ولی ناموجود → 404
 */
import type { NextRequest } from "next/server";

import { handleApiError, jsonSuccess, readJsonBody } from "@/lib/api";
import { deleteCustomer, getCustomerById, updateCustomer } from "@/lib/customers";
import { customerUpdateSchema, idParamSchema } from "@/lib/validation";

interface CustomerRouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, context: CustomerRouteContext) {
  try {
    const { id } = await context.params;
    const customerId = idParamSchema.parse(id);
    const customer = await getCustomerById(customerId);
    return jsonSuccess(customer);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest, context: CustomerRouteContext) {
  try {
    const { id } = await context.params;
    const customerId = idParamSchema.parse(id);

    const body = await readJsonBody(request);
    const input = customerUpdateSchema.parse(body);

    const customer = await updateCustomer(customerId, input);
    return jsonSuccess(customer);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: NextRequest, context: CustomerRouteContext) {
  try {
    const { id } = await context.params;
    const customerId = idParamSchema.parse(id);
    const customer = await deleteCustomer(customerId);
    return jsonSuccess(customer);
  } catch (error) {
    return handleApiError(error);
  }
}
