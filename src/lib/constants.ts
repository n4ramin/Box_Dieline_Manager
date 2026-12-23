/**
 * ثابت‌های سراسری برنامه — Box Dieline Manager
 */

export const APP_NAME = "Box Dieline Manager";
export const APP_NAME_FA = "مدیریت قالب و خط‌برش جعبه";
export const APP_DESCRIPTION =
  "سیستم مدیریت قالب، خط‌برش و اطلاعات جعبه‌های کارگاه/شرکت جعبه‌سازی";
export const APP_VERSION = "0.1.0";

/** وضعیت‌های چرخه عمر قالب جعبه (در Schema به‌صورت String ذخیره و با Zod کنترل می‌شود) */
export const TEMPLATE_STATUSES = ["DRAFT", "ACTIVE", "ARCHIVED"] as const;
export type TemplateStatusValue = (typeof TEMPLATE_STATUSES)[number];

/** وضعیت پیش‌فرض هنگام ثبت قالب جدید */
export const DEFAULT_TEMPLATE_STATUS: TemplateStatusValue = "ACTIVE";

/** برچسب فارسی وضعیت‌ها برای نمایش در UI */
export const TEMPLATE_STATUS_LABELS: Record<TemplateStatusValue, string> = {
  DRAFT: "پیش‌نویس",
  ACTIVE: "فعال",
  ARCHIVED: "بایگانی‌شده",
};

/** وضعیت‌های چرخهٔ سفارش (در Schema به‌صورت String ذخیره و با Zod کنترل می‌شود) */
export const ORDER_STATUSES = ["PENDING", "CUTTING", "READY", "DELIVERED", "CANCELLED"] as const;
export type OrderStatusValue = (typeof ORDER_STATUSES)[number];

/** وضعیت پیش‌فرض هنگام ثبت سفارش جدید */
export const DEFAULT_ORDER_STATUS: OrderStatusValue = "PENDING";

/** برچسب فارسی وضعیت‌های سفارش برای نمایش در UI */
export const ORDER_STATUS_LABELS: Record<OrderStatusValue, string> = {
  PENDING: "در انتظار برش",
  CUTTING: "در حال برش",
  READY: "آمادهٔ تحویل",
  DELIVERED: "تحویل‌شده",
  CANCELLED: "لغوشده",
};

/**
 * سفارش فعال = سفارشی که چرخهٔ کاری آن هنوز تمام نشده و مانع حذف مشتری می‌شود.
 * سفارش‌های DELIVERED و CANCELLED سابقهٔ کاری محسوب می‌شوند و مانع حذف نیستند.
 */
export const ACTIVE_ORDER_STATUSES: readonly OrderStatusValue[] = ["PENDING", "CUTTING", "READY"];

/** پیشوند شماره سفارش — شماره‌ها از ORD-1001 شروع می‌شوند و توسط سرور تولید می‌شوند */
export const ORDER_NUMBER_PREFIX = "ORD-";
export const ORDER_NUMBER_START = 1000;

/* ------------------------------------------------------------------ */
/* فاکتورها (PART 14)                                                 */
/* ------------------------------------------------------------------ */

/** وضعیت‌های مالی فاکتور (در Schema به‌صورت String ذخیره و با Zod کنترل می‌شود) */
export const INVOICE_STATUSES = ["UNPAID", "PAID", "CANCELLED"] as const;
export type InvoiceStatusValue = (typeof INVOICE_STATUSES)[number];

/** وضعیت پیش‌فرض هنگام صدور فاکتور جدید — همیشه پرداخت‌نشده شروع می‌شود */
export const DEFAULT_INVOICE_STATUS: InvoiceStatusValue = "UNPAID";

/** برچسب فارسی وضعیت‌های فاکتور برای نمایش در UI */
export const INVOICE_STATUS_LABELS: Record<InvoiceStatusValue, string> = {
  UNPAID: "پرداخت‌نشده",
  PAID: "پرداخت‌شده",
  CANCELLED: "لغوشده",
};

/** پیشوند شماره فاکتور — شماره‌ها از INV-1001 شروع می‌شوند و توسط سرور تولید می‌شوند */
export const INVOICE_NUMBER_PREFIX = "INV-";
export const INVOICE_NUMBER_START = 1000;

/**
 * برچسب نمایشی فاکتوری که مشتری‌اش حذف شده (PART 14-B) — رابطهٔ Invoice↔Customer
 * با onDelete: SetNull است؛ حذف مشتری سند فاکتور را باقی می‌گذارد و این برچسب
 * به‌جای نام مشتری در فهرست/جزئیات/چاپ رندر می‌شود (منبع واحد متن).
 */
export const DELETED_CUSTOMER_LABEL = "مشتری حذف‌شده";

/**
 * پیش‌فرض‌های تنظیمات چاپ (PART 13) — وقتی رکورد PrintSettings هنوز ذخیره نشده باشد.
 * عمداً اینجا (constantهای client-safe) تعریف شده تا فرم تنظیمات و لایهٔ دادهٔ سرور
 * هر دو از یک منبع واحد بخوانند؛ با مقادیر پیش‌فرض Schema (prisma/schema.prisma) همگن است.
 */
export const PRINT_SETTINGS_DEFAULTS = {
  showPageTitle: true,
  showManagementSubtitle: true,
  showTopPrintMeta: true,
  showTemplateName: true,
  showTemplateCode: true,
  showStatusBadge: true,
  showDimensions: true,
  showOrderQuantity: true,
  showCategory: true,
  showCreatedDate: true,
  showDescription: true,
  showDielineSection: true,
  showDielinePreview: true,
  showDielineFileName: true,
  showDielineFileType: true,
  showDielineFileSize: true,
  showCustomer: false,
  showPrice: false,
  showFooterPrintDate: true,
  showFooterBranding: true,
  showFooterVersion: true,
  hideEmptyFields: false,
  customHeaderText: null,
  customFooterText: null,
} as const;
