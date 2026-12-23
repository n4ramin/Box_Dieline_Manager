"use client"

/**
 * عملیات کلاینت صفحهٔ جزئیات فاکتور (PART 14) — ویرایش (فرم واقعی) و حذف
 * (با گارد ۴۰۹ پرداخت‌شده در سرور)؛ جدا از صفحهٔ سرور برای مرز "use client".
 */
import { useState } from "react"
import { Pencil, Trash2 } from "lucide-react"

import { InvoiceDeleteDialog } from "@/components/invoices/invoice-delete-dialog"
import { InvoiceFormDialog, type InvoiceFormValues } from "@/components/invoices/invoice-form-dialog"
import type { CustomerOption, OrderOption } from "@/lib/types"
import { Button } from "@/components/ui/button"

interface InvoiceDetailClientActionsProps {
  invoice: InvoiceFormValues
  customers: CustomerOption[]
  orders: OrderOption[]
}

export function InvoiceDetailClientActions({ invoice, customers, orders }: InvoiceDetailClientActionsProps) {
  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)

  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
        <Pencil className="size-4" aria-hidden="true" />
        ویرایش فاکتور
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setDeleteOpen(true)}
        className="text-destructive hover:bg-destructive/10"
        aria-label={`حذف فاکتور ${invoice.invoiceNumber}`}
      >
        <Trash2 className="size-4" aria-hidden="true" />
        حذف فاکتور
      </Button>

      <InvoiceFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        customers={customers}
        orders={orders}
        invoice={invoice}
      />
      <InvoiceDeleteDialog
        invoice={{ id: invoice.id, invoiceNumber: invoice.invoiceNumber, status: invoice.status }}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
      />
    </div>
  )
}
