"use client"

/**
 * حالت خطای رندر فهرست قالب‌ها — با امکان تلاش دوباره (reset).
 * جزئیات فنی خطا فقط در کنسول مرورگر/سرور ثبت می‌شود و به کاربر نشت نمی‌کند.
 */
import { useEffect } from "react"
import { AlertCircle, RotateCcw } from "lucide-react"

import { Button } from "@/components/ui/button"

export default function TemplatesError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error("[templates] خطای رندر فهرست:", error)
  }, [error])

  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-xl border border-destructive/40 bg-destructive/10 px-6 py-16 text-center"
    >
      <AlertCircle className="size-8 text-destructive" aria-hidden="true" />
      <h2 className="text-base font-semibold">خطا در بارگذاری قالب‌ها</h2>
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
