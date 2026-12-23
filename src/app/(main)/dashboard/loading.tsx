import { Skeleton } from "@/components/ui/skeleton"

/** اسکلت بارگذاری داشبورد — تا آماده شدن دادهٔ واقعی سرور (استریم Suspense) */
export default function DashboardLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="در حال بارگذاری داشبورد">
      <div className="space-y-2">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className="h-32 rounded-xl" />
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Skeleton className="h-72 rounded-xl lg:col-span-3" />
        <Skeleton className="h-72 rounded-xl lg:col-span-2" />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Skeleton className="h-64 rounded-xl lg:col-span-2" />
        <Skeleton className="h-64 rounded-xl lg:col-span-3" />
      </div>
    </div>
  )
}
