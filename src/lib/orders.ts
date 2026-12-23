/**
 * لایهٔ دسترسی به دادهٔ سفارش‌ها — Box Dieline Manager (PART 10)
 *
 * وظایف این لایه:
 * 1. تولید شمارهٔ سفارش یکتا (ORD-1001 به بعد) داخل تراکنش با محاسبهٔ واقعی
 *    بیشینهٔ پسوند عددی (بدون اتکا به مرتب‌سازی رشته‌ای) و مقاومت به رقابت P2002،
 * 2. اعتبارسنجی وجود مشتری/قالب پیش از ثبت با پیام‌های واقعی فارسی،
 * 3. فهرست صفحه‌بندی‌شده با فیلتر وضعیت/مشتری بدون N+1 (include مشترک).
 */
import { Prisma } from "@prisma/client";

import { ApiError } from "@/lib/api";
import { db } from "@/lib/db";
import { ORDER_NUMBER_PREFIX, ORDER_NUMBER_START } from "@/lib/constants";
import type { OrderListResult, OrderOption, OrderWithRelations } from "@/lib/types";
import type { OrderCreateInput, OrderUpdateInput } from "@/lib/validation";

/** include مشترک خواندن سفارش — مشتری و قالب با فیلدهای حداقلی (بدون بار اضافی) */
const ORDER_INCLUDE = {
  customer: { select: { id: true, name: true, company: true } },
  template: { select: { id: true, name: true, code: true } },
} as const satisfies Prisma.OrderInclude;

/** سقف تلاش برای تولید شمارهٔ یکتا در برابر رقابت هم‌زمان */
const ORDER_NUMBER_MAX_ATTEMPTS = 3;

/**
 * محاسبهٔ شمارهٔ سفارش بعدی داخل تراکنش — بیشینهٔ پسوند عددی واقعی جدول با
 * CAST عددی خوانده می‌شود؛ مرتب‌سازی رشته‌ای در گذر مرز ۹۹۹۹→۱۰۰۰۰ می‌شکند.
 * توجه: درایور SQLite در Prisma مقادیر INTEGER خام را به‌صورت BigInt برمی‌گرداند،
 * پس پیش از مقایسه به number نرمال می‌شود.
 */
async function nextOrderNumber(tx: Prisma.TransactionClient): Promise<string> {
  const rows = await tx.$queryRaw<{ maxSuffix: number | bigint | null }[]>(
    Prisma.sql`SELECT MAX(CAST(SUBSTR(orderNumber, ${ORDER_NUMBER_PREFIX.length + 1}) AS INTEGER)) AS maxSuffix FROM "orders"`,
  );
  const rawMax = rows[0]?.maxSuffix ?? null;
  const maxSuffix = typeof rawMax === "bigint" ? Number(rawMax) : rawMax;
  const base =
    maxSuffix !== null && Number.isFinite(maxSuffix) && maxSuffix >= ORDER_NUMBER_START
      ? maxSuffix
      : ORDER_NUMBER_START;
  return `${ORDER_NUMBER_PREFIX}${base + 1}`;
}

/** بررسی واقعی وجود مشتری (الزامی) و قالب (اختیاری) با پیام فیلدبه‌فیلد */
async function assertOrderRelationsExist(customerId: string, templateId: string | null): Promise<void> {
  const customer = await db.customer.findUnique({ where: { id: customerId }, select: { id: true } });
  if (!customer) {
    throw new ApiError(400, "مشتری انتخاب‌شده یافت نشد", { customerId: ["مشتری انتخاب‌شده یافت نشد"] });
  }
  if (templateId !== null) {
    const template = await db.template.findUnique({ where: { id: templateId }, select: { id: true } });
    if (!template) {
      throw new ApiError(400, "قالب انتخاب‌شده یافت نشد", { templateId: ["قالب انتخاب‌شده یافت نشد"] });
    }
  }
}

