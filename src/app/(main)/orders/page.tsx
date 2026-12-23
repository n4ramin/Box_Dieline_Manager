import type { Metadata } from "next"
import Link from "next/link"
import { AlertCircle, ClipboardList } from "lucide-react"

import { listCustomers } from "@/lib/customers"
import { listOrders } from "@/lib/orders"
import { listTemplateOptions } from "@/lib/templates"
import { ORDER_STATUS_LABELS } from "@/lib/constants"
import { orderListQuerySchema } from "@/lib/validation"
import { formatMoney } from "@/lib/utils"
import { EmptyState } from "@/components/empty-state"
import { OrderCreateButton } from "@/components/orders/order-create-button"
import { OrderRowActions } from "@/components/orders/order-row-actions"
import { OrderStatusBadge } from "@/components/orders/order-status-badge"
import { OrderStatusFilter } from "@/components/orders/order-status-filter"
import { TemplatesPagination } from "@/components/templates/templates-pagination"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

/// صفحه به داده زنده دیتابیس وابسته است؛ باید در هر درخواست، سمت سرور رندر شود
export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "سفارش‌ها",
}

interface OrdersPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/**
 * مدیریت سفارش‌ها — فهرست واقعی دیتابیس با فیلتر وضعیت و صفحه‌بندی (PART 10).
 * شمارهٔ سفارش‌ها توسط سرور تولید می‌شود و هر سفارش به مشتری و (در صورت انتخاب)
 * قالب متصل است.
 */
export default async function OrdersPage({ searchParams }: OrdersPageProps) {
  const params = await searchParams;

  // پارامترهای خالی نادیده گرفته می‌شوند؛ فیلتر وضعیت با همان Zod سرور اعتبارسنجی می‌شود
  const rawQuery: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string" && value !== "") rawQuery[key] = value;
  }
  const query = orderListQuerySchema.safeParse(rawQuery);
  const parsed = query.success ? query.data : orderListQuerySchema.parse({});

  let result: Awaited<ReturnType<typeof listOrders>> | null = null;
  let customerOptions: Awaited<ReturnType<typeof listCustomers>> = [];
  let templateOptions: Awaited<ReturnType<typeof listTemplateOptions>> = [];
  let loadError: string | null = null;

  try {
    [result, customerOptions, templateOptions] = await Promise.all([
      listOrders(parsed),
      listCustomers(),
      listTemplateOptions(),
    ]);
  } catch (error) {
    loadError = error instanceof Error ? error.message : "خطای ناشناخته در بارگذاری سفارش‌ها";
  }

  if (loadError || !result) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="size-4" aria-hidden="true" />
        <AlertTitle>خطا در بارگذاری سفارش‌ها</AlertTitle>
        <AlertDescription>{loadError ?? "خطای ناشناخته"} — لطفاً صفحه را دوباره بارگذاری کنید.</AlertDescription>
      </Alert>
    );
  }

  // برای نوار فیلتر و نشان وضعیت: وضعیت جاری فقط وقتی نمایش داده می‌شود که واقعاً فیلتر شده باشد
  const activeStatusLabel = parsed.status !== undefined ? ORDER_STATUS_LABELS[parsed.status] : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-xl font-bold tracking-tight">سفارش‌ها</h2>
          <p className="text-sm text-muted-foreground">ثبت و پیگیری سفارش‌های جعبهٔ مشتریان</p>
        </div>
        <OrderCreateButton customers={customerOptions} templates={templateOptions} />
      </div>

      {result.total === 0 && !activeStatusLabel ? (
        <EmptyState
          icon={ClipboardList}
          title="هنوز سفارشی ثبت نشده است"
          description="با دکمهٔ «سفارش جدید» اولین سفارش را ثبت کنید؛ شمارهٔ سفارش به‌صورت خودکار تولید می‌شود."
        />
      ) : (
        <>
          <section aria-label="توضیح بخش" className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm leading-7 text-muted-foreground">
              {result.total.toLocaleString("fa-IR")} سفارش
              {activeStatusLabel ? ` با وضعیت «${activeStatusLabel}»` : ""}
              {customerOptions.length === 0
                ? " — برای ثبت سفارش ابتدا از صفحهٔ مشتریان یک مشتری ثبت کنید"
                : " — شمارهٔ سفارش توسط سیستم تولید می‌شود"}
              .
            </p>
            <OrderStatusFilter />
          </section>

          <div className="overflow-hidden rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>شماره</TableHead>
                  <TableHead>مشتری</TableHead>
                  <TableHead className="hidden sm:table-cell">قالب</TableHead>
                  <TableHead>تعداد</TableHead>
                  <TableHead className="hidden lg:table-cell">قیمت واحد</TableHead>
                  <TableHead className="hidden lg:table-cell">مبلغ کل</TableHead>
                  <TableHead>وضعیت</TableHead>
                  <TableHead className="hidden md:table-cell">تحویل</TableHead>
                  <TableHead>
                    <span className="sr-only">عملیات</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.items.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell className="font-medium" dir="ltr">
                      {order.orderNumber}
                    </TableCell>
                    <TableCell>
                      <Link
                        href={`/customers/${order.customer.id}`}
                        className="underline-offset-4 hover:underline"
                        aria-label={`مشاهدهٔ جزئیات مشتری ${order.customer.name}`}
                      >
                        {order.customer.name}
                      </Link>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      {order.template ? (
                        <Link
                          href={`/templates/${order.template.id}`}
                          className="text-primary underline-offset-4 hover:underline"
                          aria-label={`مشاهدهٔ قالب ${order.template.name}`}
                        >
                          {order.template.name}
                        </Link>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="tabular-nums">{order.quantity.toLocaleString("fa-IR")}</TableCell>
                    <TableCell className="hidden lg:table-cell tabular-nums text-muted-foreground">
                      {order.unitPrice !== null ? formatMoney(order.unitPrice) : "—"}
                    </TableCell>
                    <TableCell className="hidden lg:table-cell tabular-nums text-muted-foreground">
                      {order.totalPrice !== null ? formatMoney(order.totalPrice) : "—"}
                    </TableCell>
                    <TableCell>
                      <OrderStatusBadge status={order.status} />
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-muted-foreground">
                      {order.dueDate ? new Date(order.dueDate).toLocaleDateString("fa-IR") : "—"}
                    </TableCell>
                    <TableCell>
                      <OrderRowActions
                        order={{
                          id: order.id,
                          orderNumber: order.orderNumber,
                          customerId: order.customerId,
                          templateId: order.templateId,
                          quantity: order.quantity,
                          unitPrice: order.unitPrice,
                          totalPrice: order.totalPrice,
                          status: order.status,
                          dueDate: order.dueDate,
                          note: order.note,
                        }}
                        customers={customerOptions}
                        templates={templateOptions}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <TemplatesPagination page={result.page} pageCount={result.pageCount} listLabel="فهرست سفارش‌ها" />
        </>
      )}
    </div>
  )
}
