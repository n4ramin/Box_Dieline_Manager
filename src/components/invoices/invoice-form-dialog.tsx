"use client"

/**
 * گفت‌وگوی صدور/ویرایش فاکتور — React Hook Form + Zod (PART 14)
 *
 * صدور: انتخاب مشتری (الزامی) و سفارش اختیاریِ همان مشتری که مبلغ فاکتور را از
 * totalPrice سفارش پیش‌پر می‌کند (کاملاً قابل ویرایش)؛ شمارهٔ فاکتور و وضعیت هرگز
 * در این فرم نیست چون توسط سرور تولید می‌شود. ویرایش: مبلغ/وضعیت/تاریخ صدور/یادداشت
 * قابل تغییرند و مشتری/سفارش متصل فقط نمایش داده می‌شود (تغییر اتصال = صدور فاکتور تازه).
 */
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2, UserPlus } from "lucide-react"
import { useForm } from "react-hook-form"

import {
  MAX_NOTE_LENGTH,
  invoiceFormSchema,
  type InvoiceFormInput,
  type InvoiceFormOutput,
} from "@/lib/validation"
import { INVOICE_STATUSES, INVOICE_STATUS_LABELS } from "@/lib/constants"
import { formatMoney } from "@/lib/utils"
import type { CustomerOption, OrderOption } from "@/lib/types"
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

/** فیلدهای امن فاکتور برای حالت ویرایش — فقط همان‌هایی که فرم نیاز دارد */
export interface InvoiceFormValues {
  id: string
  invoiceNumber: string
  /** PART 14-B: با حذف مشتری (SetNull) ممکن است null باشد — فرم ویرایش فقط آن را نمایش می‌دهد */
  customerId: string | null
  orderId: string | null
  /** نمایش فقط‌خواندنی مشتری/سفارش در حالت ویرایش (از DTO سرور) */
  customerName?: string
  orderNumber?: string | null
  amount: number
  status: string
  issuedAt: Date | string | null
  note: string | null
}

interface InvoiceFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** مشتری‌های واقعی موجود — از سرور */
  customers: CustomerOption[]
  /** سفارش‌های واقعی موجود — از سرور (فرم فقط سفارش‌های مشتریِ انتخاب‌شده را نشان می‌دهد) */
  orders: OrderOption[]
  /** در حالت ویرایش رکورد فعلی، در حالت صدور undefined/null */
  invoice?: InvoiceFormValues | null
}

/** مقدار Sentinel انتخاب «بدون سفارش» — Radix Select رشتهٔ خالی نمی‌پذیرد */
const NO_ORDER = "__none__"

