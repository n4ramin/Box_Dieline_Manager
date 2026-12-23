"use client"

/**
 * منوی عملیات هر ردیف جدول دسته‌بندی‌ها (PART 7) — ویرایش و حذف با گارد واقعی.
 * تعداد قالب‌های متصل از سرور می‌آید و به گفت‌وگوی حذف پاس داده می‌شود.
 */
import { useState } from "react"
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react"

import { CategoryDeleteDialog } from "@/components/categories/category-delete-dialog"
import { CategoryFormDialog } from "@/components/categories/category-form-dialog"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

interface CategoryRowActionsProps {
  category: { id: string; name: string; templateCount: number }
}

export function CategoryRowActions({ category }: CategoryRowActionsProps) {
  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={`عملیات دسته‌بندی ${category.name}`}>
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

      <CategoryFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        category={{ id: category.id, name: category.name }}
      />
      <CategoryDeleteDialog category={category} open={deleteOpen} onOpenChange={setDeleteOpen} />
    </>
  )
}
