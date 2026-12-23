import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** نمایش حجم فایل با واحدهای فارسی */
export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—"
  if (bytes < 1024) return `${bytes.toLocaleString("fa-IR")} بایت`
  const kilobytes = bytes / 1024
  if (kilobytes < 1024) return `${Number(kilobytes.toFixed(1)).toLocaleString("fa-IR")} کیلوبایت`
  const megabytes = kilobytes / 1024
  if (megabytes < 1024) return `${Number(megabytes.toFixed(1)).toLocaleString("fa-IR")} مگابایت`
  const gigabytes = megabytes / 1024
  return `${Number(gigabytes.toFixed(1)).toLocaleString("fa-IR")} گیگابایت`
}

/** نمایش مبلغ سفارش با ارقام و جداکنندهٔ فارسی — بدون پیش‌فرض‌سازی واحد پول */
export function formatMoney(value: number): string {
  if (!Number.isFinite(value)) return "—"
  return value.toLocaleString("fa-IR", { maximumFractionDigits: 2 })
}
