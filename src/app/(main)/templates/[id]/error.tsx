"use client"

/**
 * حالت خطای رندر صفحهٔ جزئیات قالب — با امکان تلاش دوباره.
 * جزئیات فنی خطا فقط در کنسول ثبت می‌شود.
 */
import { useEffect } from "react"
import { AlertCircle, RotateCcw } from "lucide-react"

import { Button } from "@/components/ui/button"

export default function TemplateDetailError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error("[template-detail] خطای رندر جزئیات:", error)
  }, [error])

  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-xl border border-destructive/40 bg-destructive/10 px-6 py-16 text-center"
    >
      <AlertCircle className="size-8 text-destructive" aria-hidden="true" />
      <h2 className="text-base font-semibold">خطا در نمایش جزئیات قالب</h2>
      <p className="max-w-sm text-sm leading-7 text-muted-foreground">
        در بارگذاری این قالب مشکلی پیش آمد. می‌توانید دوباره تلاش کنید یا به فهرست قالب‌ها بازگردید.
      </p>
      <Button onClick={reset} variant="outline" size="sm">
        <RotateCcw className="size-4" aria-hidden="true" />
        تلاش دوباره
      </Button>
    </div>
  )
}
