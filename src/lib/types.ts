/**
 * انواع دامنه (Domain Types) — Box Dieline Manager
 *
 * انواع رکوردی مستقیماً از Prisma Client گرفته می‌شوند تا بین
 * لایه دیتابیس و لایه UI ناسازگاری نوع (Type Drift) رخ ندهد.
 */
import type { Prisma } from "@prisma/client";
import type { LucideIcon } from "lucide-react";

import type { TemplateStatusValue } from "@/lib/constants";

/** رکورد خام قالب جعبه، همان‌گونه که در SQLite ذخیره می‌شود */
export type TemplateRecord = Prisma.TemplateGetPayload<Record<string, never>>;

/** رکورد خام دسته‌بندی */
export type CategoryRecord = Prisma.CategoryGetPayload<Record<string, never>>;

/** گزینهٔ سبک دسته‌بندی برای Select فرم‌ها و فیلترها (بدون بار اضافی) */
export interface CategoryOption {
  id: string;
  name: string;
}

/** قالب جعبه به‌همراه دسته‌بندی اختیاری آن */
export type TemplateWithCategory = Prisma.TemplateGetPayload<{
  include: { category: true };
}>;

/** قالب به‌همراه دسته‌بندی و شناسهٔ فایل خط‌برش پیوست‌شده */
export type TemplateWithCategoryAndFile = Prisma.TemplateGetPayload<{
  include: { category: true; dielineFile: { select: { id: true } } };
}>;

/** قالب به‌همراه دسته‌بندی و رکورد کامل فایل خط‌برش (فقط برای صفحهٔ جزئیات سرور) */
export type TemplateWithCategoryAndFullFile = Prisma.TemplateGetPayload<{
  include: { category: true; dielineFile: true };
}>;

/**
 * حداقل فیلدهای قالب لازم برای فرم ثبت/ویرایش — مرز امن گذر از سرور به کلاینت؛
 * مسیرهای داخلی دیسک (storagePath/previewPath) هرگز از این مرز عبور نمی‌کنند.
 * نرخ‌های قیمت‌گذاری (PART ۱۲) برای پیش‌پر کردن فرم ویرایش لازم‌اند.
 */
export type TemplateFormValues = Pick<
  TemplateRecord,
  | "id"
  | "name"
  | "code"
  | "quantity"
  | "length"
  | "width"
  | "height"
  | "note"
  | "status"
  | "categoryId"
  | "materialPricePerM2"
  | "laborCost"
  | "profitPercent"
>;

/** نوع فایل خط‌برش برای انتخاب روش پیش‌نمایش */
export type DielineFileKind = "image" | "pdf";

/** رکورد خام فایل خط‌برش */
export type DielineFileRecord = Prisma.DielineFileGetPayload<Record<string, never>>;

/** DTO فایل خط‌برش برای کلاینت — بدون مسیرهای داخلی دیسک */
export interface DielineFileDto {
  id: string;
  templateId: string;
  originalName: string;
  mimeType: string;
  size: number;
  kind: DielineFileKind;
  createdAt: string;
}

