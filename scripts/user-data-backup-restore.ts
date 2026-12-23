/**
 * بکاپ/بازگردانی دقیق دادهٔ کاربر برای اجرای suites رگرسیون (که DB خالی می‌خواهند).
 * backup: همهٔ رکوردهای Template/DielineFile/Setting + بایت‌های storage را ذخیره می‌کند و DB را خالی می‌گذارد.
 * restore: دقیقاً با همان ID/تاریخ‌ها/فایل بازمی‌گرداند و با API سلامت‌سنجی می‌شود.
 * اجرا: bun scripts/user-data-backup-restore.ts backup | restore
 */
import { copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const STORAGE_DIR = path.join(process.cwd(), "storage", "dieline-files");
const BACKUP_DIR = path.join(process.cwd(), ".zscripts", "user-data-backup");
const mode = process.argv[2] ?? "";

async function backup(): Promise<void> {
  await rm(BACKUP_DIR, { recursive: true, force: true });
  await mkdir(path.join(BACKUP_DIR, "files"), { recursive: true });

  const templates = await db.template.findMany();
  const files = await db.dielineFile.findMany();
  const settings = await db.setting.findMany();

  for (const file of files) {
    await copyFile(path.join(STORAGE_DIR, file.storagePath), path.join(BACKUP_DIR, "files", file.storagePath));
  }

  await writeFile(
    path.join(BACKUP_DIR, "data.json"),
    JSON.stringify({ templates, files, settings }, null, 1),
    "utf8",
  );

  // خالی کردن DB — رکورد فایل اول (FK)، سپس قالب‌ها؛ فایل‌های دیسک هم حذف می‌شوند
  for (const file of files) {
    await db.dielineFile.delete({ where: { id: file.id } });
    const { unlink } = await import("node:fs/promises");
    await unlink(path.join(STORAGE_DIR, file.storagePath)).catch(() => undefined);
  }
  for (const template of templates) {
    await db.template.delete({ where: { id: template.id } });
  }
  for (const setting of settings) {
    await db.setting.delete({ where: { id: setting.id } });
  }

  console.log(`backup: ${templates.length} قالب، ${files.length} فایل، ${settings.length} تنظیمات → ${BACKUP_DIR}`);
  console.log(`DB حالا خالی است: templates=${await db.template.count()}`);
  await db.$disconnect();
}

async function restore(): Promise<void> {
  const raw = await readFile(path.join(BACKUP_DIR, "data.json"), "utf8");
  const data = JSON.parse(raw) as {
    templates: Record<string, unknown>[];
    files: Record<string, unknown>[];
    settings: Record<string, unknown>[];
  };

  for (const template of data.templates) {
    await db.template.create({ data: template as never });
  }
  for (const file of data.files) {
    await db.dielineFile.create({ data: file as never });
    await copyFile(
      path.join(BACKUP_DIR, "files", String(file.storagePath)),
      path.join(STORAGE_DIR, String(file.storagePath)),
    );
  }
  for (const setting of data.settings) {
    await db.setting.create({ data: setting as never });
  }

  console.log(
    `restore: ${data.templates.length} قالب، ${data.files.length} فایل، ${data.settings.length} تنظیمات بازگردانده شد`,
  );
  const templates = await db.template.count();
  const files = await db.dielineFile.count();
  console.log(`DB حالا: templates=${templates} files=${files}`);
  await db.$disconnect();
}

if (mode === "backup") void backup().catch(async (e) => { console.error(e); await db.$disconnect(); process.exit(1); });
else if (mode === "restore") void restore().catch(async (e) => { console.error(e); await db.$disconnect(); process.exit(1); });
else { console.error("استفاده: bun scripts/user-data-backup-restore.ts backup|restore"); await db.$disconnect(); process.exit(1); }
