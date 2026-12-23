import Link from "next/link"
import {
  Archive,
  ArrowLeft,
  Boxes,
  CheckCircle2,
  FileText,
  FolderOpen,
  Pencil,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"

import type { DashboardStats } from "@/lib/types"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

interface StatsOverviewProps {
  stats: DashboardStats
}

interface StatItem {
  title: string
  value: number
  description: string
  icon: LucideIcon
  /** مقصد واقعی و پیاده‌سازی‌شده برای هر کارت */
  href: string
  linkLabel: string
}

/**
 * کارت‌های آماری داشبورد — هر مقدار یک COUNT واقعی روی SQLite است و هر کارت
 * به بخش واقعی و پیاده‌سازی‌شدهٔ همان آمار لینک می‌دهد. در شروع کار، مقادیر
 * صفرهای واقعی دیتابیس خالی‌اند (هیچ عدد ساختگی‌ای نمایش داده نمی‌شود).
 */
export function StatsOverview({ stats }: StatsOverviewProps) {
  const items: StatItem[] = [
    {
      title: "کل قالب‌ها",
      value: stats.templateCount,
      description: "همهٔ قالب‌های ثبت‌شده در سیستم",
      icon: Boxes,
      href: "/templates",
      linkLabel: "مشاهدهٔ فهرست همهٔ قالب‌ها",
    },
    {
      title: "قالب‌های فعال",
      value: stats.activeCount,
      description: "قالب‌های در وضعیت «فعال»",
      icon: CheckCircle2,
      href: "/templates?status=ACTIVE",
      linkLabel: "مشاهدهٔ قالب‌های فعال",
    },
    {
      title: "پیش‌نویس‌ها",
      value: stats.draftCount,
      description: "قالب‌های در وضعیت «پیش‌نویس»",
      icon: Pencil,
      href: "/templates?status=DRAFT",
      linkLabel: "مشاهدهٔ پیش‌نویس‌ها",
    },
    {
      title: "بایگانی‌شده",
      value: stats.archivedCount,
      description: "قالب‌های منتقل‌شده به بایگانی",
      icon: Archive,
      href: "/archive",
      linkLabel: "مشاهدهٔ بایگانی قالب‌ها",
    },
    {
      title: "فایل‌های خط‌برش",
      value: stats.fileCount,
      description: "فایل‌های پیوست‌شده به قالب‌ها",
      icon: FileText,
      href: "/templates",
      linkLabel: "مدیریت فایل‌ها از فهرست قالب‌ها",
    },
    {
      title: "دسته‌بندی‌ها",
      value: stats.categoryCount,
      description: "دسته‌بندی‌های تعریف‌شده برای قالب‌ها",
      icon: FolderOpen,
      href: "/categories",
      linkLabel: "مشاهدهٔ دسته‌بندی‌ها",
    },
  ]

  return (
    <section aria-label="آمار کلی سیستم" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {items.map((item) => (
        <Link
          key={item.title}
          href={item.href}
          aria-label={`${item.title}: ${item.value.toLocaleString("fa-IR")} — ${item.linkLabel}`}
          className="group rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <Card className="h-full transition-colors group-hover:border-primary/40 group-hover:bg-accent/40">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{item.title}</CardTitle>
              <item.icon className="size-4 text-muted-foreground" aria-hidden="true" />
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between gap-2">
                <p className="text-3xl font-bold tabular-nums">{item.value.toLocaleString("fa-IR")}</p>
                <ArrowLeft
                  className="size-4 shrink-0 text-muted-foreground opacity-0 transition-all group-hover:opacity-100 group-hover:-translate-x-0.5"
                  aria-hidden="true"
                />
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{item.description}</p>
            </CardContent>
          </Card>
        </Link>
      ))}
    </section>
  )
}
