"use client"

/**
 * گفت‌وگوی تأیید حذف قالب — حذف واقعی از طریق DELETE API.
 * حذف قالب، فایل خط‌برش پیوست آن را نیز به‌صورت آبشاری از دیسک و دیتابیس پاک می‌کند.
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

interface TemplateDeleteDialogProps {
  template: { id: string; name: string; code?: string | null } | null
  open: boolean
  onOpenChange: (open: boolean) => void
  /** اگر داده شود، پس از حذف موفق به این مسیر هدایت می‌شود (صفحهٔ جزئیات) */
  redirectTo?: string
}

export function TemplateDeleteDialog({ template, open, onOpenChange, redirectTo }: TemplateDeleteDialogProps) {
  const router = useRouter()
  const { toast } = useToast()
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleDelete(): Promise<void> {
    if (!template) return
    setDeleting(true)
    setError(null)
    try {
      const response = await fetch(`/api/templates/${template.id}`, { method: "DELETE" })
      const body = (await response.json().catch(() => null)) as
        | { success: boolean; error?: string }
        | null

      if (!response.ok || !body || body.success !== true) {
        setError(body?.error ?? "حذف قالب ناموفق بود")
        return
      }

      toast({
        title: "قالب حذف شد",
        description: template.name,
        variant: "destructive",
      })
      onOpenChange(false)
      if (redirectTo) {
        router.push(redirectTo)
      } else {
        router.refresh()
      }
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
          <AlertDialogTitle>حذف قالب «{template?.name}»؟</AlertDialogTitle>
          <AlertDialogDescription>
            این قالب به‌صورت واقعی از دیتابیس حذف می‌شود و فایل خط‌برش پیوست آن (در صورت وجود) نیز از دیسک پاک خواهد شد.
            این عمل قابل بازگردانی نیست.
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