/** فهرست صفحه‌بندی‌شدهٔ سفارش‌ها با فیلترهای whitelist‌شده */
export async function listOrders(query: {
  status?: string;
  customerId?: string;
  page: number;
  pageSize: number;
}): Promise<OrderListResult> {
  const where: Prisma.OrderWhereInput = {
    ...(query.status !== undefined ? { status: query.status } : {}),
    ...(query.customerId !== undefined ? { customerId: query.customerId } : {}),
  };

  const [items, total] = await Promise.all([
    db.order.findMany({
      where,
      include: ORDER_INCLUDE,
      orderBy: [{ createdAt: "desc" }, { orderNumber: "desc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    db.order.count({ where }),
  ]);

  return {
    items,
    total,
    page: query.page,
    pageSize: query.pageSize,
    pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
  };
}

/** دریافت یک سفارش با مشتری و قالب — ۴۰۴ در صورت ناموجود بودن */
export async function getOrderById(id: string): Promise<OrderWithRelations> {
  const order = await db.order.findUnique({ where: { id }, include: ORDER_INCLUDE });
  if (!order) {
    throw new ApiError(404, "سفارش مورد نظر یافت نشد");
  }
  return order;
}

/** ثبت سفارش جدید — شمارهٔ یکتا داخل تراکنش تولید و در برابر رقابت مقاوم است */
export async function createOrder(input: OrderCreateInput): Promise<OrderWithRelations> {
  const templateId = input.templateId ?? null;
  await assertOrderRelationsExist(input.customerId, templateId);

  for (let attempt = 0; attempt < ORDER_NUMBER_MAX_ATTEMPTS; attempt += 1) {
    try {
      return await db.$transaction(async (tx) => {
        const orderNumber = await nextOrderNumber(tx);
        return tx.order.create({
          data: {
            orderNumber,
            customerId: input.customerId,
            templateId,
            quantity: input.quantity,
            unitPrice: input.unitPrice ?? null,
            totalPrice: input.totalPrice ?? null,
            status: input.status,
            dueDate: input.dueDate ?? null,
            note: input.note ?? null,
          },
          include: ORDER_INCLUDE,
        });
      });
    } catch (error) {
      // رقابت هم‌زمان روی شمارهٔ یکتا: تولید مجدد شماره و تلاش دوباره (سقف محدود)
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        continue;
      }
      throw error;
    }
  }

  throw new ApiError(500, "تولید شمارهٔ یکتای سفارش چند بار ناموفق بود؛ لطفاً دوباره تلاش کنید");
}

/** ویرایش سفارش — شمارهٔ سفارش تغییرناپذیر است؛ ۴۰۴ ناموجود و ۴۰۰ روابط خراب */
export async function updateOrder(id: string, input: OrderUpdateInput): Promise<OrderWithRelations> {
  const existing = await getOrderById(id);

  if (input.customerId !== undefined) {
    const customer = await db.customer.findUnique({ where: { id: input.customerId }, select: { id: true } });
    if (!customer) {
      throw new ApiError(400, "مشتری انتخاب‌شده یافت نشد", { customerId: ["مشتری انتخاب‌شده یافت نشد"] });
    }
  }

  if (input.templateId !== undefined && input.templateId !== null) {
    const template = await db.template.findUnique({ where: { id: input.templateId }, select: { id: true } });
    if (!template) {
      throw new ApiError(400, "قالب انتخاب‌شده یافت نشد", { templateId: ["قالب انتخاب‌شده یافت نشد"] });
    }
  }

  return db.order.update({
    where: { id: existing.id },
    data: {
      ...(input.customerId !== undefined ? { customerId: input.customerId } : {}),
      ...(input.templateId !== undefined ? { templateId: input.templateId } : {}),
      ...(input.quantity !== undefined ? { quantity: input.quantity } : {}),
      ...(input.unitPrice !== undefined ? { unitPrice: input.unitPrice } : {}),
      ...(input.totalPrice !== undefined ? { totalPrice: input.totalPrice } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.dueDate !== undefined ? { dueDate: input.dueDate } : {}),
      ...(input.note !== undefined ? { note: input.note } : {}),
    },
    include: ORDER_INCLUDE,
  });
}

/** حذف سفارش — ۴۰۴ در صورت ناموجود بودن */
export async function deleteOrder(id: string): Promise<OrderWithRelations> {
  const order = await getOrderById(id);
  await db.order.delete({ where: { id: order.id } });
  return order;
}

/**
 * گزینه‌های انتخاب سفارش در فرم فاکتور (PART 14) — حداقل فیلدها با خوانش سبک؛
 * مبلغ کل برای پیش‌پر کردن مبلغ فاکتور و نام قالب برای نمایش گزینه لازم‌اند.
 * همهٔ سفارش‌ها (حتی تحویل‌شده) می‌توانند فاکتور بگیرند — فاکتور سند مالی مستقل است.
 */
export async function listOrderOptions(): Promise<OrderOption[]> {
  const orders = await db.order.findMany({
    select: {
      id: true,
      orderNumber: true,
      customerId: true,
      totalPrice: true,
      status: true,
      template: { select: { name: true } },
    },
    orderBy: [{ createdAt: "desc" }, { orderNumber: "desc" }],
  });
  return orders.map((order) => ({
    id: order.id,
    orderNumber: order.orderNumber,
    customerId: order.customerId,
    totalPrice: order.totalPrice,
    status: order.status,
    templateName: order.template?.name ?? null,
  }));
}
