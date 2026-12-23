/**
 * API مشتری‌ها — Box Dieline Manager (PART 10)
 *
 * GET  /api/customers  → فهرست کامل با تعداد واقعی سفارش کل/فعال
 * POST /api/customers  → ثبت مشتری جدید (ذخیرهٔ واقعی در SQLite)
 */
import type { NextRequest } from "next/server";

import { handleApiError, jsonSuccess, readJsonBody } from "@/lib/api";
import { createCustomer, listCustomers } from "@/lib/customers";
import { customerCreateSchema } from "@/lib/validation";

export async function GET() {
  try {
    const customers = await listCustomers();
    return jsonSuccess(customers);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await readJsonBody(request);
    const input = customerCreateSchema.parse(body);
    const customer = await createCustomer(input);
    return jsonSuccess(customer, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
