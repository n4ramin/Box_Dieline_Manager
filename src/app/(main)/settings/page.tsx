import type { Metadata } from "next"
import { AlertCircle, CheckCircle2, Printer, Store, XCircle } from "lucide-react"

import { APP_DESCRIPTION, APP_NAME, APP_NAME_FA, APP_VERSION } from "@/lib/constants"
import { db } from "@/lib/db"
import { getPrintSettingsRecord } from "@/lib/print"
import { getPricingDefaults, getWorkshopProfileRecord } from "@/lib/settings"
import { WorkshopSettingsForm } from "@/components/settings/workshop-settings-form"
import { PrintSettingsForm } from "@/components/settings/print-settings-form"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"

/// صفحه به داده زنده دیتابیس وابسته است؛ باید در هر درخواست، سمت سرور رندر شود
export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "تنظیمات",
}

interface SettingsInfo {
  databaseStatus: "connected" | "disconnected"
  databaseUrl: string
  environment: string
  runtime: string
  processUptimeSeconds: number
}

async function loadSettingsInfo(): Promise<SettingsInfo> {
  let databaseStatus: SettingsInfo["databaseStatus"] = "disconnected"
  try {
    await db.$queryRaw`SELECT 1`
    databaseStatus = "connected"
  } catch {
    databaseStatus = "disconnected"
  }

  return {
    databaseStatus,
    databaseUrl: process.env.DATABASE_URL ?? "تعریف‌نشده",
    environment: process.env.NODE_ENV === "production" ? "production" : "development",
    runtime: `Node.js ${process.version}`,
    processUptimeSeconds: Math.floor(process.uptime()),
  }
}

function InfoRow({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className={`text-sm font-medium ${mono ? "font-mono text-xs" : ""}`} dir={mono ? "ltr" : "auto"}>
        {value}
      </span>
    </div>
  )
}

/**
 * تنظیمات — مشخصات کارگاه + نرخ‌های پیش‌فرض (PART 7/12) و تنظیمات خروجی چاپ
 * با Toggle مستقل هر بخش برگهٔ A4 (PART 13). همهٔ Toggleها مصرف‌کنندهٔ واقعی
 * (اسناد چاپ /print/*) دارند و در دیتابیس ذخیره می‌شوند؛ هیچ Toggle نمایشی‌ای نیست.
 */
