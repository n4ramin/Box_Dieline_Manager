/**
 * لایهٔ ذخیره‌سازی فایل خط‌برش — Box Dieline Manager
 *
 * تمام منطق File Storage (اعتبارسنجی محتوا، Sanitize کردن SVG، نوشتن/خواندن/حذف
 * روی دیسک و تعامل با دیتابیس) فقط در این لایه است و UI هیچ دسترسی مستقیمی به
 * دیسک یا مسیرهای ذخیره‌سازی ندارد.
 *
 * تصمیم‌های امنیتی:
 * - نام فایل روی دیسک هرگز از ورودی کاربر گرفته نمی‌شود (UUID + پسوند مجاز).
 * - storagePath در DB مسیر نسبی است و خواندن‌ها با گارد path traversal انجام می‌شود.
 * - محتوای فایل با Magic Bytes اعتبارسنجی می‌شود، نه صرفاً با MIME ادعایی کلاینت.
 * - SVG با DOMPurify (پروفایل SVG) پاک‌سازی و DOCTYPE/ENTITY به‌کلی رد می‌شود.
 * - سرو کردن SVG با CSP سخت‌گیرانه انجام می‌شود (لایهٔ دفاع دوم در Route).
 */
import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import DOMPurify from "isomorphic-dompurify";

import { ApiError } from "@/lib/api";
import { db } from "@/lib/db";
import type { DielineFileDto, DielineFileKind, DielineFileRecord } from "@/lib/types";
import {
  DIELINE_ACCEPTED_EXTENSIONS,
  DIELINE_ACCEPTED_MIME_TYPES,
  DIELINE_MAX_FILE_SIZE_BYTES,
  type DielineExtension,
} from "@/lib/validation";

/** ریشهٔ ذخیره‌سازی فایل‌ها (قابل تغییر با متغیر محیطی) */
const STORAGE_ROOT = process.env.DIELINE_STORAGE_DIR ?? path.join(process.cwd(), "storage", "dieline-files");

/** MIME استاندارد هر پسوند مجاز — پسوند و MIME باید با هم همخوان باشند */
const EXTENSION_MIME_TYPES: Record<DielineExtension, string> = {
  svg: "image/svg+xml",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  pdf: "application/pdf",
};

/** حداکثر طول نام اصلی فایل */
const MAX_ORIGINAL_NAME_LENGTH = 255;

/** امضاهای باینری مجاز (Magic Bytes) */
const FILE_SIGNATURES = {
  png: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  jpeg: [0xff, 0xd8, 0xff],
  pdf: [0x25, 0x50, 0x44, 0x46, 0x2d], // %PDF-
} as const;

/** نوع فایل بر اساس MIME (برای انتخاب روش پیش‌نمایش در UI) */
export function getDielineFileKind(mimeType: string): DielineFileKind {
  return mimeType === "application/pdf" ? "pdf" : "image";
}

/** تبدیل رکورد دیتابیس به DTO امن برای کلاینت */
export function toDielineFileDto(record: DielineFileRecord): DielineFileDto {
  return {
    id: record.id,
    templateId: record.templateId,
    originalName: record.originalName,
    mimeType: record.mimeType,
    size: record.size,
    kind: getDielineFileKind(record.mimeType),
    createdAt: record.createdAt.toISOString(),
  };
}

/** نرمال‌سازی MIME ادعایی کلاینت (مثلاً image/jpg غیراستاندارد → image/jpeg) */
function normalizeMimeType(mimeType: string): string {
  const lowered = mimeType.trim().toLowerCase();
  return lowered === "image/jpg" ? "image/jpeg" : lowered;
}

/** استخراج پسوند از نام فایل — فقط پسوندهای مجاز پذیرفته می‌شوند */
function extractAllowedExtension(fileName: string): DielineExtension {
  const base = fileName.trim().split(/[\\/]/).pop() ?? "";
  const dotIndex = base.lastIndexOf(".");
  if (dotIndex === -1 || dotIndex === base.length - 1) {
    throw new ApiError(400, "فایل باید پسوند داشته باشد", {
      file: ["پسوند فایل نامعتبر است"],
    });
  }
  const extension = base.slice(dotIndex + 1).toLowerCase();
  if (!(DIELINE_ACCEPTED_EXTENSIONS as readonly string[]).includes(extension)) {
    throw new ApiError(400, "پسوند فایل مجاز نیست", {
      file: [`پسوندهای مجاز: ${DIELINE_ACCEPTED_EXTENSIONS.join("، ")}`],
    });
  }
  return extension as DielineExtension;
}

/** پاک‌سازی نام اصلی فایل برای ذخیره در DB و نمایش (بدون مسیر و کاراکترهای کنترلی) */
function sanitizeOriginalName(fileName: string): string {
  const base = fileName.split(/[\\/]/).pop() ?? "";
  const cleaned = base
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .slice(0, MAX_ORIGINAL_NAME_LENGTH);
  return cleaned.length > 0 ? cleaned : "بدون-نام";
}

