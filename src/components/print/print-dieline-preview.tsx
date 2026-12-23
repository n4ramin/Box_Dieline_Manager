"use client"

/**
 * پیش‌نمایش فایل خط‌برش مخصوص سند چاپ:
 * - تصاویر (SVG/PNG/JPG) → <img> از مسیر امن سرو فایل
 * - PDF → رندر صفحهٔ اول با PDF.js روی Canvas با رزولوشن بالا (کیفیت چاپ)
 *
 * تفاوت با کامپوننت پیش‌نمایش UI: هر استیج با data-print-asset و
 * data-print-ready علامت‌گذاری می‌شود تا دکمهٔ چاپ پیش از فراخوانی
 * window.print() آماده شدن واقعی همهٔ پیش‌نمایش‌ها را بررسی کند؛ در غیر این
 * صورت Canvas خالی چاپ می‌شد. در صورت شکست رندر، پیام صادقانه در سند چاپ می‌شود
 * (هیچ تصویر ساختگی‌ای جایگزین نمی‌شود).
 */
import { useEffect, useRef, useState } from "react"

import type { DielineFileDto } from "@/lib/types"

interface PrintDielinePreviewProps {
  file: DielineFileDto
}

/** عرض هدف رندر Canvas برای کیفیت چاپ (پیکسل) */
const PRINT_RENDER_TARGET_WIDTH = 1600
/** سقف نسبت رندر برای جلوگیری از Canvas های بسیار بزرگ */
const PRINT_RENDER_MAX_SCALE = 3

function PdfPrintPreview({ fileId, originalName }: { fileId: string; originalName: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false

    async function renderForPrint(): Promise<void> {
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
        const scale = Math.min(PRINT_RENDER_TARGET_WIDTH / baseViewport.width, PRINT_RENDER_MAX_SCALE)
        const viewport = page.getViewport({ scale })

        const canvas = canvasRef.current
        if (!canvas) return
        canvas.width = Math.floor(viewport.width)
        canvas.height = Math.floor(viewport.height)

        const context = canvas.getContext("2d")
        if (!context) throw new Error("Canvas 2D context unavailable")
        context.fillStyle = "#ffffff"
        context.fillRect(0, 0, canvas.width, canvas.height)

        await page.render({ canvasContext: context, viewport }).promise
        void pdf.destroy()
        if (!cancelled) setReady(true)
      } catch (error) {
        console.error("[print] رندر PDF برای چاپ ناموفق بود:", error)
        if (!cancelled) setFailed(true)
      }
    }

    void renderForPrint()
    return () => {
      cancelled = true
    }
  }, [fileId])

  return (
    <div
      className="print-preview-stage"
      data-print-asset="pdf"
      data-print-ready={ready || failed ? "true" : "false"}
    >
      <canvas
        ref={canvasRef}
        aria-label={`پیش‌نمایش چاپ صفحهٔ اول ${originalName}`}
      />
      {failed ? (
        <p className="print-file-unavailable">
          رندر پیش‌نمایش PDF ممکن نشد؛ نام فایل در پایین همین بخش درج شده است.
        </p>
      ) : null}
    </div>
  )
}

function ImagePrintPreview({ file }: { file: DielineFileDto }) {
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const imageRef = useRef<HTMLImageElement>(null)

  // تصویر ممکن است قبل از hydration لود شده باشد؛ onLoad در آن حالت fire نمی‌شود.
  // بررسی در فریم بعدی انجام می‌شود تا setState به‌صورت همزمان داخل effect صدا زده نشود.
  useEffect(() => {
    const image = imageRef.current
    if (!image || !image.complete) return
    const frame = requestAnimationFrame(() => {
      if (image.naturalWidth > 0) setReady(true)
      else setFailed(true)
    })
    return () => cancelAnimationFrame(frame)
  }, [])

  return (
    <div
      className="print-preview-stage"
      data-print-asset="image"
      data-print-ready={ready || failed ? "true" : "false"}
    >
      <img
        ref={imageRef}
        src={`/api/files/${file.id}`}
        alt={`پیش‌نمایش چاپ ${file.originalName}`}
        onLoad={() => setReady(true)}
        onError={() => setFailed(true)}
      />
      {failed ? (
        <p className="print-file-unavailable">
          بارگذاری پیش‌نمایش تصویر ممکن نشد؛ نام فایل در پایین همین بخش درج شده است.
        </p>
      ) : null}
    </div>
  )
}

export function PrintDielinePreview({ file }: PrintDielinePreviewProps) {
  if (file.kind === "pdf") {
    return <PdfPrintPreview fileId={file.id} originalName={file.originalName} />
  }
  return <ImagePrintPreview file={file} />
}
