"use client"

/**
 * فرم تنظیمات خروجی چاپ (PART 13) — Toggle مستقل برای هر بخش برگهٔ A4
 *
 * - هر Toggle بلافاصله در «پیش‌نمایش چیدمان» همین صفحه منعکس می‌شود؛
 *   پیش‌نمایش، ساختار و چیدمان را نشان می‌دهد (نه دادهٔ قالب) — خروجی واقعی
 *   با دادهٔ قالب در صفحهٔ چاپ (/print/template/[id]) ساخته می‌شود و لینک آن
 *   از یک قالب واقعی دیتابیس این‌جا قرار می‌گیرد.
 * - ذخیره با PUT /api/settings/print انجام می‌شود؛ «بازنشانی به پیش‌فرض» همان
 *   پیش‌فرض‌های Schema را ذخیره می‌کند.
 * - متن سفارشی خالی یعنی «حذف متن سفارشی» — هیچ مقدار ساختگی‌ای وجود ندارد.
 */
import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ExternalLink, Loader2, RotateCcw, Save } from "lucide-react"

import { PRINT_SETTINGS_DEFAULTS } from "@/lib/constants"
import type { PrintSettingsDto } from "@/lib/types"
import { MAX_CUSTOM_PRINT_TEXT_LENGTH } from "@/lib/validation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { useToast } from "@/hooks/use-toast"

interface PrintSettingsFormProps {
  /** مقدار اولیه از رکورد واقعی سرور (یا پیش‌فرض‌ها اگر هنوز ذخیره نشده باشد) */
  initialSettings: PrintSettingsDto
  /** شناسهٔ یک قالب واقعی برای لینک «مشاهدهٔ برگهٔ چاپ» — null یعنی هنوز قالبی ثبت نشده */
  previewTemplateId: string | null
}

interface ToggleItem {
  key: keyof PrintSettingsDto
  label: string
  hint?: string
}

interface ToggleGroup {
  title: string
  description?: string
  items: ToggleItem[]
}

const TOGGLE_GROUPS: ToggleGroup[] = [
  {
    title: "سربرگ سند",
    items: [
      { key: "showPageTitle", label: "عنوان سند", hint: "«برگهٔ مشخصات قالب»" },
      { key: "showManagementSubtitle", label: "زیرعنوان مدیریت", hint: "«مدیریت قالب و خط برش جعبه»" },
      { key: "showTopPrintMeta", label: "متای چاپ بالای سند", hint: "تاریخ و ساعت چاپ" },
    ],
  },
  {
    title: "عنوان قالب",
    items: [
      { key: "showTemplateName", label: "نام قالب" },
      { key: "showTemplateCode", label: "کد قالب" },
      { key: "showStatusBadge", label: "بج وضعیت", hint: "فعال / پیش‌نویس / بایگانی‌شده" },
    ],
  },
  {
    title: "جدول مشخصات",
    description: "سه بعد طول/عرض/ارتفاع با یک Toggle کنترل می‌شوند.",
    items: [
      { key: "showDimensions", label: "ابعاد (طول، عرض، ارتفاع)" },
      { key: "showOrderQuantity", label: "تعداد سفارش" },
      { key: "showCategory", label: "دسته‌بندی" },
      { key: "showCreatedDate", label: "تاریخ ثبت" },
      { key: "showCustomer", label: "مشتری", hint: "نام واقعی مشتریان سفارش‌های متصل به قالب" },
      { key: "showPrice", label: "قیمت", hint: "قیمت محاسبه‌شدهٔ ذخیره‌شدهٔ قالب" },
    ],
  },
  {
    title: "توضیحات",
    items: [{ key: "showDescription", label: "بخش توضیحات قالب" }],
  },
  {
    title: "فایل خط‌برش",
    description: "خاموش کردن «کل بخش»، پیش‌نمایش و مشخصات فایل را با هم از سند حذف می‌کند.",
    items: [
      { key: "showDielineSection", label: "کل بخش فایل خط‌برش" },
      { key: "showDielinePreview", label: "پیش‌نمایش تصویری فایل" },
      { key: "showDielineFileName", label: "نام فایل" },
      { key: "showDielineFileType", label: "نوع فایل" },
      { key: "showDielineFileSize", label: "حجم فایل" },
    ],
  },
  {
    title: "پاورقی",
    items: [
      { key: "showFooterPrintDate", label: "تاریخ چاپ در پاورقی", hint: "«چاپ‌شده در …»" },
      { key: "showFooterBranding", label: "برندینگ", hint: "نام برنامه و مشخصات کارگاه" },
      { key: "showFooterVersion", label: "شمارهٔ نسخه" },
    ],
  },
  {
    title: "رفتار نمایش",
    items: [
      {
        key: "hideEmptyFields",
        label: "پنهان‌سازی فیلدهای خالی",
        hint: "فیلدهای بدون مقدار واقعی (کد، تعداد، دسته‌بندی، توضیحات، فایل، مشتری، قیمت) کلاً از سند حذف می‌شوند",
      },
    ],
  },
]

