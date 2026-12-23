"use client"

import { useEffect, useState } from "react"

/**
 * مقدار با تأخیر (Debounce) — برای جست‌وجوی زنده بدون ارسال درخواست در هر کلید.
 * مقدار برگشتی فقط پس از سکوت ورودی به مدت delay میلی‌ثانیه به‌روز می‌شود.
 */
export function useDebouncedValue<T>(value: T, delay = 350): T {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timeout = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timeout)
  }, [value, delay])

  return debounced
}
