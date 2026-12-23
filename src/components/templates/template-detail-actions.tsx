"use client"

/**
 * دکمه‌های عملیات صفحهٔ جزئیات قالب — بایگانی/بازگردانی، چاپ، ویرایش (گفت‌وگوی فرم)،
 * کپی قالب (PART 11) و حذف با تأیید. پس از حذف، کاربر به فهرست قالب‌ها و پس از
 * کپی موفق، به صفحهٔ کپی ساخته‌شده هدایت می‌شود.
 */
import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Pencil, Printer, Trash2 } from "lucide-react"

import type { CategoryOption, TemplateFormValues } from "@/lib/types"
import type { PricingDefaults } from "@/lib/settings"
import { TemplateDeleteDialog } from "@/components/templates/template-delete-dialog"
import { TemplateDuplicateButton } from "@/components/templates/template-duplicate-action"
import { TemplateFormDialog } from "@/components/templates/template-form-dialog"
import { TemplateStatusButton } from "@/components/templates/template-status-actions"
import { Button } from "@/components/ui/button"

interface TemplateDetailActionsProps {
  template: TemplateFormValues
  categories: CategoryOption[]
  redirectTo?: string
  /** نرخ‌های پیش‌فرض کارگاه برای فرم ویرایش (PART 12) */
  pricingDefaults: PricingDefaults
}

export function TemplateDetailActions({ template, categories, redirectTo, pricingDefaults }: TemplateDetailActionsProps) {
  const router = useRouter()
  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const isArchived = template.status === "ARCHIVED"

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* بایگانی/بازگردانی بر اساس وضعیت واقعی قالب — فقط یکی از دو مورد نمایش داده می‌شود */}
      <TemplateStatusButton
        templateId={template.id}
        templateName={template.name}
        action={isArchived ? "restore" : "archive"}
      />
      <Button variant="outline" asChild>
        <Link href={`/print/template/${template.id}`} aria-label={`چاپ برگهٔ مشخصات قالب ${template.name}`}>
          <Printer className="size-4" aria-hidden="true" />
          چاپ
        </Link>
      </Button>
      <Button variant="outline" onClick={() => setEditOpen(true)}>
        <Pencil className="size-4" aria-hidden="true" />
        ویرایش
      </Button>
      {/* پس از کپی موفق، کاربر مستقیماً به صفحهٔ کپی ساخته‌شده هدایت می‌شود */}
      <TemplateDuplicateButton
        templateId={template.id}
        templateName={template.name}
        onSuccess={(newTemplateId) => router.push(`/templates/${newTemplateId}`)}
      />
      <Button variant="outline" className="text-destructive hover:bg-destructive/10" onClick={() => setDeleteOpen(true)}>
        <Trash2 className="size-4" aria-hidden="true" />
        حذف
      </Button>

      <TemplateFormDialog open={editOpen} onOpenChange={setEditOpen} categories={categories} template={template} pricingDefaults={pricingDefaults} />
      <TemplateDeleteDialog
        template={{ id: template.id, name: template.name, code: template.code }}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        redirectTo={redirectTo}
      />
    </div>
  )
}
