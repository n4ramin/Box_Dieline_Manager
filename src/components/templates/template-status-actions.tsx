"use client"

/**
 * اکشن‌های تغییر وضعیت بایگانی (PART 7) — بایگانی و بازگردانی از بایگانی.
 *
 * هر دو عملیات از طریق API واقعی (POST /api/templates/[id]/archive|restore)
 * انجام می‌شوند؛ خطای سرور (مثل 409 انتقال وضعیت نامعتبر) صادقانه در Toast
 * نمایش داده می‌شود. دو واریانت ارائه می‌شود: آیتم منو (جدول) و دکمه (جزئیات).
 */
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Archive, ArchiveRestore, Loader2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu"
import { useToast } from "@/hooks/use-toast"

export type TemplateStatusAction = "archive" | "restore"

interface TemplateStatusActionProps {
  templateId: string
  templateName: string
  action: TemplateStatusAction
}

/** نتیجهٔ فراخوانی API با پوشش استاندارد برنامه */
async function runStatusAction(
  templateId: string,
  action: TemplateStatusAction,
): Promise<{ ok: boolean; error?: string }> {
  const response = await fetch(`/api/templates/${templateId}/${action}`, { method: "POST" })
  const body = (await response.json().catch(() => null)) as
    | { success: boolean; error?: string }
    | null

  if (!response.ok || !body || body.success !== true) {
    return { ok: false, error: body?.error ?? "عملیات بایگانی ناموفق بود" }
  }
  return { ok: true }
}

function useTemplateStatusTransition({ templateId, templateName, action }: TemplateStatusActionProps) {
  const router = useRouter()
  const { toast } = useToast()
  const [pending, setPending] = useState(false)

  async function run(): Promise<void> {
    if (pending) return
    setPending(true)
    try {
      const result = await runStatusAction(templateId, action)
      if (!result.ok) {
        toast({
          title: action === "archive" ? "بایگانی ناموفق بود" : "بازگردانی ناموفق بود",
          description: result.error,
          variant: "destructive",
        })
        return
      }
      toast({
        title: action === "archive" ? "قالب بایگانی شد" : "قالب از بایگانی خارج شد",
        description:
          action === "archive"
            ? templateName
            : `${templateName} — وضعیت: فعال`,
      })
      router.refresh()
    } catch {
      toast({
        title: "ارتباط با سرور برقرار نشد",
        description: "اتصال شبکه را بررسی کنید و دوباره تلاش کنید",
        variant: "destructive",
      })
    } finally {
      setPending(false)
    }
  }

  return { run, pending }
}

/** آیتم منوی عملیات ردیف جدول — بایگانی یا بازگردانی بر اساس وضعیت فعلی قالب */
export function TemplateStatusMenuItem(props: TemplateStatusActionProps) {
  const { run, pending } = useTemplateStatusTransition(props)
  const isArchive = props.action === "archive"

  return (
    <DropdownMenuItem
      disabled={pending}
      onSelect={(event) => {
        // جلوگیری از بستن منو پیش از اجرا؛ اجرای واقعی با API انجام می‌شود
        event.preventDefault()
        void run()
      }}
    >
      {isArchive ? (
        <Archive className="size-4" aria-hidden="true" />
      ) : (
        <ArchiveRestore className="size-4" aria-hidden="true" />
      )}
      {pending ? (
        <>
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          در حال اجرا…
        </>
      ) : isArchive ? (
        "بایگانی"
      ) : (
        "بازگردانی از بایگانی"
      )}
    </DropdownMenuItem>
  )
}

interface TemplateStatusButtonProps extends TemplateStatusActionProps {
  variant?: "outline" | "ghost" | "default"
  size?: "sm" | "default"
}

/** دکمهٔ بایگانی/بازگردانی برای صفحهٔ جزئیات و صفحهٔ بایگانی */
export function TemplateStatusButton({
  variant = "outline",
  size = "default",
  ...props
}: TemplateStatusButtonProps) {
  const { run, pending } = useTemplateStatusTransition(props)
  const isArchive = props.action === "archive"

  return (
    <Button
      variant={variant}
      size={size}
      onClick={() => void run()}
      disabled={pending}
      aria-label={
        isArchive
          ? `بایگانی قالب ${props.templateName}`
          : `بازگردانی قالب ${props.templateName} از بایگانی`
      }
    >
      {pending ? (
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
      ) : isArchive ? (
        <Archive className="size-4" aria-hidden="true" />
      ) : (
        <ArchiveRestore className="size-4" aria-hidden="true" />
      )}
      {isArchive ? "بایگانی" : "بازگردانی از بایگانی"}
    </Button>
  )
}
