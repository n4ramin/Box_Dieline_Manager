"use client"

/**
 * تغییر وضعیت فاکتور در صفحهٔ جزئیات (PART 14) — برای هر وضعیت، دکمه‌های گذار
 * به دو وضعیت دیگر نمایش داده می‌شود (گذارهای واقعی PATCH /api/invoices/[id])؛
 * تغییر وضعیت به «پرداخت‌شده» همان دکمهٔ اصلی مورد نیاز برگهٔ کارگاه است.
 */
import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Ban, CircleCheck, RotateCcw } from "lucide-react"

import { INVOICE_STATUSES, INVOICE_STATUS_LABELS, type InvoiceStatusValue } from "@/lib/constants"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"

/** آیکون هر گذار وضعیت — هم‌معنای واقعی برچسب فارسی */
const STATUS_ICONS: Record<InvoiceStatusValue, typeof CircleCheck> = {
  PAID: CircleCheck,
  UNPAID: RotateCcw,
  CANCELLED: Ban,
}

interface InvoiceStatusActionsProps {
  invoiceId: string
  invoiceNumber: string
  currentStatus: string
}

export function InvoiceStatusActions({ invoiceId, invoiceNumber, currentStatus }: InvoiceStatusActionsProps) {
  const router = useRouter()
  const { toast } = useToast()
  const [pendingStatus, setPendingStatus] = useState<string | null>(null)
  const [, startTransition] = useTransition()

  const otherStatuses = INVOICE_STATUSES.filter((status) => status !== currentStatus)

  async function changeStatus(nextStatus: InvoiceStatusValue): Promise<void> {
    setPendingStatus(nextStatus)
    try {
      const response = await fetch(`/api/invoices/${invoiceId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      })
      const body = (await response.json().catch(() => null)) as
        | { success: boolean; error?: string }
        | null

      if (!response.ok || !body || body.success !== true) {
        toast({
          title: `تغییر وضعیت ${invoiceNumber} ناموفق بود`,
          description: body?.error ?? "خطای ناشناخته",
          variant: "destructive",
        })
        return
      }

      toast({
        title: `وضعیت فاکتور ${invoiceNumber} به «${INVOICE_STATUS_LABELS[nextStatus]}» تغییر کرد`,
      })
      startTransition(() => {
        router.refresh()
      })
    } catch {
      toast({
        title: "ارتباط با سرور برقرار نشد",
        variant: "destructive",
      })
    } finally {
      setPendingStatus(null)
    }
  }

  if (otherStatuses.length === 0) return null

  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={`تغییر وضعیت فاکتور ${invoiceNumber}`}>
      {otherStatuses.map((status) => {
        const Icon = STATUS_ICONS[status]
        const isPending = pendingStatus === status
        return (
          <Button
            key={status}
            variant={status === "PAID" ? "default" : "outline"}
            size="sm"
            disabled={pendingStatus !== null}
            onClick={() => void changeStatus(status)}
            aria-label={`تغییر وضعیت فاکتور ${invoiceNumber} به ${INVOICE_STATUS_LABELS[status]}`}
          >
            <Icon className="size-4" aria-hidden="true" />
            {isPending ? "در حال ثبت…" : `علامت‌گذاری به‌عنوان «${INVOICE_STATUS_LABELS[status]}»`}
          </Button>
        )
      })}
    </div>
  )
}
