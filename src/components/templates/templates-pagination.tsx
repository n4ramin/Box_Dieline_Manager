"use client"

/**
 * صفحه‌بندی فهرست قالب‌ها — حرکت واقعی بین صفحات از طریق URL (داده در هر صفحه
 * مجدداً از دیتابیس خوانده می‌شود). وقتی فقط یک صفحه وجود دارد رندر نمی‌شود.
 */
import { useTransition } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { ChevronLeft, ChevronRight } from "lucide-react"

import { Button } from "@/components/ui/button"

interface TemplatesPaginationProps {
  page: number
  pageCount: number
  /** برچسب فهرست برای aria-label و پیام صفحه — پیش‌فرض: فهرست قالب‌ها */
  listLabel?: string
}

export function TemplatesPagination({ page, pageCount, listLabel = "فهرست قالب‌ها" }: TemplatesPaginationProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()

  if (pageCount <= 1) return null

  function goToPage(targetPage: number): void {
    if (targetPage < 1 || targetPage > pageCount || targetPage === page) return
    const params = new URLSearchParams(searchParams.toString())
    if (targetPage <= 1) {
      params.delete("page")
    } else {
      params.set("page", String(targetPage))
    }
    startTransition(() => {
      router.replace(`${pathname}?${params.toString()}`, { scroll: false })
    })
  }

  return (
    <nav aria-label={`صفحه‌بندی ${listLabel}`} className="flex items-center justify-between gap-3">
      <p className="text-sm text-muted-foreground" aria-live="polite">
        صفحهٔ {page.toLocaleString("fa-IR")} از {pageCount.toLocaleString("fa-IR")}
        {isPending ? "…" : ""}
      </p>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={page <= 1 || isPending}
          onClick={() => goToPage(page - 1)}
          aria-label="صفحهٔ قبلی"
        >
          <ChevronRight className="size-4" aria-hidden="true" />
          قبلی
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={page >= pageCount || isPending}
          onClick={() => goToPage(page + 1)}
          aria-label="صفحهٔ بعدی"
        >
          بعدی
          <ChevronLeft className="size-4" aria-hidden="true" />
        </Button>
      </div>
    </nav>
  )
}
