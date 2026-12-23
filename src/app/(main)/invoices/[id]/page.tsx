import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowRight, FileWarning, Printer, ReceiptText, StickyNote, Users } from "lucide-react"

import { listCustomers } from "@/lib/customers"
import { getInvoiceById } from "@/lib/invoices"
import { listOrderOptions } from "@/lib/orders"
import { DELETED_CUSTOMER_LABEL, ORDER_STATUS_LABELS, type OrderStatusValue } from "@/lib/constants"
import { idParamSchema } from "@/lib/validation"
import { formatMoney } from "@/lib/utils"
import { InvoiceDetailClientActions } from "@/components/invoices/invoice-detail-client-actions"
import { InvoiceStatusActions } from "@/components/invoices/invoice-status-actions"
import { InvoiceStatusBadge } from "@/components/invoices/invoice-status-badge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

/// دادهٔ صفحه به رکورد زندهٔ دیتابیس وابسته است
export const dynamic = "force-dynamic"

interface InvoiceDetailPageProps {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: InvoiceDetailPageProps): Promise<Metadata> {
  const { id } = await params
  const parsed = idParamSchema.safeParse(id)
  if (!parsed.success) {
    return { title: "فاکتور یافت نشد" }
  }
  try {
    const invoice = await getInvoiceById(parsed.data)
    return { title: `فاکتور ${invoice.invoiceNumber}` }
  } catch {
    return { title: "فاکتور یافت نشد" }
  }
}

/** بارگذاری دادهٔ صفحه با کش درخواست — فاکتور + گزینه‌های واقعی فرم ویرایش */
async function loadInvoiceDetail(id: string) {
  const [invoice, customerOptions, orderOptions] = await Promise.all([
    getInvoiceById(id),
    listCustomers(),
    listOrderOptions(),
  ]);
  return { invoice, customerOptions, orderOptions };
}

