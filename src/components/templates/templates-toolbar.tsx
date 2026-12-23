"use client"

/**
 * نوار ابزار فهرست قالب‌ها — جست‌وجوی زنده، فیلتر وضعیت/دسته‌بندی، فیلتر پیشرفتهٔ ابعادی
 * (از/تا برای طول/عرض/ارتفاع — PART 11)، مرتب‌سازی و ثبت قالب جدید.
 * همهٔ کنترل‌ها وضعیت را در URL (searchParams) می‌نویسند تا فهرست سمت سرور با دادهٔ
 * واقعی دیتابیس دوباره رندر شود؛ هیچ فیلترینگ سمت کلاینت روی دادهٔ ثابت وجود ندارد.
 */
import { useEffect, useRef, useState, useTransition } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Loader2, Plus, Printer, RotateCcw, Ruler, Search } from "lucide-react"

import { TEMPLATE_STATUSES, TEMPLATE_STATUS_LABELS } from "@/lib/constants"
import type { CategoryOption } from "@/lib/types"
import type { PricingDefaults } from "@/lib/settings"
import { MAX_DIMENSION_MM, normalizeDigits } from "@/lib/validation"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { TemplateFormDialog } from "@/components/templates/template-form-dialog"
import { TemplateExportMenu } from "@/components/templates/template-export-menu"
import { TemplateImportDialog } from "@/components/templates/template-import-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface TemplatesToolbarProps {
  categories: CategoryOption[]
  /** نرخ‌های پیش‌فرض کارگاه برای بخش قیمت‌گذاری فرم ثبت قالب (PART 12) */
  pricingDefaults: PricingDefaults
}

const ALL_VALUE = "__all__"

/** گزینه‌های مرتب‌سازی — کلیدها با whitelist سمت سرور (validation.ts) همخوان هستند */
const SORT_OPTIONS = [
  { value: "createdAt:desc", label: "جدیدترین" },
  { value: "createdAt:asc", label: "قدیمی‌ترین" },
  { value: "name:asc", label: "نام (الفبایی)" },
  { value: "name:desc", label: "نام (معکوس)" },
  { value: "quantity:desc", label: "بیشترین تعداد" },
  { value: "quantity:asc", label: "کمترین تعداد" },
] as const

const DEFAULT_SORT = "createdAt:desc"

/* ---------------------------------------------------------------- */
/* فیلتر پیشرفتهٔ ابعادی (PART 11) — از/تا برای هر بعد بر حسب میلی‌متر */
/* ---------------------------------------------------------------- */

const DIMENSION_RANGE_FIELDS = [
  { minKey: "minLength", maxKey: "maxLength", label: "طول" },
  { minKey: "minWidth", maxKey: "maxWidth", label: "عرض" },
  { minKey: "minHeight", maxKey: "maxHeight", label: "ارتفاع" },
] as const

const DIMENSION_KEYS = [
  "minLength",
  "maxLength",
  "minWidth",
  "maxWidth",
  "minHeight",
  "maxHeight",
] as const

type DimensionKey = (typeof DIMENSION_KEYS)[number]

type DimensionInputs = Record<DimensionKey, string>

const EMPTY_DIMENSION_INPUTS: DimensionInputs = {
  minLength: "",
  maxLength: "",
  minWidth: "",
  maxWidth: "",
  minHeight: "",
  maxHeight: "",
}

const DIMENSION_KEY_LABELS: Record<DimensionKey, string> = {
  minLength: "طول از",
  maxLength: "طول تا",
  minWidth: "عرض از",
  maxWidth: "عرض تا",
  minHeight: "ارتفاع از",
  maxHeight: "ارتفاع تا",
}

function readDimensionInputs(
  searchParams: { get(key: string): string | null; has(key: string): boolean },
): DimensionInputs {
  const inputs = { ...EMPTY_DIMENSION_INPUTS }
  for (const key of DIMENSION_KEYS) {
    inputs[key] = searchParams.get(key) ?? ""
  }
  return inputs
}

/** تجزیهٔ یک مرز ابعادی — null یعنی خالی، «invalid» یعنی خارج از محدودهٔ مجاز */
function parseDimensionBound(raw: string): number | "invalid" | null {
  const normalized = normalizeDigits(raw.trim())
  if (normalized === "") return null
  const value = Number(normalized)
  if (!Number.isFinite(value) || value <= 0 || value > MAX_DIMENSION_MM) return "invalid"
  return value
}

/**
 * اعتبارسنجی محلی کل پنل ابعاد — پیام خطای اول یا null.
 * فقط حالتِ کاملاً معتبر در URL نوشته می‌شود تا فهرست هرگز با شرط متناقض ۴۰۰ نخورد.
 */
