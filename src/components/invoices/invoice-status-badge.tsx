import { cn } from "@/lib/utils"
import { INVOICE_STATUS_LABELS, type InvoiceStatusValue } from "@/lib/constants"
import { Badge } from "@/components/ui/badge"

/** کلاس رنگ هر وضعیت مالی فاکتور — فقط وضعیت‌های واقعی */
const INVOICE_STATUS_BADGE_CLASSES: Record<InvoiceStatusValue, string> = {
  UNPAID: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300",
  PAID: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300",
  CANCELLED: "border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400",
}

/**
 * نشان وضعیت فاکتور — کامپوننت سرورمحور (بدون state)؛ در فهرست فاکتورها،
 * جزئیات و سند چاپ هرجا وضعیت واقعی فاکتور نمایش داده می‌شود استفاده می‌شود.
 */
export function InvoiceStatusBadge({ status, className }: { status: string; className?: string }) {
  const label = INVOICE_STATUS_LABELS[status as InvoiceStatusValue] ?? status

  return (
    <Badge
      variant="outline"
      className={cn(INVOICE_STATUS_BADGE_CLASSES[status as InvoiceStatusValue] ?? "", className)}
    >
      {label}
    </Badge>
  )
}