/** نتیجه صفحه‌بندی‌شدهٔ فهرست قالب‌ها (هر آیتم شامل دسته‌بندی و شناسهٔ فایل پیوست) */
export interface TemplateListResult {
  items: TemplateWithCategoryAndFile[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}

/** دسته‌بندی به‌همراه تعداد قالب‌های مرتبط */
export type CategoryWithTemplateCount = Prisma.CategoryGetPayload<{
  include: { _count: { select: { templates: true } } };
}>;

/** ابعاد جعبه بر حسب میلی‌متر */
export interface BoxDimensions {
  length: number;
  width: number;
  height: number;
}

/** آمار واقعی داشبورد — همه مقادیر با COUNT واقعی از دیتابیس خوانده می‌شوند */
export interface DashboardStats {
  /** کل قالب‌های ثبت‌شده */
  templateCount: number;
  /** قالب‌های در وضعیت ACTIVE */
  activeCount: number;
  /** قالب‌های در وضعیت DRAFT */
  draftCount: number;
  /** قالب‌های در وضعیت ARCHIVED */
  archivedCount: number;
  /** فایل‌های خط‌برش پیوست‌شده (رکوردهای DielineFile) */
  fileCount: number;
  /** دسته‌بندی‌های تعریف‌شده */
  categoryCount: number;
}

/** قالب برای بخش «قالب‌های اخیر» داشبورد */
export interface RecentTemplateItem {
  id: string;
  name: string;
  code: string | null;
  status: string;
  categoryName: string | null;
  hasFile: boolean;
  createdAt: Date;
}

/** نوع فعالیت مشتق‌شده از timestampهای واقعی رکوردها */
export type DashboardActivityAction = "template_created" | "template_updated" | "file_uploaded";

/** یک رویداد در بخش «فعالیت‌های اخیر» داشبورد — فقط از دادهٔ واقعی دیتابیس */
export interface DashboardActivityItem {
  /** شناسهٔ یکتای رویداد برای key لیست */
  key: string;
  templateId: string;
  templateName: string;
  action: DashboardActivityAction;
  at: Date;
}

/**
 * قالب قابل چاپ — DTO امن برای صفحات چاپ (PART 6)؛
 * مسیرهای داخلی دیسک (storagePath/previewPath) هرگز از این مرز عبور نمی‌کنند
 * و پیش‌نمایش فایل فقط از طریق Route عمومی /api/files/[id] سرو می‌شود.
 * PART 13: calculatedPrice (برای Toggle «قیمت») و customers (نام واقعی مشتریانِ
 * سفارش‌های متصل به قالب، برای Toggle «مشتری») اضافه شد.
 */
export interface PrintableTemplate {
  id: string;
  name: string;
  code: string | null;
  quantity: number | null;
  length: number;
  width: number;
  height: number;
  note: string | null;
  status: string;
  createdAt: Date;
  categoryName: string | null;
  /** قیمت محاسبه‌شدهٔ ذخیره‌شدهٔ قالب — null یعنی قیمت‌گذاری نشده */
  calculatedPrice: number | null;
  /** نام یکتای مشتریانِ سفارش‌های متصل به این قالب — از دادهٔ واقعی سفارش‌ها */
  customers: string[];
  file: DielineFileDto | null;
}

/** تنظیمات خروجی چاپ (PART 13) — وضعیت هر Toggle برگهٔ A4 */
export interface PrintSettingsDto {
  showPageTitle: boolean;
  showManagementSubtitle: boolean;
  showTopPrintMeta: boolean;
  showTemplateName: boolean;
  showTemplateCode: boolean;
  showStatusBadge: boolean;
  showDimensions: boolean;
  showOrderQuantity: boolean;
  showCategory: boolean;
  showCreatedDate: boolean;
  showDescription: boolean;
  showDielineSection: boolean;
  showDielinePreview: boolean;
  showDielineFileName: boolean;
  showDielineFileType: boolean;
  showDielineFileSize: boolean;
  showCustomer: boolean;
  showPrice: boolean;
  showFooterPrintDate: boolean;
  showFooterBranding: boolean;
  showFooterVersion: boolean;
  hideEmptyFields: boolean;
  customHeaderText: string | null;
  customFooterText: string | null;
}

/** تنظیمات چاپ به‌همراه زمان آخرین ذخیرهٔ واقعی (در صورت وجود رکورد) */
export interface PrintSettingsRecord extends PrintSettingsDto {
  updatedAt: Date | null;
}

/** نتیجهٔ درون‌ریزی اکسل — خلاصهٔ واقعی عملیات */
export interface TemplateImportSummary {
  importedCount: number;
  createdCategoryNames: string[];
}

/** فیلترهای چاپ گروهی قالب‌ها — whitelist‌شده (همان معنای فهرست قالب‌ها) */
export interface PrintableTemplatesFilter {
  status?: TemplateStatusValue;
  categoryId?: string;
  q?: string;
}

/** وضعیت اتصال دیتابیس */
export type DatabaseStatus = "connected" | "disconnected";

/** اطلاعات واقعی محیط اجرا برای صفحه تنظیمات/داشبورد */
export interface SystemStatusInfo {
  database: DatabaseStatus;
  databaseLabel: string;
  environment: string;
  runtime: string;
  appVersion: string;
}

/** آیتم ناوبری اصلی برنامه */
export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** عنوان برای حالت جمع‌شده سایدبار (Tooltip) */
  tooltip: string;
}

/* ------------------------------------------------------------------ */
/* مشتری‌ها و سفارش‌ها (PART 10)                                       */
/* ------------------------------------------------------------------ */

