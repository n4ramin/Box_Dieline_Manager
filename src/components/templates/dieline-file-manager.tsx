"use client"

/**
 * پنل مدیریت فایل خط‌برش یک قالب — بدون پوستهٔ گفت‌وگو تا هم در Dialog جدول
 * و هم مستقیماً در صفحهٔ جزئیات قابل استفاده باشد.
 *
 * شامل: دریافت متادیتای واقعی فایل، پیش‌نمایش (تصویر / صفحهٔ اول PDF)، دانلود،
 * بارگذاری/جایگزینی و حذف با تأیید. پس از هر تغییر، فهرست سمت سرور refresh می‌شود.
 */
import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { FileText, Loader2, Trash2 } from "lucide-react"

import type { DielineFileDto } from "@/lib/types"
import { formatFileSize } from "@/lib/utils"
import { DielineUploadZone } from "@/components/upload/dieline-upload-zone"
import { DielineFilePreview } from "@/components/templates/dieline-file-preview"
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
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"

interface DielineFileManagerProps {
  templateId: string
  templateName: string
}

type LoadState = "loading" | "ready" | "error"

export function DielineFileManager({ templateId, templateName }: DielineFileManagerProps) {
  const router = useRouter()
  const [file, setFile] = useState<DielineFileDto | null>(null)
  const [state, setState] = useState<LoadState>("loading")
  const [loadError, setLoadError] = useState<string | null>(null)
  const [replacing, setReplacing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const loadMeta = useCallback(async (): Promise<void> => {
    setState("loading")
    setLoadError(null)
    try {
      const response = await fetch(`/api/templates/${templateId}/file`)
      const body: unknown = await response.json().catch(() => null)

      if (response.status === 404) {
        setFile(null)
        setState("ready")
        return
      }
      if (!response.ok) {
        const message =
          typeof body === "object" && body !== null && "error" in body
            ? String((body as { error: unknown }).error)
            : "دریافت اطلاعات فایل ناموفق بود"
        setLoadError(message)
        setState("error")
        return
      }
      setFile((body as { data: DielineFileDto }).data)
      setState("ready")
    } catch {
      setLoadError("ارتباط با سرور برقرار نشد")
      setState("error")
    }
  }, [templateId])

  useEffect(() => {
    setReplacing(false)
    void loadMeta()
  }, [loadMeta])

  function handleUploaded(uploaded: DielineFileDto): void {
    setFile(uploaded)
    setReplacing(false)
    router.refresh()
  }

  async function handleDelete(): Promise<void> {
    if (!file) return
    setDeleting(true)
    try {
      const response = await fetch(`/api/files/${file.id}`, { method: "DELETE" })
      if (response.ok) {
        setFile(null)
        setConfirmOpen(false)
        router.refresh()
      } else {
        const body: unknown = await response.json().catch(() => null)
        setLoadError(
          typeof body === "object" && body !== null && "error" in body
            ? String((body as { error: unknown }).error)
            : "حذف فایل ناموفق بود",
        )
      }
    } catch {
      setLoadError("ارتباط با سرور برقرار نشد")
    } finally {
      setDeleting(false)
    }
  }

  if (state === "loading") {
    return (
      <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground" role="status">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        در حال دریافت اطلاعات فایل…
      </div>
    )
  }

  if (state === "error") {
    return (
      <div className="space-y-3">
        <div
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {loadError}
        </div>
        <Button variant="outline" size="sm" onClick={() => void loadMeta()}>
          تلاش دوباره
        </Button>
      </div>
    )
  }

  if (!file || replacing) {
    return <DielineUploadZone templateId={templateId} onUploaded={handleUploaded} />
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary">
          {file.kind === "pdf" ? "PDF" : file.mimeType.replace("image/", "").toUpperCase()}
        </Badge>
        <span dir="auto" className="min-w-0 flex-1 truncate text-sm font-medium">
          {file.originalName}
        </span>
        <span className="text-xs text-muted-foreground tabular-nums">{formatFileSize(file.size)}</span>
      </div>

      <Separator />

      <DielineFilePreview file={file} />

      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="secondary" size="sm">
          <a href={`/api/files/${file.id}?download=1`} download>
            <FileText className="size-4" aria-hidden="true" />
            دانلود فایل
          </a>
        </Button>
        <Button variant="outline" size="sm" onClick={() => setReplacing(true)}>
          جایگزینی فایل
        </Button>
        <Button
          variant="destructive"
          size="sm"
          className="mr-auto gap-1.5"
          onClick={() => setConfirmOpen(true)}
        >
          <Trash2 className="size-4" aria-hidden="true" />
          حذف فایل
        </Button>
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>حذف فایل خط‌برش؟</AlertDialogTitle>
            <AlertDialogDescription>
              فایل «{file.originalName}» قالب «{templateName}» به‌صورت واقعی از دیسک و دیتابیس حذف می‌شود و
              قابل بازگردانی نیست.
            </AlertDialogDescription>
          </AlertDialogHeader>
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
              {deleting ? "در حال حذف…" : "حذف کن"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
