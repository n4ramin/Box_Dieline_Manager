/**
 * لایهٔ دسترسی به دادهٔ فاکتورها — Box Dieline Manager (PART 14)
 *
 * وظایف این لایه:
 * 1. تولید شمارهٔ فاکتور یکتا (INV-1001 به بعد) داخل تراکنش با محاسبهٔ واقعی
 *    بیشینهٔ پسوند عددی — دقیقاً همان روش اتمی nextOrderNumber در lib/orders.ts،
 * 2. اعتبارسنجی وجود مشتری/سفارش و هم‌خوانی سفارش با مشتری پیش از ثبت
 *    (مشتری در لحظهٔ صدور الزامی است — PART 14-B)،
 * 3. گارد مالی «حذف فاکتور پرداخت‌شده ممنوع» با ۴۰۹ صریح،
 * 4. فهرست صفحه‌بندی‌شده با فیلتر وضعیت/جست‌وجو/مرتب‌سازی بدون N+1.
 *
 * رابطهٔ Invoice↔Customer با onDelete: SetNull است (PART 14-B): حذف مشتری،
 * فاکتورهای صادرشدهٔ او را حذف نمی‌کند و فقط پیوند (customerId) خنثی می‌شود؛
 * فاکتورِ بی‌مشتری با برچسب «مشتری حذف‌شده» در UI نمایش داده می‌شود.
 */
import { Prisma } from "@prisma/client";

import { ApiError } from "@/lib/api";
import { db } from "@/lib/db";
import { INVOICE_NUMBER_PREFIX, INVOICE_NUMBER_START } from "@/lib/constants";
import type { InvoiceListResult, InvoiceWithRelations } from "@/lib/types";
import type { InvoiceCreateInput, InvoiceSortField, InvoiceUpdateInput } from "@/lib/validation";

/**
 * include مشترک خواندن فاکتور — مشتری (با تلفن برای سند چاپ) و سفارش متصل با
 * فیلدهای حداقلی؛ شکل این include با InvoiceWithRelations در lib/types.ts همگن است.
 */
const INVOICE_INCLUDE = {
  customer: { select: { id: true, name: true, company: true, phone: true } },
  order: {
    select: {
      id: true,
      orderNumber: true,
      quantity: true,
      totalPrice: true,
      status: true,
      template: { select: { id: true, name: true } },
    },
  },
} as const satisfies Prisma.InvoiceInclude;

/** سقف تلاش برای تولید شمارهٔ یکتا در برابر رقابت هم‌زمان */
const INVOICE_NUMBER_MAX_ATTEMPTS = 3;

/**
 * محاسبهٔ شمارهٔ فاکتور بعدی داخل تراکنش — بیشینهٔ پسوند عددی واقعی جدول با
 * CAST عددی خوانده می‌شود (مرتب‌سازی رشته‌ای در گذر مرز ۹۹۹۹→۱۰۰۰۰ می‌شکند).
 * درایور SQLite در Prisma مقادیر INTEGER خام را BigInt برمی‌گرداند؛ نرمال می‌شود.
 */
async function nextInvoiceNumber(tx: Prisma.TransactionClient): Promise<string> {
  const rows = await tx.$queryRaw<{ maxSuffix: number | bigint | null }[]>(
    Prisma.sql`SELECT MAX(CAST(SUBSTR(invoiceNumber, ${INVOICE_NUMBER_PREFIX.length + 1}) AS INTEGER)) AS maxSuffix FROM "invoices"`,
  );
  const rawMax = rows[0]?.maxSuffix ?? null;
  const maxSuffix = typeof rawMax === "bigint" ? Number(rawMax) : rawMax;
  const base =
    maxSuffix !== null && Number.isFinite(maxSuffix) && maxSuffix >= INVOICE_NUMBER_START
      ? maxSuffix
      : INVOICE_NUMBER_START;
  return `${INVOICE_NUMBER_PREFIX}${base + 1}`;
}

/** بررسی واقعی وجود مشتری (الزامی در لحظهٔ صدور) و سفارش (اختیاری) با پیام فیلدبه‌فیلد */
async function assertInvoiceRelationsExist(customerId: string, orderId: string | null): Promise<void> {
  const customer = await db.customer.findUnique({ where: { id: customerId }, select: { id: true } });
  if (!customer) {
    throw new ApiError(400, "مشتری انتخاب‌شده یافت نشد", { customerId: ["مشتری انتخاب‌شده یافت نشد"] });
  }
  if (orderId !== null) {
    const order = await db.order.findUnique({ where: { id: orderId }, select: { id: true, customerId: true } });
    if (!order) {
      throw new ApiError(400, "سفارش انتخاب‌شده یافت نشد", { orderId: ["سفارش انتخاب‌شده یافت نشد"] });
    }
    if (order.customerId !== customerId) {
      throw new ApiError(400, "سفارش انتخاب‌شده متعلق به این مشتری نیست", {
        orderId: ["سفارش انتخاب‌شده متعلق به این مشتری نیست"],
      });
    }
  }
}

/** ساخت orderBy نوع‌امن از فیلد و جهت whitelist‌شده — با tiebreaker شناسه برای صفحه‌بندی پایدار */
function buildOrderBy(sortBy: InvoiceSortField, sortDir: "asc" | "desc"): Prisma.InvoiceOrderByWithRelationInput[] {
  switch (sortBy) {
    case "issuedAt":
      return [{ issuedAt: sortDir }, { id: "asc" }];
    case "amount":
      return [{ amount: sortDir }, { id: "asc" }];
    case "createdAt":
      return [{ createdAt: sortDir }, { id: "asc" }];
  }
}

