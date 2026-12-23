"use client"

/**
 * گفت‌وگوی تأیید حذف سفارش — PART 10
 * حذف سفارش واقعی و قابل بازگردانی نیست؛ سرور هم ۴۰۴ واقعی برای سفارش ناموجود برمی‌گرداند.
 */
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Loader2, Trash2 } from "lucide-react"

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

interface OrderDeleteDialogProps {
  order: { id: string; orderNumber: string } | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function OrderDeleteDialog({ order, open, onOpenChange }: OrderDeleteDialogProps) {
  const router = useRouter()
  const { toast } = useToast()
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleDelete(): Promise<void> {
    if (!order) return
    setDeleting(true)
    setError(null)
    try {
      const response = await fetch(`/api/orders/${order.id}`, { method: "DELETE" })
      const body = (await response.json().catch(() => null)) as
        | { success: boolean; error?: string }
        | null

      if (!response.ok || !body || body.success !== true) {
        setError(body?.error ?? "حذف سفارش ناموفق بود")
        return
      }

      toast({
        title: "سفارش حذف شد",
        description: `سفارش ${order.orderNumber} از دیتابیس حذف شد`,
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
          <AlertDialogTitle>حذف سفارش {order?.orderNumber}؟</AlertDialogTitle>
          <AlertDialogDescription>
            این سفارش به‌صورت واقعی از دیتابیس حذف می‌شود. این عمل قابل بازگردانی نیست.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error ? (
          <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
            {error}
          </div>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleting}>انصراف</AlertDialogCancel>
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
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
