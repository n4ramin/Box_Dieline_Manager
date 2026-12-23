import type { Metadata } from "next"
import Link from "next/link"
import { AlertCircle, Boxes } from "lucide-react"

import { db } from "@/lib/db"
import { EmptyState } from "@/components/empty-state"
import { ArchivedTemplateRowActions } from "@/components/templates/archived-template-row-actions"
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
  title: "بایگانی",
}

/**
 * فهرست قالب‌های بایگانی‌شده با دادهٔ واقعی — فقط رکوردهایی که invariant
 * «status=ARCHIVED ⇔ archivedAt≠null» دارند نمایش داده می‌شوند؛ تاریخ بایگانی
 * از فیلد واقعی archivedAt خوانده می‌شود (نه آخرین به‌روزرسانی).
 */
async function loadArchivedTemplates() {
  return db.template.findMany({
    where: { status: "ARCHIVED" },
    include: { category: true },
    orderBy: { archivedAt: "desc" },
  })
}

/**
 * بایگانی قالب‌ها — مشاهده، بازگردانی از بایگانی و حذف (PART 7).
 * بایگانی/بازگردانی از منوی عملیات فهرست قالب‌ها و صفحهٔ جزئیات انجام می‌شود.
 */
export default async function ArchivePage() {
  let templates: Awaited<ReturnType<typeof loadArchivedTemplates>> = []
  let loadError: string | null = null

  try {
    templates = await loadArchivedTemplates()
  } catch (error) {
    loadError = error instanceof Error ? error.message : "خطای ناشناخته در بارگذاری بایگانی"
  }

  if (loadError) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="size-4" aria-hidden="true" />
        <AlertTitle>خطا در بارگذاری بایگانی</AlertTitle>
        <AlertDescription>{loadError} — لطفاً صفحه را دوباره بارگذاری کنید.</AlertDescription>
      </Alert>
    )
  }

  if (templates.length === 0) {
    return (
      <div className="space-y-4">
        <EmptyState
          icon={Boxes}
          title="بایگانی خالی است"
          description="قالب‌ها از طریق منوی عملیات فهرست قالب‌ها یا صفحهٔ جزئیات بایگانی می‌شوند و همراه با مشخصات کاملشان در این بخش نگهداری می‌شوند."
        />
        <div className="flex justify-center">
          <Link
            href="/templates"
            className="text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            رفتن به فهرست قالب‌ها
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <section aria-label="توضیح بخش">
        <p className="text-sm leading-7 text-muted-foreground">
          {templates.length.toLocaleString("fa-IR")} قالب بایگانی‌شده — قالب‌های بایگانی‌شده در فهرست اصلی نمایش داده نمی‌شوند و با «بازگردانی» به وضعیت فعال برمی‌گردند.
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
              <TableHead>تاریخ بایگانی</TableHead>
              <TableHead>
                <span className="sr-only">عملیات</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {templates.map((template) => (
              <TableRow key={template.id}>
                <TableCell className="font-medium">
                  <Link
                    href={`/templates/${template.id}`}
                    className="hover:underline"
                    aria-label={`مشاهدهٔ جزئیات قالب بایگانی‌شده ${template.name}`}
                  >
                    {template.name}
                  </Link>
                </TableCell>
                <TableCell dir="auto" className="text-muted-foreground">
                  {template.code ?? "—"}
                </TableCell>
                <TableCell dir="ltr" className="tabular-nums">
                  {`${template.length.toLocaleString("fa-IR")} × ${template.width.toLocaleString("fa-IR")} × ${template.height.toLocaleString("fa-IR")}`}
                </TableCell>
                <TableCell className="text-muted-foreground">{template.category?.name ?? "—"}</TableCell>
                <TableCell className="text-muted-foreground">
                  {template.archivedAt
                    ? new Date(template.archivedAt).toLocaleDateString("fa-IR")
                    : "—"}
                </TableCell>
                <TableCell>
                  <ArchivedTemplateRowActions
                    template={{ id: template.id, name: template.name, code: template.code }}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
