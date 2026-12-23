"use client"

/**
 * گفت‌وگوی تأیید حذف دسته‌بندی — PART 7
 *
 * گارد واقعی دو لایه است:
 * 1. اگر دسته‌بندی قالب متصل داشته باشد (تعداد واقعی از سرور)، دکمهٔ تأیید
 *    غیرفعال می‌شود و دلیل آن صادقانه توضیح داده می‌شود؛
 * 2. سرور هم همان گارد را با 409 اعمال می‌کند (دفاع در عمق — در صورت رقابت).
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

interface CategoryDeleteDialogProps {
  category: { id: string; name: string; templateCount: number } | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function CategoryDeleteDialog({ category, open, onOpenChange }: CategoryDeleteDialogProps) {
  const router = useRouter()
  const { toast } = useToast()
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const hasTemplates = (category?.templateCount ?? 0) > 0

  async function handleDelete(): Promise<void> {
    if (!category) return
    setDeleting(true)
    setError(null)
    try {
      const response = await fetch(`/api/categories/${category.id}`, { method: "DELETE" })
      const body = (await response.json().catch(() => null)) as
        | { success: boolean; error?: string }
        | null

      if (!response.ok || !body || body.success !== true) {
        setError(body?.error ?? "حذف دسته‌بندی ناموفق بود")
        return
      }

      toast({
        title: "دسته‌بندی حذف شد",
        description: category.name,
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
          <AlertDialogTitle>حذف دسته‌بندی «{category?.name}»؟</AlertDialogTitle>
          <AlertDialogDescription>
            {hasTemplates
              ? `این دسته‌بندی به ${category?.templateCount.toLocaleString("fa-IR")} قالب متصل است و حذف آن مجاز نیست؛ برای حفظ ارتباط قالب‌ها، ابتدا دسته‌بندی آن‌ها را تغییر دهید یا قالب‌ها را حذف کنید.`
              : "این دسته‌بندی به‌صورت واقعی از دیتابیس حذف می‌شود. این عمل قابل بازگردانی نیست."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error ? (
          <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
            {error}
          </div>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleting}>انصراف</AlertDialogCancel>
          {hasTemplates ? (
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
