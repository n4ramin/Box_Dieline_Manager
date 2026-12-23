import { CheckCircle2, XCircle } from "lucide-react"

import { APP_VERSION } from "@/lib/constants"
import type { DatabaseStatus } from "@/lib/types"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"

interface SystemStatusProps {
  databaseStatus: DatabaseStatus
  environment: string
  runtime: string
}

/**
 * نمایش وضعیت واقعی سیستم — مقادیر مستقیماً از Runtime و Prisma خوانده می‌شوند.
 */
export function SystemStatus({ databaseStatus, environment, runtime }: SystemStatusProps) {
  const isConnected = databaseStatus === "connected"

  const rows = [
    {
      label: "اتصال دیتابیس",
      value: isConnected ? "متصل" : "قطع",
      real: true as const,
    },
    { label: "نوع دیتابیس", value: "SQLite (Prisma ORM)", real: false as const },
    { label: "محیط اجرا", value: environment, real: false as const },
    { label: "زمان اجرا (Runtime)", value: runtime, real: false as const },
    { label: "نسخه برنامه", value: APP_VERSION, real: false as const },
  ]

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">وضعیت سیستم</CardTitle>
        <CardDescription>اطلاعات زنده محیط اجرا و دیتابیس</CardDescription>
      </CardHeader>
      <CardContent className="space-y-1">
        {rows.map((row, index) => (
          <div key={row.label}>
            {index > 0 ? <Separator className="my-3" /> : null}
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
              <span className="text-sm text-muted-foreground">{row.label}</span>
              {row.real ? (
                isConnected ? (
                  <span className="inline-flex items-center gap-1.5 text-sm font-medium text-primary">
                    <CheckCircle2 className="size-4" aria-hidden="true" />
                    {row.value}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-sm font-medium text-destructive">
                    <XCircle className="size-4" aria-hidden="true" />
                    {row.value}
                  </span>
                )
              ) : (
                <span className="min-w-0 text-sm font-medium [overflow-wrap:anywhere]" dir="auto">
                  {row.value}
                </span>
              )}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
