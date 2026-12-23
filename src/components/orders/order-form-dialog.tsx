"use client"

/**
 * گفت‌وگوی ثبت/ویرایش سفارش — React Hook Form + Zod (PART 10)
 *
 * فهرست مشتری‌ها و قالب‌های واقعی از سرور به‌عنوان prop می‌آید؛ شمارهٔ سفارش هرگز
 * در این فرم نیست چون توسط سرور تولید می‌شود. اعتبارسنجی سمت کلاینت با
 * orderFormSchema است و خروجی به API واقعی (POST/PATCH) ارسال می‌شود.
 */
import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2, UserPlus } from "lucide-react"
import { useForm } from "react-hook-form"

import {
  MAX_NOTE_LENGTH,
  orderFormSchema,
  type OrderFormInput,
  type OrderFormOutput,
} from "@/lib/validation"
import { ORDER_STATUSES, ORDER_STATUS_LABELS } from "@/lib/constants"
import { roundUnitPrice } from "@/lib/pricing"
import { formatMoney } from "@/lib/utils"
import type { CustomerOption, TemplateOption } from "@/lib/types"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/hooks/use-toast"

/** فیلدهای امن سفارش برای حالت ویرایش — فقط همان‌هایی که فرم نیاز دارد */
export interface OrderFormValues {
  id: string
  orderNumber?: string
  customerId: string
  templateId: string | null
  quantity: number
  unitPrice: number | null
  totalPrice: number | null
  status: string
  dueDate: Date | string | null
  note: string | null
}

interface OrderFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** مشتری‌های واقعی موجود — از سرور */
  customers: CustomerOption[]
  /** قالب‌های واقعی موجود — از سرور */
  templates: TemplateOption[]
  /** در حالت ویرایش رکورد فعلی، در حالت ثبت undefined/null */
  order?: OrderFormValues | null
}

/** مقدار Sentinel انتخاب «بدون قالب» — Radix Select رشتهٔ خالی نمی‌پذیرد */
const NO_TEMPLATE = "__none__"

