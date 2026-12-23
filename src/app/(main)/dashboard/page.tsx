import type { Metadata } from "next"
import Link from "next/link"
import { AlertCircle, Archive, ArrowLeft, Boxes, FolderOpen, LayoutDashboard, Settings } from "lucide-react"

import { db } from "@/lib/db"
import { getDashboardStats, getRecentActivities, getRecentTemplates } from "@/lib/stats"
import type {
  DashboardActivityItem,
  DashboardStats,
  DatabaseStatus,
  RecentTemplateItem,
} from "@/lib/types"
import { RecentActivities } from "@/components/dashboard/recent-activities"
import { RecentTemplates } from "@/components/dashboard/recent-templates"
import { StatsOverview } from "@/components/dashboard/stats-overview"
import { SystemStatus } from "@/components/dashboard/system-status"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

/// صفحه به داده زنده دیتابیس وابسته است؛ باید در هر درخواست، سمت سرور رندر شود
export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "داشبورد",
}

const QUICK_LINKS = [
  {
    href: "/templates",
    label: "قالب‌ها",
    description: "مدیریت کامل قالب‌ها، جست‌وجو و فایل خط‌برش",
    icon: Boxes,
  },
  {
    href: "/archive",
    label: "بایگانی",
    description: "قالب‌های بایگانی‌شده",
    icon: Archive,
  },
  {
    href: "/categories",
    label: "دسته‌بندی‌ها",
    description: "مدیریت دسته‌بندی قالب‌ها",
    icon: FolderOpen,
  },
  {
    href: "/settings",
    label: "تنظیمات",
    description: "اطلاعات برنامه و محیط اجرا",
    icon: Settings,
  },
] as const

interface DashboardData {
  stats: DashboardStats
  databaseStatus: DatabaseStatus
  recentTemplates: RecentTemplateItem[]
  recentActivities: DashboardActivityItem[]
}

async function loadDashboardData(): Promise<DashboardData> {
  let databaseStatus: DatabaseStatus = "disconnected"
  try {
    await db.$queryRaw`SELECT 1`
    databaseStatus = "connected"
  } catch {
    databaseStatus = "disconnected"
  }

  if (databaseStatus === "disconnected") {
    throw new Error("اتصال به دیتابیس برقرار نشد")
  }

  const [stats, recentTemplates, recentActivities] = await Promise.all([
    getDashboardStats(),
    getRecentTemplates(),
    getRecentActivities(),
  ])

  return { stats, databaseStatus, recentTemplates, recentActivities }
}

export default async function DashboardPage() {
  let data: DashboardData | null = null
  let loadError: string | null = null

  try {
    data = await loadDashboardData()
  } catch (error) {
    loadError = error instanceof Error ? error.message : "خطای ناشناخته در بارگذاری داده‌ها"
  }

  if (loadError || !data) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="size-4" aria-hidden="true" />
        <AlertTitle>خطا در بارگذاری داشبورد</AlertTitle>
        <AlertDescription>
          {loadError} — لطفاً اتصال دیتابیس را بررسی کرده و صفحه را دوباره بارگذاری کنید.
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <div className="space-y-6">
      <section aria-label="معرفی داشبورد">
        <h2 className="text-xl font-bold tracking-tight">نمای کلی سیستم</h2>
        <p className="mt-1 text-sm leading-7 text-muted-foreground">
          آمار و وضعیت لحظه‌ای «مدیریت قالب و خط‌برش جعبه» — تمام مقادیر مستقیماً از دیتابیس خوانده می‌شوند.
        </p>
      </section>

      <StatsOverview stats={data.stats} />

      <div className="grid gap-6 lg:grid-cols-5">
        {/* min-w-0: آیتم‌های گرید نباید از عرض موجود پهن‌تر شوند (محتوای نشکستنی) */}
        <div className="min-w-0 lg:col-span-3">
          <RecentTemplates items={data.recentTemplates} />
        </div>
        <div className="min-w-0 lg:col-span-2">
          <RecentActivities items={data.recentActivities} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="min-w-0 lg:col-span-2">
          <SystemStatus
            databaseStatus={data.databaseStatus}
            environment={process.env.NODE_ENV === "production" ? "production" : "development"}
            runtime={`Node.js ${process.version}`}
          />
        </div>

        <Card className="min-w-0 lg:col-span-3">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <LayoutDashboard className="size-4 text-muted-foreground" aria-hidden="true" />
              دسترسی سریع به بخش‌ها
            </CardTitle>
            <CardDescription>رفتن به بخش‌های پیاده‌سازی‌شده برنامه</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-3 sm:grid-cols-2">
              {QUICK_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="group flex items-center gap-3 rounded-lg border p-3 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                      <link.icon className="size-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">{link.label}</span>
                      <span className="block truncate text-xs text-muted-foreground">{link.description}</span>
                    </span>
                    <ArrowLeft className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