/**
 * اعتبارسنجی کامل ورودی فایل: حجم، پسوند، MIME و همخوانی پسوند/MIME.
 * این تابع قبل از خواندن Magic Bytes اجرا می‌شود.
 */
export function validateFileInput(fileName: string, mimeType: string, size: number): {
  extension: DielineExtension;
  normalizedMimeType: string;
} {
  if (!Number.isFinite(size) || size <= 0) {
    throw new ApiError(400, "فایل خالی است", { file: ["حجم فایل باید بیشتر از صفر باشد"] });
  }
  if (size > DIELINE_MAX_FILE_SIZE_BYTES) {
    throw new ApiError(400, "حجم فایل بیش از حد مجاز است", {
      file: [`حداکثر حجم مجاز ${DIELINE_MAX_FILE_SIZE_BYTES.toLocaleString("fa-IR")} بایت است`],
    });
  }

  const extension = extractAllowedExtension(fileName);
  const normalizedMimeType = normalizeMimeType(mimeType);

  if (normalizedMimeType.length === 0 || !(DIELINE_ACCEPTED_MIME_TYPES as readonly string[]).includes(normalizedMimeType)) {
    throw new ApiError(400, "نوع فایل مجاز نیست", {
      file: ["نوع MIME فایل با فرمت‌های مجاز همخوانی ندارد"],
    });
  }
  if (EXTENSION_MIME_TYPES[extension] !== normalizedMimeType) {
    throw new ApiError(400, "پسوند فایل با نوع واقعی آن همخوانی ندارد", {
      file: ["پسوند فایل و نوع MIME باید یک فرم را نشان دهند"],
    });
  }

  return { extension, normalizedMimeType };
}

/** بررسی Magic Bytes — محتوای واقعی باید با پسوند ادعایی یکی باشد */
function verifyFileSignature(bytes: Uint8Array, extension: DielineExtension): void {
  const startsWith = (signature: readonly number[]): boolean =>
    signature.every((byte, index) => bytes[index] === byte);

  const valid =
    extension === "png"
      ? startsWith(FILE_SIGNATURES.png)
      : extension === "jpg" || extension === "jpeg"
        ? startsWith(FILE_SIGNATURES.jpeg)
        : extension === "pdf"
          ? startsWith(FILE_SIGNATURES.pdf)
          : // SVG متنی است؛ امضای باینری ندارد و در sanitizeSvg اعتبارسنجی می‌شود
            true;

  if (!valid) {
    throw new ApiError(400, "محتوای فایل با فرمت ادعایی همخوانی ندارد", {
      file: ["محتوای واقعی فایل با پسوند آن همخوان نیست"],
    });
  }
}

let sanitizerHookRegistered = false;

/** ثبت Hook یک‌بارهٔ DOMPurify — فقط ارجاع داخلی (شروع با #) در SVG مجاز است */
function ensureSanitizerHook(): void {
  if (sanitizerHookRegistered) return;
  DOMPurify.addHook("uponSanitizeAttribute", (_node, data) => {
    if (
      (data.attrName === "href" || data.attrName === "xlink:href") &&
      !data.attrValue.trim().startsWith("#")
    ) {
      data.keepAttr = false;
    }
  });
  sanitizerHookRegistered = true;
}

/**
 * پاک‌سازی امن SVG:
 * - پروفایل SVG + ممنوعیت تگ‌های خطرناک و foreignObject
 * - حذف href های بیرونی (فقط ارجاع داخلی #)
 * - رد DOCTYPE/ENTITY (دفاع در برابر حملات Entity Expansion)
 */
export function sanitizeSvg(content: string): string {
  const trimmed = content.trim();
  if (!trimmed.startsWith("<") || /<(?:!DOCTYPE|!ENTITY)/i.test(trimmed) || !/<svg[\s>]/i.test(trimmed)) {
    throw new ApiError(400, "محتوای SVG معتبر نیست", { file: ["ساختار فایل SVG معتبر نیست"] });
  }

  ensureSanitizerHook();
  const clean = DOMPurify.sanitize(trimmed, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: ["script", "iframe", "object", "embed", "link", "base", "foreignObject", "annotation-xml"],
    FORBID_ATTR: ["srcdoc", "poster"],
  });

  if (clean.trim().length === 0 || !/<svg[\s>]/i.test(clean)) {
    throw new ApiError(400, "محتوای SVG پس از پاک‌سازی امنیتی معتبر نماند", {
      file: ["محتوای SVG شامل عناصر غیرمجاز است"],
    });
  }
  return clean;
}

/** مسیر مطلق و امن یک مسیر نسبی داخل Storage — با گارد path traversal */
export function resolveStoragePath(relativePath: string): string {
  const root = path.resolve(STORAGE_ROOT);
  const resolved = path.resolve(root, relativePath);
  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    throw new ApiError(404, "فایل یافت نشد");
  }
  return resolved;
}