/** تاریخ امروز به فرمت Input نوع date — تاریخ صدور پیش‌فرض، امروز واقعی است */
function todayDateInputValue(): string {
  const now = new Date()
  const year = String(now.getFullYear()).padStart(4, "0")
  const month = String(now.getMonth() + 1).padStart(2, "0")
  const day = String(now.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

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

function toFormInput(invoice: InvoiceFormValues | null | undefined): InvoiceFormInput {
  return {
    customerId: invoice?.customerId ?? "",
    orderId: invoice?.orderId ?? "",
    amount: invoice ? String(invoice.amount) : "",
    issuedAt: invoice ? toDateInputValue(invoice.issuedAt) : todayDateInputValue(),
    note: invoice?.note ?? "",
  }
}

/** وضعیت پیش‌پر کردن مبلغ فاکتور از سفارش — برای نمایش پیام صادقانه زیر فرم */
interface AmountPrefillState {
  orderNumber: string
  filled: boolean
  amount: number | null
}

export function InvoiceFormDialog({ open, onOpenChange, customers, orders, invoice }: InvoiceFormDialogProps) {
  const router = useRouter()
  const { toast } = useToast()
  const [serverError, setServerError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [amountPrefill, setAmountPrefill] = useState<AmountPrefillState | null>(null)
  // وضعیت فاکتور در حالت ویرایش — فیلد فرم RHF نیست چون صدورِ تازه وضعیت نمی‌پذیرد
  const [editStatus, setEditStatus] = useState<string>("UNPAID")

  const isEdit = invoice !== undefined && invoice !== null

  const form = useForm<InvoiceFormInput, unknown, InvoiceFormOutput>({
    resolver: zodResolver(invoiceFormSchema),
    defaultValues: toFormInput(undefined),
  })

  const selectedCustomerId = form.watch("customerId")

  // هر بار باز شدن، فرم با مقادیر واقعی فاکتور (ویرایش) یا پیش‌فرض صدور تنظیم می‌شود
  useEffect(() => {
    if (!open) return
    setServerError(null)
    setAmountPrefill(null)
    setEditStatus(invoice?.status ?? "UNPAID")
    form.reset(toFormInput(invoice))
  }, [open, invoice, form])

  /**
   * تغییر انتخاب سفارش — اگر سفارش مبلغ کل داشته باشد، مبلغ فاکتور پیش‌پر می‌شود
   * ولی کاملاً قابل ویرایش می‌ماند؛ سفارشِ بدون مبلغ، فیلد را دست‌نخورده می‌گذارد.
   */
  function handleOrderChange(value: string): void {
    const orderId = value === NO_ORDER ? "" : value
    form.setValue("orderId", orderId, { shouldValidate: true })

    if (orderId === "") {
      setAmountPrefill(null)
      return
    }

    const selected = orders.find((order) => order.id === orderId)
    if (!selected) {
      setAmountPrefill(null)
      return
    }

    if (selected.totalPrice !== null && selected.totalPrice > 0) {
      form.setValue("amount", String(selected.totalPrice), { shouldValidate: true })
      setAmountPrefill({ orderNumber: selected.orderNumber, filled: true, amount: selected.totalPrice })
    } else {
      setAmountPrefill({ orderNumber: selected.orderNumber, filled: false, amount: null })
    }
  }

  async function onSubmit(values: InvoiceFormOutput): Promise<void> {
    setServerError(null)
    setSubmitting(true)
    try {
      // در ویرایش فقط فیلدهای واقعاً قابل تغییر فرستاده می‌شود (مشتری/سفارش ثابت‌اند)
      const requestBody = isEdit
        ? { amount: values.amount, status: editStatus, issuedAt: values.issuedAt, note: values.note }
        : values
      const response = await fetch(isEdit ? `/api/invoices/${invoice?.id}` : "/api/invoices", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      })
      const body = (await response.json().catch(() => null)) as
        | { success: boolean; error?: string; fieldErrors?: Record<string, string[]>; data?: { invoiceNumber?: string; status?: string } }
        | null

      if (!response.ok || !body || body.success !== true) {
        if (body?.fieldErrors) {
          for (const [field, messages] of Object.entries(body.fieldErrors)) {
            const message = messages[0]
            if (message) {
              form.setError(field as keyof InvoiceFormInput, { message })
            }
          }
        }
        setServerError(body?.error ?? "ذخیرهٔ فاکتور ناموفق بود")
        return
      }

      toast({
        title: isEdit ? "فاکتور به‌روزرسانی شد" : "فاکتور صادر شد",
        description: body.data?.invoiceNumber ?? (isEdit ? "تغییرات ذخیره شد" : "شمارهٔ فاکتور توسط سیستم تولید شد"),
      })
      onOpenChange(false)
      router.refresh()
    } catch {
      setServerError("ارتباط با سرور برقرار نشد؛ اتصال شبکه را بررسی کنید")
    } finally {
      setSubmitting(false)
    }
  }

  /** سفارش‌های واقعی همان مشتری انتخاب‌شده — اتصال سفارشِ مشتری دیگر مجاز نیست */
  const ordersOfSelectedCustomer = orders.filter((order) => order.customerId === selectedCustomerId)

  return (
    <Dialog open={open} onOpenChange={submitting ? undefined : onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? `ویرایش فاکتور ${invoice?.invoiceNumber ?? ""}` : "فاکتور جدید"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? "مبلغ، وضعیت، تاریخ صدور و یادداشت قابل تغییرند؛ مشتری و سفارش متصل پس از صدور تغییر نمی‌کنند."
              : "مشتری و (در صورت نیاز) سفارش را انتخاب کنید؛ مبلغ از سفارش پیش‌پر و همیشه قابل ویرایش است. شمارهٔ فاکتور پس از صدور توسط سیستم تولید می‌شود."}
          </DialogDescription>
        </DialogHeader>

        {customers.length === 0 ? (
          <Alert>
            <UserPlus className="size-4" aria-hidden="true" />
            <AlertTitle>هنوز مشتری‌ای ثبت نشده است</AlertTitle>
            <AlertDescription>
              برای صدور فاکتور ابتدا باید حداقل یک مشتری داشته باشید. مشتری از صفحهٔ مشتریان ثبت می‌شود.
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

            {isEdit ? (
              <div className="rounded-md border bg-muted/40 p-3 text-sm leading-6">
                <p>
                  مشتری: <span className="font-medium">{invoice?.customerName ?? "—"}</span>
                </p>
                <p className="text-muted-foreground">
                  سفارش متصل: {invoice?.orderNumber ? <span dir="ltr">{invoice.orderNumber}</span> : "بدون اتصال به سفارش"}
                </p>
              </div>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="customerId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>مشتری</FormLabel>
                      <Select
                        value={field.value}
                        onValueChange={(value) => {
                          field.onChange(value)
                          // تغییر مشتری، سفارش قبلیِ انتخاب‌شده را نامعتبر می‌کند
                          const previous = orders.find((order) => order.id === form.getValues("orderId"))
                          if (previous && previous.customerId !== value) {
                            form.setValue("orderId", "", { shouldValidate: true })
                            setAmountPrefill(null)
                          }
                        }}
                      >
                        <FormControl>
                          <SelectTrigger aria-label="مشتری فاکتور">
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
                  name="orderId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>سفارش (اختیاری)</FormLabel>
                      <Select
                        value={field.value ? field.value : NO_ORDER}
                        onValueChange={handleOrderChange}
                        disabled={selectedCustomerId === ""}
                      >
                        <FormControl>
                          <SelectTrigger aria-label="سفارش فاکتور">
                            <SelectValue placeholder={selectedCustomerId === "" ? "ابتدا مشتری را انتخاب کنید" : "انتخاب سفارش"} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value={NO_ORDER}>بدون سفارش</SelectItem>
                          {ordersOfSelectedCustomer.map((order) => (
                            <SelectItem key={order.id} value={order.id}>
                              {order.templateName ? `${order.orderNumber} — ${order.templateName}` : order.orderNumber}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            )}

            <div className="grid gap-5 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>مبلغ فاکتور</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="مثلاً: ۱۲۵۰۰۰۰۰۰"
                        inputMode="decimal"
                        aria-label="مبلغ فاکتور"
                        {...field}
                        value={field.value ?? ""}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {isEdit ? null : <FormField
                control={form.control}
                name="issuedAt"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>تاریخ صدور</FormLabel>
                    <FormControl>
                      <Input
                        type="date"
                        aria-label="تاریخ صدور فاکتور"
                        {...field}
                        value={field.value ?? ""}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />}
            </div>

            {isEdit ? (
              <div className="grid gap-5 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="issuedAt"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>تاریخ صدور</FormLabel>
                      <FormControl>
                        <Input
                          type="date"
                          aria-label="تاریخ صدور فاکتور"
                          {...field}
                          value={field.value ?? ""}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="space-y-2">
                  <label className="text-sm font-medium leading-none" htmlFor="invoice-status-edit">
                    وضعیت
                  </label>
                  <Select value={editStatus} onValueChange={setEditStatus}>
                    <SelectTrigger id="invoice-status-edit" aria-label="وضعیت فاکتور">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {INVOICE_STATUSES.map((status) => (
                        <SelectItem key={status} value={status}>
                          {INVOICE_STATUS_LABELS[status]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            ) : null}

            {/* پیام صادقانهٔ نتیجهٔ انتخاب سفارش روی مبلغ */}
            {amountPrefill !== null ? (
              <p role="status" className="rounded-md border bg-muted/40 p-3 text-xs leading-6 text-muted-foreground">
                {amountPrefill.filled && amountPrefill.amount !== null ? (
                  <>
                    مبلغ فاکتور از مبلغ کل سفارش <span dir="ltr">{amountPrefill.orderNumber}</span> پیش‌پر شد (
                    <span dir="ltr" className="tabular-nums">{formatMoney(amountPrefill.amount)}</span>) — می‌توانید آن را ویرایش کنید.
                  </>
                ) : (
                  <>
                    سفارش <span dir="ltr">{amountPrefill.orderNumber}</span> مبلغ کل ثبت‌شده ندارد؛ مبلغ فاکتور را دستی وارد کنید.
                  </>
                )}
              </p>
            ) : null}

            <FormField
              control={form.control}
              name="note"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>یادداشت (اختیاری)</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="هر نکتهٔ لازم دربارهٔ فاکتور…"
                      rows={3}
                      maxLength={MAX_NOTE_LENGTH}
                      aria-label="یادداشت فاکتور"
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
                ) : isEdit ? (
                  "ذخیرهٔ تغییرات"
                ) : (
                  "صدور فاکتور"
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
