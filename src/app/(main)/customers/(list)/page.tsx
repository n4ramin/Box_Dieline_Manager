import type { Metadata } from "next"
import Link from "next/link"
import { AlertCircle, Users } from "lucide-react"

import { listCustomers } from "@/lib/customers"
import { EmptyState } from "@/components/empty-state"
import { CustomerCreateButton } from "@/components/customers/customer-create-button"
import { CustomerRowActions } from "@/components/customers/customer-row-actions"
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
  title: "مشتریان",
}

/**
 * مدیریت مشتریان — CRUD واقعی روی دیتابیس (PART 10).
 * حذف مشتریِ دارای سفارش فعال توسط سرور با 409 و در UI با غیرفعال شدن دکمهٔ تأیید
 * جلوگیری می‌شود تا کار در جریان کارگاه همیشه حفظ بماند.
 */
export default async function CustomersPage() {
  let customers: Awaited<ReturnType<typeof listCustomers>> = []
  let loadError: string | null = null

  try {
    customers = await listCustomers()
  } catch (error) {
    loadError = error instanceof Error ? error.message : "خطای ناشناخته در بارگذاری مشتریان"
  }

  if (loadError) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="size-4" aria-hidden="true" />
        <AlertTitle>خطا در بارگذاری مشتریان</AlertTitle>
        <AlertDescription>{loadError} — لطفاً صفحه را دوباره بارگذاری کنید.</AlertDescription>
      </Alert>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-xl font-bold tracking-tight">مشتریان</h2>
          <p className="text-sm text-muted-foreground">دفتر مشتریان کارگاه برای ثبت و پیگیری سفارش‌ها</p>
        </div>
        <CustomerCreateButton />
      </div>

      {customers.length === 0 ? (
        <EmptyState
          icon={Users}
          title="هنوز مشتری‌ای ثبت نشده است"
          description="با دکمهٔ «مشتری جدید» اولین مشتری را ثبت کنید؛ سپس هنگام ثبت سفارش می‌توانید مشتری را انتخاب کنید."
        />
      ) : (
        <>
          <section aria-label="توضیح بخش">
            <p className="text-sm leading-7 text-muted-foreground">
              {customers.length.toLocaleString("fa-IR")} مشتری ثبت‌شده — حذف مشتریِ دارای سفارش فعال مجاز نیست تا کار در جریان کارگاه حفظ شود.
            </p>
          </section>
          <div className="overflow-hidden rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>نام مشتری</TableHead>
                  <TableHead className="hidden sm:table-cell">شرکت</TableHead>
                  <TableHead className="hidden md:table-cell">تلفن</TableHead>
                  <TableHead>سفارش فعال</TableHead>
                  <TableHead className="hidden md:table-cell">کل سفارش‌ها</TableHead>
                  <TableHead className="hidden lg:table-cell">تاریخ ثبت</TableHead>
                  <TableHead>
                    <span className="sr-only">عملیات</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {customers.map((customer) => (
                  <TableRow key={customer.id}>
                    <TableCell className="font-medium">
                      <Link
                        href={`/customers/${customer.id}`}
                        className="underline-offset-4 hover:underline"
                        aria-label={`مشاهدهٔ جزئیات مشتری ${customer.name}`}
                      >
                        {customer.name}
                      </Link>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell text-muted-foreground">
                      {customer.company ?? "—"}
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-muted-foreground">
                      {customer.phone ?? "—"}
                    </TableCell>
                    <TableCell className="tabular-nums">{customer.activeOrderCount.toLocaleString("fa-IR")}</TableCell>
                    <TableCell className="hidden md:table-cell tabular-nums">
                      {customer.orderCount > 0 ? (
                        <Link
                          href={`/customers/${customer.id}`}
                          className="text-primary underline-offset-4 hover:underline"
                          aria-label={`مشاهدهٔ سفارش‌های مشتری ${customer.name}`}
                        >
                          {customer.orderCount.toLocaleString("fa-IR")}
                        </Link>
                      ) : (
                        "۰"
                      )}
                    </TableCell>
                    <TableCell className="hidden lg:table-cell text-muted-foreground">
                      {new Date(customer.createdAt).toLocaleDateString("fa-IR")}
                    </TableCell>
                    <TableCell>
                      <CustomerRowActions
                        customer={{
                          id: customer.id,
                          name: customer.name,
                          phone: customer.phone,
                          company: customer.company,
                          note: customer.note,
                          orderCount: customer.orderCount,
                          activeOrderCount: customer.activeOrderCount,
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
