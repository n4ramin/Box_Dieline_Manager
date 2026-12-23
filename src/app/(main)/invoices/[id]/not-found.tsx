import Link from "next/link"
import { ArrowRight, ReceiptText } from "lucide-react"

import { Button } from "@/components/ui/button"

/** فاکتور درخواستی وجود ندارد (شناسهٔ نامعتبر یا حذف‌شده) */
export default function InvoiceNotFound() {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-16 text-center">
      <div className="flex size-12 items-center justify-center rounded-full bg-muted">
        <ReceiptText className="size-6 text-muted-foreground" aria-hidden="true" />
      </div>
      <h1 className="mt-4 text-base font-semibold">فاکتور مورد نظر یافت نشد</h1>
      <p className="mt-2 max-w-sm text-sm leading-7 text-muted-foreground">
        این فاکتور حذف شده یا شناسهٔ آن معتبر نیست. از فهرست فاکتورها می‌توانید فاکتور مورد نظر را پیدا کنید.
      </p>
      <Button asChild variant="outline" size="sm" className="mt-4">
        <Link href="/invoices">
          <ArrowRight className="size-4" aria-hidden="true" />
          بازگشت به فهرست فاکتورها
        </Link>
      </Button>
    </div>
  )
}
