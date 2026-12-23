"use client"

import { usePathname } from "next/navigation"

import { APP_NAME } from "@/lib/constants"
import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { ThemeToggle } from "@/components/theme-toggle"

/** نگاشت مسیر به عنوان بخش — فقط مسیرهای واقعی و پیاده‌سازی‌شده */
const SECTION_TITLES: Readonly<Record<string, string>> = {
  "/dashboard": "داشبورد",
  "/templates": "قالب‌ها",
  "/orders": "سفارش‌ها",
  "/invoices": "فاکتورها",
  "/customers": "مشتریان",
  "/archive": "بایگانی",
  "/categories": "دسته‌بندی‌ها",
  "/settings": "تنظیمات",
}

function resolveSectionTitle(pathname: string): string {
  if (SECTION_TITLES[pathname]) return SECTION_TITLES[pathname]
  const matched = Object.keys(SECTION_TITLES).find((href) => pathname.startsWith(`${href}/`))
  return matched ? SECTION_TITLES[matched] : APP_NAME
}

export function AppHeader() {
  const pathname = usePathname()
  const title = resolveSectionTitle(pathname)

  return (
    <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/80 md:px-6">
      <SidebarTrigger aria-label="باز و بسته کردن منوی کناری" />
      <Separator orientation="vertical" className="data-[orientation=vertical]:h-5" />
      <h1 className="text-sm font-semibold">{title}</h1>
      <div className="ms-auto">
        <ThemeToggle />
      </div>
    </header>
  )
}