/**
 * فهرست صفحه‌بندی‌شدهٔ فاکتورها با فیلتر وضعیت، جست‌وجو (شماره/نام مشتری/یادداشت) و مرتب‌سازی.
 * فاکتورهای بی‌مشتری (مشتری حذف‌شده) فقط با شماره/یادداشت جست‌وجو می‌شوند — نامی برای جست‌وجو ندارند.
 */
export async function listInvoices(query: {
  status?: string;
  q?: string;
  sortBy: InvoiceSortField;
  sortDir: "asc" | "desc";
  page: number;
  pageSize: number;
}): Promise<InvoiceListResult> {
  const where: Prisma.InvoiceWhereInput = {
    ...(query.status !== undefined ? { status: query.status } : {}),
    ...(query.q !== undefined
      ? {
          OR: [
            { invoiceNumber: { contains: query.q } },
            { customer: { name: { contains: query.q } } },
            { note: { contains: query.q } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    db.invoice.findMany({
      where,
      include: INVOICE_INCLUDE,
      orderBy: buildOrderBy(query.sortBy, query.sortDir),
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    db.invoice.count({ where }),
  ]);

  return {
    items,
    total,
    page: query.page,
    pageSize: query.pageSize,
    pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
  };
}

/** دریافت یک فاکتور با مشتری و سفارش متصل — ۴۰۴ در صورت ناموجود بودن */
export async function getInvoiceById(id: string): Promise<InvoiceWithRelations> {
  const invoice = await db.invoice.findUnique({ where: { id }, include: INVOICE_INCLUDE });
  if (!invoice) {
    throw new ApiError(404, "فاکتور مورد نظر یافت نشد");
  }
  return invoice;
}

/** خوانش سبک فاکتور برای صفحهٔ چاپ — ناموجود = null (صفحه ۴۰۴ واقعی می‌دهد) */
export async function getPrintableInvoice(id: string): Promise<InvoiceWithRelations | null> {
  const invoice = await db.invoice.findUnique({ where: { id }, include: INVOICE_INCLUDE });
  return invoice;
}

/** صدور فاکتور جدید — شمارهٔ یکتا داخل تراکنش تولید و در برابر رقابت مقاوم است */
export async function createInvoice(input: InvoiceCreateInput): Promise<InvoiceWithRelations> {
  const orderId = input.orderId ?? null;
  await assertInvoiceRelationsExist(input.customerId, orderId);

  for (let attempt = 0; attempt < INVOICE_NUMBER_MAX_ATTEMPTS; attempt += 1) {
    try {
      return await db.$transaction(async (tx) => {
        const invoiceNumber = await nextInvoiceNumber(tx);
        return tx.invoice.create({
          data: {
            invoiceNumber,
            customerId: input.customerId,
            orderId,
            amount: input.amount,
            // وضعیت هرگز ورودی کاربر نیست — فاکتور همیشه پرداخت‌نشده صادر می‌شود
            status: "UNPAID",
            // تاریخ خالی/null یعنی «زمان صدور واقعی (اکنون)» — default اسکیما اعمال می‌شود
            ...(input.issuedAt !== undefined && input.issuedAt !== null ? { issuedAt: input.issuedAt } : {}),
            note: input.note ?? null,
          },
          include: INVOICE_INCLUDE,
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

  throw new ApiError(500, "تولید شمارهٔ یکتای فاکتور چند بار ناموفق بود؛ لطفاً دوباره تلاش کنید");
}

/** ویرایش فاکتور — مبلغ/وضعیت/تاریخ صدور/یادداشت؛ شماره و مشتری/سفارش متصل تغییرناپذیرند */
export async function updateInvoice(id: string, input: InvoiceUpdateInput): Promise<InvoiceWithRelations> {
  const existing = await getInvoiceById(id);

  return db.invoice.update({
    where: { id: existing.id },
    data: {
      ...(input.amount !== undefined ? { amount: input.amount } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      // issuedAt در دیتابیس nullable نیست؛ null ارسالی (فیلد خالی فرم) یعنی «بدون تغییر»
      ...(input.issuedAt !== undefined && input.issuedAt !== null ? { issuedAt: input.issuedAt } : {}),
      ...(input.note !== undefined ? { note: input.note } : {}),
    },
    include: INVOICE_INCLUDE,
  });
}

/**
 * حذف فاکتور — گارد مالی واقعی: فاکتور پرداخت‌شده (PAID) سند مالی نهایی‌شده است و
 * با ۴۰۹ مسدود می‌شود؛ برای حذف، ابتدا باید وضعیت به «پرداخت‌نشده» یا «لغوشده»
 * تغییر کند (تصمیم اعلام‌شده: هم‌راستا با الگوی گارد حذف مشتری دارای سفارش فعال).
 */
export async function deleteInvoice(id: string): Promise<InvoiceWithRelations> {
  const invoice = await getInvoiceById(id);

  if (invoice.status === "PAID") {
    throw new ApiError(
      409,
      "فاکتور پرداخت‌شده قابل حذف نیست؛ ابتدا وضعیت آن را به «پرداخت‌نشده» یا «لغوشده» تغییر دهید",
    );
  }

  await db.invoice.delete({ where: { id: invoice.id } });
  return invoice;
}
