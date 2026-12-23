"use client"

/**
 * کنترل‌های فهرست فاکتورها — جست‌وجوی زندهٔ متن، مرتب‌سازی و جهت، همه با پارامترهای
 * واقعی URL (داده در سرور دوباره خوانده می‌شود)؛ جست‌وجو با debounce تا هر حرف
 * درخواست سرور نسازد. دکمهٔ پاک‌کردن فیلترها فقط وقتی فیلتری فعال باشد ظاهر می‌شود.
 * الگوی جست‌وجو عیناً همان templates-toolbar است (hook مشترک useDebouncedValue).
 */
import { useEffect, useRef, useState, useTransition } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { ArrowDownWideNarrow, Loader2, RotateCcw, Search } from "lucide-react"

import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { INVOICE_SORT_FIELDS } from "@/lib/validation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

/** برچسب فارسی فیلدهای مرتب‌سازی (whitelist همان زد validation است) */
const SORT_FIELD_LABELS: Record<(typeof INVOICE_SORT_FIELDS)[number], string> = {
  createdAt: "زمان ثبت",
  issuedAt: "تاریخ صدور",
  amount: "مبلغ",
}

const SORT_DIR_LABELS = {
  desc: "نزولی",
  asc: "صعودی",
} as const

export function InvoiceListControls() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()

  const currentQ = searchParams.get("q") ?? ""
  const [searchInput, setSearchInput] = useState(currentQ)
  const debouncedSearch = useDebouncedValue(searchInput, 350)
  const lastAppliedQRef = useRef(currentQ)
  // جست‌وجوی زنده: پس از توقف تایپ، عبارت در URL نوشته و فهرست از سرور دوباره خوانده می‌شود
  useEffect(() => {
    const trimmed = debouncedSearch.trim()
    if (trimmed === lastAppliedQRef.current) return
    lastAppliedQRef.current = trimmed
    startTransition(() => {
      const params = new URLSearchParams(searchParams.toString())
      if (trimmed === "") {
        params.delete("q")
      } else {
        params.set("q", trimmed)
      }
      params.delete("page")
      router.replace(`${pathname}?${params.toString()}`, { scroll: false })
    })
  }, [debouncedSearch, searchParams, pathname, router])

  function applyParams(mutate: (params: URLSearchParams) => void): void {
    const params = new URLSearchParams(searchParams.toString())
    mutate(params)
    // هر تغییر فیلتر/مرتب‌سازی به صفحهٔ اول برمی‌گردد
    params.delete("page")
    startTransition(() => {
      router.replace(`${pathname}?${params.toString()}`, { scroll: false })
    })
  }

  const currentSortBy = searchParams.get("sortBy") ?? "createdAt"
  const currentSortDir = searchParams.get("sortDir") ?? "desc"

  const hasActiveFilters =
    searchParams.get("q") !== null ||
    searchParams.get("sortBy") !== null ||
    searchParams.get("sortDir") !== null ||
    searchParams.get("status") !== null

  function handleReset(): void {
    setSearchInput("")
    lastAppliedQRef.current = ""
    applyParams((params) => {
      params.delete("q")
      params.delete("sortBy")
      params.delete("sortDir")
      params.delete("status")
    })
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative">
        <Search
          className="pointer-events-none absolute end-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          type="search"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="جست‌وجوی شماره فاکتور، مشتری…"
          aria-label="جست‌وجو در فاکتورها"
          className="w-56 pe-8"
        />
      </div>

      <Select
        value={currentSortBy}
        onValueChange={(value) => applyParams((params) => params.set("sortBy", value))}
      >
        <SelectTrigger aria-label="مرتب‌سازی فاکتورها" className="w-36">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {INVOICE_SORT_FIELDS.map((field) => (
            <SelectItem key={field} value={field}>
              {SORT_FIELD_LABELS[field]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select
        value={currentSortDir}
        onValueChange={(value) => applyParams((params) => params.set("sortDir", value))}
      >
        <SelectTrigger aria-label="جهت مرتب‌سازی" className="w-28">
          <span className="flex min-w-0 items-center gap-1.5">
            <ArrowDownWideNarrow className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <SelectValue />
          </span>
        </SelectTrigger>
        <SelectContent>
          {(Object.keys(SORT_DIR_LABELS) as Array<keyof typeof SORT_DIR_LABELS>).map((dir) => (
            <SelectItem key={dir} value={dir}>
              {SORT_DIR_LABELS[dir]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {hasActiveFilters ? (
        <Button variant="ghost" size="sm" onClick={handleReset} className="text-muted-foreground">
          {isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <RotateCcw className="size-4" aria-hidden="true" />}
          حذف فیلترها
        </Button>
      ) : null}

      {isPending ? <Loader2 className="size-4 animate-spin text-muted-foreground" aria-hidden="true" /> : null}
    </div>
  )
}
