import type { Metadata } from "next"
import { AlertCircle, ReceiptText } from "lucide-react"

import { listCustomers } from "@/lib/customers"
import { listInvoices } from "@/lib/invoices"
import { listOrderOptions } from "@/lib/orders"
import { DELETED_CUSTOMER_LABEL, INVOICE_STATUS_LABELS, type InvoiceStatusValue } from "@/lib/constants"
import { invoiceListQuerySchema } from "@/lib/validation"
import { formatMoney } from "@/lib/utils"
import { EmptyState } from "@/components/empty-state"
import { InvoiceCreateButton } from "@/components/invoices/invoice-create-button"
import { InvoiceListControls } from "@/components/invoices/invoice-list-controls"
import { InvoiceRowActions } from "@/components/invoices/invoice-row-actions"
import { InvoiceStatusBadge } from "@/components/invoices/invoice-status-badge"
import { InvoiceStatusFilter } from "@/components/invoices/invoice-status-filter"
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
  title: "فاکتورها",
}

interface InvoicesPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/**
 * مدیریت فاکتورها — فهرست واقعی دیتابیس با فیلتر وضعیت/جست‌وجو/مرتب‌سازی و
 * صفحه‌بندی (PART 14). شمارهٔ فاکتورها توسط سرور تولید می‌شود و هر فاکتور به
 * مشتری و (در صورت انتخاب) سفارش متصل است.
 */
export default async function InvoicesPage({ searchParams }: InvoicesPageProps) {
  const params = await searchParams;

  // پارامترهای خالی نادیده گرفته می‌شوند؛ کوئری با همان Zod سرور اعتبارسنجی می‌شود
  const rawQuery: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string" && value !== "") rawQuery[key] = value;
  }
  const query = invoiceListQuerySchema.safeParse(rawQuery);
  const parsed = query.success ? query.data : invoiceListQuerySchema.parse({});

  let result: Awaited<ReturnType<typeof listInvoices>> | null = null;
  let customerOptions: Awaited<ReturnType<typeof listCustomers>> = [];
  let orderOptions: Awaited<ReturnType<typeof listOrderOptions>> = [];
  let loadError: string | null = null;

  try {
    [result, customerOptions, orderOptions] = await Promise.all([
      listInvoices(parsed),
      listCustomers(),
      listOrderOptions(),
    ]);
  } catch (error) {
    loadError = error instanceof Error ? error.message : "خطای ناشناخته در بارگذاری فاکتورها";
  }

  if (loadError || !result) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="size-4" aria-hidden="true" />
        <AlertTitle>خطا در بارگذاری فاکتورها</AlertTitle>
        <AlertDescription>{loadError ?? "خطای ناشناخته"} — لطفاً صفحه را دوباره بارگذاری کنید.</AlertDescription>
      </Alert>
    );
  }

  // برای توضیح بالای فهرست: وضعیت جاری فقط وقتی نمایش داده می‌شود که واقعاً فیلتر شده باشد
  const activeStatusLabel =
    parsed.status !== undefined ? INVOICE_STATUS_LABELS[parsed.status as InvoiceStatusValue] : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-xl font-bold tracking-tight">فاکتورها</h2>
          <p className="text-sm text-muted-foreground">صدور و پیگیری فاکتورهای مالی مشتریان</p>
        </div>
        <InvoiceCreateButton customers={customerOptions} orders={orderOptions} />
      </div>

      {result.total === 0 && !activeStatusLabel ? (
        <EmptyState
          icon={ReceiptText}
          title="هنوز فاکتوری صادر نشده است"
          description="با دکمهٔ «فاکتور جدید» اولین فاکتور را صادر کنید؛ شمارهٔ فاکتور به‌صورت خودکار تولید می‌شود."
        />
      ) : (
        <>
          <section aria-label="توضیح بخش" className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm leading-7 text-muted-foreground">
              {result.total.toLocaleString("fa-IR")} فاکتور
              {activeStatusLabel ? ` با وضعیت «${activeStatusLabel}»` : ""}
              {customerOptions.length === 0
                ? " — برای صدور فاکتور ابتدا از صفحهٔ مشتریان یک مشتری ثبت کنید"
                : " — شمارهٔ فاکتور توسط سیستم تولید می‌شود"}
              .
            </p>
            <InvoiceStatusFilter />
          </section>

          <InvoiceListControls />

          <div className="overflow-hidden rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>شماره</TableHead>
                  <TableHead>مشتری</TableHead>
                  <TableHead className="hidden sm:table-cell">سفارش</TableHead>
                  <TableHead>مبلغ</TableHead>
                  <TableHead>وضعیت</TableHead>
                  <TableHead className="hidden md:table-cell">تاریخ صدور</TableHead>
                  <TableHead>
                    <span className="sr-only">عملیات</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.items.map((invoice) => (
                  <TableRow key={invoice.id}>
                    <TableCell className="font-medium" dir="ltr">
                      {invoice.invoiceNumber}
                    </TableCell>
                    <TableCell>
                      {invoice.customer ? (
                        <>
                          {invoice.customer.name}
                          {invoice.customer.company ? (
                            <span className="text-muted-foreground"> ({invoice.customer.company})</span>
                          ) : null}
                        </>
                      ) : (
                        <span className="text-muted-foreground">{DELETED_CUSTOMER_LABEL}</span>
                      )}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell text-muted-foreground" dir="ltr">
                      {invoice.order ? invoice.order.orderNumber : "—"}
                    </TableCell>
                    <TableCell className="tabular-nums">{formatMoney(invoice.amount)}</TableCell>
                    <TableCell>
                      <InvoiceStatusBadge status={invoice.status} />
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-muted-foreground">
                      {new Date(invoice.issuedAt).toLocaleDateString("fa-IR")}
                    </TableCell>
                    <TableCell>
                      <InvoiceRowActions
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
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <TemplatesPagination page={result.page} pageCount={result.pageCount} listLabel="فهرست فاکتورها" />
        </>
      )}
    </div>
  )
}
