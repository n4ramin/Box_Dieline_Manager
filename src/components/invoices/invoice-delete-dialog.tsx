"use client"

/**
 * گفت‌وگوی تأیید حذف فاکتور — PART 14
 * حذف واقعی و غیرقابل بازگردانی است. فاکتور پرداخت‌شده (PAID) در سرور با ۴۰۹ مسدود
 * است؛ پیام واقعی سرور داخل همین گفت‌وگو نمایش داده می‌شود.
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

interface InvoiceDeleteDialogProps {
  invoice: { id: string; invoiceNumber: string; status: string } | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function InvoiceDeleteDialog({ invoice, open, onOpenChange }: InvoiceDeleteDialogProps) {
  const router = useRouter()
  const { toast } = useToast()
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleDelete(): Promise<void> {
    if (!invoice) return
    setDeleting(true)
    setError(null)
    try {
      const response = await fetch(`/api/invoices/${invoice.id}`, { method: "DELETE" })
      const body = (await response.json().catch(() => null)) as
        | { success: boolean; error?: string }
        | null

      if (!response.ok || !body || body.success !== true) {
        setError(body?.error ?? "حذف فاکتور ناموفق بود")
        return
      }

      toast({
        title: "فاکتور حذف شد",
        description: `فاکتور ${invoice.invoiceNumber} از دیتابیس حذف شد`,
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
          <AlertDialogTitle>حذف فاکتور {invoice?.invoiceNumber}؟</AlertDialogTitle>
          <AlertDialogDescription>
            این فاکتور به‌صورت واقعی از دیتابیس حذف می‌شود و قابل بازگردانی نیست.
            {invoice?.status === "PAID"
              ? " توجه: این فاکتور «پرداخت‌شده» است و سرور اجازهٔ حذف آن را نمی‌دهد؛ ابتدا وضعیتش را تغییر دهید."
              : ""}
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
