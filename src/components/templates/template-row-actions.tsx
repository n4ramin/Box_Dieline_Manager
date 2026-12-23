"use client"

/**
 * منوی عملیات هر ردیف جدول قالب‌ها: مشاهدهٔ جزئیات، ویرایش و حذف با تأیید.
 */
import { useState } from "react"
import Link from "next/link"
import { Eye, MoreHorizontal, Pencil, Printer, Trash2 } from "lucide-react"

import type { CategoryOption, TemplateWithCategoryAndFile } from "@/lib/types"
import type { PricingDefaults } from "@/lib/settings"
import { TemplateDeleteDialog } from "@/components/templates/template-delete-dialog"
import { TemplateDuplicateMenuItem } from "@/components/templates/template-duplicate-action"
import { TemplateFormDialog } from "@/components/templates/template-form-dialog"
import { TemplateStatusMenuItem } from "@/components/templates/template-status-actions"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

interface TemplateRowActionsProps {
  template: TemplateWithCategoryAndFile
  categories: CategoryOption[]
  /** نرخ‌های پیش‌فرض کارگاه برای فرم ویرایش (PART 12) */
  pricingDefaults: PricingDefaults
}

export function TemplateRowActions({ template, categories, pricingDefaults }: TemplateRowActionsProps) {
  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={`عملیات قالب ${template.name}`}>
            <MoreHorizontal className="size-4" aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-44">
          <DropdownMenuItem asChild>
            <Link href={`/templates/${template.id}`}>
              <Eye className="size-4" aria-hidden="true" />
              مشاهدهٔ جزئیات
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href={`/print/template/${template.id}`}>
              <Printer className="size-4" aria-hidden="true" />
              چاپ برگه
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setEditOpen(true)}>
            <Pencil className="size-4" aria-hidden="true" />
            ویرایش
          </DropdownMenuItem>
          <TemplateDuplicateMenuItem templateId={template.id} templateName={template.name} />
          {/* اکشن بایگانی بر اساس وضعیت واقعی قالب — هر قالب فقط یکی از دو مورد را می‌بیند */}
          {template.status === "ARCHIVED" ? (
            <TemplateStatusMenuItem
              templateId={template.id}
              templateName={template.name}
              action="restore"
            />
          ) : (
            <TemplateStatusMenuItem
              templateId={template.id}
              templateName={template.name}
              action="archive"
            />
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setDeleteOpen(true)} className="text-destructive focus:text-destructive">
            <Trash2 className="size-4" aria-hidden="true" />
            حذف
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <TemplateFormDialog open={editOpen} onOpenChange={setEditOpen} categories={categories} template={template} pricingDefaults={pricingDefaults} />
      <TemplateDeleteDialog
        template={{ id: template.id, name: template.name, code: template.code }}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
      />
    </>
  )
}
