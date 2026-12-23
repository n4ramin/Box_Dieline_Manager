import { Skeleton } from "@/components/ui/skeleton"

/** اسکلت بارگذاری فهرست قالب‌ها — تا آماده شدن دادهٔ واقعی سرور */
export default function TemplatesLoading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="در حال بارگذاری فهرست قالب‌ها">
      <div className="flex flex-wrap items-center gap-2">
        <Skeleton className="h-9 min-w-52 flex-1" />
        <Skeleton className="h-9 w-28" />
      </div>
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-8 w-36" />
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-8 w-40" />
      </div>
      <div className="overflow-hidden rounded-lg border">
        <Skeleton className="h-11 w-full rounded-none border-b" />
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className="h-14 w-full rounded-none border-b" />
        ))}
      </div>
    </div>
  )
}
