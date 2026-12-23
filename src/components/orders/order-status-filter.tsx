"use client"

/**
 * فیلتر وضعیت سفارش‌ها — فیلتر واقعی از طریق URL (داده در سرور دوباره خوانده می‌شود).
 * گزینهٔ «همه» پارامتر status را از URL حذف می‌کند؛ نتیجه همیشه همان خوانش واقعی دیتابیس است.
 */
import { useTransition } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { ListFilter, Loader2 } from "lucide-react"

import { ORDER_STATUSES, ORDER_STATUS_LABELS } from "@/lib/constants"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

/** مقدار Sentinel گزینهٔ «همه» — Radix Select رشتهٔ خالی نمی‌پذیرد */
const ALL_STATUSES = "__all__"

export function OrderStatusFilter() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()

  const currentStatus = searchParams.get("status") ?? ""
  const currentValue = ORDER_STATUSES.includes(currentStatus as (typeof ORDER_STATUSES)[number])
    ? currentStatus
    : ALL_STATUSES

  function handleChange(value: string): void {
    const params = new URLSearchParams(searchParams.toString())
    if (value === ALL_STATUSES) {
      params.delete("status")
    } else {
      params.set("status", value)
    }
    // تغییر فیلتر همیشه به صفحهٔ اول برمی‌گردد
    params.delete("page")
    const queryString = params.toString()
    startTransition(() => {
      router.replace(queryString ? `${pathname}?${queryString}` : pathname, { scroll: false })
    })
  }

  return (
    <div className="flex items-center gap-2">
      <ListFilter className="size-4 text-muted-foreground" aria-hidden="true" />
      <Select value={currentValue} onValueChange={handleChange}>
        <SelectTrigger
          aria-label="فیلتر وضعیت سفارش‌ها"
          className="w-44"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL_STATUSES}>همهٔ سفارش‌ها</SelectItem>
          {ORDER_STATUSES.map((status) => (
            <SelectItem key={status} value={status}>
              {ORDER_STATUS_LABELS[status]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {isPending ? <Loader2 className="size-4 animate-spin text-muted-foreground" aria-hidden="true" /> : null}
    </div>
  )
}
