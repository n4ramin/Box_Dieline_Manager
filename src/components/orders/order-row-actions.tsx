"use client"

/**
 * منوی عملیات هر ردیف جدول سفارش‌ها (PART 10) — ویرایش و حذف واقعی.
 */
import { useState } from "react"
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react"

import { OrderDeleteDialog } from "@/components/orders/order-delete-dialog"
import { OrderFormDialog, type OrderFormValues } from "@/components/orders/order-form-dialog"
import type { CustomerOption, TemplateOption } from "@/lib/types"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

interface OrderRowActionsProps {
  order: OrderFormValues & { orderNumber: string }
  customers: CustomerOption[]
  templates: TemplateOption[]
}

export function OrderRowActions({ order, customers, templates }: OrderRowActionsProps) {
  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={`عملیات سفارش ${order.orderNumber}`}>
            <MoreHorizontal className="size-4" aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-40">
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

      <OrderFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        customers={customers}
        templates={templates}
        order={order}
      />
      <OrderDeleteDialog order={{ id: order.id, orderNumber: order.orderNumber }} open={deleteOpen} onOpenChange={setDeleteOpen} />
    </>
  )
}