/** رکورد خام مشتری */
export type CustomerRecord = Prisma.CustomerGetPayload<Record<string, never>>;

/**
 * مشتری به‌همراه تعداد واقعی سفارش‌ها (کل و فعال) — DTO فهرست/جزئیات مشتری؛
 * شمارش فعال با یک groupBy روی جدول سفارش‌ها محاسبه می‌شود (بدون N+1).
 */
export interface CustomerWithOrderCounts {
  id: string;
  name: string;
  phone: string | null;
  company: string | null;
  note: string | null;
  createdAt: Date;
  updatedAt: Date;
  /** کل سفارش‌های مشتری (شامل تحویل‌شده و لغوشده) */
  orderCount: number;
  /** سفارش‌های فعال (PENDING/CUTTING/READY) — مبنای گارد حذف مشتری */
  activeOrderCount: number;
}

/** include مشترک خواندن سفارش با مشتری و قالب متصل (بدون مسیرهای داخلی) */
export type OrderWithRelations = Prisma.OrderGetPayload<{
  include: {
    customer: { select: { id: true; name: true; company: true } };
    template: { select: { id: true; name: true; code: true } };
  };
}>;

/** نتیجهٔ صفحه‌بندی‌شدهٔ فهرست سفارش‌ها */
export interface OrderListResult {
  items: OrderWithRelations[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}

/** گزینهٔ انتخاب مشتری در فرم سفارش (حداقل فیلدهای لازم — بدون بار اضافی) */
export interface CustomerOption {
  id: string;
  name: string;
  company: string | null;
}

/** گزینهٔ انتخاب قالب در فرم سفارش — با فیلدهای قیمت برای پیش‌پر کردن قیمت واحد (PART ۱۲) */
export interface TemplateOption {
  id: string;
  name: string;
  code: string | null;
  /** تعداد ثبت‌شدهٔ قالب — مبنای تبدیل قیمت کل به قیمت واحد (خالی = تک جعبه) */
  quantity: number | null;
  /** قیمت محاسبه‌شدهٔ ذخیره‌شدهٔ قالب — null یعنی قیمت‌گذاری نشده */
  calculatedPrice: number | null;
}

/* ------------------------------------------------------------------ */
/* فاکتورها (PART 14)                                                 */
/* ------------------------------------------------------------------ */

/**
 * فاکتور به‌همراه مشتری و سفارش متصل — DTO مشترک فهرست/جزئیات/چاپ؛
 * هیچ مسیر داخلی دیسکی از این مرز عبور نمی‌کند.
 */
export type InvoiceWithRelations = Prisma.InvoiceGetPayload<{ include: INVOICE_INCLUDE_SHAPE }>;

/** شکل include مشترک فاکتور — در lib/invoices.ts با همین ساختار خوانده می‌شود */
interface INVOICE_INCLUDE_SHAPE {
  customer: { select: { id: true; name: true; company: true; phone: true } };
  order: {
    select: {
      id: true;
      orderNumber: true;
      quantity: true;
      totalPrice: true;
      status: true;
      template: { select: { id: true; name: true } };
    };
  };
}

/** نتیجهٔ صفحه‌بندی‌شدهٔ فهرست فاکتورها */
export interface InvoiceListResult {
  items: InvoiceWithRelations[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}

/** گزینهٔ انتخاب سفارش در فرم فاکتور (PART 14) — حداقل فیلدهای لازم برای پیش‌پر کردن مبلغ */
export interface OrderOption {
  id: string;
  orderNumber: string;
  /** مشتریِ سفارش — فرم فاکتور فقط سفارش‌های مشتریِ انتخاب‌شده را نشان می‌دهد */
  customerId: string;
  /** مبلغ کل سفارش — مبنای پیش‌پر کردن مبلغ فاکتور (خالی = دستی وارد شود) */
  totalPrice: number | null;
  status: string;
  templateName: string | null;
}

/** پاسخ استاندارد Route Handler های API برنامه */
export interface ApiSuccess<T> {
  success: true;
  data: T;
}

export interface ApiFailure {
  success: false;
  error: string;
  /** خطاهای اعتبارسنجی فیلد به فیلد (در صورت وجود) */
  fieldErrors?: Record<string, string[]>;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;
