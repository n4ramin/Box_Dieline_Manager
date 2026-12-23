import Link from "next/link"
import { Compass } from "lucide-react"

import { Button } from "@/components/ui/button"

/**
 * ۴۰۴ سراسری — هر مسیرِ شناخته‌نشدهٔ برنامه.
 * (۴۰۴ اختصاصی قالب ناموجود در templates/[id] و بخش چاپ، صفحهٔ مخصوص خودشان را دارند.)
 */
export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-background px-6 text-center">
      <div className="flex size-14 items-center justify-center rounded-full bg-muted">
        <Compass className="size-7 text-muted-foreground" aria-hidden="true" />
      </div>
      <h1 className="mt-5 text-xl font-bold tracking-tight">صفحه‌ای که می‌خواستید پیدا نشد</h1>
      <p className="mt-2 max-w-md text-sm leading-7 text-muted-foreground">
        نشانی واردشده در این برنامه وجود ندارد یا صفحه به نشانی دیگری منتقل شده است. از داشبورد می‌توانید مسیر درست را پیدا کنید.
      </p>
      <Button asChild size="sm" className="mt-5">
        <Link href="/dashboard">
          <Compass className="size-4" aria-hidden="true" />
          رفتن به داشبورد
        </Link>
      </Button>
    </main>
  )
}
