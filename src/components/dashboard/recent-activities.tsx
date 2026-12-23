import Link from "next/link"
import { FileUp, History, PackagePlus, Pencil } from "lucide-react"
import type { LucideIcon } from "lucide-react"

import type { DashboardActivityAction, DashboardActivityItem } from "@/lib/types"
import { EmptyState } from "@/components/empty-state"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

interface ActivityMeta {
  icon: LucideIcon
  label: (templateName: string) => string
}

/** متن و آیکون هر نوع رویداد — رویدادها فقط از timestampهای واقعی دیتابیس می‌آیند */
const ACTIVITY_META: Record<DashboardActivityAction, ActivityMeta> = {
  template_created: {
    icon: PackagePlus,
    label: (name) => `قالب «${name}» ایجاد شد`,
  },
  template_updated: {
    icon: Pencil,
    label: (name) => `قالب «${name}» ویرایش شد`,
  },
  file_uploaded: {
    icon: FileUp,
    label: (name) => `فایل خط‌برش برای «${name}» بارگذاری شد`,
  },
}

interface RecentActivitiesProps {
  items: DashboardActivityItem[]
}

/**
 * بخش «فعالیت‌های اخیر» داشبورد — رویدادهای مشتق‌شده از timestampهای واقعی
 * قالب‌ها و فایل‌ها (ایجاد/ویرایش قالب، بارگذاری فایل)؛ هر رویداد به صفحهٔ
 * جزئیات همان قالب لینک است. بدون دادهٔ واقعی، این بخش خالی است.
 */
export function RecentActivities({ items }: RecentActivitiesProps) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="text-base">فعالیت‌های اخیر</CardTitle>
        <CardDescription>آخرین رویدادهای مرتبط با قالب‌ها بر اساس دادهٔ واقعی دیتابیس</CardDescription>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <EmptyState
            icon={History}
            title="فعالیتی ثبت نشده است"
            description="پس از ایجاد یا ویرایش قالب و بارگذاری فایل خط‌برش، رویدادهای واقعی در این بخش نمایش داده می‌شود."
          />
        ) : (
          <ol role="list" className="space-y-1">
            {items.map((item) => {
              const meta = ACTIVITY_META[item.action]
              return (
                <li key={item.key}>
                  <Link
                    href={`/templates/${item.templateId}`}
                    className="group flex items-start gap-3 rounded-md px-2 py-2.5 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label={`${meta.label(item.templateName)} — مشاهدهٔ جزئیات`}
                  >
                    <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-muted transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                      <meta.icon className="size-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm leading-6">{meta.label(item.templateName)}</span>
                      <span className="mt-0.5 block text-xs tabular-nums text-muted-foreground">
                        {new Date(item.at).toLocaleString("fa-IR", {
                          dateStyle: "short",
                          timeStyle: "short",
                        })}
                      </span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ol>
        )}
      </CardContent>
    </Card>
  )
}
