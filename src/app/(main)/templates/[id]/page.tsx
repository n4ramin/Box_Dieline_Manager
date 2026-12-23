import { cache } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowRight, Banknote, CalendarDays, FileBox, Ruler, StickyNote } from "lucide-react"

import { db } from "@/lib/db"
import { TEMPLATE_STATUS_LABELS, type TemplateStatusValue } from "@/lib/constants"
import { calculateAreaM2, resolveEffectiveRates, TEMPLATE_PRICING_FALLBACK_QUANTITY } from "@/lib/pricing"
import { getPricingDefaults } from "@/lib/settings"
import { idParamSchema } from "@/lib/validation"
import { formatMoney } from "@/lib/utils"
import type { CategoryOption, TemplateWithCategoryAndFullFile } from "@/lib/types"
import { DielineFileManager } from "@/components/templates/dieline-file-manager"
import { TemplateDetailActions } from "@/components/templates/template-detail-actions"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

/// دادهٔ صفحه به رکورد زندهٔ دیتابیس وابسته است
export const dynamic = "force-dynamic"

interface TemplateDetailPageProps {
  params: Promise<{ id: string }>
}

/** بارگذاری با کش درخواست — همان داده بین metadata و بدنهٔ صفحه دوباره‌خوانی نمی‌شود */
const loadTemplate = cache(
  async (id: string): Promise<TemplateWithCategoryAndFullFile | null> => {
    const parsed = idParamSchema.safeParse(id)
    if (!parsed.success) return null
    return db.template.findUnique({
      where: { id: parsed.data },
      include: { category: true, dielineFile: true },
    })
  },
)

export async function generateMetadata({ params }: TemplateDetailPageProps): Promise<Metadata> {
  const { id } = await params
  const template = await loadTemplate(id)
  // notFound در generateMetadata (پیش از شروع استریم پاسخ) تضمین می‌کند وضعیت HTTP واقعاً ۴۰۴ باشد
  if (!template) notFound()
  return { title: template.name }
}

const STATUS_BADGE_VARIANT: Record<TemplateStatusValue, "default" | "secondary" | "outline"> = {
  ACTIVE: "default",
  DRAFT: "secondary",
  ARCHIVED: "outline",
}

