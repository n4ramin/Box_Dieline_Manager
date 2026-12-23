import Link from "next/link"
import { ArrowRight, PackageSearch } from "lucide-react"

import { Button } from "@/components/ui/button"

/** قالب درخواستی وجود ندارد (شناسهٔ نامعتبر یا حذف‌شده) */
export default function TemplateNotFound() {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-16 text-center">
      <div className="flex size-12 items-center justify-center rounded-full bg-muted">
        <PackageSearch className="size-6 text-muted-foreground" aria-hidden="true" />
      </div>
      <h1 className="mt-4 text-base font-semibold">قالب مورد نظر یافت نشد</h1>
      <p className="mt-2 max-w-sm text-sm leading-7 text-muted-foreground">
        این قالب حذف شده یا شناسهٔ آن معتبر نیست. از فهرست قالب‌ها می‌توانید قالب مورد نظر را پیدا کنید.
      </p>
      <Button asChild variant="outline" size="sm" className="mt-4">
        <Link href="/templates">
          <ArrowRight className="size-4" aria-hidden="true" />
          بازگشت به فهرست قالب‌ها
        </Link>
      </Button>
    </div>
  )
}
