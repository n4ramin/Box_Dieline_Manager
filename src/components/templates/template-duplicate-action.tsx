"use client"

/**
 * اکشن کپی قالب (PART 11) — ساخت رکورد جدید واقعی از طریق
 * POST /api/templates/[id]/duplicate. خطای سرور صادقانه در Toast نمایش داده
 * می‌شود و پس از موفقیت، فهرست/جزئیات با router تازه‌سازی یا به کپی ساخته‌شده
 * هدایت می‌شود. دو واریانت ارائه می‌شود: آیتم منو (جدول) و دکمه (جزئیات).
 */
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Copy, Loader2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { useToast } from "@/hooks/use-toast"

interface TemplateDuplicateActionProps {
  templateId: string
  templateName: string
  /** پس از ساخت موفق کپی فراخوانی می‌شود (مثلاً هدایت به صفحهٔ کپی جدید) */
  onSuccess?: (newTemplateId: string, newTemplateName: string) => void
}

/** نتیجهٔ فراخوانی API با پوشش استاندارد برنامه — بدون any */
type DuplicateApiResponse =
  | { success: true; data: { id: string; name: string } }
  | { success: false; error?: string }
  | null

async function runDuplicateRequest(
  templateId: string,
): Promise<{ ok: boolean; newTemplate?: { id: string; name: string }; error?: string }> {
  const response = await fetch(`/api/templates/${templateId}/duplicate`, { method: "POST" })
  const body = (await response.json().catch(() => null)) as DuplicateApiResponse

  if (!response.ok || !body || body.success !== true) {
    return { ok: false, error: body && body.success === false ? body.error : "کپی قالب ناموفق بود" }
  }
  return { ok: true, newTemplate: { id: body.data.id, name: body.data.name } }
}

function useTemplateDuplicate({ templateId, onSuccess }: TemplateDuplicateActionProps) {
  const router = useRouter()
  const { toast } = useToast()
  const [pending, setPending] = useState(false)

  async function run(): Promise<void> {
    if (pending) return
    setPending(true)
    try {
      const result = await runDuplicateRequest(templateId)
      if (!result.ok || !result.newTemplate) {
        toast({
          title: "کپی قالب ناموفق بود",
          description: result.error,
          variant: "destructive",
        })
        return
      }
      toast({
        title: "قالب کپی شد",
        description: `«${result.newTemplate.name}» ساخته شد`,
      })
      onSuccess?.(result.newTemplate.id, result.newTemplate.name)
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

/** آیتم منوی عملیات ردیف جدول — کپی قالب فعلی */
export function TemplateDuplicateMenuItem(props: TemplateDuplicateActionProps) {
  const { run, pending } = useTemplateDuplicate(props)

  return (
    <DropdownMenuItem
      disabled={pending}
      onSelect={(event) => {
        // جلوگیری از بستن منو پیش از اجرا؛ اجرای واقعی با API انجام می‌شود
        event.preventDefault()
        void run()
      }}
    >
      {pending ? (
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
      ) : (
        <Copy className="size-4" aria-hidden="true" />
      )}
      {pending ? "در حال کپی…" : "کپی قالب"}
    </DropdownMenuItem>
  )
}

/** دکمهٔ کپی برای صفحهٔ جزئیات قالب */
export function TemplateDuplicateButton(props: TemplateDuplicateActionProps) {
  const { run, pending } = useTemplateDuplicate(props)

  return (
    <Button
      variant="outline"
      onClick={() => void run()}
      disabled={pending}
      aria-label={`کپی قالب ${props.templateName}`}
    >
      {pending ? (
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
      ) : (
        <Copy className="size-4" aria-hidden="true" />
      )}
      {pending ? "در حال کپی…" : "کپی قالب"}
    </Button>
  )
}