/** یک سطر Toggle با برچسب و توضیح فارسی */
function ToggleRow({
  label,
  hint,
  checked,
  disabled,
  onCheckedChange,
}: {
  label: string
  hint?: string
  checked: boolean
  disabled: boolean
  onCheckedChange: (checked: boolean) => void
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5">
      <div className="space-y-0.5">
        <Label className="text-sm font-medium">{label}</Label>
        {hint ? <p className="text-xs leading-5 text-muted-foreground">{hint}</p> : null}
      </div>
      <Switch checked={checked} disabled={disabled} onCheckedChange={onCheckedChange} aria-label={label} />
    </div>
  )
}

/**
 * پیش‌نمایش زندهٔ چیدمان — بازتاب ساختاری لحظه‌ای وضعیت Toggleها.
 * بلوک‌ها فقط «نام بخش» را نشان می‌دهند تا هیچ دادهٔ ساختگی‌ای ساخته نشود.
 */
function LayoutPreview({ settings }: { settings: PrintSettingsDto }) {
  const s = settings
  const infoChips = [
    s.showDimensions ? "ابعاد" : null,
    s.showOrderQuantity ? "تعداد سفارش" : null,
    s.showCategory ? "دسته‌بندی" : null,
    s.showCreatedDate ? "تاریخ ثبت" : null,
    s.showCustomer ? "مشتری" : null,
    s.showPrice ? "قیمت" : null,
  ].filter((chip): chip is string => chip !== null)

  const hasHeader =
    s.showPageTitle || s.showManagementSubtitle || s.customHeaderText !== null || s.showTopPrintMeta
  const hasBody =
    s.showTemplateName ||
    s.showTemplateCode ||
    s.showStatusBadge ||
    infoChips.length > 0 ||
    s.showDescription ||
    s.showDielineSection
  const hasFooter = s.showFooterPrintDate || s.showFooterBranding || s.showFooterVersion || s.customFooterText !== null

  return (
    <div
      className="rounded-lg border bg-white p-4 text-[11px] leading-6 shadow-sm"
      aria-label="پیش‌نمایش چیدمان برگهٔ چاپ"
    >
      {hasHeader ? (
        <div className="flex items-start justify-between gap-3 border-b-2 border-stone-800 pb-2">
          <div className="space-y-1">
            {s.showPageTitle ? <p className="text-sm font-extrabold">برگهٔ مشخصات قالب</p> : null}
            {s.showManagementSubtitle ? <p className="text-stone-500">مدیریت قالب و خط برش جعبه</p> : null}
            {s.customHeaderText ? <p className="text-stone-500">{s.customHeaderText}</p> : null}
          </div>
          {s.showTopPrintMeta ? <p className="shrink-0 text-stone-500">تاریخ چاپ</p> : null}
        </div>
      ) : null}

      {hasBody ? (
        <div className="space-y-3 pt-3">
          {s.showTemplateName || s.showTemplateCode || s.showStatusBadge ? (
            <div className="flex items-start justify-between gap-3 border-b border-stone-200 pb-2">
              <div className="space-y-1">
                {s.showTemplateName ? <span className="me-2 inline-block rounded border border-dashed border-stone-300 px-2 py-0.5 text-stone-600">نام قالب</span> : null}
                {s.showTemplateCode ? <span className="me-2 inline-block rounded border border-dashed border-stone-300 px-2 py-0.5 text-stone-600">کد قالب</span> : null}
              </div>
              {s.showStatusBadge ? (
                <span className="inline-block rounded-full bg-teal-700 px-2 py-0.5 text-white">بج وضعیت</span>
              ) : null}
            </div>
          ) : null}

          {infoChips.length > 0 ? (
            <div className="grid grid-cols-2 gap-1.5 rounded border border-stone-200 p-2 sm:grid-cols-3">
              {infoChips.map((chip) => (
                <span key={chip} className="rounded border border-dashed border-stone-300 px-2 py-1 text-center text-stone-600">
                  {chip}
                </span>
              ))}
            </div>
          ) : null}

          {s.showDescription ? (
            <div className="rounded border border-stone-200 p-2">
              <p className="text-stone-500">توضیحات</p>
            </div>
          ) : null}

          {s.showDielineSection ? (
            <div className="space-y-1.5 rounded border border-stone-200 p-2">
              <p className="text-stone-500">فایل خط‌برش</p>
              <div className="flex flex-wrap gap-1.5">
                {s.showDielinePreview ? (
                  <span className="inline-flex h-10 flex-1 items-center justify-center rounded border border-dashed border-stone-300 text-stone-500">
                    پیش‌نمایش فایل
                  </span>
                ) : null}
                {s.showDielineFileName ? (
                  <span className="rounded border border-dashed border-stone-300 px-2 py-1 text-stone-600">نام فایل</span>
                ) : null}
                {s.showDielineFileType ? (
                  <span className="rounded border border-dashed border-stone-300 px-2 py-1 text-stone-600">نوع</span>
                ) : null}
                {s.showDielineFileSize ? (
                  <span className="rounded border border-dashed border-stone-300 px-2 py-1 text-stone-600">حجم</span>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {hasFooter ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 pt-2 text-stone-500">
          <span>
            {s.showFooterBranding ? "برندینگ" : null}
            {s.showFooterBranding && s.showFooterVersion ? " · " : ""}
            {s.showFooterVersion ? "نسخه" : null}
            {s.customFooterText ? ` · ${s.customFooterText}` : ""}
          </span>
          {s.showFooterPrintDate ? <span>چاپ‌شده در …</span> : null}
        </div>
      ) : null}

      {!hasHeader && !hasBody && !hasFooter ? (
        <p className="py-8 text-center text-stone-400">
          همهٔ بخش‌ها خاموش‌اند — برگهٔ چاپی خالی تولید می‌شود.
        </p>
      ) : null}

      {s.hideEmptyFields ? (
        <p className="mt-3 rounded bg-stone-50 p-2 text-center text-stone-500">
          فیلدهای خالی هر قالب در چاپ نهایی حذف می‌شوند
        </p>
      ) : null}
    </div>
  )
}

export function PrintSettingsForm({ initialSettings, previewTemplateId }: PrintSettingsFormProps) {
  const router = useRouter()
  const { toast } = useToast()
  const [settings, setSettings] = useState<PrintSettingsDto>(initialSettings)
  const [saving, setSaving] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  function patchToggle(key: keyof PrintSettingsDto, value: boolean): void {
    setSettings((current) => ({ ...current, [key]: value }))
  }

  function patchText(key: "customHeaderText" | "customFooterText", value: string): void {
    setSettings((current) => ({ ...current, [key]: value.trim() === "" ? null : value }))
  }

  async function persist(next: PrintSettingsDto, successTitle: string): Promise<void> {
    setServerError(null)
    setSaving(true)
    try {
      const response = await fetch("/api/settings/print", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      })
      const body = (await response.json().catch(() => null)) as
        | { success: boolean; error?: string }
        | null

      if (!response.ok || !body || body.success !== true) {
        setServerError(body?.error ?? "ذخیرهٔ تنظیمات چاپ ناموفق بود")
        return
      }

      setSettings(next)
      toast({
        title: successTitle,
        description: "تنظیمات در همهٔ برگه‌های چاپ (/print) اعمال شد",
      })
      router.refresh()
    } catch {
      setServerError("ارتباط با سرور برقرار نشد؛ اتصال شبکه را بررسی کنید")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-4">
        {serverError ? (
          <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
            {serverError}
          </div>
        ) : null}

        {TOGGLE_GROUPS.map((group) => (
          <fieldset key={group.title} className="rounded-lg border p-4">
            <legend className="px-1 text-sm font-medium">{group.title}</legend>
            {group.description ? (
              <p className="mb-1 text-xs leading-6 text-muted-foreground">{group.description}</p>
            ) : null}
            <div className="divide-y divide-border/60 first:divide-y-0">
              {group.items.map((item) => (
                <ToggleRow
                  key={item.key}
                  label={item.label}
                  hint={item.hint}
                  checked={Boolean(settings[item.key])}
                  disabled={saving}
                  onCheckedChange={(checked) => patchToggle(item.key, checked)}
                />
              ))}
            </div>
          </fieldset>
        ))}

        <fieldset className="rounded-lg border p-4 space-y-3">
          <legend className="px-1 text-sm font-medium">متن سفارشی</legend>
          <div className="space-y-1.5">
            <Label htmlFor="customHeaderText" className="text-sm font-medium">
              متن سفارشی سربرگ
            </Label>
            <Input
              id="customHeaderText"
              value={settings.customHeaderText ?? ""}
              onChange={(event) => patchText("customHeaderText", event.target.value)}
              maxLength={MAX_CUSTOM_PRINT_TEXT_LENGTH}
              placeholder="اختیاری — زیر عنوان سند چاپ می‌شود"
              disabled={saving}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="customFooterText" className="text-sm font-medium">
              متن سفارشی پاورقی
            </Label>
            <Input
              id="customFooterText"
              value={settings.customFooterText ?? ""}
              onChange={(event) => patchText("customFooterText", event.target.value)}
              maxLength={MAX_CUSTOM_PRINT_TEXT_LENGTH}
              placeholder="اختیاری — در پاورقی برگه چاپ می‌شود"
              disabled={saving}
            />
          </div>
        </fieldset>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => void persist({ ...PRINT_SETTINGS_DEFAULTS }, "به پیش‌فرض بازنشانی شد")}
            disabled={saving}
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            بازنشانی به پیش‌فرض
          </Button>
          <Button
            type="button"
            onClick={() => void persist(settings, "تنظیمات چاپ ذخیره شد")}
            disabled={saving}
          >
            {saving ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                در حال ذخیره…
              </>
            ) : (
              <>
                <Save className="size-4" aria-hidden="true" />
                ذخیرهٔ تنظیمات چاپ
              </>
            )}
          </Button>
        </div>
      </div>

      <aside className="space-y-3 lg:sticky lg:top-6 lg:self-start">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">پیش‌نمایش چیدمان</h3>
          {previewTemplateId ? (
            <Button variant="ghost" size="sm" asChild>
              <Link href={`/print/template/${previewTemplateId}`} target="_blank">
                <ExternalLink className="size-4" aria-hidden="true" />
                برگهٔ چاپ واقعی
              </Link>
            </Button>
          ) : null}
        </div>
        <LayoutPreview settings={settings} />
        <p className="text-xs leading-6 text-muted-foreground">
          این پیش‌نمایش فقط ساختار و وضعیت Toggleها را نشان می‌دهد (بدون دادهٔ قالب)؛
          {previewTemplateId
            ? " خروجی واقعی با دادهٔ قالب در «برگهٔ چاپ واقعی» قابل مشاهده است."
            : " پس از ثبت نخستین قالب، می‌توانید خروجی واقعی را در صفحهٔ چاپ ببینید."}
        </p>
      </aside>
    </div>
  )
}
