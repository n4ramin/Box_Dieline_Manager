import type { LucideIcon } from "lucide-react"

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  description?: string
}

/**
 * حالت خالی مشترک بخش‌ها — پیام صادقانه برای نبود داده واقعی.
 * عمداً هیچ دکمه یا Action ای ندارد؛ عملیات CRUD در PARTهای بعدی اضافه می‌شود.
 */
export function EmptyState({ icon: Icon, title, description }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-16 text-center">
      <div className="flex size-12 items-center justify-center rounded-full bg-muted">
        <Icon className="size-6 text-muted-foreground" aria-hidden="true" />
      </div>
      <h2 className="mt-4 text-base font-semibold">{title}</h2>
      {description ? (
        <p className="mt-2 max-w-sm text-sm leading-7 text-muted-foreground">{description}</p>
      ) : null}
    </div>
  )
}
