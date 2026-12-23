import { APP_NAME, APP_NAME_FA, APP_VERSION } from "@/lib/constants"
import type { PrintSettingsDto } from "@/lib/types"

interface PrintSheetHeaderProps {
  docTitle: string
  /** توضیح فیلتر چاپ گروهی — بخشی از بلوک عنوان و تابع همان Toggle */
  subtitle?: string
  printDate: Date
  /** نام کارگاه از تنظیمات واقعی (PART 7) — در صورت تنظیم نبودن نمایش داده نمی‌شود */
  workshopName?: string
  /** تنظیمات Toggle بخش‌های سربرگ (PART 13) */
  settings: PrintSettingsDto
}

/**
 * هدر برگهٔ چاپ — داخل جریان سند (نه position:fixed) تا در صفحات ادامهٔ یک
 * قالبِ بلند، محتوای واقعی هرگز زیر آن نرود؛ هر قالب از صفحهٔ تازه شروع می‌شود.
 * نام کارگاه (در صورت تنظیم در بخش تنظیمات) به‌عنوان صادرکنندهٔ سند نمایش داده می‌شود.
 * (PART 13) هر بخش با Toggle مستقل تنظیمات چاپ کنترل می‌شود:
 * عنوان سند / زیرعنوان مدیریت / متای چاپ / متن سفارشی سربرگ.
 */
export function PrintSheetHeader({ docTitle, subtitle, printDate, workshopName, settings }: PrintSheetHeaderProps) {
  const hasLeftBlock =
    settings.showPageTitle || settings.showManagementSubtitle || settings.customHeaderText !== null
  // سربرگِ کاملاً خالی (همهٔ Toggleها خاموش و بدون نام کارگاه) اصلاً رندر نمی‌شود
  if (!hasLeftBlock && !settings.showTopPrintMeta && !workshopName) return null

  return (
    <header className="print-sheet-header">
      <div>
        {settings.showPageTitle ? <h1 className="print-doc-title">{docTitle}</h1> : null}
        {settings.showPageTitle && subtitle ? <p className="print-doc-subtitle">{subtitle}</p> : null}
        {workshopName ? <p className="print-doc-workshop">{workshopName}</p> : null}
        {settings.showManagementSubtitle ? <p className="print-doc-subtitle">{APP_NAME_FA}</p> : null}
        {settings.customHeaderText ? <p className="print-doc-subtitle">{settings.customHeaderText}</p> : null}
      </div>
      {settings.showTopPrintMeta ? (
        <p className="print-doc-date">
          تاریخ چاپ:
          <br />
          {new Date(printDate).toLocaleString("fa-IR", {
            dateStyle: "short",
            timeStyle: "short",
          })}
        </p>
      ) : null}
    </header>
  )
}

interface PrintSheetFooterProps {
  printDate: Date
  /** تلفن/آدرس کارگاه از تنظیمات واقعی — در صورت تنظیم نبودن نمایش داده نمی‌شود */
  workshopPhone?: string
  workshopAddress?: string
  /** تنظیمات Toggle بخش‌های پاورقی (PART 13) */
  settings: PrintSettingsDto
}

/**
 * فوتر برگهٔ چاپ — مشخصات تماس کارگاه (در صورت تنظیم) + شناسهٔ سند و نسخهٔ برنامه.
 * (PART 13) برندینگ / نسخه / تاریخ چاپ / متن سفارشی هرکدام Toggle مستقل دارند.
 */
export function PrintSheetFooter({ printDate, workshopPhone, workshopAddress, settings }: PrintSheetFooterProps) {
  const contactParts = [workshopPhone, workshopAddress].filter((part) => part && part.trim() !== "")

  const brandingParts: string[] = []
  if (settings.showFooterBranding) {
    if (contactParts.length > 0) brandingParts.push(contactParts.join(" — "))
    brandingParts.push(APP_NAME_FA)
  }
  if (settings.showFooterVersion) {
    brandingParts.push(`نسخه ${APP_VERSION}`)
  }

  const hasAnyContent =
    brandingParts.length > 0 || settings.customFooterText !== null || settings.showFooterPrintDate

  if (!hasAnyContent) return null

  return (
    <footer className="print-sheet-footer">
      <span>
        {brandingParts.length > 0 ? `${brandingParts.join(" · ")}${settings.customFooterText ? " · " : ""}` : ""}
        {settings.customFooterText ?? ""}
      </span>
      {settings.showFooterBranding ? <span dir="ltr">{APP_NAME}</span> : <span />}
      {settings.showFooterPrintDate ? (
        <span>چاپ‌شده در {new Date(printDate).toLocaleDateString("fa-IR")}</span>
      ) : (
        <span />
      )}
    </footer>
  )
}
