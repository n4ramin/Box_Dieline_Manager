"use client"

/**
 * منوی عملیات هر ردیف جدول فاکتورها (PART 14) — جزئیات، چاپ، ویرایش و حذف واقعی.
 */
import { useState } from "react"
import Link from "next/link"
import { Eye, MoreHorizontal, Pencil, Printer, Trash2 } from "lucide-react"

import { InvoiceDeleteDialog } from "@/components/invoices/invoice-delete-dialog"
import { InvoiceFormDialog, type InvoiceFormValues } from "@/components/invoices/invoice-form-dialog"
import type { CustomerOption, OrderOption } from "@/lib/types"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

interface InvoiceRowActionsProps {
  invoice: InvoiceFormValues & { invoiceNumber: string }
  customers: CustomerOption[]
  orders: OrderOption[]
}

export function InvoiceRowActions({ invoice, customers, orders }: InvoiceRowActionsProps) {
  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={`عملیات فاکتور ${invoice.invoiceNumber}`}>
            <MoreHorizontal className="size-4" aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-44">
          <DropdownMenuItem asChild>
            <Link href={`/invoices/${invoice.id}`}>
              <Eye className="size-4" aria-hidden="true" />
              جزئیات
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href={`/print/invoice/${invoice.id}`}>
              <Printer className="size-4" aria-hidden="true" />
              چاپ فاکتور
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setEditOpen(true)}>
            <Pencil className="size-4" aria-hidden="true" />
            ویرایش
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => setDeleteOpen(true)}
            className="text-destructive focus:text-destructive"
          >
            <Trash2 className="size-4" aria-hidden="true" />
            حذف
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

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
    </>
  )
}
