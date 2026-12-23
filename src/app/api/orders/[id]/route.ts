/**
 * API یک سفارش مشخص — Box Dieline Manager (PART 10)
 *
 * GET    /api/orders/[id] → دریافت سفارش با مشتری و قالب متصل
 * PATCH  /api/orders/[id] → ویرایش جزئی (وضعیت، تعداد، مبلغ، مشتری، قالب، …)؛ شمارهٔ سفارش تغییرناپذیر است
 * DELETE /api/orders/[id] → حذف واقعی سفارش
 *
 * شناسهٔ نامعتبر → 400 و شناسهٔ معتبر ولی ناموجود → 404
 */
import type { NextRequest } from "next/server";

import { handleApiError, jsonSuccess, readJsonBody } from "@/lib/api";
import { deleteOrder, getOrderById, updateOrder } from "@/lib/orders";
import { idParamSchema, orderUpdateSchema } from "@/lib/validation";

interface OrderRouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, context: OrderRouteContext) {
  try {
    const { id } = await context.params;
    const orderId = idParamSchema.parse(id);
    const order = await getOrderById(orderId);
    return jsonSuccess(order);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest, context: OrderRouteContext) {
  try {
    const { id } = await context.params;
    const orderId = idParamSchema.parse(id);

    const body = await readJsonBody(request);
    const input = orderUpdateSchema.parse(body);

    const order = await updateOrder(orderId, input);
    return jsonSuccess(order);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: NextRequest, context: OrderRouteContext) {
  try {
    const { id } = await context.params;
    const orderId = idParamSchema.parse(id);
    const order = await deleteOrder(orderId);
    return jsonSuccess(order);
  } catch (error) {
    return handleApiError(error);
  }
}
