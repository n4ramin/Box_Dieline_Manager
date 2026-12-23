"use client"

/**
 * گفت‌وگوی ثبت/ویرایش دسته‌بندی — React Hook Form + Zod (PART 7)
 *
 * اعتبارسنجی سمت کلاینت با categoryInputSchema انجام می‌شود؛ خروجی فرم به API
 * واقعی (POST/PATCH) ارسال و دوباره در سرور اعتبارسنجی می‌شود. خطای نام یکتا
 * (409 سرور) به‌صورت fieldErrors روی فیلد نام نمایش داده می‌شود.
 */
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2 } from "lucide-react"
import { useForm } from "react-hook-form"

import { MAX_NAME_LENGTH, categoryInputSchema, type CategoryInput } from "@/lib/validation"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { useToast } from "@/hooks/use-toast"

interface CategoryFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** در حالت ویرایش رکورد فعلی، در حالت ثبت undefined/null */
  category?: { id: string; name: string } | null
}

export function CategoryFormDialog({ open, onOpenChange, category }: CategoryFormDialogProps) {
  const router = useRouter()
  const { toast } = useToast()
  const [serverError, setServerError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const form = useForm<CategoryInput>({
    resolver: zodResolver(categoryInputSchema),
    defaultValues: { name: "" },
  })

  // هر بار باز شدن، فرم با نام واقعی دسته‌بندی (ویرایش) یا خالی (ثبت) تنظیم می‌شود
  useEffect(() => {
    if (!open) return
    setServerError(null)
    form.reset({ name: category?.name ?? "" })
  }, [open, category, form])

  async function onSubmit(values: CategoryInput): Promise<void> {
    setServerError(null)
    setSubmitting(true)
    try {
      const response = await fetch(category ? `/api/categories/${category.id}` : "/api/categories", {
        method: category ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      })
      const body = (await response.json().catch(() => null)) as
        | { success: boolean; error?: string; fieldErrors?: Record<string, string[]> }
        | null

      if (!response.ok || !body || body.success !== true) {
        if (body?.fieldErrors) {
          for (const [field, messages] of Object.entries(body.fieldErrors)) {
            const message = messages[0]
            if (message) {
              form.setError(field as keyof CategoryInput, { message })
            }
          }
        }
        setServerError(body?.error ?? "ذخیرهٔ دسته‌بندی ناموفق بود")
        return
      }

      toast({
        title: category ? "دسته‌بندی به‌روزرسانی شد" : "دسته‌بندی جدید ساخته شد",
        description: values.name,
      })
      onOpenChange(false)
      router.refresh()
    } catch {
      setServerError("ارتباط با سرور برقرار نشد؛ اتصال شبکه را بررسی کنید")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={submitting ? undefined : onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{category ? "ویرایش دسته‌بندی" : "دسته‌بندی جدید"}</DialogTitle>
          <DialogDescription>
            {category
              ? "نام دسته‌بندی را ویرایش کنید؛ نام باید در بین دسته‌بندی‌ها یکتا باشد."
              : "نامی معنادار وارد کنید (مثلاً جعبه پیتزا یا کارتن تاشو) تا قالب‌ها گروه‌بندی شوند."}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5" noValidate>
            {serverError ? (
              <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                {serverError}
              </div>
            ) : null}

            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>نام دسته‌بندی</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="مثلاً: جعبه پیتزا"
                      maxLength={MAX_NAME_LENGTH}
                      aria-label="نام دسته‌بندی"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" disabled={submitting} onClick={() => onOpenChange(false)}>
                انصراف
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    در حال ذخیره…
                  </>
                ) : category ? (
                  "ذخیرهٔ تغییرات"
                ) : (
                  "ایجاد دسته‌بندی"
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
