"use client"

/**
 * فرم تنظیمات — مشخصات کارگاه (PART 7) + نرخ‌های پیش‌فرض قیمت‌گذاری (PART 12)
 *
 * این مقادیر مصرف‌کنندهٔ واقعی دارند:
 * - مشخصات کارگاه در هدر/فوتر اسناد چاپ (/print/*) استفاده می‌شود؛
 * - نرخ‌های پیش‌فرض قیمت‌گذاری مبنای محاسبهٔ قیمت قالب‌هایی است که نرخ اختصاصی ندارند.
 *
 * ذخیره از طریق PUT /api/settings با اعتبارسنجی Zod در فرم و سرور انجام می‌شود.
 * فیلد خالی پروفایل یعنی «نمایش داده نشود» و فیلد خالی نرخ یعنی صفر (بدون پیش‌فرض) —
 * هیچ مقدار ساختگی‌ای وجود ندارد.
 */
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2, Save } from "lucide-react"
import { useForm } from "react-hook-form"

import {
  MAX_WORKSHOP_ADDRESS_LENGTH,
  MAX_WORKSHOP_NAME_LENGTH,
  MAX_WORKSHOP_PHONE_LENGTH,
  workshopSettingsFormSchema,
  type WorkshopSettingsFormInput,
  type WorkshopSettingsFormOutput,
} from "@/lib/validation"
import type { PricingDefaults, WorkshopProfile } from "@/lib/settings"
import { Button } from "@/components/ui/button"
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
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/hooks/use-toast"

interface WorkshopSettingsFormProps {
  profile: WorkshopProfile
  /** نرخ‌های پیش‌فرض فعلی — مقداردهی اولیهٔ فرم از دادهٔ واقعی سرور */
  pricingDefaults: PricingDefaults
}

/** فیلدهای عددی نرخ پیش‌فرض — برچسب، نام فیلد و واحد نمایش */
const PRICING_DEFAULT_FIELDS = [
  { name: "defaultMaterialPrice", label: "نرخ پیش‌فرض مقوا", unit: "ریال بر متر مربع" },
  { name: "defaultLaborCost", label: "اجرت پیش‌فرض", unit: "ریال" },
  { name: "defaultProfitPercent", label: "درصد سود پیش‌فرض", unit: "درصد (%)" },
] as const

export function WorkshopSettingsForm({ profile, pricingDefaults }: WorkshopSettingsFormProps) {
  const router = useRouter()
  const { toast } = useToast()
  const [serverError, setServerError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const form = useForm<WorkshopSettingsFormInput, unknown, WorkshopSettingsFormOutput>({
    resolver: zodResolver(workshopSettingsFormSchema),
    defaultValues: {
      workshopName: profile.workshopName,
      workshopPhone: profile.workshopPhone,
      workshopAddress: profile.workshopAddress,
      defaultMaterialPrice: String(pricingDefaults.defaultMaterialPrice),
      defaultLaborCost: String(pricingDefaults.defaultLaborCost),
      defaultProfitPercent: String(pricingDefaults.defaultProfitPercent),
    },
  })

  // همگام‌سازی فرم با دادهٔ واقعی سرور پس از هر refresh
  useEffect(() => {
    form.reset({
      workshopName: profile.workshopName,
      workshopPhone: profile.workshopPhone,
      workshopAddress: profile.workshopAddress,
      defaultMaterialPrice: String(pricingDefaults.defaultMaterialPrice),
      defaultLaborCost: String(pricingDefaults.defaultLaborCost),
      defaultProfitPercent: String(pricingDefaults.defaultProfitPercent),
    })
  }, [profile, pricingDefaults, form])

  async function onSubmit(values: WorkshopSettingsFormOutput): Promise<void> {
    setServerError(null)
    setSaving(true)
    try {
      const response = await fetch("/api/settings", {
        method: "PUT",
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
              form.setError(field as keyof WorkshopSettingsFormInput, { message })
            }
          }
        }
        setServerError(body?.error ?? "ذخیرهٔ تنظیمات ناموفق بود")
        return
      }

      toast({
        title: "تنظیمات ذخیره شد",
        description: "مشخصات کارگاه در برگه‌های چاپ و نرخ‌های پیش‌فرض در قیمت‌گذاری قالب‌ها اعمال می‌شود",
      })
      router.refresh()
    } catch {
      setServerError("ارتباط با سرور برقرار نشد؛ اتصال شبکه را بررسی کنید")
    } finally {
      setSaving(false)
    }
  }

  return (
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
            name="workshopName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>نام کارگاه / شرکت</FormLabel>
                <FormControl>
                  <Input
                    placeholder="مثلاً: کارگاه جعبه‌سازی نمونه"
                    maxLength={MAX_WORKSHOP_NAME_LENGTH}
                    aria-label="نام کارگاه یا شرکت"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="workshopPhone"
            render={({ field }) => (
              <FormItem>
                <FormLabel>تلفن</FormLabel>
                <FormControl>
                  <Input
                    dir="auto"
                    inputMode="tel"
                    placeholder="اختیاری"
                    maxLength={MAX_WORKSHOP_PHONE_LENGTH}
                    aria-label="تلفن کارگاه"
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
          name="workshopAddress"
          render={({ field }) => (
            <FormItem>
              <FormLabel>آدرس</FormLabel>
              <FormControl>
                <Textarea
                  rows={2}
                  placeholder="اختیاری — در فوتر برگه‌های چاپ نمایش داده می‌شود"
                  maxLength={MAX_WORKSHOP_ADDRESS_LENGTH}
                  aria-label="آدرس کارگاه"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <fieldset className="space-y-4 rounded-lg border p-4">
          <legend className="px-1 text-sm font-medium">نرخ‌های پیش‌فرض قیمت‌گذاری</legend>
          <p className="text-xs leading-6 text-muted-foreground">
            این نرخ‌ها مبنای محاسبهٔ خودکار قیمت قالب‌هایی است که نرخ اختصاصی ندارند؛
            فیلد خالی یعنی صفر (بدون پیش‌فرض). اعداد فارسی و لاتین هر دو پذیرفته می‌شوند.
          </p>
          <div className="grid gap-4 sm:grid-cols-3">
            {PRICING_DEFAULT_FIELDS.map((pricingField) => (
              <FormField
                key={pricingField.name}
                control={form.control}
                name={pricingField.name}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{pricingField.label}</FormLabel>
                    <FormControl>
                      <Input
                        type="text"
                        inputMode="decimal"
                        dir="ltr"
                        className="text-left tabular-nums"
                        placeholder="۰"
                        aria-label={`${pricingField.label} (${pricingField.unit})`}
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>{pricingField.unit}</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ))}
          </div>
        </fieldset>

        <div className="flex items-center justify-between gap-3">
          <p className="text-xs leading-6 text-muted-foreground">
            فیلدهای خالی پروفایل در برگه‌های چاپ نمایش داده نمی‌شوند؛ تغییر نرخ‌های پیش‌فرض، قیمتِ
            ذخیره‌شدهٔ قالب‌های قبلی را تغییر نمی‌دهد (در ذخیرهٔ بعدی هر قالب اعمال می‌شود).
          </p>
          <Button type="submit" disabled={saving}>
            {saving ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                در حال ذخیره…
              </>
            ) : (
              <>
                <Save className="size-4" aria-hidden="true" />
                ذخیرهٔ تنظیمات
              </>
            )}
          </Button>
        </div>
      </form>
    </Form>
  )
}
