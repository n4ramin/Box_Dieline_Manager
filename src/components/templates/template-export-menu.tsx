"use client"

/**
 * منوی برون‌بری قالب‌ها (PART 13) — خروجی اکسل یا ZIP کامل.
 * دانلود مستقیم از GET /api/templates/export است (لینک واقعی، بدون واسطهٔ ساختگی)؛
 * ZIP شامل اکسل + CSV + فایل‌های واقعی خط‌برش همهٔ قالب‌ها (حتی بایگانی‌شده) است.
 */
import { Download, FileArchive, FileSpreadsheet } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

export function TemplateExportMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline">
          <Download className="size-4" aria-hidden="true" />
          برون‌بری
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel>قالب خروجی</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <a
            href="/api/templates/export?format=excel"
            download
            aria-label="دانلود فایل اکسل همهٔ قالب‌ها"
          >
            <FileSpreadsheet className="size-4" aria-hidden="true" />
            <span>
              فایل اکسل (.xlsx)
              <span className="block text-xs text-muted-foreground">همهٔ قالب‌ها با ستون‌های استاندارد</span>
            </span>
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a
            href="/api/templates/export?format=zip"
            download
            aria-label="دانلود ZIP کامل شامل اکسل، CSV و فایل‌های خط‌برش"
          >
            <FileArchive className="size-4" aria-hidden="true" />
            <span>
              ZIP کامل
              <span className="block text-xs text-muted-foreground">اکسل + CSV + فایل‌های واقعی خط‌برش</span>
            </span>
          </a>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