export default async function SettingsPage() {
  let info: SettingsInfo | null = null
  let profile: Awaited<ReturnType<typeof getWorkshopProfileRecord>> | null = null
  let pricingDefaults: Awaited<ReturnType<typeof getPricingDefaults>> | null = null
  let printSettings: Awaited<ReturnType<typeof getPrintSettingsRecord>> | null = null
  let printPreviewTemplateId: string | null = null
  let loadError: string | null = null

  try {
    const [settingsInfo, workshopProfile, currentPricing, currentPrintSettings] = await Promise.all([
      loadSettingsInfo(),
      getWorkshopProfileRecord(),
      getPricingDefaults(),
      getPrintSettingsRecord(),
    ])
    info = settingsInfo
    profile = workshopProfile
    pricingDefaults = currentPricing
    printSettings = currentPrintSettings
    // لینک «برگهٔ چاپ واقعی» به نخستین قالب واقعی دیتابیس (جدیدترین رکورد) — بدون قالب، لینکی نیست
    const latestTemplate = await db.template.findFirst({
      orderBy: { createdAt: "desc" },
      select: { id: true },
    })
    printPreviewTemplateId = latestTemplate?.id ?? null
  } catch (error) {
    loadError = error instanceof Error ? error.message : "خطای ناشناخته در بارگذاری تنظیمات"
  }

  return (
    <div className="space-y-6">
      <section aria-label="معرفی بخش">
        <h2 className="text-xl font-bold tracking-tight">تنظیمات</h2>
        <p className="mt-1 text-sm leading-7 text-muted-foreground">
          مشخصات کارگاه را ویرایش کنید؛ این مقادیر در برگه‌های چاپ استفاده می‌شوند.
        </p>
      </section>

      {loadError ? (
        <Alert variant="destructive">
          <AlertCircle className="size-4" aria-hidden="true" />
          <AlertTitle>خطا در بارگذاری اطلاعات</AlertTitle>
          <AlertDescription>{loadError}</AlertDescription>
        </Alert>
      ) : null}

      {profile && pricingDefaults ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Store className="size-4 text-muted-foreground" aria-hidden="true" />
              مشخصات کارگاه و نرخ‌های پیش‌فرض
            </CardTitle>
            <CardDescription>
              نام، تلفن و آدرس کارگاه در هدر و فوتر برگه‌های چاپ (/print) نمایش داده می‌شود؛
              نرخ‌های پیش‌فرض مبنای قیمت‌گذاری خودکار قالب‌هاست
              {profile.updatedAt
                ? ` — آخرین ذخیره: ${new Date(profile.updatedAt).toLocaleString("fa-IR")}`
                : " — هنوز ذخیره‌ای انجام نشده است"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <WorkshopSettingsForm
              profile={{
                workshopName: profile.workshopName,
                workshopPhone: profile.workshopPhone,
                workshopAddress: profile.workshopAddress,
              }}
              pricingDefaults={pricingDefaults}
            />
          </CardContent>
        </Card>
      ) : null}

      {printSettings ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Printer className="size-4 text-muted-foreground" aria-hidden="true" />
              تنظیمات چاپ
            </CardTitle>
            <CardDescription>
              هر بخش برگهٔ A4 یک Toggle مستقل دارد؛ خاموش‌کردن هر بخش، آن را از همهٔ اسناد چاپ حذف می‌کند
              {printSettings.updatedAt
                ? ` — آخرین ذخیره: ${new Date(printSettings.updatedAt).toLocaleString("fa-IR")}`
                : " — هنوز ذخیره‌ای انجام نشده و پیش‌فرض‌ها فعال‌اند"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PrintSettingsForm
              initialSettings={printSettings}
              previewTemplateId={printPreviewTemplateId}
            />
          </CardContent>
        </Card>
      ) : null}

      {info ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">اطلاعات برنامه</CardTitle>
              <CardDescription>مشخصات نسخه جاری {APP_NAME}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <InfoRow label="نام برنامه" value={APP_NAME} />
              <Separator />
              <InfoRow label="عنوان فارسی" value={APP_NAME_FA} />
              <Separator />
              <InfoRow label="توضیح" value={APP_DESCRIPTION} />
              <Separator />
              <InfoRow label="نسخه" value={APP_VERSION} mono />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">محیط اجرا و دیتابیس</CardTitle>
              <CardDescription>وضعیت زنده زیرساخت برنامه</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm text-muted-foreground">وضعیت دیتابیس</span>
                {info.databaseStatus === "connected" ? (
                  <span className="inline-flex items-center gap-1.5 text-sm font-medium text-primary">
                    <CheckCircle2 className="size-4" aria-hidden="true" />
                    متصل
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-sm font-medium text-destructive">
                    <XCircle className="size-4" aria-hidden="true" />
                    قطع
                  </span>
                )}
              </div>
              <Separator />
              <InfoRow label="نوع دیتابیس" value="SQLite (Prisma ORM)" />
              <Separator />
              <InfoRow label="آدرس فایل دیتابیس" value={info.databaseUrl} mono />
              <Separator />
              <InfoRow label="محیط اجرا" value={info.environment} mono />
              <Separator />
              <InfoRow label="زمان اجرا (Runtime)" value={info.runtime} mono />
              <Separator />
              <InfoRow
                label="مدت کارکرد فرآیند سرور"
                value={`${info.processUptimeSeconds.toLocaleString("fa-IR")} ثانیه`}
              />
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  )
}
