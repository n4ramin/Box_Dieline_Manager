import { Skeleton } from "@/components/ui/skeleton"

/** اسکلت بارگذاری تنظیمات — تا آماده شدن دادهٔ واقعی سرور (استریم Suspense) */
export default function SettingsLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="در حال بارگذاری تنظیمات">
      <div className="space-y-2">
        <Skeleton className="h-7 w-28" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="rounded-xl border">
        <div className="space-y-2 border-b p-6">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        <div className="space-y-4 p-6">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="space-y-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-9 w-full" />
            </div>
          ))}
          <Skeleton className="h-9 w-28" />
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-56 rounded-xl" />
        <Skeleton className="h-56 rounded-xl" />
      </div>
    </div>
  )
}
