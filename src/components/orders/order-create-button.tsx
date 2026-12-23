"use client"

/**
 * دکمهٔ «سفارش جدید» + گفت‌وگوی ایجاد — PART 10.
 * فهرست مشتری‌ها/قالب‌های واقعی از سرور پاس داده می‌شود تا فرم همیشه
 * گزینه‌های واقعی دیتابیس را نشان دهد.
 */
import { useState } from "react"
import { Plus } from "lucide-react"

import type { CustomerOption, TemplateOption } from "@/lib/types"
import { OrderFormDialog } from "@/components/orders/order-form-dialog"
import { Button } from "@/components/ui/button"

interface OrderCreateButtonProps {
  customers: CustomerOption[]
  templates: TemplateOption[]
}

export function OrderCreateButton({ customers, templates }: OrderCreateButtonProps) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <Button onClick={() => setOpen(true)} aria-label="ایجاد سفارش جدید">
        <Plus className="size-4" aria-hidden="true" />
        سفارش جدید
      </Button>
      <OrderFormDialog open={open} onOpenChange={setOpen} customers={customers} templates={templates} />
    </>
  )
}
