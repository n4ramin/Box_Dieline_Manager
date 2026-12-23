import { TEMPLATE_STATUS_LABELS, type TemplateStatusValue } from "@/lib/constants"
import type { DielineFileDto, PrintableTemplate, PrintSettingsDto } from "@/lib/types"
import { formatFileSize, formatMoney } from "@/lib/utils"
import { PrintDielinePreview } from "@/components/print/print-dieline-preview"

/** برچسب خوانای نوع فایل برای سند چاپ */
function fileTypeLabel(file: DielineFileDto): string {
  switch (file.mimeType) {
    case "image/svg+xml":
      return "SVG"
    case "image/png":
      return "PNG"
    case "image/jpeg":
      return "JPG"
    case "application/pdf":
      return "PDF"
    default:
      return file.mimeType
  }
}

interface PrintableTemplateSectionProps {
  template: PrintableTemplate
  /** تنظیمات Toggle هر بخش برگه (PART 13) */
  settings: PrintSettingsDto
}

/**
 * محتوای چاپی یک قالب — همهٔ مقادیر مستقیماً از دیتابیس می‌آیند.
 * (PART 13) هر بخش برگه با Toggle مستقل تنظیمات چاپ کنترل می‌شود؛ با فعال بودن
 * hideEmptyFields، فیلدهای بدون مقدار واقعی (کد/تعداد/دسته‌بندی/توضیحات/فایل/
 * مشتری/قیمت) به‌طور کامل از سند حذف می‌شوند — هیچ «—» ساختگی چاپ نمی‌شود.
 * هر بلوک با break-inside: avoid محافظت شده تا محتوای مهم وسطشان قطع نشود؛
 * فقط متن توضیحات طولانی مجاز است بین صفحات ادامه یابد.
 */
export function PrintableTemplateSection({ template, settings }: PrintableTemplateSectionProps) {
  const hideEmpty = settings.hideEmptyFields

  const infoItems = [
    settings.showDimensions
      ? { key: "length", label: "طول (mm)", value: template.length.toLocaleString("fa-IR"), isEmpty: false }
      : null,
    settings.showDimensions
      ? { key: "width", label: "عرض (mm)", value: template.width.toLocaleString("fa-IR"), isEmpty: false }
      : null,
    settings.showDimensions
      ? { key: "height", label: "ارتفاع (mm)", value: template.height.toLocaleString("fa-IR"), isEmpty: false }
      : null,
    settings.showOrderQuantity
      ? {
          key: "quantity",
          label: "تعداد سفارش",
          value: template.quantity !== null ? template.quantity.toLocaleString("fa-IR") : "—",
          isEmpty: template.quantity === null,
        }
      : null,
    settings.showCategory
      ? { key: "category", label: "دسته‌بندی", value: template.categoryName ?? "—", isEmpty: template.categoryName === null }
      : null,
    settings.showCreatedDate
      ? {
          key: "createdAt",
          label: "تاریخ ثبت",
          value: new Date(template.createdAt).toLocaleDateString("fa-IR"),
          isEmpty: false,
        }
      : null,
    settings.showCustomer && template.customers.length > 0
      ? { key: "customers", label: "مشتری", value: template.customers.join("، "), isEmpty: false }
      : null,
    settings.showPrice && template.calculatedPrice !== null
      ? { key: "price", label: "قیمت کل", value: formatMoney(template.calculatedPrice), isEmpty: false }
      : null,
  ].filter((item): item is NonNullable<typeof item> => item !== null && !(hideEmpty && item.isEmpty))

  const showHeadBlock = settings.showTemplateName || (settings.showTemplateCode && (!hideEmpty || template.code !== null)) || settings.showStatusBadge

  const hasNoteBlock = settings.showDescription && (!hideEmpty || template.note !== null)
  // بخش فایل خط‌برش: Toggle بخش + قاعدهٔ پنهان‌سازی وقتی فایلی پیوست نیست
  const showDielineBlock = settings.showDielineSection && (!hideEmpty || template.file !== null)

  return (
    <section className="print-template" aria-label={`برگهٔ چاپ قالب ${template.name}`}>
      {showHeadBlock ? (
        <div className="print-template-head">
          <div>
            {settings.showTemplateName ? <h2 className="print-template-name">{template.name}</h2> : null}
            {settings.showTemplateCode && (!hideEmpty || template.code !== null) ? (
              <p className="print-template-code">
                کد قالب: <span dir="auto">{template.code ?? "—"}</span>
              </p>
            ) : null}
          </div>
          {settings.showStatusBadge ? (
            <span className="print-status" data-status={template.status}>
              {TEMPLATE_STATUS_LABELS[template.status as TemplateStatusValue] ?? template.status}
            </span>
          ) : null}
        </div>
      ) : null}

      {infoItems.length > 0 ? (
        <dl className="print-info-grid">
          {infoItems.map((item) => (
            <div key={item.key} className="print-info-item">
              <dt className="print-info-label">{item.label}</dt>
              <dd className="print-info-value">{item.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      {hasNoteBlock ? (
        <div className="print-note">
          <span className="print-section-title">توضیحات</span>
          {template.note ? (
            <p className="print-note-text">{template.note}</p>
          ) : (
            <p className="print-note-text">—</p>
          )}
        </div>
      ) : null}

      {showDielineBlock ? (
        <div className="print-preview">
          <span className="print-section-title">فایل خط‌برش</span>
          {template.file ? (
            <>
              {settings.showDielinePreview ? <PrintDielinePreview file={template.file} /> : null}
              {settings.showDielineFileName || settings.showDielineFileType || settings.showDielineFileSize ? (
                <p className="print-file-meta">
                  {settings.showDielineFileName ? <span dir="auto">{template.file.originalName}</span> : null}
                  {settings.showDielineFileType ? <span>{fileTypeLabel(template.file)}</span> : null}
                  {settings.showDielineFileSize ? <span>{formatFileSize(template.file.size)}</span> : null}
                </p>
              ) : null}
            </>
          ) : (
            <p className="print-preview-empty">فایل خط‌برشی برای این قالب پیوست نشده است.</p>
          )}
        </div>
      ) : null}
    </section>
  )
}