export default async function TemplateDetailPage({ params }: TemplateDetailPageProps) {
  const { id } = await params
  const template = await loadTemplate(id)
  if (!template) notFound()

  const categories: CategoryOption[] = await db.category.findMany({
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  })

  // فقط فیلدهای امن به مرز کلاینت پاس داده می‌شود (بدون storagePath/previewPath)
  const safeTemplate = {
    id: template.id,
    name: template.name,
    code: template.code,
    quantity: template.quantity,
    length: template.length,
    width: template.width,
    height: template.height,
    note: template.note,
    status: template.status,
    categoryId: template.categoryId,
    materialPricePerM2: template.materialPricePerM2,
    laborCost: template.laborCost,
    profitPercent: template.profitPercent,
  }

  // نرخ‌های مؤثر قیمت‌گذاری (نرخ اختصاصی قالب یا پیش‌فرض کارگاه) برای نمایش تفکیک قیمت
  const pricingDefaults = await getPricingDefaults()
  const effectiveRates = resolveEffectiveRates(
    {
      materialPricePerM2: template.materialPricePerM2,
      laborCost: template.laborCost,
      profitPercent: template.profitPercent,
    },
    pricingDefaults,
  )
  const pricingQuantityBasis = template.quantity ?? TEMPLATE_PRICING_FALLBACK_QUANTITY
  const areaPerUnitM2 = calculateAreaM2(template.length, template.width, template.height, 1)
  const totalAreaM2 = calculateAreaM2(template.length, template.width, template.height, pricingQuantityBasis)

  /** نمایش یک نرخ با منشأ واقعی آن (اختصاصی قالب یا پیش‌فرض کارگاه) */
  const rateRows = [
    {
      label: "نرخ مقوا",
      value: effectiveRates.materialPricePerM2,
      isOverride: template.materialPricePerM2 !== null,
      unit: "ریال/m²",
    },
    {
      label: "اجرت",
      value: effectiveRates.laborCost,
      isOverride: template.laborCost !== null,
      unit: "ریال",
    },
    {
      label: "درصد سود",
      value: effectiveRates.profitPercent,
      isOverride: template.profitPercent !== null,
      unit: "٪",
    },
  ]

  const dimensions = [
    { label: "طول", value: template.length },
    { label: "عرض", value: template.width },
    { label: "ارتفاع", value: template.height },
  ]

  return (
    <div className="space-y-6">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ms-2 mb-3 text-muted-foreground">
          <Link href="/templates">
            <ArrowRight className="size-4" aria-hidden="true" />
            بازگشت به فهرست قالب‌ها
          </Link>
        </Button>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold">{template.name}</h1>
              <Badge variant={STATUS_BADGE_VARIANT[template.status as TemplateStatusValue]}>
                {TEMPLATE_STATUS_LABELS[template.status as TemplateStatusValue] ?? template.status}
              </Badge>
              {template.code ? (
                <span dir="auto" className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                  کد: {template.code}
                </span>
              ) : null}
            </div>
            <p className="text-sm text-muted-foreground">
              {template.category ? `دسته‌بندی: ${template.category.name}` : "بدون دسته‌بندی"}
            </p>
          </div>
          <TemplateDetailActions
            template={safeTemplate}
            categories={categories}
            redirectTo="/templates"
            pricingDefaults={pricingDefaults}
          />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Ruler className="size-4 text-muted-foreground" aria-hidden="true" />
              مشخصات قالب
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              {dimensions.map((dimension) => (
                <div key={dimension.label} className="rounded-md border p-3">
                  <p className="text-xs text-muted-foreground">{dimension.label}</p>
                  <p dir="ltr" className="mt-1 text-left text-lg font-semibold tabular-nums">
                    {dimension.value.toLocaleString("fa-IR")}
                    <span className="ms-1 text-xs font-normal text-muted-foreground">mm</span>
                  </p>
                </div>
              ))}
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <div>
                <dt className="text-muted-foreground">تعداد سفارش</dt>
                <dd className="mt-0.5 font-medium tabular-nums">
                  {template.quantity !== null ? template.quantity.toLocaleString("fa-IR") : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">کد قالب</dt>
                <dd dir="auto" className="mt-0.5 font-medium">
                  {template.code ?? "—"}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">دسته‌بندی</dt>
                <dd className="mt-0.5 font-medium">{template.category?.name ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">وضعیت</dt>
                <dd className="mt-0.5">
                  <Badge variant={STATUS_BADGE_VARIANT[template.status as TemplateStatusValue]}>
                    {TEMPLATE_STATUS_LABELS[template.status as TemplateStatusValue] ?? template.status}
                  </Badge>
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <StickyNote className="size-4 text-muted-foreground" aria-hidden="true" />
              یادداشت
            </CardTitle>
          </CardHeader>
          <CardContent>
            {template.note ? (
              <p className="whitespace-pre-wrap text-sm leading-7">{template.note}</p>
            ) : (
              <p className="text-sm text-muted-foreground">یادداشتی برای این قالب ثبت نشده است.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileBox className="size-4 text-muted-foreground" aria-hidden="true" />
              فایل خط‌برش
            </CardTitle>
          </CardHeader>
          <CardContent>
            <DielineFileManager templateId={template.id} templateName={template.name} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Banknote className="size-4 text-muted-foreground" aria-hidden="true" />
              قیمت‌گذاری
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {template.calculatedPrice !== null ? (
              <>
                <div className="rounded-md border bg-muted/40 p-4">
                  <p className="text-xs text-muted-foreground">قیمت محاسبه‌شدهٔ کل اجرا</p>
                  <p dir="ltr" className="mt-1 text-left text-2xl font-bold tabular-nums">
                    {formatMoney(template.calculatedPrice)}
                    <span className="ms-1 text-sm font-normal text-muted-foreground">ریال</span>
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    برای <span className="tabular-nums">{pricingQuantityBasis.toLocaleString("fa-IR")}</span> جعبه
                    {template.quantity === null ? " (تعداد ثبت نشده — محاسبه برای تک جعبه)" : ""}
                  </p>
                </div>

                <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                  <div>
                    <dt className="text-muted-foreground">مساحت هر جعبه</dt>
                    <dd dir="ltr" className="mt-0.5 text-left font-medium tabular-nums">
                      {formatMoney(areaPerUnitM2)} m²
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">مساحت کل اجرا</dt>
                    <dd dir="ltr" className="mt-0.5 text-left font-medium tabular-nums">
                      {formatMoney(totalAreaM2)} m²
                    </dd>
                  </div>
                </dl>

                <dl className="space-y-2 border-t pt-3 text-sm">
                  {rateRows.map((rate) => (
                    <div key={rate.label} className="flex flex-wrap items-center justify-between gap-2">
                      <dt className="text-muted-foreground">
                        {rate.label}
                        <span
                          className={
                            rate.isOverride
                              ? "ms-2 rounded bg-primary/10 px-1.5 py-0.5 text-[10px] text-primary"
                              : "ms-2 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground"
                          }
                        >
                          {rate.isOverride ? "اختصاصی قالب" : "پیش‌فرض کارگاه"}
                        </span>
                      </dt>
                      <dd dir="ltr" className="text-left font-medium tabular-nums">
                        {formatMoney(rate.value)} {rate.unit}
                      </dd>
                    </div>
                  ))}
                </dl>

                <p className="text-xs leading-6 text-muted-foreground">
                  قیمت در آخرین ذخیرهٔ قالب با فرمول مساحت × نرخ + اجرت و ضریب سود محاسبه و ذخیره شده است؛
                  تغییر نرخ‌های پیش‌فرض تنظیمات، این مقدار را retrospective تغییر نمی‌دهد.
                </p>
              </>
            ) : (
              <p className="text-sm leading-7 text-muted-foreground">
                قیمت‌گذاری برای این قالب ثبت نشده است — نرخ مقوا یا اجرت را در فرم ویرایش قالب
                (یا نرخ پیش‌فرض را در تنظیمات) وارد کنید تا قیمت به‌صورت خودکار محاسبه شود.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarDays className="size-4 text-muted-foreground" aria-hidden="true" />
              اطلاعات ثبت
            </CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground">تاریخ ثبت</dt>
                <dd className="mt-0.5 font-medium">{new Date(template.createdAt).toLocaleString("fa-IR")}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">آخرین به‌روزرسانی</dt>
                <dd className="mt-0.5 font-medium">{new Date(template.updatedAt).toLocaleString("fa-IR")}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-muted-foreground">شناسهٔ قالب</dt>
                <dd dir="ltr" className="mt-0.5 break-all text-left font-medium tabular-nums">
                  {template.id}
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
