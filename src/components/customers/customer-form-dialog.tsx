"use client"

/**
 * گفت‌وگوی ثبت/ویرایش مشتری — React Hook Form + Zod (PART 10)
 *
 * اعتبارسنجی سمت کلاینت با customerFormSchema انجام می‌شود؛ خروجی فرم به API
 * واقعی (POST/PATCH) ارسال و دوباره در سرور اعتبارسنجی می‌شود.
 */
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2 } from "lucide-react"
import { useForm } from "react-hook-form"

import {
  MAX_CUSTOMER_COMPANY_LENGTH,
  MAX_CUSTOMER_PHONE_LENGTH,
  MAX_NAME_LENGTH,
  MAX_NOTE_LENGTH,
  customerFormSchema,
  type CustomerFormInput,
  type CustomerFormOutput,
} from "@/lib/validation"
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
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/hooks/use-toast"

interface CustomerFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** در حالت ویرایش رکورد فعلی، در حالت ثبت undefined/null */
  customer?: { id: string; name: string; phone: string | null; company: string | null; note: string | null } | null
}

export function CustomerFormDialog({ open, onOpenChange, customer }: CustomerFormDialogProps) {
  const router = useRouter()
  const { toast } = useToast()
  const [serverError, setServerError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const form = useForm<CustomerFormInput, unknown, CustomerFormOutput>({
    resolver: zodResolver(customerFormSchema),
    defaultValues: { name: "", phone: "", company: "", note: "" },
  })

  // هر بار باز شدن، فرم با مقادیر واقعی مشتری (ویرایش) یا خالی (ثبت) تنظیم می‌شود
  useEffect(() => {
    if (!open) return
    setServerError(null)
    form.reset({
      name: customer?.name ?? "",
      phone: customer?.phone ?? "",
      company: customer?.company ?? "",
      note: customer?.note ?? "",
    })
  }, [open, customer, form])

  async function onSubmit(values: CustomerFormOutput): Promise<void> {
    setServerError(null)
    setSubmitting(true)
    try {
      const response = await fetch(customer ? `/api/customers/${customer.id}` : "/api/customers", {
        method: customer ? "PATCH" : "POST",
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
              form.setError(field as keyof CustomerFormInput, { message })
            }
          }
        }
        setServerError(body?.error ?? "ذخیرهٔ مشتری ناموفق بود")
        return
      }

      toast({
        title: customer ? "مشتری به‌روزرسانی شد" : "مشتری جدید ثبت شد",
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
          <DialogTitle>{customer ? "ویرایش مشتری" : "مشتری جدید"}</DialogTitle>
          <DialogDescription>
            {customer
              ? "اطلاعات مشتری را ویرایش کنید؛ این اطلاعات در فهرست مشتریان و فرم سفارش‌ها استفاده می‌شود."
              : "نام مشتری را وارد کنید؛ ثبت تلفن و شرکت اختیاری است ولی پیدا کردن مشتری را آسان‌تر می‌کند."}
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
                  <FormLabel>نام مشتری</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="مثلاً: شیرینی‌سازی نرگس"
                      maxLength={MAX_NAME_LENGTH}
                      aria-label="نام مشتری"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid gap-5 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>تلفن (اختیاری)</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="مثلاً: ۰۹۱۲۳۴۵۶۷۸۹"
                        inputMode="tel"
                        dir="rtl"
                        maxLength={MAX_CUSTOMER_PHONE_LENGTH}
                        aria-label="تلفن مشتری"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="company"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>شرکت (اختیاری)</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="مثلاً: پخش رحیمی"
                        maxLength={MAX_CUSTOMER_COMPANY_LENGTH}
                        aria-label="نام شرکت مشتری"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="note"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>یادداشت (اختیاری)</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="هر نکتهٔ لازم دربارهٔ مشتری…"
                      rows={3}
                      maxLength={MAX_NOTE_LENGTH}
                      aria-label="یادداشت مشتری"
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
                ) : customer ? (
                  "ذخیرهٔ تغییرات"
                ) : (
                  "ثبت مشتری"
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
