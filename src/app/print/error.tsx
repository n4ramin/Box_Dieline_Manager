"use client"

/**
 * مرز خطای بخش چاپ — با امکان تلاش دوباره (reset).
 * جزئیات فنی خطا فقط در کنسول ثبت می‌شود و به کاربر نشت نمی‌کند.
 */
import { useEffect } from "react"
import Link from "next/link"
import { AlertCircle, RotateCcw } from "lucide-react"

import { Button } from "@/components/ui/button"

export default function PrintError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error("[print] خطای رندر صفحهٔ چاپ:", error)
  }, [error])

  return (
    <div
      role="alert"
      className="print-empty"
      style={{ borderColor: "color-mix(in oklab, #dc2626 40%, transparent)" }}
    >
      <AlertCircle className="mx-auto size-10 text-destructive" aria-hidden="true" />
      <h2>خطا در آماده‌سازی برگهٔ چاپ</h2>
      <p>
        در ساخت این سند مشکلی پیش آمد. می‌توانید دوباره تلاش کنید؛ در صورت تکرار، وضعیت اتصال به
        سرور را بررسی کنید.
      </p>
      <div className="print-controls no-print">
        <Button onClick={reset} variant="outline">
          <RotateCcw className="size-4" aria-hidden="true" />
          تلاش دوباره
        </Button>
        <Button variant="ghost" asChild>
          <Link href="/templates">بازگشت به فهرست قالب‌ها</Link>
        </Button>
      </div>
    </div>
  )
}
