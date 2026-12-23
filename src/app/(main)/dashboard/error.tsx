"use client"

/**
 * حالت خطای رندر داشبورد — با امکان تلاش دوباره (reset).
 * خطاهای قابل پیش‌بینیِ خواندن دیتابیس داخل خود صفحه مدیریت می‌شوند؛ این مرز
 * برای خطاهای غیرمنتظرهٔ رندر است. جزئیات فنی فقط در کنسول ثبت می‌شود.
 */
import { useEffect } from "react"
import { AlertCircle, RotateCcw } from "lucide-react"

import { Button } from "@/components/ui/button"

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error("[dashboard] خطای رندر داشبورد:", error)
  }, [error])

  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-xl border border-destructive/40 bg-destructive/10 px-6 py-16 text-center"
    >
      <AlertCircle className="size-8 text-destructive" aria-hidden="true" />
      <h2 className="text-base font-semibold">خطا در بارگذاری داشبورد</h2>
      <p className="max-w-sm text-sm leading-7 text-muted-foreground">
        در نمایش این بخش مشکلی پیش آمد. می‌توانید دوباره تلاش کنید؛ در صورت تکرار، وضعیت اتصال به سرور را بررسی کنید.
      </p>
      <Button onClick={reset} variant="outline" size="sm">
        <RotateCcw className="size-4" aria-hidden="true" />
        تلاش دوباره
      </Button>
    </div>
  )
}
