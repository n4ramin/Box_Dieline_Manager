"use client"

/**
 * دکمهٔ «دسته‌بندی جدید» + گفت‌وگوی ایجاد — PART 7.
 * گفت‌وگو خارج از صفحه در همین کامپوننت مدیریت می‌شود تا کلیک، واقعاً
 * فرم ایجاد دسته‌بندی را باز کند (بدون دکمهٔ بی‌عملکرد).
 */
import { useState } from "react"
import { Plus } from "lucide-react"

import { CategoryFormDialog } from "@/components/categories/category-form-dialog"
import { Button } from "@/components/ui/button"

export function CategoryCreateButton() {
  const [open, setOpen] = useState(false)

  return (
    <>
      <Button onClick={() => setOpen(true)} aria-label="ایجاد دسته‌بندی جدید">
        <Plus className="size-4" aria-hidden="true" />
        دسته‌بندی جدید
      </Button>
      <CategoryFormDialog open={open} onOpenChange={setOpen} />
    </>
  )
}