/** جزئیات یک فاکتور — مشخصات کامل، تغییر وضعیت واقعی، ویرایش/حذف و چاپ (PART 14) */
export default async function InvoiceDetailPage({ params }: InvoiceDetailPageProps) {
  const { id } = await params
  const parsed = idParamSchema.safeParse(id)
  if (!parsed.success) notFound()

  // ۴۰۴ واقعی برای شناسهٔ ناموجود یا نامعتبر (لایهٔ داده ApiError 404 می‌دهد)
  const data = await loadInvoiceDetail(parsed.data).catch(() => null)
  if (!data) notFound()
  const { invoice, customerOptions, orderOptions } = data

  const isPaid = invoice.status === "PAID"

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-bold tracking-tight" dir="ltr">
              {invoice.invoiceNumber}
            </h2>
            <InvoiceStatusBadge status={invoice.status} />
          </div>
          <p className="text-sm text-muted-foreground">
            صادرشده برای{" "}
            {invoice.customer ? (
              <>
                {invoice.customer.name}
                {invoice.customer.company ? ` (${invoice.customer.company})` : ""} در{" "}
              </>
            ) : (
              <>
                {DELETED_CUSTOMER_LABEL} در{" "}
              </>
            )}
            {new Date(invoice.issuedAt).toLocaleDateString("fa-IR")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={`/print/invoice/${invoice.id}`}>
              <Printer className="size-4" aria-hidden="true" />
              چاپ فاکتور
            </Link>
          </Button>
        </div>
      </div>

      {/* گارد مالی واقعی سرور (۴۰۹ برای حذف فاکتور پرداخت‌شده) — صادقانه در UI هم اعلام می‌شود */}
      {isPaid ? (
        <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300">
          <FileWarning className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>
            این فاکتور «پرداخت‌شده» است و حذف آن توسط سیستم مسدود است؛ برای حذف ابتدا وضعیت را
            به «پرداخت‌نشده» یا «لغوشده» تغییر دهید.
          </p>
        </div>
      ) : null}

      <InvoiceStatusActions
        invoiceId={invoice.id}
        invoiceNumber={invoice.invoiceNumber}
        currentStatus={invoice.status}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ReceiptText className="size-4 text-muted-foreground" aria-hidden="true" />
              مشخصات فاکتور
            </CardTitle>
          </CardHeader>
          <CardContent>
            <dl>
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b py-2 last:border-b-0">
                <dt className="text-sm text-muted-foreground">شماره فاکتور</dt>
                <dd dir="ltr" className="font-medium">{invoice.invoiceNumber}</dd>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b py-2 last:border-b-0">
                <dt className="text-sm text-muted-foreground">وضعیت</dt>
                <dd><InvoiceStatusBadge status={invoice.status} /></dd>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b py-2 last:border-b-0">
                <dt className="text-sm text-muted-foreground">مبلغ فاکتور</dt>
                <dd dir="ltr" className="text-base font-bold tabular-nums">{formatMoney(invoice.amount)}</dd>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b py-2 last:border-b-0">
                <dt className="text-sm text-muted-foreground">تاریخ صدور</dt>
                <dd className="mt-0.5 font-medium tabular-nums">{new Date(invoice.issuedAt).toLocaleDateString("fa-IR")}</dd>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b py-2 last:border-b-0">
                <dt className="text-sm text-muted-foreground">زمان ثبت</dt>
                <dd className="mt-0.5 font-medium tabular-nums">{new Date(invoice.createdAt).toLocaleString("fa-IR")}</dd>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b py-2 last:border-b-0">
                <dt className="text-sm text-muted-foreground">آخرین به‌روزرسانی</dt>
                <dd className="mt-0.5 font-medium tabular-nums">{new Date(invoice.updatedAt).toLocaleString("fa-IR")}</dd>
              </div>
            </dl>
            {invoice.note ? (
              <div className="mt-4 rounded-md border bg-muted/40 p-3">
                <p className="flex items-center gap-1.5 text-sm font-medium">
                  <StickyNote className="size-4 text-muted-foreground" aria-hidden="true" />
                  یادداشت
                </p>
                <p className="mt-1.5 whitespace-pre-wrap text-sm leading-7">{invoice.note}</p>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="size-4 text-muted-foreground" aria-hidden="true" />
                مشتری
              </CardTitle>
            </CardHeader>
            <CardContent>
              {invoice.customer ? (
                <dl>
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b py-2 last:border-b-0">
                    <dt className="text-sm text-muted-foreground">نام مشتری</dt>
                    <dd>
                      <Link
                        href={`/customers/${invoice.customer.id}`}
                        className="font-medium underline-offset-4 hover:underline"
                        aria-label={`مشاهدهٔ جزئیات مشتری ${invoice.customer.name}`}
                      >
                        {invoice.customer.name}
                      </Link>
                    </dd>
                  </div>
                  {invoice.customer.company ? (
                    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b py-2 last:border-b-0">
                      <dt className="text-sm text-muted-foreground">شرکت</dt>
                      <dd className="mt-0.5 font-medium">{invoice.customer.company}</dd>
                    </div>
                  ) : null}
                  {invoice.customer.phone ? (
                    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b py-2 last:border-b-0">
                      <dt className="text-sm text-muted-foreground">تلفن</dt>
                      <dd dir="ltr" className="mt-0.5 font-medium">{invoice.customer.phone}</dd>
                    </div>
                  ) : null}
                </dl>
              ) : (
                <div className="space-y-2">
                  <p className="font-medium">{DELETED_CUSTOMER_LABEL}</p>
                  <p className="text-sm leading-7 text-muted-foreground">
                    مشتریِ این فاکتور حذف شده است؛ طبق سیاست حفظ اسناد مالی، خود فاکتور حذف نمی‌شود
                    و فقط پیوندش با مشتری خنثی شده است.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">سفارش متصل</CardTitle>
            </CardHeader>
            <CardContent>
              {invoice.order ? (
                <dl>
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b py-2 last:border-b-0">
                    <dt className="text-sm text-muted-foreground">شماره سفارش</dt>
                    <dd dir="ltr" className="font-medium">{invoice.order.orderNumber}</dd>
                  </div>
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b py-2 last:border-b-0">
                    <dt className="text-sm text-muted-foreground">وضعیت سفارش</dt>
                    <dd>
                      <Badge variant="outline">
                        {ORDER_STATUS_LABELS[invoice.order.status as OrderStatusValue] ?? invoice.order.status}
                      </Badge>
                    </dd>
                  </div>
                  {invoice.order.template ? (
                    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b py-2 last:border-b-0">
                      <dt className="text-sm text-muted-foreground">قالب</dt>
                      <dd>
                        <Link
                          href={`/templates/${invoice.order.template.id}`}
                          className="font-medium underline-offset-4 hover:underline"
                          aria-label={`مشاهدهٔ قالب ${invoice.order.template.name}`}
                        >
                          {invoice.order.template.name}
                        </Link>
                      </dd>
                    </div>
                  ) : null}
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b py-2 last:border-b-0">
                    <dt className="text-sm text-muted-foreground">تعداد سفارش</dt>
                    <dd className="mt-0.5 font-medium tabular-nums">{invoice.order.quantity.toLocaleString("fa-IR")}</dd>
                  </div>
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b py-2 last:border-b-0">
                    <dt className="text-sm text-muted-foreground">مبلغ کل سفارش</dt>
                    <dd className="mt-0.5 font-medium tabular-nums">
                      {invoice.order.totalPrice !== null ? (
                        <span dir="ltr">{formatMoney(invoice.order.totalPrice)}</span>
                      ) : (
                        <span className="text-muted-foreground">ثبت نشده</span>
                      )}
                    </dd>
                  </div>
                </dl>
              ) : (
                <p className="text-sm leading-7 text-muted-foreground">
                  این فاکتور به هیچ سفارشی متصل نیست (فاکتور مستقل) — حذف سفارشِ قبلی، سند فاکتور را باقی می‌گذارد.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* ویرایش و حذف با گزینه‌های واقعی سرور — همان داده‌های فرم منوی ردیف فهرست */}
      <InvoiceDetailClientActions
        invoice={{
          id: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          customerId: invoice.customerId,
          customerName: invoice.customer?.name ?? DELETED_CUSTOMER_LABEL,
          orderId: invoice.orderId,
          orderNumber: invoice.order?.orderNumber ?? null,
          amount: invoice.amount,
          status: invoice.status,
          issuedAt: invoice.issuedAt,
          note: invoice.note,
        }}
        customers={customerOptions}
        orders={orderOptions}
      />

      <Button asChild variant="ghost" size="sm">
        <Link href="/invoices">
          <ArrowRight className="size-4" aria-hidden="true" />
          بازگشت به فهرست فاکتورها
        </Link>
      </Button>
    </div>
  )
}
