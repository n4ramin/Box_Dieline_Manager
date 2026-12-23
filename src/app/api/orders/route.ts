/**
 * API سفارش‌ها — Box Dieline Manager (PART 10)
 *
 * GET  /api/orders  → فهرست صفحه‌بندی‌شده با فیلتر وضعیت (?status=)
 * POST /api/orders  → ثبت سفارش جدید؛ شمارهٔ یکتا (ORD-1001…) توسط سرور تولید می‌شود
 */
import type { NextRequest } from "next/server";

import { handleApiError, jsonSuccess, readJsonBody } from "@/lib/api";
import { createOrder, listOrders } from "@/lib/orders";
import { orderCreateSchema, orderListQuerySchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  try {
    const searchParams = new URL(request.url).searchParams;

    // پارامترهای خالی نادیده گرفته می‌شوند تا مقادیر پیش‌فرض اعمال شود
    const rawQuery: Record<string, string> = {};
    for (const [key, value] of searchParams.entries()) {
      if (value !== "") rawQuery[key] = value;
    }

    const query = orderListQuerySchema.parse(rawQuery);
    const result = await listOrders(query);
    return jsonSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await readJsonBody(request);
    const input = orderCreateSchema.parse(body);
    const order = await createOrder(input);
    return jsonSuccess(order, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
