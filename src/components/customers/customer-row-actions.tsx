"use client"

/**
 * منوی عملیات هر ردیف جدول مشتری‌ها (PART 10) — ویرایش، مشاهده و حذف با گارد واقعی.
 * تعداد سفارش فعال از سرور می‌آید و به گفت‌وگوی حذف پاس داده می‌شود.
 */
import Link from "next/link"
import { useState } from "react"
import { Eye, MoreHorizontal, Pencil, Trash2 } from "lucide-react"

import { CustomerDeleteDialog } from "@/components/customers/customer-delete-dialog"
import { CustomerFormDialog } from "@/components/customers/customer-form-dialog"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

interface CustomerRowActionsProps {
  customer: {
    id: string
    name: string
    phone: string | null
    company: string | null
    note: string | null
    orderCount: number
    activeOrderCount: number
  }
}

export function CustomerRowActions({ customer }: CustomerRowActionsProps) {
  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={`عملیات مشتری ${customer.name}`}>
            <MoreHorizontal className="size-4" aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-40">
          <DropdownMenuItem asChild>
            <Link href={`/customers/${customer.id}`}>
              <Eye className="size-4" aria-hidden="true" />
              مشاهدهٔ جزئیات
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

      <CustomerFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        customer={{
          id: customer.id,
          name: customer.name,
          phone: customer.phone,
          company: customer.company,
          note: customer.note,
        }}
      />
      <CustomerDeleteDialog
        customer={{
          id: customer.id,
          name: customer.name,
          orderCount: customer.orderCount,
          activeOrderCount: customer.activeOrderCount,
        }}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
      />
    </>
  )
}
