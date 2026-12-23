"use client"

/**
 * سلول «فایل خط‌برش» جدول قالب‌ها — دکمهٔ کوتاه + گفت‌وگوی مدیریت فایل.
 * منطق دریافت/پیش‌نمایش/جایگزینی/حذف در DielineFileManager مشترک است
 * (صفحهٔ جزئیات همان منطق را بدون گفت‌وگو استفاده می‌کند).
 */
import { useState } from "react"
import { FileBox, Paperclip } from "lucide-react"

import { DielineFileManager } from "@/components/templates/dieline-file-manager"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

interface DielineFileCellProps {
  templateId: string
  templateName: string
  hasFile: boolean
}

export function DielineFileCell({ templateId, templateName, hasFile }: DielineFileCellProps) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="gap-1.5"
        aria-label={`مدیریت فایل خط‌برش قالب ${templateName}`}
        onClick={() => setOpen(true)}
      >
        {hasFile ? (
          <>
            <FileBox className="size-4 text-primary" aria-hidden="true" />
            <span>فایل</span>
          </>
        ) : (
          <>
            <Paperclip className="size-4" aria-hidden="true" />
            <span>افزودن فایل</span>
          </>
        )}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <FileBox className="size-4 text-muted-foreground" aria-hidden="true" />
              فایل خط‌برش — {templateName}
            </DialogTitle>
            <DialogDescription>
              هر قالب یک فایل خط‌برش دارد؛ بارگذاری فایل جدید، فایل قبلی را جایگزین می‌کند.
            </DialogDescription>
          </DialogHeader>

          <DielineFileManager templateId={templateId} templateName={templateName} />
        </DialogContent>
      </Dialog>
    </>
  )
}