function validateDimensionInputs(inputs: DimensionInputs): string | null {
  const bounds: Record<DimensionKey, number | null> = {
    minLength: null,
    maxLength: null,
    minWidth: null,
    maxWidth: null,
    minHeight: null,
    maxHeight: null,
  }
  for (const key of DIMENSION_KEYS) {
    const parsed = parseDimensionBound(inputs[key])
    if (parsed === "invalid") {
      return `${DIMENSION_KEY_LABELS[key]} باید عددی بزرگ‌تر از صفر و حداکثر ${MAX_DIMENSION_MM.toLocaleString("fa-IR")} باشد`
    }
    bounds[key] = parsed
  }
  for (const { minKey, maxKey, label } of DIMENSION_RANGE_FIELDS) {
    const min = bounds[minKey]
    const max = bounds[maxKey]
    if (min !== null && max !== null && min > max) {
      return `${label}: مقدار «از» نمی‌تواند بزرگ‌تر از «تا» باشد`
    }
  }
  return null
}

export function TemplatesToolbar({ categories, pricingDefaults }: TemplatesToolbarProps) {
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

  const rawStatus = searchParams.get("status")
  const statusValue = TEMPLATE_STATUSES.find((status) => status === rawStatus) ?? ALL_VALUE

  const rawCategoryId = searchParams.get("categoryId")
  const categoryValue = categories.some((category) => category.id === rawCategoryId)
    ? (rawCategoryId as string)
    : ALL_VALUE

  const rawSort = searchParams.get("sortBy") && searchParams.get("sortDir")
    ? `${searchParams.get("sortBy")}:${searchParams.get("sortDir")}`
    : DEFAULT_SORT
  const sortValue = SORT_OPTIONS.some((option) => option.value === rawSort) ? rawSort : DEFAULT_SORT

  const hasDimensionFilters = DIMENSION_KEYS.some((key) => searchParams.has(key))

  const hasActiveFilters =
    currentQ !== "" || rawStatus !== null || rawCategoryId !== null || hasDimensionFilters || sortValue !== DEFAULT_SORT

  function resetFilters(): void {
    setSearchInput("")
    lastAppliedQRef.current = ""
    setDimensionInputs(EMPTY_DIMENSION_INPUTS)
    setDimensionError(null)
    applyParams((params) => {
      params.delete("q")
      params.delete("status")
      params.delete("categoryId")
      params.delete("sortBy")
      params.delete("sortDir")
      for (const key of DIMENSION_KEYS) params.delete(key)
    })
  }

  const [dimensionInputs, setDimensionInputs] = useState<DimensionInputs>(() =>
    readDimensionInputs(searchParams),
  )
  const debouncedDimensions = useDebouncedValue(dimensionInputs, 450)
  const [dimensionError, setDimensionError] = useState<string | null>(null)
  const [dimensionsOpen, setDimensionsOpen] = useState(() =>
    DIMENSION_KEYS.some((key) => searchParams.has(key)),
  )

  /**
   * اعمال فیلتر ابعادی: فقط حالت کاملاً معتبر در URL نوشته می‌شود؛ در حالت نامعتبر
   * پیام خطا نمایش داده می‌شود و فهرست دست‌نخورده می‌ماند.
   */
  useEffect(() => {
    const error = validateDimensionInputs(debouncedDimensions)
    setDimensionError(error)
    if (error !== null) return

    const params = new URLSearchParams(searchParams.toString())
    let changed = false
    for (const key of DIMENSION_KEYS) {
      const normalized = normalizeDigits(debouncedDimensions[key].trim())
      if (normalized === "") {
        if (params.has(key)) {
          params.delete(key)
          changed = true
        }
      } else if (params.get(key) !== normalized) {
        params.set(key, normalized)
        changed = true
      }
    }
    if (!changed) return
    // هر تغییر فیلتر به صفحهٔ اول برمی‌گردد
    params.delete("page")
    startTransition(() => {
      router.replace(`${pathname}?${params.toString()}`, { scroll: false })
    })
  }, [debouncedDimensions, searchParams, pathname, router, startTransition])

  const activeDimensionCount = DIMENSION_KEYS.filter((key) => searchParams.has(key)).length

  const [createOpen, setCreateOpen] = useState(false)

  /**
   * مسیر چاپ گروهی با حفظ فیلترهای فعلی (جست‌وجو/وضعیت/دسته‌بندی) —
   * فقط پارامترهای معتبر منتقل می‌شوند؛ مرتب‌سازی و صفحه‌بندی سند چاپی ندارد
   * (سند چاپی همیشه کامل و الفبایی است).
   */
  function printHref(): string {
    const params = new URLSearchParams()
    const q = searchParams.get("q")
    if (q && q.trim() !== "") params.set("q", q.trim())
    const status = searchParams.get("status")
    if (status && TEMPLATE_STATUSES.find((value) => value === status)) {
      params.set("status", status)
    }
    const categoryId = searchParams.get("categoryId")
    if (categoryId && categories.some((category) => category.id === categoryId)) {
      params.set("categoryId", categoryId)
    }
    const queryString = params.toString()
    return queryString === "" ? "/print/templates" : `/print/templates?${queryString}`
  }
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-52 flex-1">
          <Search
            className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="جست‌وجو در نام، کد قالب و دسته‌بندی…"
            aria-label="جست‌وجوی قالب‌ها"
            className="ps-9"
          />
        </div>
        <TemplateImportDialog />
        <TemplateExportMenu />
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="size-4" aria-hidden="true" />
          قالب جدید
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={statusValue}
          onValueChange={(value) =>
            applyParams((params) => {
              if (value === ALL_VALUE) params.delete("status")
              else params.set("status", value)
            })
          }
        >
          <SelectTrigger size="sm" className="w-36" aria-label="فیلتر وضعیت">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_VALUE}>همهٔ وضعیت‌ها</SelectItem>
            {TEMPLATE_STATUSES.map((status) => (
              <SelectItem key={status} value={status}>
                {TEMPLATE_STATUS_LABELS[status]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={categoryValue}
          onValueChange={(value) =>
            applyParams((params) => {
              if (value === ALL_VALUE) params.delete("categoryId")
              else params.set("categoryId", value)
            })
          }
        >
          <SelectTrigger size="sm" className="w-40" aria-label="فیلتر دسته‌بندی">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_VALUE}>همهٔ دسته‌ها</SelectItem>
            {categories.map((category) => (
              <SelectItem key={category.id} value={category.id}>
                {category.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={sortValue} onValueChange={(value) => applyParams((params) => {
          const [sortBy, sortDir] = value.split(":")
          if (sortBy && sortDir) {
            params.set("sortBy", sortBy)
            params.set("sortDir", sortDir)
          }
        })}>
          <SelectTrigger size="sm" className="w-40" aria-label="مرتب‌سازی فهرست">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SORT_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Button
          type="button"
          variant={activeDimensionCount > 0 ? "default" : "outline"}
          size="sm"
          onClick={() => setDimensionsOpen((open) => !open)}
          aria-expanded={dimensionsOpen}
          aria-controls="dimension-filter-panel"
        >
          <Ruler className="size-4" aria-hidden="true" />
          ابعاد
          {activeDimensionCount > 0 ? (
            <Badge variant="secondary" className="px-1.5 tabular-nums" aria-label="تعداد فیلترهای ابعادی فعال">
              {activeDimensionCount.toLocaleString("fa-IR")}
            </Badge>
          ) : null}
        </Button>

        {/* چاپ گروهی فعلاً فقط q/status/categoryId را پشتیبانی می‌کند؛ در حالت فیلتر ابعادی
            غیرفعال می‌شود تا سندی خلاف فیلتر فعال ساخته نشود */}
        {hasDimensionFilters ? (
          <Button
            variant="outline"
            disabled
            title="چاپ گروهی از فیلتر ابعادی پشتیبانی نمی‌کند؛ برای چاپ، فیلتر ابعاد را حذف کنید"
          >
            <Printer className="size-4" aria-hidden="true" />
            چاپ
          </Button>
        ) : (
          <Button variant="outline" asChild>
            <Link href={printHref()} aria-label="چاپ قالب‌های مطابق فیلتر فعلی">
              <Printer className="size-4" aria-hidden="true" />
              چاپ
            </Link>
          </Button>
        )}

        {hasActiveFilters ? (
          <Button variant="ghost" size="sm" onClick={resetFilters} disabled={isPending}>
            <RotateCcw className="size-4" aria-hidden="true" />
            حذف فیلترها
          </Button>
        ) : null}

        {isPending ? (
          <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="در حال به‌روزرسانی فهرست" role="status" />
        ) : null}
      </div>

      {dimensionsOpen ? (
        <div
          id="dimension-filter-panel"
          className="grid gap-3 rounded-lg border bg-card p-3 sm:grid-cols-3"
        >
          {DIMENSION_RANGE_FIELDS.map(({ minKey, maxKey, label }) => (
            <div key={minKey} className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground">{label} — میلی‌متر</p>
              <div className="flex items-center gap-2">
                <Input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  placeholder="از"
                  aria-label={`${label} از`}
                  value={dimensionInputs[minKey]}
                  onChange={(event) =>
                    setDimensionInputs((current) => ({ ...current, [minKey]: event.target.value }))
                  }
                  className="h-8"
                />
                <Input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  placeholder="تا"
                  aria-label={`${label} تا`}
                  value={dimensionInputs[maxKey]}
                  onChange={(event) =>
                    setDimensionInputs((current) => ({ ...current, [maxKey]: event.target.value }))
                  }
                  className="h-8"
                />
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {dimensionError ? (
        <p className="text-sm leading-6 text-destructive" role="alert">
          {dimensionError}
        </p>
      ) : null}

      <TemplateFormDialog open={createOpen} onOpenChange={setCreateOpen} categories={categories} pricingDefaults={pricingDefaults} />
    </div>
  )
}
