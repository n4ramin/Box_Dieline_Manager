import { cache } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { getPrintableInvoice } from "@/lib/invoices"
import { getPrintSettings } from "@/lib/print"
import { getWorkshopProfile } from "@/lib/settings"
import { DELETED_CUSTOMER_LABEL, INVOICE_STATUS_LABELS, type InvoiceStatusValue } from "@/lib/constants"
import { idParamSchema } from "@/lib/validation"
import { formatMoney } from "@/lib/utils"
import { PrintSheetFooter, PrintSheetHeader } from "@/components/print/print-chrome"
import { PrintControls } from "@/components/print/print-controls"

/// دادهٔ صفحه به رکورد زندهٔ دیتابیس وابسته است
export const dynamic = "force-dynamic"

interface PrintInvoicePageProps {
  params: Promise<{ id: string }>
}

/** بارگذاری با کش درخواست — بین metadata و بدنهٔ صفحه دوباره‌خوانی نمی‌شود */
const loadPrintableInvoice = cache(async (id: string) => {
  const parsed = idParamSchema.safeParse(id)
  if (!parsed.success) return null
  return getPrintableInvoice(parsed.data)
})

export async function generateMetadata({ params }: PrintInvoicePageProps): Promise<Metadata> {
  const { id } = await params
  const invoice = await loadPrintableInvoice(id)
  // notFound در metadata (پیش از استریم) تضمین می‌کند وضعیت HTTP واقعاً ۴۰۴ باشد
  if (!invoice) notFound()
  return { title: `چاپ: فاکتور ${invoice.invoiceNumber}` }
}

/**
 * چاپ یک فاکتور — برگهٔ A4 واقعی از دادهٔ دیتابیس (PART 14).
 * سربرگ/فوتر همان دادهٔ کارگاه تنظیمات (PART 7) است که برگهٔ قالب‌ها استفاده
 * می‌کنند و Toggleهای عمومی سربرگ/فوتر تنظیمات چاپ (PART 13) اینجا هم اعمال
 * می‌شوند؛ Toggleهای اختصاصی برگهٔ قالب (ابعاد/فایل/…) به فاکتور بی‌معناست و
 * عمداً در این سند استفاده نمی‌شود.
 */
export default async function PrintInvoicePage({ params }: PrintInvoicePageProps) {
  const { id } = await params
  const invoice = await loadPrintableInvoice(id)
  if (!invoice) notFound()

  const [printDate, workshop, printSettings] = await Promise.all([
    Promise.resolve(new Date()),
    getWorkshopProfile(),
    getPrintSettings(),
  ])

  const statusLabel = INVOICE_STATUS_LABELS[invoice.status as InvoiceStatusValue] ?? invoice.status

  return (
    <>
      <PrintControls
        backHref={`/invoices/${invoice.id}`}
        backLabel="بازگشت به جزئیات فاکتور"
        note="پیش‌نمایش دقیق برگهٔ A4 — پس از زدن «چاپ»، همین سند با کیفیت چاپ خروجی گرفته می‌شود."
      />

      <article className="print-sheet" aria-label={`برگهٔ چاپ فاکتور ${invoice.invoiceNumber}`}>
        <PrintSheetHeader
          docTitle="فاکتور فروش"
          printDate={printDate}
          workshopName={workshop.workshopName || undefined}
          settings={printSettings}
        />
        <div className="print-sheet-body">
          {/* سربرگ سند: شماره فاکتور + مشتری، و وضعیت مالی واقعی */}
          <div className="print-template-head">
            <div>
              <h2 className="print-template-name" dir="ltr">
                {invoice.invoiceNumber}
              </h2>
              <p className="print-template-code">
                صادرشده برای: <span dir="auto">{invoice.customer ? invoice.customer.name : DELETED_CUSTOMER_LABEL}</span>
                {invoice.customer?.company ? ` (${invoice.customer.company})` : ""}
              </p>
            </div>
            <span className="print-status" data-status={invoice.status}>
              {statusLabel}
            </span>
          </div>

          {/* مشخصات سند — فقط مقادیر واقعی فاکتور و مشتری */}
          <dl className="print-info-grid">
            <div className="print-info-item">
              <dt className="print-info-label">تاریخ صدور</dt>
              <dd className="print-info-value">{new Date(invoice.issuedAt).toLocaleDateString("fa-IR")}</dd>
            </div>
            <div className="print-info-item">
              <dt className="print-info-label">تلفن مشتری</dt>
              <dd className="print-info-value" dir="ltr">
                {invoice.customer
                  ? invoice.customer.phone
                    ? invoice.customer.phone
                    : "ثبت نشده"
                  : DELETED_CUSTOMER_LABEL}
              </dd>
            </div>
            <div className="print-info-item">
              <dt className="print-info-label">سفارش متصل</dt>
              <dd className="print-info-value" dir="ltr">
                {invoice.order ? invoice.order.orderNumber : "بدون اتصال"}
              </dd>
            </div>
            <div className="print-info-item">
              <dt className="print-info-label">قالب سفارش</dt>
              <dd className="print-info-value">
                {invoice.order?.template ? invoice.order.template.name : "—"}
              </dd>
            </div>
          </dl>

          {/* ردیف‌های فاکتور — سند تک‌مبلغی است: مبلغ نهایی فاکتور با شرح واقعی
              سفارش متصل (یا فاکتور مستقل)؛ هیچ ردیف ساختگی دیگری ساخته نمی‌شود */}
          <table className="print-invoice-table">
            <thead>
              <tr>
                <th>شرح</th>
                <th>مبلغ</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  {invoice.order ? (
                    <>
                      صورتحساب سفارش <span dir="ltr">{invoice.order.orderNumber}</span>
                      {invoice.order.template ? <> — چاپ جعبه «{invoice.order.template.name}»</> : null}
                      {invoice.order.quantity > 0 ? <> — تعداد: {invoice.order.quantity.toLocaleString("fa-IR")}</> : null}
                    </>
                  ) : (
                    <>صورتحساب مستقل (بدون اتصال به سفارش)</>
                  )}
                </td>
                <td className="print-invoice-amount" dir="ltr">
                  {formatMoney(invoice.amount)}
                </td>
              </tr>
              <tr className="print-invoice-total">
                <td>مبلغ کل فاکتور</td>
                <td className="print-invoice-amount" dir="ltr">
                  {formatMoney(invoice.amount)}
                </td>
              </tr>
            </tbody>
          </table>

          {invoice.note ? (
            <div className="print-note">
              <span className="print-section-title">یادداشت</span>
              <p className="print-note-text">{invoice.note}</p>
            </div>
          ) : null}
        </div>
        <PrintSheetFooter
          printDate={printDate}
          workshopPhone={workshop.workshopPhone || undefined}
          workshopAddress={workshop.workshopAddress || undefined}
          settings={printSettings}
        />
      </article>
    </>
  )
}
