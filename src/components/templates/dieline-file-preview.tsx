"use client"

/**
 * پیش‌نمایش واقعی فایل خط‌برش:
 * - تصاویر (SVG/PNG/JPG) → نمایش مستقیم از مسیر امن سرو فایل
 * - PDF → رندر صفحهٔ اول با PDF.js روی Canvas (Worker خودمیزبان، بدون CDN)
 */
import { useEffect, useRef, useState } from "react"
import { TriangleAlert } from "lucide-react"

import type { DielineFileDto } from "@/lib/types"

interface DielineFilePreviewProps {
  file: DielineFileDto
}

function PdfPreview({ fileId, originalName }: { fileId: string; originalName: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading")

  useEffect(() => {
    let cancelled = false

    async function renderFirstPage(): Promise<void> {
      try {
        const pdfjs = await import("pdfjs-dist")
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs"

        const pdf = await pdfjs.getDocument({ url: `/api/files/${fileId}` }).promise
        if (cancelled) {
          void pdf.destroy()
          return
        }

        const page = await pdf.getPage(1)
        const baseViewport = page.getViewport({ scale: 1 })
        const availableWidth = Math.min(containerRef.current?.clientWidth ?? 560, 560)
        const devicePixelRatio = Math.min(window.devicePixelRatio || 1, 2)
        const scale = (availableWidth / baseViewport.width) * devicePixelRatio
        const viewport = page.getViewport({ scale })

        const canvas = canvasRef.current
        if (!canvas) return
        canvas.width = Math.floor(viewport.width)
        canvas.height = Math.floor(viewport.height)
        canvas.style.width = `${Math.floor(viewport.width / devicePixelRatio)}px`
        canvas.style.height = "auto"

        const context = canvas.getContext("2d")
        if (!context) throw new Error("Canvas 2D context unavailable")

        await page.render({ canvasContext: context, viewport }).promise
        void pdf.destroy()
        if (!cancelled) setStatus("ready")
      } catch (error) {
        console.error("[dieline-preview] رندر PDF ناموفق بود:", error)
        if (!cancelled) setStatus("error")
      }
    }

    void renderFirstPage()
    return () => {
      cancelled = true
    }
  }, [fileId])

  return (
    <div ref={containerRef} className="w-full">
      {status === "loading" ? (
        <div
          className="flex h-56 w-full items-center justify-center rounded-md border bg-muted/40 text-sm text-muted-foreground"
          role="status"
          aria-live="polite"
        >
          در حال آماده‌سازی پیش‌نمایش PDF…
        </div>
      ) : null}
      {status === "error" ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive"
        >
          <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
          رندر پیش‌نمایش PDF ممکن نشد؛ می‌توانید فایل را دانلود کنید.
        </div>
      ) : null}
      <canvas
        ref={canvasRef}
        aria-label={`پیش‌نمایش صفحهٔ اول ${originalName}`}
        className={status === "ready" ? "mx-auto block h-auto w-auto max-w-full rounded-md border" : "hidden"}
      />
    </div>
  )
}

export function DielineFilePreview({ file }: DielineFilePreviewProps) {
  if (file.kind === "pdf") {
    return <PdfPreview fileId={file.id} originalName={file.originalName} />
  }

  return (
    // پیش‌نمایش فایل داینامیک سمت سرور؛ next/image مزیت بهینه‌سازی اینجا ندارد
    <img
      src={`/api/files/${file.id}`}
      alt={`پیش‌نمایش ${file.originalName}`}
      loading="lazy"
      className="mx-auto max-h-72 w-auto max-w-full rounded-md border bg-white object-contain"
    />
  )
}
