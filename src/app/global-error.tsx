"use client"

/**
 * مرز خطای سراسری (global-error) — فقط وقتی خطا از خود layout ریشه یا خارج از
 * مرزهای خطای بخش‌ها بالا بیاید رندر می‌شود. چون جایگزین کل سند HTML می‌شود،
 * باید خودش <html> و <body> را بسازد (مطابق قرارداد Next.js).
 * پیام کاربر فارسی و RTL است؛ جزئیات فنی خطا فقط در کنسول ثبت می‌شود.
 */
import { useEffect } from "react"
import { RotateCcw, TriangleAlert } from "lucide-react"

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error("[global] خطای غیرمنتظره:", error)
  }, [error])

  return (
    <html lang="fa" dir="rtl">
      <body
        style={{
          minHeight: "100dvh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "12px",
          padding: "24px",
          background: "#ffffff",
          color: "#1c1917",
          fontFamily: "Vazirmatn, Tahoma, sans-serif",
          textAlign: "center",
        }}
      >
        <div
          role="alert"
          style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "12px", maxWidth: "26rem" }}
        >
          <TriangleAlert style={{ width: 32, height: 32, color: "#b91c1c" }} aria-hidden="true" />
          <h2 style={{ fontSize: "1.05rem", fontWeight: 700, margin: 0 }}>خطای غیرمنتظره در برنامه</h2>
          <p style={{ fontSize: "0.875rem", lineHeight: 1.8, color: "#57534e", margin: 0 }}>
            در اجرای برنامه مشکلی پیش آمد. می‌توانید دوباره تلاش کنید؛ در صورت تکرار، صفحه را رفرش کنید.
          </p>
          <button
            onClick={reset}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              padding: "8px 16px",
              borderRadius: "8px",
              border: "1px solid #d6d3d1",
              background: "#ffffff",
              color: "#1c1917",
              fontSize: "0.875rem",
              cursor: "pointer",
            }}
          >
            <RotateCcw style={{ width: 16, height: 16 }} aria-hidden="true" />
            تلاش دوباره
          </button>
        </div>
      </body>
    </html>
  )
}
