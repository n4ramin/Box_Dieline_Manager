"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Archive, Boxes, ClipboardList, FolderOpen, LayoutDashboard, Receipt, Settings, Users } from "lucide-react"

import { APP_NAME, APP_NAME_FA, APP_VERSION } from "@/lib/constants"
import type { NavItem } from "@/lib/types"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar"

/** آیتم‌های ناوبری اصلی — هر آیتم به یک مسیر واقعی و پیاده‌سازی‌شده اشاره دارد */
const NAV_ITEMS: NavItem[] = [
  {
    href: "/dashboard",
    label: "داشبورد",
    tooltip: "داشبورد",
    icon: LayoutDashboard,
  },
  {
    href: "/templates",
    label: "قالب‌ها",
    tooltip: "قالب‌ها",
    icon: Boxes,
  },
  {
    href: "/orders",
    label: "سفارش‌ها",
    tooltip: "سفارش‌ها",
    icon: ClipboardList,
  },
  {
    href: "/invoices",
    label: "فاکتورها",
    tooltip: "فاکتورها",
    icon: Receipt,
  },
  {
    href: "/customers",
    label: "مشتریان",
    tooltip: "مشتریان",
    icon: Users,
  },
  {
    href: "/archive",
    label: "بایگانی",
    tooltip: "بایگانی",
    icon: Archive,
  },
  {
    href: "/categories",
    label: "دسته‌بندی‌ها",
    tooltip: "دسته‌بندی‌ها",
    icon: FolderOpen,
  },
  {
    href: "/settings",
    label: "تنظیمات",
    tooltip: "تنظیمات",
    icon: Settings,
  },
]

function isActivePathname(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`)
}

export function AppSidebar() {
  const pathname = usePathname()

  return (
    <Sidebar side="right" collapsible="icon">
      <SidebarHeader>
        <div className="flex items-center gap-2.5 px-2 py-1.5">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Boxes className="size-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 group-data-[collapsible=icon]:hidden">
            <p className="truncate text-sm font-bold leading-tight" dir="ltr">
              {APP_NAME}
            </p>
            <p className="truncate text-xs text-muted-foreground">{APP_NAME_FA}</p>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent>
        {/* nav landmark با برچسب فارسی — ناوبری اصلی برای فناوری‌های کمکی قابل شناسایی می‌شود */}
        <nav aria-label="ناوبری اصلی">
          <SidebarMenu>
            {NAV_ITEMS.map((item) => (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton
                  asChild
                  isActive={isActivePathname(pathname, item.href)}
                  tooltip={{ children: item.tooltip, side: "left" }}
                >
                  <Link href={item.href} aria-current={isActivePathname(pathname, item.href) ? "page" : undefined}>
                    <item.icon aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </nav>
      </SidebarContent>

      <SidebarFooter>
        <p className="px-2 py-1 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
          نسخه {APP_VERSION}
        </p>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  )
}
