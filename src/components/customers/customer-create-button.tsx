"use client"

/**
 * دکمهٔ «مشتری جدید» + گفت‌وگوی ایجاد — PART 10.
 * گفت‌وگو خارج از صفحه در همین کامپوننت مدیریت می‌شود تا کلیک، واقعاً
 * فرم ایجاد مشتری را باز کند (بدون دکمهٔ بی‌عملکرد).
 */
import { useState } from "react"
import { Plus } from "lucide-react"

import { CustomerFormDialog } from "@/components/customers/customer-form-dialog"
import { Button } from "@/components/ui/button"

export function CustomerCreateButton() {
  const [open, setOpen] = useState(false)

  return (
    <>
      <Button onClick={() => setOpen(true)} aria-label="ایجاد مشتری جدید">
        <Plus className="size-4" aria-hidden="true" />
        مشتری جدید
      </Button>
      <CustomerFormDialog open={open} onOpenChange={setOpen} />
    </>
  )
}
