import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { AlertCircle, ArrowRight } from "lucide-react"

import { getCustomerById } from "@/lib/customers"
import { listOrders } from "@/lib/orders"
import { CUID_ID_PATTERN } from "@/lib/validation"
import { OrderStatusBadge } from "@/components/orders/order-status-badge"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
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

interface CustomerDetailPageProps {
  params: Promise<{ id: string }>
}

/** بارگذاری مشتری؛ شناسهٔ نامعتبر یا ناموجود همان‌جا notFound می‌شود تا HTTP واقعاً ۴۰۴ باشد */
async function loadCustomer(id: string) {
  if (!CUID_ID_PATTERN.test(id.trim())) {
    notFound()
  }
  try {
    return await getCustomerById(id.trim())
  } catch {
    notFound()
  }
}

export async function generateMetadata({ params }: CustomerDetailPageProps): Promise<Metadata> {
  const { id } = await params
  const customer = await loadCustomer(id)
  return { title: customer.name }
}

/**
 * جزئیات مشتری + سفارش‌های واقعی او (PART 10).
 * شناسهٔ نامعتبر/ناموجود با notFound و وضعیت HTTP واقعی ۴۰۴ پاس داده می‌شود.
 */
export default async function CustomerDetailPage({ params }: CustomerDetailPageProps) {
  const { id } = await params
  const customer = await loadCustomer(id)

  // سفارش‌های همین مشتری — خوانش واقعی از دیتابیس (همهٔ سابقه، جدید به قدیم)
  let orders: Awaited<ReturnType<typeof listOrders>>["items"] = []
  let ordersError: string | null = null
  try {
    const result = await listOrders({ customerId: customer.id, page: 1, pageSize: 100 })
    orders = result.items
  } catch (error) {
    ordersError = error instanceof Error ? error.message : "خطای ناشناخته در بارگذاری سفارش‌ها"
  }

  return (
    <div className="space-y-6">
      <Button variant="ghost" size="sm" asChild className="-ms-2">
        <Link href="/customers">
          <ArrowRight className="size-4" aria-hidden="true" />
          بازگشت به مشتریان
        </Link>
      </Button>

      <div className="space-y-1">
        <h2 className="text-xl font-bold tracking-tight">{customer.name}</h2>
        {customer.company ? <p className="text-sm text-muted-foreground">{customer.company}</p> : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">سفارش فعال</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{customer.activeOrderCount.toLocaleString("fa-IR")}</p>
        </div>
        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">کل سفارش‌ها</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{customer.orderCount.toLocaleString("fa-IR")}</p>
        </div>
        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">تلفن</p>
          <p className="mt-1 text-sm font-medium">{customer.phone ?? "ثبت نشده"}</p>
        </div>
      </div>

      {customer.note ? (
        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">یادداشت</p>
          <p className="mt-1 whitespace-pre-line text-sm leading-7">{customer.note}</p>
        </div>
      ) : null}

      <Separator />

      <section aria-label={`سفارش‌های مشتری ${customer.name}`} className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold">سفارش‌ها</h3>
          <Button variant="outline" size="sm" asChild>
            <Link href="/orders">مدیریت سفارش‌ها</Link>
          </Button>
        </div>

        {ordersError ? (
          <Alert variant="destructive">
            <AlertCircle className="size-4" aria-hidden="true" />
            <AlertTitle>خطا در بارگذاری سفارش‌ها</AlertTitle>
            <AlertDescription>{ordersError}</AlertDescription>
          </Alert>
        ) : orders.length === 0 ? (
          <p className="rounded-lg border border-dashed px-6 py-10 text-center text-sm text-muted-foreground">
            این مشتری هنوز سفارشی ندارد.
          </p>
        ) : (
          <div className="overflow-hidden rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>شماره</TableHead>
                  <TableHead>قالب</TableHead>
                  <TableHead>تعداد</TableHead>
                  <TableHead className="hidden lg:table-cell">قیمت واحد</TableHead>
                  <TableHead className="hidden sm:table-cell">مبلغ کل</TableHead>
                  <TableHead>وضعیت</TableHead>
                  <TableHead className="hidden md:table-cell">تحویل</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell className="font-medium" dir="ltr">
                      {order.orderNumber}
                    </TableCell>
                    <TableCell>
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
                      {order.unitPrice !== null ? order.unitPrice.toLocaleString("fa-IR") : "—"}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell tabular-nums text-muted-foreground">
                      {order.totalPrice !== null ? order.totalPrice.toLocaleString("fa-IR") : "—"}
                    </TableCell>
                    <TableCell>
                      <OrderStatusBadge status={order.status} />
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-muted-foreground">
                      {order.dueDate ? new Date(order.dueDate).toLocaleDateString("fa-IR") : "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </div>
  )
}
