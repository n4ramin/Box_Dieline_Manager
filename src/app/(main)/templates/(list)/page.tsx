import type { Metadata } from "next"
import Link from "next/link"
import { AlertCircle, Boxes, SearchX } from "lucide-react"

import { db } from "@/lib/db"
import { TEMPLATE_STATUS_LABELS, type TemplateStatusValue } from "@/lib/constants"
import { getPricingDefaults } from "@/lib/settings"
import type { CategoryOption, TemplateListResult, TemplateWithCategoryAndFile } from "@/lib/types"
import { listTemplates } from "@/lib/templates"
import {
  CUID_ID_PATTERN,
  TEMPLATE_SORT_FIELDS,
  normalizeDigits,
  templateListQuerySchema,
  type TemplateListQuery,
} from "@/lib/validation"
import { EmptyState } from "@/components/empty-state"
import { DielineFileCell } from "@/components/templates/dieline-file-cell"
import { TemplatesPagination } from "@/components/templates/templates-pagination"
import { TemplateRowActions } from "@/components/templates/template-row-actions"
import { TemplatesToolbar } from "@/components/templates/templates-toolbar"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

/// صفحه به داده زنده دیتابیس وابسته است؛ باید در هر درخواست، سمت سرور رندر شود
export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "قالب‌ها",
}

type RawSearchParams = Record<string, string | string[] | undefined>

const TEMPLATE_STATUSES_ALLOWED = ["DRAFT", "ACTIVE", "ARCHIVED"] as const
const SORT_DIRECTIONS_ALLOWED = ["asc", "desc"] as const
/** کلیدهای فیلتر ابعادی (PART 11) — هم‌نام با whitelist سمت سرور در validation.ts */
const DIMENSION_KEYS = ["minLength", "maxLength", "minWidth", "maxWidth", "minHeight", "maxHeight"] as const

/**
 * خواندن پارامترهای URL به‌صورت محافظه‌کارانه: هر کلید فقط در صورت معتبر بودن
 * ساختاری عبور می‌کند؛ پارامتر دست‌کاری‌شدهٔ نامعتبر به‌جای خطا، نادیده گرفته می‌شود.
 */
function readListQuery(searchParams: RawSearchParams): TemplateListQuery {
  const pick = (key: string): string | undefined => {
    const value = searchParams[key]
    const first = Array.isArray(value) ? value[0] : value
    return typeof first === "string" && first.trim() !== "" ? first.trim() : undefined
  }

  const raw: Record<string, string> = {}

  const q = pick("q")
  if (q !== undefined && q.length <= 120) raw.q = q

  const status = pick("status")
  if (status !== undefined && (TEMPLATE_STATUSES_ALLOWED as readonly string[]).includes(status)) {
    raw.status = status
  }

  const categoryId = pick("categoryId")
  if (categoryId !== undefined && CUID_ID_PATTERN.test(categoryId)) raw.categoryId = categoryId

  const sortBy = pick("sortBy")
  if (sortBy !== undefined && (TEMPLATE_SORT_FIELDS as readonly string[]).includes(sortBy)) {
    raw.sortBy = sortBy
  }

  const sortDir = pick("sortDir")
  if (sortDir !== undefined && (SORT_DIRECTIONS_ALLOWED as readonly string[]).includes(sortDir)) {
    raw.sortDir = sortDir
  }

  const page = pick("page")
  if (page !== undefined && /^\d+$/.test(page)) raw.page = page

  const pageSize = pick("pageSize")
  if (pageSize !== undefined && /^\d+$/.test(pageSize)) raw.pageSize = pageSize

  // فیلتر ابعادی: ارقام فارسی/عربی نرمال و فقط مقادیر عددی ساختاراً معتبر عبور می‌کنند؛
  // اعتبارسنجی معنایی (۰ < مقدار ≤ سقف و از ≤ تا) با اسکیم سمت سرور انجام می‌شود
  for (const key of DIMENSION_KEYS) {
    const value = pick(key)
    if (value === undefined) continue
    const normalized = normalizeDigits(value)
    if (/^\d+(\.\d+)?$/.test(normalized)) raw[key] = normalized
  }

  return templateListQuerySchema.parse(raw)
}

function formatDimensions(template: TemplateWithCategoryAndFile): string {
  return `${template.length.toLocaleString("fa-IR")} × ${template.width.toLocaleString("fa-IR")} × ${template.height.toLocaleString("fa-IR")}`
}

const STATUS_BADGE_VARIANT: Record<TemplateStatusValue, "default" | "secondary" | "outline"> = {
  ACTIVE: "default",
  DRAFT: "secondary",
  ARCHIVED: "outline",
}

