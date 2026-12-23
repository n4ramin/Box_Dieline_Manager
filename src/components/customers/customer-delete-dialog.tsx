"use client"

/**
 * گفت‌وگوی تأیید حذف مشتری — PART 10، به‌روزرسانی پیام فاکتورها در PART 14-B
 *
 * گارد واقعی دو لایه است:
 * 1. اگر مشتری سفارش فعال داشته باشد (تعداد واقعی از سرور)، دکمهٔ تأیید غیرفعال
 *    می‌شود و دلیل آن صادقانه توضیح داده می‌شود؛
 * 2. سرور هم همان گارد را با 409 اعمال می‌کند (دفاع در عمق — در صورت رقابت).
 * مشتریِ بدون سفارش فعال واقعاً حذف می‌شود؛ سفارش‌های تاریخیِ تحویل‌شده/لغوشدهٔ
 * او با Cascade حذف می‌شوند، ولی فاکتورهای صادرشده حذف نمی‌شوند (رابطهٔ
 * Invoice↔Customer با onDelete: SetNull است) — فقط پیوندشان قطع می‌شود و با
 * برچسب «مشتری حذف‌شده» باقی می‌مانند؛ این موضوع از پیش اعلام می‌شود.
 */
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Loader2, ShieldAlert, Trash2 } from "lucide-react"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { useToast } from "@/hooks/use-toast"
import { DELETED_CUSTOMER_LABEL } from "@/lib/constants"

interface CustomerDeleteDialogProps {
  customer: { id: string; name: string; activeOrderCount: number; orderCount: number } | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function CustomerDeleteDialog({ customer, open, onOpenChange }: CustomerDeleteDialogProps) {
  const router = useRouter()
  const { toast } = useToast()
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const hasActiveOrders = (customer?.activeOrderCount ?? 0) > 0
  const hasHistoryOrders = (customer?.orderCount ?? 0) > 0 && !hasActiveOrders

  async function handleDelete(): Promise<void> {
    if (!customer) return
    setDeleting(true)
    setError(null)
    try {
      const response = await fetch(`/api/customers/${customer.id}`, { method: "DELETE" })
      const body = (await response.json().catch(() => null)) as
        | { success: boolean; error?: string }
        | null

      if (!response.ok || !body || body.success !== true) {
        setError(body?.error ?? "حذف مشتری ناموفق بود")
        return
      }

      toast({
        title: "مشتری حذف شد",
        description: customer.name,
        variant: "destructive",
      })
      onOpenChange(false)
      router.refresh()
    } catch {
      setError("ارتباط با سرور برقرار نشد")
    } finally {
      setDeleting(false)
    }
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!deleting) {
          setError(null)
          onOpenChange(nextOpen)
        }
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>حذف مشتری «{customer?.name}»؟</AlertDialogTitle>
          <AlertDialogDescription>
            {hasActiveOrders
              ? `این مشتری ${customer?.activeOrderCount.toLocaleString("fa-IR")} سفارش فعال دارد و حذف آن مجاز نیست؛ برای حفظ کار در جریان کارگاه، ابتدا وضعیت سفارش‌ها را به «تحویل‌شده» یا «لغوشده» تغییر دهید.`
              : hasHistoryOrders
                ? `این مشتری سفارش فعال ندارد؛ سابقهٔ سفارش‌های تحویل‌شده/لغوشدهٔ او همراه با حذف مشتری پاک می‌شود، ولی فاکتورهای صادرشده حذف نمی‌شوند — فقط ارتباطشان با این مشتری قطع می‌شود و با برچسب «${DELETED_CUSTOMER_LABEL}» باقی می‌مانند. این عمل قابل بازگردانی نیست.`
                : `این مشتری به‌صورت واقعی از دیتابیس حذف می‌شود. فاکتورهای صادرشدهٔ او (در صورت وجود) حذف نمی‌شوند — فقط ارتباطشان با این مشتری قطع می‌شود و با برچسب «${DELETED_CUSTOMER_LABEL}» باقی می‌مانند.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error ? (
          <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
            {error}
          </div>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleting}>انصراف</AlertDialogCancel>
          {hasActiveOrders ? (
            <AlertDialogAction
              disabled
              className="pointer-events-none opacity-50"
              aria-disabled="true"
              tabIndex={-1}
            >
              <ShieldAlert className="size-4" aria-hidden="true" />
              حذف مجاز نیست
            </AlertDialogAction>
          ) : (
            <AlertDialogAction
              disabled={deleting}
              onClick={(event) => {
                event.preventDefault()
                void handleDelete()
              }}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {deleting ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  در حال حذف…
                </>
              ) : (
                <>
                  <Trash2 className="size-4" aria-hidden="true" />
                  حذف کن
                </>
              )}
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
