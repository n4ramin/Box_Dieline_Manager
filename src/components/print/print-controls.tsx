"use client"

/**
 * کنترل‌های صفحهٔ چاپ (فقط نمایشگر — در خروجی چاپ .no-print هستند):
 * - دکمهٔ «چاپ» پیش از فراخوانی window.print() منتظر آماده شدن واقعی
 *   پیش‌نمایش‌ها می‌ماند (فونت‌ها، بارگذاری تصاویر و رندر Canvas های PDF.js)
 *   تا هیچ‌گاه Canvas/تصویر خالی چاپ نشود.
 * - بررسی آماده‌سازی بر اساس data-print-ready واقعی است (نه تاخیر ثابت).
 */
import { useState } from "react"
import Link from "next/link"
import { ArrowRight, Loader2, Printer } from "lucide-react"

import { Button } from "@/components/ui/button"

interface PrintControlsProps {
  backHref: string
  backLabel: string
  /** توضیح وضعیت برای کاربر (مثلاً تعداد قالب‌های آمادهٔ چاپ) */
  note?: string
}

/** سقف انتظار برای آماده شدن پیش‌نمایش‌ها؛ پس از آن چاپ با همان وضعیت ادامه می‌یابد */
const PRINT_ASSETS_TIMEOUT_MS = 20_000

async function waitForImages(root: ParentNode): Promise<void> {
  const images = Array.from(root.querySelectorAll("img"))
  await Promise.all(
    images.map((image) => {
      if (image.complete) {
        return image.decode().catch(() => undefined)
      }
      return new Promise<void>((resolve) => {
        const done = () => resolve()
        image.addEventListener("load", done, { once: true })
        image.addEventListener("error", done, { once: true })
      })
    }),
  )
}

async function waitForPrintAssets(root: ParentNode): Promise<void> {
  if (document.fonts?.ready) {
    await document.fonts.ready
  }
  await waitForImages(root)

  const deadline = Date.now() + PRINT_ASSETS_TIMEOUT_MS
  while (Date.now() < deadline) {
    const assets = Array.from(root.querySelectorAll("[data-print-asset]"))
    const allReady = assets.every((asset) => asset.getAttribute("data-print-ready") === "true")
    if (allReady) return
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
}

export function PrintControls({ backHref, backLabel, note }: PrintControlsProps) {
  const [preparing, setPreparing] = useState(false)

  async function handlePrint(): Promise<void> {
    setPreparing(true)
    try {
      await waitForPrintAssets(document)
    } finally {
      window.print()
      setPreparing(false)
    }
  }

  return (
    <div className="print-controls no-print" role="toolbar" aria-label="کنترل‌های چاپ">
      <Button onClick={() => void handlePrint()} disabled={preparing}>
        {preparing ? (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          <Printer className="size-4" aria-hidden="true" />
        )}
        {preparing ? "در حال آماده‌سازی پیش‌نمایش‌ها…" : "چاپ"}
      </Button>
      <Button variant="outline" asChild>
        <Link href={backHref}>
          <ArrowRight className="size-4" aria-hidden="true" />
          {backLabel}
        </Link>
      </Button>
      {note ? <span className="print-controls-note">{note}</span> : null}
    </div>
  )
}
