import type { Metadata } from "next"
import Link from "next/link"
import { AlertCircle, FolderOpen } from "lucide-react"

import { listCategories } from "@/lib/categories"
import { EmptyState } from "@/components/empty-state"
import { CategoryCreateButton } from "@/components/categories/category-create-button"
import { CategoryRowActions } from "@/components/categories/category-row-actions"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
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
  title: "دسته‌بندی‌ها",
}

/**
 * مدیریت دسته‌بندی‌ها — CRUD واقعی روی دیتابیس (PART 7).
 * حذف دسته‌بندیِ دارای قالب توسط سرور با 409 و در UI با غیرفعال شدن دکمهٔ تأیید
 * جلوگیری می‌شود تا رابطهٔ قالب‌ها همیشه حفظ بماند.
 */
export default async function CategoriesPage() {
  let categories: Awaited<ReturnType<typeof listCategories>> = []
  let loadError: string | null = null

  try {
    categories = await listCategories()
  } catch (error) {
    loadError = error instanceof Error ? error.message : "خطای ناشناخته در بارگذاری دسته‌بندی‌ها"
  }

  if (loadError) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="size-4" aria-hidden="true" />
        <AlertTitle>خطا در بارگذاری دسته‌بندی‌ها</AlertTitle>
        <AlertDescription>{loadError} — لطفاً صفحه را دوباره بارگذاری کنید.</AlertDescription>
      </Alert>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-xl font-bold tracking-tight">دسته‌بندی‌ها</h2>
          <p className="text-sm text-muted-foreground">گروه‌بندی قالب‌ها برای جست‌وجو و فیلتر سریع‌تر</p>
        </div>
        <CategoryCreateButton />
      </div>

      {categories.length === 0 ? (
        <EmptyState
          icon={FolderOpen}
          title="هنوز دسته‌بندی‌ای ساخته نشده است"
          description="با دکمهٔ «دسته‌بندی جدید» اولین گروه را بسازید؛ سپس هنگام ثبت یا ویرایش قالب‌ها می‌توانید دسته‌بندی هر جعبه را انتخاب کنید."
        />
      ) : (
        <>
          <section aria-label="توضیح بخش">
            <p className="text-sm leading-7 text-muted-foreground">
              {categories.length.toLocaleString("fa-IR")} دسته‌بندی تعریف‌شده — حذف دسته‌بندیِ دارای قالب مجاز نیست تا ارتباط قالب‌ها حفظ شود.
            </p>
          </section>
          <div className="overflow-hidden rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>نام دسته‌بندی</TableHead>
                  <TableHead>تعداد قالب</TableHead>
                  <TableHead>تاریخ ایجاد</TableHead>
                  <TableHead>
                    <span className="sr-only">عملیات</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {categories.map((category) => (
                  <TableRow key={category.id}>
                    <TableCell className="font-medium">{category.name}</TableCell>
                    <TableCell className="tabular-nums">
                      {category._count.templates > 0 ? (
                        <Link
                          href={`/templates?categoryId=${category.id}`}
                          className="text-primary underline-offset-4 hover:underline"
                          aria-label={`مشاهدهٔ قالب‌های دسته‌بندی ${category.name}`}
                        >
                          {category._count.templates.toLocaleString("fa-IR")}
                        </Link>
                      ) : (
                        "۰"
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {new Date(category.createdAt).toLocaleDateString("fa-IR")}
                    </TableCell>
                    <TableCell>
                      <CategoryRowActions
                        category={{
                          id: category.id,
                          name: category.name,
                          templateCount: category._count.templates,
                        }}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </div>
  )
}
