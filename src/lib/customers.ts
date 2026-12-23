/**
 * لایهٔ دسترسی به دادهٔ مشتری‌ها — Box Dieline Manager (PART 10)
 *
 * همهٔ عملیات CRUD مشتری از این لایه عبور می‌کنند تا:
 * 1. گارد «حذف مشتری دارای سفارش فعال» در یک نقطه اعمال شود (۴۰۹ با تعداد واقعی)،
 * 2. شمارش سفارش کل/فعال بدون N+1 (include + یک groupBy) محاسبه شود،
 * 3. Route Handler ها نازک بمانند و فقط concerns مربوط به HTTP را مدیریت کنند.
 */
import { Prisma } from "@prisma/client";

import { ApiError } from "@/lib/api";
import { db } from "@/lib/db";
import { ACTIVE_ORDER_STATUSES } from "@/lib/constants";
import type { CustomerWithOrderCounts } from "@/lib/types";
import type { CustomerCreateInput, CustomerUpdateInput } from "@/lib/validation";

/** رکورد مشتری به‌همراه تعداد کل سفارش‌ها (خروجی include) */
type CustomerWithCount = Prisma.CustomerGetPayload<{
  include: { _count: { select: { orders: true } } };
}>;

/** تبدیل رکورد + شمارش‌های واقعی به DTO مشتری */
function toCustomerWithCounts(customer: CustomerWithCount, activeOrderCount: number): CustomerWithOrderCounts {
  return {
    id: customer.id,
    name: customer.name,
    phone: customer.phone,
    company: customer.company,
    note: customer.note,
    createdAt: customer.createdAt,
    updatedAt: customer.updatedAt,
    orderCount: customer._count.orders,
    activeOrderCount,
  };
}

/** تعداد سفارش‌های فعال هر مشتری با یک groupBy — بدون کوئری به‌ازای هر ردیف */
async function activeOrderCountsByCustomer(customerIds: string[]): Promise<Map<string, number>> {
  if (customerIds.length === 0) return new Map();
  const grouped = await db.order.groupBy({
    by: ["customerId"],
    where: { customerId: { in: customerIds }, status: { in: [...ACTIVE_ORDER_STATUSES] } },
    _count: { _all: true },
  });
  return new Map(grouped.map((row) => [row.customerId, row._count._all]));
}

/** فهرست کامل مشتری‌ها با تعداد سفارش کل و فعال — مرتب بر اساس نام */
export async function listCustomers(): Promise<CustomerWithOrderCounts[]> {
  const customers = await db.customer.findMany({
    include: { _count: { select: { orders: true } } },
    orderBy: { name: "asc" },
  });
  const activeCounts = await activeOrderCountsByCustomer(customers.map((customer) => customer.id));
  return customers.map((customer) => toCustomerWithCounts(customer, activeCounts.get(customer.id) ?? 0));
}

/** دریافت یک مشتری با شمارش سفارش‌ها — در صورت عدم وجود خطای ۴۰۴ */
export async function getCustomerById(id: string): Promise<CustomerWithOrderCounts> {
  const customer = await db.customer.findUnique({
    where: { id },
    include: { _count: { select: { orders: true } } },
  });
  if (!customer) {
    throw new ApiError(404, "مشتری مورد نظر یافت نشد");
  }
  const activeCounts = await activeOrderCountsByCustomer([customer.id]);
  return toCustomerWithCounts(customer, activeCounts.get(customer.id) ?? 0);
}

/** ثبت مشتری جدید */
export async function createCustomer(input: CustomerCreateInput): Promise<CustomerWithOrderCounts> {
  const customer = await db.customer.create({
    data: {
      name: input.name,
      phone: input.phone ?? null,
      company: input.company ?? null,
      note: input.note ?? null,
    },
    include: { _count: { select: { orders: true } } },
  });
  return toCustomerWithCounts(customer, 0);
}

/** ویرایش مشتری — ۴۰۴ در صورت ناموجود بودن */
export async function updateCustomer(id: string, input: CustomerUpdateInput): Promise<CustomerWithOrderCounts> {
  try {
    const customer = await db.customer.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.company !== undefined ? { company: input.company } : {}),
        ...(input.note !== undefined ? { note: input.note } : {}),
      },
      include: { _count: { select: { orders: true } } },
    });
    const activeCounts = await activeOrderCountsByCustomer([customer.id]);
    return toCustomerWithCounts(customer, activeCounts.get(customer.id) ?? 0);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      throw new ApiError(404, "مشتری مورد نظر یافت نشد");
    }
    throw error;
  }
}

/**
 * حذف مشتری — گارد واقعی: مشتریِ دارای سفارش فعال (PENDING/CUTTING/READY) حذف
 * نمی‌شود (۴۰۹ همراه با تعداد واقعی) تا کار در جریان کارگاه نابود نشود.
 * مشتریِ فقط دارای سفارش تحویل‌شده/لغوشده قابل حذف است؛ سفارش‌های تاریخی او
 * با Cascade همراهش حذف می‌شوند (این رفتار در گفت‌وگوی حذف صادقانه اعلام می‌شود).
 */
export async function deleteCustomer(id: string): Promise<CustomerWithOrderCounts> {
  const customer = await getCustomerById(id);

  if (customer.activeOrderCount > 0) {
    throw new ApiError(
      409,
      `این مشتری ${customer.activeOrderCount.toLocaleString("fa-IR")} سفارش فعال دارد؛ ابتدا وضعیت سفارش‌ها را به «تحویل‌شده» یا «لغوشده» تغییر دهید`,
    );
  }

  await db.customer.delete({ where: { id } });
  return customer;
}