/** تبدیل مقدار تاریخ واقعی به رشتهٔ سازگار با Input نوع date */
function toDateInputValue(value: Date | string | null): string {
  if (value === null || value === "") return ""
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  const year = String(date.getFullYear()).padStart(4, "0")
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

function toFormInput(order: OrderFormValues | null | undefined): OrderFormInput {
  return {
    customerId: order?.customerId ?? "",
    templateId: order?.templateId ?? "",
    quantity: order ? String(order.quantity) : "",
    unitPrice: order?.unitPrice !== null && order?.unitPrice !== undefined ? String(order.unitPrice) : "",
    totalPrice: order?.totalPrice !== null && order?.totalPrice !== undefined ? String(order.totalPrice) : "",
    status: (order?.status as OrderFormInput["status"]) ?? "PENDING",
    dueDate: toDateInputValue(order?.dueDate ?? null),
    note: order?.note ?? "",
  }
}

/** وضعیت پیش‌پر کردن قیمت واحد از قالب — برای نمایش پیام صادقانه زیر فرم */
interface UnitPricePrefillState {
  templateName: string
  filled: boolean
  unitPrice: number | null
}

export function OrderFormDialog({ open, onOpenChange, customers, templates, order }: OrderFormDialogProps) {
  const router = useRouter()
  const { toast } = useToast()
  const [serverError, setServerError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [unitPricePrefill, setUnitPricePrefill] = useState<UnitPricePrefillState | null>(null)

  const form = useForm<OrderFormInput, unknown, OrderFormOutput>({
    resolver: zodResolver(orderFormSchema),
    defaultValues: toFormInput(undefined),
  })

  // هر بار باز شدن، فرم با مقادیر واقعی سفارش (ویرایش) یا خالی (ثبت) تنظیم می‌شود؛
  // پیش‌پر کردن قیمت فقط با تغییر انتخاب قالب انجام می‌شود، نه هنگام باز شدن فرم
  useEffect(() => {
    if (!open) return
    setServerError(null)
    setUnitPricePrefill(null)
    form.reset(toFormInput(order))
  }, [open, order, form])

  /**
   * تغییر انتخاب قالب (PART 12) — اگر قالبِ انتخابی قیمت محاسبه‌شده داشته باشد،
   * قیمت واحد (قیمت کل تقسیم بر تعداد قالب؛ قالبِ بدون تعداد = تک جعبه) پیش‌پر می‌شود
   * ولی کاملاً قابل ویرایش می‌ماند؛ قالبِ بدون قیمت، فیلد را دست‌نخورده می‌گذارد.
   */
  function handleTemplateChange(value: string): void {
    const templateId = value === NO_TEMPLATE ? null : value
    form.setValue("templateId", value, { shouldValidate: true })

    if (templateId === null) {
      setUnitPricePrefill(null)
      return
    }

    const selected = templates.find((template) => template.id === templateId)
    if (!selected) {
      setUnitPricePrefill(null)
      return
    }

    if (selected.calculatedPrice !== null) {
      const quantityBasis = selected.quantity !== null && selected.quantity > 0 ? selected.quantity : 1
      const unitPrice = roundUnitPrice(selected.calculatedPrice / quantityBasis)
      form.setValue("unitPrice", String(unitPrice), { shouldValidate: true })
      setUnitPricePrefill({ templateName: selected.name, filled: true, unitPrice })
    } else {
      setUnitPricePrefill({ templateName: selected.name, filled: false, unitPrice: null })
    }
  }

  async function onSubmit(values: OrderFormOutput): Promise<void> {
    setServerError(null)
    setSubmitting(true)
    try {
      const response = await fetch(order ? `/api/orders/${order.id}` : "/api/orders", {
        method: order ? "PATCH" : "POST",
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
              form.setError(field as keyof OrderFormInput, { message })
            }
          }
        }
        setServerError(body?.error ?? "ذخیرهٔ سفارش ناموفق بود")
        return
      }

      toast({
        title: order ? "سفارش به‌روزرسانی شد" : "سفارش جدید ثبت شد",
        description: order?.orderNumber ?? "شمارهٔ سفارش توسط سیستم تولید شد",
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
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{order ? "ویرایش سفارش" : "سفارش جدید"}</DialogTitle>
          <DialogDescription>
            {order
              ? "مشخصات سفارش را ویرایش کنید؛ شمارهٔ سفارش توسط سیستم تولید شده و تغییر نمی‌کند."
              : "مشتری و تعداد را وارد کنید؛ اتصال به قالب و مبلغ اختیاری است. شمارهٔ سفارش پس از ثبت توسط سیستم تولید می‌شود."}
          </DialogDescription>
        </DialogHeader>

        {customers.length === 0 ? (
          <Alert>
            <UserPlus className="size-4" aria-hidden="true" />
            <AlertTitle>هنوز مشتری‌ای ثبت نشده است</AlertTitle>
            <AlertDescription>
              برای ثبت سفارش ابتدا باید حداقل یک مشتری داشته باشید.{" "}
              <Link href="/customers" className="font-medium text-primary underline-offset-4 hover:underline">
                رفتن به صفحهٔ مشتریان
              </Link>
            </AlertDescription>
          </Alert>
        ) : null}

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5" noValidate>
            {serverError ? (
              <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                {serverError}
              </div>
            ) : null}

            <div className="grid gap-5 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="customerId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>مشتری</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger aria-label="مشتری سفارش">
                          <SelectValue placeholder="انتخاب مشتری" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {customers.map((customer) => (
                          <SelectItem key={customer.id} value={customer.id}>
                            {customer.company ? `${customer.name} (${customer.company})` : customer.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="templateId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>قالب جعبه (اختیاری)</FormLabel>
                    <Select
                      value={field.value ? field.value : NO_TEMPLATE}
                      onValueChange={handleTemplateChange}
                    >
                      <FormControl>
                        <SelectTrigger aria-label="قالب سفارش">
                          <SelectValue placeholder="انتخاب قالب" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value={NO_TEMPLATE}>بدون قالب</SelectItem>
                        {templates.map((template) => (
                          <SelectItem key={template.id} value={template.id}>
                            {template.code ? `${template.name} (${template.code})` : template.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid gap-5 sm:grid-cols-3">
              <FormField
                control={form.control}
                name="quantity"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>تعداد</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="مثلاً: ۵۰۰۰"
                        inputMode="numeric"
                        aria-label="تعداد سفارش"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="unitPrice"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>قیمت واحد (اختیاری)</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="مثلاً: ۲۵۰۰۰"
                        inputMode="decimal"
                        aria-label="قیمت واحد"
                        {...field}
                        value={field.value ?? ""}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="totalPrice"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>مبلغ کل (اختیاری)</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="مثلاً: ۱۲۵۰۰۰۰۰۰"
                        inputMode="decimal"
                        aria-label="مبلغ کل"
                        {...field}
                        value={field.value ?? ""}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* پیام صادقانهٔ نتیجهٔ انتخاب قالب روی قیمت واحد */}
            {unitPricePrefill !== null ? (
              <p role="status" className="rounded-md border bg-muted/40 p-3 text-xs leading-6 text-muted-foreground">
                {unitPricePrefill.filled && unitPricePrefill.unitPrice !== null ? (
                  <>
                    قیمت واحد از قیمت محاسبه‌شدهٔ قالب «{unitPricePrefill.templateName}» پیش‌پر شد (
                    <span dir="ltr" className="tabular-nums">{formatMoney(unitPricePrefill.unitPrice)}</span> ریال) —
                    می‌توانید آن را ویرایش کنید.
                  </>
                ) : (
                  <>
                    قالب «{unitPricePrefill.templateName}» قیمت‌گذاری نشده است؛ قیمت واحد را می‌توانید دستی وارد کنید
                    یا ابتدا نرخ‌های قیمت‌گذاری را در فرم ویرایش قالب تکمیل کنید.
                  </>
                )}
              </p>
            ) : null}

            <div className="grid gap-5 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>وضعیت</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger aria-label="وضعیت سفارش">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {ORDER_STATUSES.map((status) => (
                          <SelectItem key={status} value={status}>
                            {ORDER_STATUS_LABELS[status]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="dueDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>تاریخ تحویل (اختیاری)</FormLabel>
                    <FormControl>
                      <Input
                        type="date"
                        aria-label="تاریخ تحویل سفارش"
                        {...field}
                        value={field.value ?? ""}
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
                      placeholder="هر نکتهٔ لازم دربارهٔ سفارش…"
                      rows={3}
                      maxLength={MAX_NOTE_LENGTH}
                      aria-label="یادداشت سفارش"
                      {...field}
                      value={field.value ?? ""}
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
              <Button type="submit" disabled={submitting || customers.length === 0}>
                {submitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    در حال ذخیره…
                  </>
                ) : order ? (
                  "ذخیرهٔ تغییرات"
                ) : (
                  "ثبت سفارش"
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
