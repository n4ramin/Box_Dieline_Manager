import Link from "next/link"
import { ArrowLeft, Boxes, FileText } from "lucide-react"

import { TEMPLATE_STATUS_LABELS, type TemplateStatusValue } from "@/lib/constants"
import type { RecentTemplateItem } from "@/lib/types"
import { EmptyState } from "@/components/empty-state"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

const STATUS_BADGE_VARIANT: Record<TemplateStatusValue, "default" | "secondary" | "outline"> = {
  ACTIVE: "default",
  DRAFT: "secondary",
  ARCHIVED: "outline",
}

interface RecentTemplatesProps {
  items: RecentTemplateItem[]
}

/**
 * بخش «قالب‌های اخیر» داشبورد — فهرست واقعی آخرین قالب‌های ثبت‌شده بر اساس
 * createdAt دیتابیس؛ هر آیتم به صفحهٔ جزئیات واقعی همان قالب لینک است.
 * در نبود داده، حالت خالیِ صادقانه نمایش داده می‌شود.
 */
export function RecentTemplates({ items }: RecentTemplatesProps) {
  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-start justify-between space-y-0">
        <div className="space-y-1.5">
          <CardTitle className="text-base">قالب‌های اخیر</CardTitle>
          <CardDescription>آخرین قالب‌های ثبت‌شده بر اساس تاریخ واقعی ثبت</CardDescription>
        </div>
        <Link
          href="/templates"
          className="inline-flex shrink-0 items-center gap-1 rounded-sm text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          مشاهدهٔ همه
          <ArrowLeft className="size-3.5" aria-hidden="true" />
        </Link>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <EmptyState
            icon={Boxes}
            title="هنوز قالبی ثبت نشده است"
            description="با ثبت اولین قالب از بخش «قالب‌ها»، آخرین قالب‌های افزوده‌شده در این بخش نمایش داده می‌شود."
          />
        ) : (
          <ul role="list" className="divide-y">
            {items.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/templates/${item.id}`}
                  className="group flex items-center justify-between gap-3 rounded-sm py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={`مشاهدهٔ جزئیات قالب ${item.name}`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium group-hover:underline">
                      {item.name}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                      {item.code ? (
                        <span dir="auto">{item.code}</span>
                      ) : (
                        "بدون کد"
                      )}
                      {" · "}
                      {item.categoryName ?? "بدون دسته‌بندی"}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    {item.hasFile ? (
                      <FileText
                        className="size-3.5 text-muted-foreground"
                        aria-label="دارای فایل خط‌برش پیوست"
                      />
                    ) : null}
                    <Badge variant={STATUS_BADGE_VARIANT[item.status as TemplateStatusValue] ?? "outline"}>
                      {TEMPLATE_STATUS_LABELS[item.status as TemplateStatusValue] ?? item.status}
                    </Badge>
                    <span className="hidden text-xs tabular-nums text-muted-foreground sm:inline">
                      {new Date(item.createdAt).toLocaleDateString("fa-IR")}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
