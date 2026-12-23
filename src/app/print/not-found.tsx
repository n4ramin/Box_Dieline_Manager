import Link from "next/link"
import { FileQuestion } from "lucide-react"

import { Button } from "@/components/ui/button"

/** صفحهٔ ۴۰۴ اختصاصی بخش چاپ — قالب/مسیر ناموجود */
export default function PrintNotFound() {
  return (
    <div className="print-empty">
      <FileQuestion className="mx-auto size-10 text-muted-foreground" aria-hidden="true" />
      <h2>برگهٔ چاپی یافت نشد</h2>
      <p>قالبی که برای چاپ درخواست کرده‌اید وجود ندارد یا حذف شده است.</p>
      <div className="print-controls no-print">
        <Button variant="outline" asChild>
          <Link href="/templates">بازگشت به فهرست قالب‌ها</Link>
        </Button>
      </div>
    </div>
  )
}
