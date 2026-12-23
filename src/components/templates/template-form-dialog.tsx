"use client"

/**
 * گفت‌وگوی ثبت/ویرایش قالب جعبه — React Hook Form + Zod
 *
 * اعتبارسنجی سمت کلاینت با templateFormSchema انجام می‌شود؛ خروجی فرم به API
 * واقعی (POST/PATCH) ارسال و دوباره در سرور اعتبارسنجی می‌شود. خطاهای فیلد به
 * فیلدِ سرور (fieldErrors) روی فرم نمایش داده می‌شوند.
 *
 * قیمت‌گذاری (PART 12): سه نرخ اختیاری (نرخ مقوا/اجرت/درصد سود) با پیش‌نمایش
 * زندهٔ محاسبهٔ واقعی قیمت — همان تابع خالص lib/pricing.ts که سرور با آن
 * calculatedPrice را ذخیره می‌کند، بنابراین پیش‌نمایش فرم با نتیجهٔ ذخیره یکی است.
 * نرخ خالی یعنی استفاده از پیش‌فرض کارگاه (placeholder مقدار واقعی پیش‌فرض را نشان می‌دهد).
 */
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { Banknote, Loader2 } from "lucide-react"
import { useForm } from "react-hook-form"

import { DEFAULT_TEMPLATE_STATUS, TEMPLATE_STATUSES, TEMPLATE_STATUS_LABELS, type TemplateStatusValue } from "@/lib/constants"
import { calculateAreaM2, computeTemplateCalculatedPrice, TEMPLATE_PRICING_FALLBACK_QUANTITY } from "@/lib/pricing"
import type { PricingDefaults } from "@/lib/settings"
import { normalizeDigits } from "@/lib/validation"
import {
  MAX_CODE_LENGTH,
  MAX_DIMENSION_MM,
  MAX_NAME_LENGTH,
  MAX_NOTE_LENGTH,
  templateFormSchema,
  type TemplateFormInput,
  type TemplateFormOutput,
} from "@/lib/validation"
import { formatMoney } from "@/lib/utils"
import type { CategoryOption, TemplateFormValues } from "@/lib/types"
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
  FormDescription,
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

interface TemplateFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** دسته‌بندی‌های واقعی موجود — از سرور به‌عنوان prop پاس داده می‌شود */
  categories: CategoryOption[]
  /** در حالت ویرایش رکورد فعلی (فیلدهای امن بدون مسیر دیسک)، در حالت ثبت undefined/null */
  template?: TemplateFormValues | null
  /** نرخ‌های پیش‌فرض کارگاه — مبنای placeholder و پیش‌نمایش زندهٔ قیمت */
  pricingDefaults: PricingDefaults
}

/** مقدار Sentinel انتخاب «بدون دسته‌بندی» — Radix Select رشتهٔ خالی نمی‌پذیرد */
const NO_CATEGORY = "__none__"

const DIMENSION_HINT = "میلی‌متر"

/** فیلدهای نرخ قالب — برچسب و واحد */
const PRICING_RATE_FIELDS = [
  { name: "materialPricePerM2", label: "نرخ مقوا", unit: "ریال بر متر مربع" },
  { name: "laborCost", label: "اجرت", unit: "ریال" },
  { name: "profitPercent", label: "درصد سود", unit: "درصد (%)" },
] as const

/** خواندن عدد اختیاری از مقدار متنی فرم — رشتهٔ خالی به null تبدیل می‌شود */
function parseOptionalNumber(value: string | null | undefined): number | null {
  if (value === null || value === undefined) return null
  const normalized = normalizeDigits(value.trim())
  if (normalized === "") return null
  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : null
}

