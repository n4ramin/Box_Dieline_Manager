import { cn } from "@/lib/utils"
import { ORDER_STATUS_LABELS, type OrderStatusValue } from "@/lib/constants"
import { Badge } from "@/components/ui/badge"

/** کلاس رنگ هر وضعیت سفارش — فقط وضعیت‌های واقعی چرخهٔ کاری */
const ORDER_STATUS_BADGE_CLASSES: Record<OrderStatusValue, string> = {
  PENDING: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300",
  CUTTING: "border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-300",
  READY: "border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-900 dark:bg-teal-950 dark:text-teal-300",
  DELIVERED:
    "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300",
  CANCELLED: "border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400",
}

/**
 * نشان وضعیت سفارش — کامپوننت سرورمحور (بدون state)؛ در فهرست سفارش‌ها،
 * جزئیات مشتری و هر جای دیگر که وضعیت واقعی سفارش نمایش داده می‌شود استفاده می‌شود.
 */
export function OrderStatusBadge({ status, className }: { status: string; className?: string }) {
  const label = ORDER_STATUS_LABELS[status as OrderStatusValue] ?? status

  return (
    <Badge
      variant="outline"
      className={cn(ORDER_STATUS_BADGE_CLASSES[status as OrderStatusValue] ?? "", className)}
    >
      {label}
    </Badge>
  )
}
