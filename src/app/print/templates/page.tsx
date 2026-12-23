import type { Metadata } from "next"
import Link from "next/link"
import { Boxes, Printer } from "lucide-react"

import { db } from "@/lib/db"
import { TEMPLATE_STATUS_LABELS } from "@/lib/constants"
import { getWorkshopProfile } from "@/lib/settings"
import { CUID_ID_PATTERN } from "@/lib/validation"
import { asTemplateStatus, getPrintableTemplates, getPrintSettings } from "@/lib/print"
import type { PrintableTemplatesFilter } from "@/lib/types"
import { PrintSheetFooter, PrintSheetHeader } from "@/components/print/print-chrome"
import { PrintControls } from "@/components/print/print-controls"
import { PrintableTemplateSection } from "@/components/print/printable-template-section"
import { Button } from "@/components/ui/button"

/// دادهٔ صفحه به رکوردهای زندهٔ دیتابیس وابسته است
export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "چاپ قالب‌ها",
}

type RawSearchParams = Record<string, string | string[] | undefined>

/** حداکثر طول عبارت جست‌وجوی چاپ — هماهنگ با whitelist فهرست قالب‌ها */
const MAX_PRINT_QUERY_LENGTH = 120

/**
 * خواندن محافظه‌کارانهٔ فیلترهای چاپ گروهی: هر پارامتر فقط در صورت معتبر بودن
 * ساختاری عبور می‌کند؛ پارامتر دست‌کاری‌شده به‌جای خطا نادیده گرفته می‌شود.
 */
function readPrintFilter(searchParams: RawSearchParams): PrintableTemplatesFilter {
  const pick = (key: string): string | undefined => {
    const value = searchParams[key]
    const first = Array.isArray(value) ? value[0] : value
    return typeof first === "string" && first.trim() !== "" ? first.trim() : undefined
  }

  const status = asTemplateStatus(pick("status"))

  const rawCategoryId = pick("categoryId")
  const categoryId = rawCategoryId !== undefined && CUID_ID_PATTERN.test(rawCategoryId)
    ? rawCategoryId
    : undefined

  const rawQ = pick("q")
  const q = rawQ !== undefined && rawQ.length <= MAX_PRINT_QUERY_LENGTH ? rawQ : undefined

  return { status, categoryId, q }
}

/** توضیح فارسی فیلتر فعال برای هدر سند چاپی */
async function describeFilter(filter: PrintableTemplatesFilter): Promise<string> {
  const parts: string[] = []
  parts.push(filter.status ? `وضعیت: ${TEMPLATE_STATUS_LABELS[filter.status]}` : "همهٔ وضعیت‌ها")
  if (filter.categoryId) {
    const category = await db.category.findUnique({
      where: { id: filter.categoryId },
      select: { name: true },
    })
    parts.push(`دسته‌بندی: ${category?.name ?? "نامشخص"}`)
  }
  if (filter.q) {
    parts.push(`جست‌وجو: «${filter.q}»`)
  }
  return parts.join(" · ")
}

/** چاپ گروهی — هر قالب یک برگهٔ A4 مستقل؛ بدون داده، حالت خالی واقعی */
export default async function PrintTemplatesPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>
}) {
  const rawParams = await searchParams
  const filter = readPrintFilter(rawParams)

  let templates: Awaited<ReturnType<typeof getPrintableTemplates>> = []
  let filterDescription = "همهٔ قالب‌ها"
  let workshopProfile: Awaited<ReturnType<typeof getWorkshopProfile>> | null = null
  let printSettings: Awaited<ReturnType<typeof getPrintSettings>> | null = null
  let loadError: string | null = null

  try {
    const [result, description, workshop, settings] = await Promise.all([
      getPrintableTemplates(filter),
      describeFilter(filter),
      getWorkshopProfile(),
      getPrintSettings(),
    ])
    templates = result
    filterDescription = description
    workshopProfile = workshop
    printSettings = settings
  } catch (error) {
    loadError = error instanceof Error ? error.message : "خطای ناشناخته در بارگذاری قالب‌ها"
  }

  if (loadError || printSettings === null) {
    return (
      <div className="print-empty" role="alert">
        <h2>خطا در بارگذاری قالب‌ها برای چاپ</h2>
        <p>{loadError ?? "خطا در بارگذاری تنظیمات چاپ"} — لطفاً صفحه را دوباره بارگذاری کنید.</p>
        <div className="print-controls no-print">
          <Button variant="outline" asChild>
            <Link href="/templates">بازگشت به فهرست قالب‌ها</Link>
          </Button>
        </div>
      </div>
    )
  }

  if (templates.length === 0) {
    return (
      <div className="print-empty">
        <Boxes className="mx-auto size-10 text-muted-foreground" aria-hidden="true" />
        <h2>قالبی برای چاپ وجود ندارد</h2>
        <p>
          {filter.status || filter.categoryId || filter.q
            ? "هیچ قالبی مطابق فیلتر فعلی یافت نشد؛ فیلترها را تغییر دهید یا همهٔ قالب‌ها را چاپ کنید."
            : "هنوز قالبی ثبت نشده است؛ پس از ثبت قالب از بخش «قالب‌ها» می‌توانید برگهٔ چاپ آن را بگیرید."}
        </p>
        <div className="print-controls no-print">
          <Button variant="outline" asChild>
            <Link href="/templates">
              <Printer className="size-4" aria-hidden="true" />
              بازگشت به فهرست قالب‌ها
            </Link>
          </Button>
        </div>
      </div>
    )
  }

  const printDate = new Date()
  const countNote = `${templates.length.toLocaleString("fa-IR")} قالب آمادهٔ چاپ — ${filterDescription}`

  return (
    <>
      <PrintControls backHref="/templates" backLabel="بازگشت به فهرست قالب‌ها" note={countNote} />

      {templates.map((template) => (
        <article
          key={template.id}
          className="print-sheet"
          aria-label={`برگهٔ چاپ قالب ${template.name}`}
        >
          <PrintSheetHeader
            docTitle="فهرست مشخصات قالب‌ها"
            subtitle={filterDescription}
            printDate={printDate}
            workshopName={workshopProfile?.workshopName || undefined}
            settings={printSettings}
          />
          <div className="print-sheet-body">
            <PrintableTemplateSection template={template} settings={printSettings} />
          </div>
          <PrintSheetFooter
            printDate={printDate}
            workshopPhone={workshopProfile?.workshopPhone || undefined}
            workshopAddress={workshopProfile?.workshopAddress || undefined}
            settings={printSettings}
          />
        </article>
      ))}
    </>
  )
}
