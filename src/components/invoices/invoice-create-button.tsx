"use client"

/**
 * دکمهٔ «فاکتور جدید» + گفت‌وگوی صدور — PART 14.
 * فهرست مشتری‌ها/سفارش‌های واقعی از سرور پاس داده می‌شود تا فرم همیشه
 * گزینه‌های واقعی دیتابیس را نشان دهد.
 */
import { useState } from "react"
import { Plus } from "lucide-react"

import type { CustomerOption, OrderOption } from "@/lib/types"
import { InvoiceFormDialog } from "@/components/invoices/invoice-form-dialog"
import { Button } from "@/components/ui/button"

interface InvoiceCreateButtonProps {
  customers: CustomerOption[]
  orders: OrderOption[]
}

export function InvoiceCreateButton({ customers, orders }: InvoiceCreateButtonProps) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <Button onClick={() => setOpen(true)} aria-label="صدور فاکتور جدید">
        <Plus className="size-4" aria-hidden="true" />
        فاکتور جدید
      </Button>
      <InvoiceFormDialog open={open} onOpenChange={setOpen} customers={customers} orders={orders} />
    </>
  )
}
