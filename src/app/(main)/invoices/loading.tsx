import { Skeleton } from "@/components/ui/skeleton"

/** اسکلت بارگذاری فاکتورها — تا آماده شدن دادهٔ واقعی سرور (استریم Suspense) */
export default function InvoicesLoading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="در حال بارگذاری فاکتورها">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-6 w-24" />
          <Skeleton className="h-4 w-52 max-w-full" />
        </div>
        <Skeleton className="h-9 w-28" />
      </div>
      <div className="overflow-hidden rounded-lg border">
        <Skeleton className="h-11 w-full rounded-none border-b" />
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-14 w-full rounded-none border-b" />
        ))}
      </div>
    </div>
  )
}
