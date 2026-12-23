import { cache } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { idParamSchema } from "@/lib/validation"
import { getPrintableTemplate, getPrintSettings } from "@/lib/print"
import { getWorkshopProfile } from "@/lib/settings"
import { PrintSheetFooter, PrintSheetHeader } from "@/components/print/print-chrome"
import { PrintControls } from "@/components/print/print-controls"
import { PrintableTemplateSection } from "@/components/print/printable-template-section"

/// دادهٔ صفحه به رکورد زندهٔ دیتابیس وابسته است
export const dynamic = "force-dynamic"

interface PrintTemplatePageProps {
  params: Promise<{ id: string }>
}

/** بارگذاری با کش درخواست — بین metadata و بدنهٔ صفحه دوباره‌خوانی نمی‌شود */
const loadPrintable = cache(async (id: string) => {
  const parsed = idParamSchema.safeParse(id)
  if (!parsed.success) return null
  return getPrintableTemplate(parsed.data)
})

export async function generateMetadata({ params }: PrintTemplatePageProps): Promise<Metadata> {
  const { id } = await params
  const template = await loadPrintable(id)
  // notFound در metadata (پیش از استریم) تضمین می‌کند وضعیت HTTP واقعاً ۴۰۴ باشد
  if (!template) notFound()
  return { title: `چاپ: ${template.name}` }
}

/** چاپ یک قالب — برگهٔ A4 مشخصات + پیش‌نمایش فایل، فقط از دادهٔ واقعی دیتابیس */
export default async function PrintTemplatePage({ params }: PrintTemplatePageProps) {
  const { id } = await params
  const template = await loadPrintable(id)
  if (!template) notFound()

  // مشخصات کارگاه و تنظیمات Toggle بخش‌ها از تنظیمات واقعی خوانده می‌شود
  const [printDate, workshop, printSettings] = await Promise.all([
    Promise.resolve(new Date()),
    getWorkshopProfile(),
    getPrintSettings(),
  ])

  return (
    <>
      <PrintControls
        backHref={`/templates/${template.id}`}
        backLabel="بازگشت به جزئیات قالب"
        note="پیش‌نمایش دقیق برگهٔ A4 — پس از زدن «چاپ»، همین سند با کیفیت چاپ خروجی گرفته می‌شود."
      />

      <article className="print-sheet" aria-label={`برگهٔ چاپ قالب ${template.name}`}>
        <PrintSheetHeader
          docTitle="برگهٔ مشخصات قالب"
          printDate={printDate}
          workshopName={workshop.workshopName || undefined}
          settings={printSettings}
        />
        <div className="print-sheet-body">
          <PrintableTemplateSection template={template} settings={printSettings} />
        </div>
        <PrintSheetFooter
          printDate={printDate}
          workshopPhone={workshop.workshopPhone || undefined}
          workshopAddress={workshop.workshopAddress || undefined}
          settings={printSettings}
        />
      </article>
    </>
  )
}
