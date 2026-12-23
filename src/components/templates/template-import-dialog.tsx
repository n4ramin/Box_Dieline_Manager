"use client"

/**
 * دیالوگ درون‌ریزی قالب‌ها از فایل اکسل (PART 13)
 *
 * فایل XLSX واقعی به POST /api/templates/import ارسال می‌شود؛ سرور همهٔ ردیف‌ها
 * را پیش از هر نوشتنی اعتبارسنجی می‌کند و در صورت وجود خطا، فهرست خطای
 * ردیف‌به‌ردیف برمی‌گردد (هیچ قالبی وارد نشده است). پس از درون‌ریزی موفق،
 * خلاصهٔ واقعی (تعداد و دسته‌های ساخته‌شده) نمایش و فهرست تازه‌سازی می‌شود.
 */
import { useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { FileUp, Loader2, Upload, XCircle } from "lucide-react"

import { IMPORT_MAX_FILE_SIZE_BYTES } from "@/lib/validation"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

interface ImportResult {
  importedCount: number
  createdCategoryNames: string[]
}

export function TemplateImportDialog() {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [pending, setPending] = useState(false)
  const [errors, setErrors] = useState<string[] | null>(null)
  const [result, setResult] = useState<ImportResult | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  function resetState(): void {
    setFile(null)
    setErrors(null)
    setResult(null)
    setErrorMessage(null)
    if (inputRef.current) inputRef.current.value = ""
  }

  async function submit(): Promise<void> {
    if (!file || pending) return
    setPending(true)
    setErrors(null)
    setErrorMessage(null)
    setResult(null)
    try {
      const formData = new FormData()
      formData.append("file", file)
      const response = await fetch("/api/templates/import", {
        method: "POST",
        body: formData,
      })
      const body = (await response.json().catch(() => null)) as
        | { success: boolean; error?: string; fieldErrors?: Record<string, string[]>; data?: ImportResult }
        | null

      if (!response.ok || !body || body.success !== true || !body.data) {
        const rowErrors = body?.fieldErrors?.rows
        if (rowErrors && rowErrors.length > 0) {
          setErrors(rowErrors)
          setErrorMessage(body?.error ?? null)
        } else {
          setErrorMessage(body?.error ?? "درون‌ریزی فایل ناموفق بود")
        }
        return
      }

      setResult(body.data)
      setFile(null)
      if (inputRef.current) inputRef.current.value = ""
      router.refresh()
    } catch {
      setErrorMessage("ارتباط با سرور برقرار نشد؛ اتصال شبکه را بررسی کنید")
    } finally {
      setPending(false)
    }
  }

  const clientSizeError =
    file !== null && file.size > IMPORT_MAX_FILE_SIZE_BYTES
      ? `حجم فایل بیش از سقف مجاز (${(IMPORT_MAX_FILE_SIZE_BYTES / (1024 * 1024)).toLocaleString("fa-IR")} مگابایت) است`
      : null

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen)
        if (!nextOpen) resetState()
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline">
          <FileUp className="size-4" aria-hidden="true" />
          درون‌ریزی
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>درون‌ریزی قالب‌ها از فایل اکسل</DialogTitle>
          <DialogDescription>
            فایل .xlsx با ستون‌های name، code، length، width، height، quantity، note و category
            (ردیف اول = هدر). همهٔ ردیف‌ها پیش از ورود اعتبارسنجی می‌شوند؛ با یک ردیف نامعتبر،
            هیچ قالبی وارد نمی‌شود. دسته‌بندی ناموجود خودکار ساخته می‌شود.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx"
            aria-label="انتخاب فایل اکسل"
            onChange={(event) => {
              setFile(event.target.files?.[0] ?? null)
              setErrors(null)
              setResult(null)
              setErrorMessage(null)
            }}
            disabled={pending}
            className="block w-full cursor-pointer rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs file:me-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-1 file:text-secondary-foreground"
          />

          {clientSizeError ? (
            <p className="text-sm text-destructive" role="alert">
              {clientSizeError}
            </p>
          ) : null}

          {errorMessage ? (
            <div role="alert" className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
              <XCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          ) : null}

          {errors && errors.length > 0 ? (
            <ul
              className="max-h-40 list-inside list-disc space-y-1 overflow-auto rounded-md border border-destructive/40 bg-destructive/5 p-3 text-xs leading-5 text-destructive"
              aria-label="فهرست خطاهای ردیف‌ها"
            >
              {errors.map((error, index) => (
                <li key={index}>{error}</li>
              ))}
            </ul>
          ) : null}

          {result ? (
            <div className="rounded-md border border-primary/30 bg-primary/5 p-3 text-sm" role="status">
              <p className="font-medium">
                {result.importedCount.toLocaleString("fa-IR")} قالب با موفقیت وارد شد
              </p>
              {result.createdCategoryNames.length > 0 ? (
                <p className="mt-1 text-xs leading-6 text-muted-foreground">
                  دسته‌بندی‌های ساخته‌شده: {result.createdCategoryNames.join("، ")}
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="flex items-center justify-between gap-3">
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
              بستن
            </Button>
            <Button onClick={() => void submit()} disabled={!file || pending || clientSizeError !== null}>
              {pending ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  در حال درون‌ریزی…
                </>
              ) : (
                <>
                  <Upload className="size-4" aria-hidden="true" />
                  شروع درون‌ریزی
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
