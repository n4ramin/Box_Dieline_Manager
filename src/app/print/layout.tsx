import type { Metadata } from "next"

import "./print.css"

export const metadata: Metadata = {
  title: "چاپ",
}

/**
 * Layout مستقل چاپ — بدون سایدبار/هدر/پوستهٔ UI معمولی.
 * صفحات چاپ فقط در همین لایه رندر می‌شوند تا خروجی چاپ به UI برنامه وابسته نباشد.
 */
export default function PrintLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <div className="print-root" dir="rtl" lang="fa">
      <a
        href="#print-main"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-3 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        پرش به محتوای اصلی
      </a>
      <div id="print-main">{children}</div>
    </div>
  )
}