/** خواندن بایت‌های فایل از دیسک — خطای نبودن فایل به ۴۰۴ تبدیل می‌شود */
export async function readStoredFileBytes(relativePath: string): Promise<Uint8Array> {
  const absolutePath = resolveStoragePath(relativePath);
  try {
    const buffer = await readFile(absolutePath);
    return new Uint8Array(buffer);
  } catch (error) {
    if (error instanceof Error && "code" in error && (error as NodeJS.ErrnoException).code === "ENOENT") {
      throw new ApiError(404, "فایل روی دیسک یافت نشد");
    }
    throw error;
  }
}

/** دریافت رکورد فایل با شناسه — ۴۰۴ در صورت نبود */
export async function getDielineFileById(fileId: string): Promise<DielineFileRecord> {
  const record = await db.dielineFile.findUnique({ where: { id: fileId } });
  if (!record) {
    throw new ApiError(404, "فایل مورد نظر یافت نشد");
  }
  return record;
}

/** دریافت فایل پیوست یک قالب — null یعنی قالب فایل ندارد */
export async function getDielineFileForTemplate(templateId: string): Promise<DielineFileRecord | null> {
  return db.dielineFile.findUnique({ where: { templateId } });
}

/**
 * ذخیرهٔ فایل جدید برای قالب (جایگزین فایل قبلی در صورت وجود):
 * اعتبارسنجی کامل → نوشتن روی دیسک → تعویض رکورد در DB → حذف فایل قدیمی از دیسک.
 */
export async function saveDielineFile(templateId: string, file: File): Promise<DielineFileRecord> {
  const template = await db.template.findUnique({ where: { id: templateId }, select: { id: true } });
  if (!template) {
    throw new ApiError(404, "قالب مورد نظر یافت نشد");
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const { extension, normalizedMimeType } = validateFileInput(file.name, file.type, bytes.byteLength);
  verifyFileSignature(bytes, extension);

  // SVG باید پیش از ذخیره پاک‌سازی شود؛ حجم نهایی پس از پاک‌سازی محاسبه می‌شود
  let storedBytes = bytes;
  if (extension === "svg") {
    const sanitized = sanitizeSvg(new TextDecoder().decode(bytes));
    storedBytes = new TextEncoder().encode(sanitized);
  }

  const storageName = `${randomUUID()}.${extension}`;
  const absolutePath = resolveStoragePath(storageName);

  await mkdir(path.dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, storedBytes);

  const previous = await getDielineFileForTemplate(templateId);

  try {
    if (previous) {
      await db.dielineFile.delete({ where: { id: previous.id } });
    }
    return await db.dielineFile.create({
      data: {
        templateId,
        originalName: sanitizeOriginalName(file.name),
        mimeType: normalizedMimeType,
        size: storedBytes.byteLength,
        storagePath: storageName,
        // پیش‌نمایش تصاویر خود فایل است؛ پیش‌نمایش PDF سمت کلاینت با PDF.js رندر می‌شود
        previewPath: extension === "pdf" ? null : storageName,
      },
    });
  } catch (error) {
    // رکورد ساخته نشد؛ فایل بی‌صاحب روی دیسک نماند
    await unlink(absolutePath).catch(() => undefined);
    throw error;
  } finally {
    if (previous) {
      const previousPath = resolveStoragePath(previous.storagePath);
      await unlink(previousPath).catch((error: unknown) => {
        console.error("[files] حذف فایل قبلی از دیسک ناموفق بود:", previousPath, error);
      });
    }
  }
}

/**
 * حذف واقعی فایل: ابتدا از دیسک (اگر حذف نشود رکورد می‌ماند تا تلاش مجدد ممکن باشد)
 * و سپس رکورد دیتابیس.
 */
export async function deleteDielineFile(fileId: string): Promise<DielineFileRecord> {
  const record = await getDielineFileById(fileId);
  const absolutePath = resolveStoragePath(record.storagePath);

  try {
    await unlink(absolutePath);
  } catch (error) {
    if (!(error instanceof Error && (error as NodeJS.ErrnoException).code === "ENOENT")) {
      console.error("[files] حذف فایل از دیسک ناموفق بود:", absolutePath, error);
      throw new ApiError(500, "حذف فایل از دیسک ممکن نشد؛ بعداً دوباره تلاش کنید");
    }
    // فایل از قبل روی دیسک نبوده؛ حذف رکورد ادامه می‌یابد
  }

  return db.dielineFile.delete({ where: { id: record.id } });
}

/** ساخت مقدار Content-Disposition با نام اصلی UTF-8 (RFC 5987) */
export function buildContentDisposition(originalName: string, download: boolean): string {
  const type = download ? "attachment" : "inline";
  const asciiFallback = originalName.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "'");
  return `${type}; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(originalName)}`;
}
