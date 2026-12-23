import type { Metadata } from "next"
import { Vazirmatn } from "next/font/google"

import { APP_DESCRIPTION, APP_NAME, APP_NAME_FA } from "@/lib/constants"
import { ThemeProvider } from "@/components/theme-provider"

import "./globals.css"

/** فونت فارسی وزیرمتن — Self-hosted از طریق next/font */
const vazirmatn = Vazirmatn({
  subsets: ["arabic", "latin"],
  variable: "--font-vazirmatn",
  display: "swap",
})

export const metadata: Metadata = {
  title: {
    default: `${APP_NAME} | ${APP_NAME_FA}`,
    template: `%s | ${APP_NAME}`,
  },
  description: APP_DESCRIPTION,
}

/**
 * Layout ریشه — حداقلی: فقط سند HTML، فونت، تم و skip-link.
 * پوستهٔ برنامه (سایدبار/هدر) در Route Group «(main)» است تا صفحات چاپ
 * («/print/*») کاملاً مستقل از UI معمولی رندر شوند.
 */
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <body className={`${vazirmatn.variable} font-sans`}>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          {children}
        </ThemeProvider>
      </body>
    </html>
  )
}
