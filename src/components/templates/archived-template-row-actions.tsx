"use client"

/**
 * اکشن‌های ردیف جدول صفحهٔ بایگانی (PART 7) — بازگردانی از بایگانی و حذف با تأیید.
 * حذف از کامپوننت مشترک TemplateDeleteDialog استفاده می‌کند (حذف واقعی + پاک‌سازی فایل).
 */
import { useState } from "react"
import { Trash2 } from "lucide-react"

import type { TemplateStatusAction } from "@/components/templates/template-status-actions"
import { TemplateStatusButton } from "@/components/templates/template-status-actions"
import { TemplateDeleteDialog } from "@/components/templates/template-delete-dialog"
import { Button } from "@/components/ui/button"

interface ArchivedTemplateRowActionsProps {
  template: { id: string; name: string; code?: string | null }
}

export function ArchivedTemplateRowActions({ template }: ArchivedTemplateRowActionsProps) {
  const [deleteOpen, setDeleteOpen] = useState(false)
  const statusAction: TemplateStatusAction = "restore"

  return (
    <div className="flex items-center justify-end gap-1">
      <TemplateStatusButton
        templateId={template.id}
        templateName={template.name}
        action={statusAction}
        variant="outline"
        size="sm"
      />
      <Button
        variant="ghost"
        size="icon"
        className="text-destructive hover:bg-destructive/10"
        aria-label={`حذف قالب ${template.name} از بایگانی`}
        onClick={() => setDeleteOpen(true)}
      >
        <Trash2 className="size-4" aria-hidden="true" />
      </Button>
      <TemplateDeleteDialog
        template={template}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
      />
    </div>
  )
}