export function TemplateFormDialog({ open, onOpenChange, categories, template, pricingDefaults }: TemplateFormDialogProps) {
  const router = useRouter()
  const { toast } = useToast()
  const [serverError, setServerError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const form = useForm<TemplateFormInput, unknown, TemplateFormOutput>({
    resolver: zodResolver(templateFormSchema),
    defaultValues: {
      name: "",
      code: "",
      quantity: "",
      length: "",
      width: "",
      height: "",
      note: "",
      status: DEFAULT_TEMPLATE_STATUS,
      categoryId: "",
      materialPricePerM2: "",
      laborCost: "",
      profitPercent: "",
    },
  })

  // هر بار باز شدن، فرم با مقادیر واقعی قالب (حالت ویرایش) یا مقادیر خالی (ثبت) تنظیم می‌شود
  useEffect(() => {
    if (!open) return
    setServerError(null)
    form.reset(
      template
        ? {
            name: template.name,
            code: template.code ?? "",
            quantity: template.quantity !== null ? String(template.quantity) : "",
            length: String(template.length),
            width: String(template.width),
            height: String(template.height),
            note: template.note ?? "",
            status: template.status as TemplateStatusValue,
            categoryId: template.categoryId ?? "",
            materialPricePerM2: template.materialPricePerM2 !== null ? String(template.materialPricePerM2) : "",
            laborCost: template.laborCost !== null ? String(template.laborCost) : "",
            profitPercent: template.profitPercent !== null ? String(template.profitPercent) : "",
          }
        : {
            name: "",
            code: "",
            quantity: "",
            length: "",
            width: "",
            height: "",
            note: "",
            status: DEFAULT_TEMPLATE_STATUS,
            categoryId: "",
            materialPricePerM2: "",
            laborCost: "",
            profitPercent: "",
          },
    )
  }, [open, template, form])

  // پیش‌نمایش زندهٔ قیمت — با همان منطق سرور (lib/pricing.ts) از مقادیر فعلی فرم
  const watchQuantity = form.watch("quantity")
  const watchLength = form.watch("length")
  const watchWidth = form.watch("width")
  const watchHeight = form.watch("height")
  const watchMaterialPrice = form.watch("materialPricePerM2")
  const watchLaborCost = form.watch("laborCost")
  const watchProfitPercent = form.watch("profitPercent")

  const previewLength = parseOptionalNumber(watchLength)
  const previewWidth = parseOptionalNumber(watchWidth)
  const previewHeight = parseOptionalNumber(watchHeight)
  const dimensionsComplete =
    previewLength !== null && previewWidth !== null && previewHeight !== null

  const previewQuantity = parseOptionalNumber(watchQuantity)
  const previewPrice =
    previewLength !== null && previewWidth !== null && previewHeight !== null
      ? computeTemplateCalculatedPrice(
          { length: previewLength, width: previewWidth, height: previewHeight },
          previewQuantity !== null && Number.isInteger(previewQuantity) && previewQuantity >= 0 ? previewQuantity : null,
          {
            materialPricePerM2: parseOptionalNumber(watchMaterialPrice),
            laborCost: parseOptionalNumber(watchLaborCost),
            profitPercent: parseOptionalNumber(watchProfitPercent),
          },
          pricingDefaults,
        )
      : null
  const previewAreaM2 =
    previewLength !== null && previewWidth !== null && previewHeight !== null
      ? calculateAreaM2(
          previewLength,
          previewWidth,
          previewHeight,
          previewQuantity !== null && previewQuantity >= 0 ? previewQuantity : TEMPLATE_PRICING_FALLBACK_QUANTITY,
        )
      : null

  const quantityBasis = previewQuantity !== null && previewQuantity > 0 ? previewQuantity : TEMPLATE_PRICING_FALLBACK_QUANTITY

  async function onSubmit(values: TemplateFormOutput): Promise<void> {
    setServerError(null)
    setSubmitting(true)
    try {
      const response = await fetch(template ? `/api/templates/${template.id}` : "/api/templates", {
        method: template ? "PATCH" : "POST",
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
              form.setError(field as keyof TemplateFormInput, { message })
            }
          }
        }
        setServerError(body?.error ?? "ثبت قالب ناموفق بود")
        return
      }

      toast({
        title: template ? "قالب به‌روزرسانی شد" : "قالب جدید ثبت شد",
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
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{template ? "ویرایش قالب" : "ثبت قالب جدید"}</DialogTitle>
          <DialogDescription>
            {template
              ? "مشخصات قالب را ویرایش کنید؛ فیلدهای خالی‌شده مقدار قبلی را پاک می‌کنند."
              : "مشخصات جعبه را وارد کنید؛ ابعاد بر حسب میلی‌متر و الزامی هستند."}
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
                  <FormLabel>نام یا کد جعبه</FormLabel>
                  <FormControl>
                    <Input placeholder="مثلاً: جعبه پیتزا متوسط" maxLength={MAX_NAME_LENGTH} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid gap-5 sm:grid-cols-3">
              <FormField
                control={form.control}
                name="code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>کد قالب</FormLabel>
                    <FormControl>
                      <Input dir="auto" placeholder="اختیاری" maxLength={MAX_CODE_LENGTH} {...field} value={field.value ?? ""} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>وضعیت</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger aria-label="وضعیت قالب">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {TEMPLATE_STATUSES.map((status) => (
                          <SelectItem key={status} value={status}>
                            {TEMPLATE_STATUS_LABELS[status]}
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
                name="categoryId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>دسته‌بندی</FormLabel>
                    <Select
                      value={field.value ? field.value : NO_CATEGORY}
                      onValueChange={(value) => field.onChange(value === NO_CATEGORY ? "" : value)}
                    >
                      <FormControl>
                        <SelectTrigger aria-label="دسته‌بندی قالب">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value={NO_CATEGORY}>بدون دسته‌بندی</SelectItem>
                        {categories.map((category) => (
                          <SelectItem key={category.id} value={category.id}>
                            {category.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <fieldset className="space-y-3">
              <legend className="text-sm font-medium">ابعاد جعبه ({DIMENSION_HINT})</legend>
              <div className="grid grid-cols-3 gap-3">
                {(["length", "width", "height"] as const).map((dimension) => (
                  <FormField
                    key={dimension}
                    control={form.control}
                    name={dimension}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{dimension === "length" ? "طول" : dimension === "width" ? "عرض" : "ارتفاع"}</FormLabel>
                        <FormControl>
                          <Input
                            type="text"
                            inputMode="decimal"
                            dir="ltr"
                            className="text-left tabular-nums"
                            placeholder="۰"
                            aria-label={`${dimension === "length" ? "طول" : dimension === "width" ? "عرض" : "ارتفاع"} جعبه بر حسب میلی‌متر`}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                حداکثر هر بعد {MAX_DIMENSION_MM.toLocaleString("fa-IR")} میلی‌متر؛ اعداد فارسی و لاتین هر دو پذیرفته می‌شوند.
              </p>
            </fieldset>

            <FormField
              control={form.control}
              name="quantity"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>تعداد سفارش</FormLabel>
                  <FormControl>
                    <Input
                      type="text"
                      inputMode="numeric"
                      dir="ltr"
                      className="max-w-40 text-left tabular-nums"
                      placeholder="اختیاری"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <fieldset className="space-y-4 rounded-lg border p-4">
              <legend className="flex items-center gap-1.5 px-1 text-sm font-medium">
                <Banknote className="size-4 text-muted-foreground" aria-hidden="true" />
                قیمت‌گذاری (اختیاری)
              </legend>
              <p className="text-xs leading-6 text-muted-foreground">
                هر نرخِ خالی از پیش‌فرض کارگاه استفاده می‌کند
                {pricingDefaults.defaultMaterialPrice > 0 || pricingDefaults.defaultLaborCost > 0
                  ? " — پیش‌فرض فعلی در placeholder هر فیلد نشان داده شده است"
                  : " (در تنظیمات هنوز نرخ پیش‌فرضی ثبت نشده است)"}
                .
              </p>
              <div className="grid gap-4 sm:grid-cols-3">
                {PRICING_RATE_FIELDS.map((rateField) => {
                  const defaultValue =
                    rateField.name === "materialPricePerM2"
                      ? pricingDefaults.defaultMaterialPrice
                      : rateField.name === "laborCost"
                        ? pricingDefaults.defaultLaborCost
                        : pricingDefaults.defaultProfitPercent
                  return (
                    <FormField
                      key={rateField.name}
                      control={form.control}
                      name={rateField.name}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{rateField.label}</FormLabel>
                          <FormControl>
                            <Input
                              type="text"
                              inputMode="decimal"
                              dir="ltr"
                              className="text-left tabular-nums"
                              placeholder={defaultValue > 0 ? `پیش‌فرض: ${defaultValue}` : "اختیاری"}
                              aria-label={`${rateField.label} (${rateField.unit})`}
                              {...field}
                              value={field.value ?? ""}
                            />
                          </FormControl>
                          <FormDescription>{rateField.unit}</FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )
                })}
              </div>

              {/* پیش‌نمایش زندهٔ محاسبهٔ واقعی — همان تابع سرور؛ بدون هیچ عدد ساختگی */}
              <div
                role="status"
                aria-live="polite"
                className="rounded-md border bg-muted/40 p-3 text-sm"
              >
                {dimensionsComplete ? (
                  previewPrice !== null ? (
                    <p className="leading-7">
                      قیمت محاسبه‌شده:{" "}
                      <span className="font-bold tabular-nums">{formatMoney(previewPrice)}</span>{" "}
                      ریال برای{" "}
                      <span className="font-medium tabular-nums">{quantityBasis.toLocaleString("fa-IR")}</span>{" "}
                      جعبه
                      {previewAreaM2 !== null ? (
                        <> — مساحت تقریبی: <span className="tabular-nums">{formatMoney(previewAreaM2)}</span> متر مربع</>
                      ) : null}
                      <span className="block text-xs text-muted-foreground">
                        همین مقدار پس از ذخیره در جزئیات قالب ثبت می‌شود.
                      </span>
                    </p>
                  ) : (
                    <p className="leading-7 text-muted-foreground">
                      برای محاسبهٔ قیمت، نرخ مقوا یا اجرت (اختصاصی یا پیش‌فرض کارگاه) لازم است —
                      فعلاً هر دو صفر هستند.
                    </p>
                  )
                ) : (
                  <p className="leading-7 text-muted-foreground">
                    برای دیدن پیش‌نمایش قیمت، ابعاد جعبه را کامل وارد کنید.
                  </p>
                )}
              </div>
            </fieldset>

            <FormField
              control={form.control}
              name="note"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>یادداشت</FormLabel>
                  <FormControl>
                    <Textarea rows={4} placeholder="اختیاری — مثلاً جزئیات چسب، گرماژ مقوا یا نکات چاپ" maxLength={MAX_NOTE_LENGTH} {...field} value={field.value ?? ""} />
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
                ) : template ? (
                  "ذخیرهٔ تغییرات"
                ) : (
                  "ثبت قالب"
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