/** فهرست قالب‌ها با جست‌وجو، فیلتر، مرتب‌سازی و صفحه‌بندی روی دادهٔ واقعی دیتابیس */
export default async function TemplatesPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>
}) {
  const rawParams = await searchParams

  let result: TemplateListResult | null = null
  let categories: CategoryOption[] = []
  let pricingDefaults: Awaited<ReturnType<typeof getPricingDefaults>> | null = null
  let isFiltered = false
  let loadError: string | null = null

  try {
    const query = readListQuery(rawParams)
    isFiltered =
      query.q !== undefined ||
      query.status !== undefined ||
      query.categoryId !== undefined ||
      DIMENSION_KEYS.some((key) => query[key] !== undefined)

    const [listResult, categoryOptions, pricing] = await Promise.all([
      // نمای پیش‌فرض فهرست اصلی، بایگانی‌شده‌ها را نشان نمی‌دهد (صفحهٔ بایگانی مستقل است)
      listTemplates({ ...query, excludeArchived: query.status === undefined }),
      db.category.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
      getPricingDefaults(),
    ])
    result = listResult
    categories = categoryOptions
    pricingDefaults = pricing
  } catch (error) {
    loadError = error instanceof Error ? error.message : "خطای ناشناخته در بارگذاری قالب‌ها"
  }

  if (loadError || !result || !pricingDefaults) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="size-4" aria-hidden="true" />
        <AlertTitle>خطا در بارگذاری قالب‌ها</AlertTitle>
        <AlertDescription>
          {loadError ?? "نرخ‌های پیش‌فرض قیمت‌گذاری بارگذاری نشد"} — لطفاً صفحه را دوباره بارگذاری کنید.
        </AlertDescription>
      </Alert>
    )
  }

  const { items, total, page, pageCount } = result

  return (
    <div className="space-y-4">
      <TemplatesToolbar categories={categories} pricingDefaults={pricingDefaults} />

      {total === 0 ? (
        isFiltered ? (
          <div className="space-y-4">
            <EmptyState
              icon={SearchX}
              title="نتیجه‌ای یافت نشد"
              description="هیچ قالبی با این جست‌وجو یا فیلترهای فعلی پیدا نشد. عبارت جست‌وجو یا فیلترها را تغییر دهید."
            />
            <div className="flex justify-center">
              <Button asChild variant="outline" size="sm">
                <Link href="/templates">نمایش همهٔ قالب‌ها</Link>
              </Button>
            </div>
          </div>
        ) : (
          <EmptyState
            icon={Boxes}
            title="هنوز قالبی ثبت نشده است"
            description="با دکمهٔ «قالب جدید» اولین قالب جعبه را ثبت کنید؛ سپس فهرست کامل آن‌ها همراه با ابعاد و کد قالب در این بخش نمایش داده می‌شود."
          />
        )
      ) : (
        <>
          <section aria-label="خلاصهٔ فهرست">
            <p className="text-sm leading-7 text-muted-foreground">
              در مجموع {total.toLocaleString("fa-IR")} قالب
              {isFiltered ? " — مطابق فیلتر جاری" : ""}
            </p>
          </section>

          <div className="overflow-hidden rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>نام جعبه</TableHead>
                  <TableHead>کد قالب</TableHead>
                  <TableHead>ابعاد (mm)</TableHead>
                  <TableHead>دسته‌بندی</TableHead>
                  <TableHead>تعداد سفارش</TableHead>
                  <TableHead>وضعیت</TableHead>
                  <TableHead>فایل خط‌برش</TableHead>
                  <TableHead>تاریخ ثبت</TableHead>
                  <TableHead>
                    <span className="sr-only">عملیات</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((template) => (
                  <TableRow key={template.id}>
                    <TableCell className="font-medium">
                      <Link
                        href={`/templates/${template.id}`}
                        className="hover:underline"
                        aria-label={`مشاهدهٔ جزئیات قالب ${template.name}`}
                      >
                        {template.name}
                      </Link>
                    </TableCell>
                    <TableCell dir="auto" className="text-muted-foreground">
                      {template.code ?? "—"}
                    </TableCell>
                    <TableCell dir="ltr" className="tabular-nums">
                      {formatDimensions(template)}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{template.category?.name ?? "—"}</TableCell>
                    <TableCell className="tabular-nums">
                      {template.quantity !== null ? template.quantity.toLocaleString("fa-IR") : "—"}
                    </TableCell>
                    <TableCell>
                      <Badge variant={STATUS_BADGE_VARIANT[template.status as TemplateStatusValue]}>
                        {TEMPLATE_STATUS_LABELS[template.status as TemplateStatusValue] ?? template.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <DielineFileCell
                        templateId={template.id}
                        templateName={template.name}
                        hasFile={template.dielineFile !== null}
                      />
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {new Date(template.createdAt).toLocaleDateString("fa-IR")}
                    </TableCell>
                    <TableCell>
                      <TemplateRowActions template={template} categories={categories} pricingDefaults={pricingDefaults} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <TemplatesPagination page={page} pageCount={pageCount} />
        </>
      )}
    </div>
  )
}
