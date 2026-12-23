import { Skeleton } from "@/components/ui/skeleton"

/** اسکلت بارگذاری بایگانی — تا آماده شدن دادهٔ واقعی سرور (استریم Suspense) */
export default function ArchiveLoading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="در حال بارگذاری بایگانی">
      <Skeleton className="h-4 w-64 max-w-full" />
      <div className="overflow-hidden rounded-lg border">
        <Skeleton className="h-11 w-full rounded-none border-b" />
        {Array.from({ length: 5 }).map((_, index) => (
          <Skeleton key={index} className="h-14 w-full rounded-none border-b" />
        ))}
      </div>
    </div>
  )
}
