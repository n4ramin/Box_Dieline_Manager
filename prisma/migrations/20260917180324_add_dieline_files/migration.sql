/*
  Warnings:

  - You are about to drop the column `fileName` on the `box_templates` table. All the data in the column will be lost.
  - You are about to drop the column `fileSize` on the `box_templates` table. All the data in the column will be lost.
  - You are about to drop the column `fileType` on the `box_templates` table. All the data in the column will be lost.

*/
-- CreateTable
CREATE TABLE "dieline_files" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "templateId" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "storagePath" TEXT NOT NULL,
    "previewPath" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "dieline_files_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "box_templates" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_box_templates" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "quantity" INTEGER,
    "length" REAL NOT NULL,
    "width" REAL NOT NULL,
    "height" REAL NOT NULL,
    "note" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "categoryId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "box_templates_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "categories" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_box_templates" ("categoryId", "code", "createdAt", "height", "id", "length", "name", "note", "quantity", "status", "updatedAt", "width") SELECT "categoryId", "code", "createdAt", "height", "id", "length", "name", "note", "quantity", "status", "updatedAt", "width" FROM "box_templates";
DROP TABLE "box_templates";
ALTER TABLE "new_box_templates" RENAME TO "box_templates";
CREATE INDEX "box_templates_categoryId_idx" ON "box_templates"("categoryId");
CREATE INDEX "box_templates_status_idx" ON "box_templates"("status");
CREATE INDEX "box_templates_createdAt_idx" ON "box_templates"("createdAt");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "dieline_files_templateId_key" ON "dieline_files"("templateId");

-- CreateIndex
CREATE INDEX "dieline_files_templateId_idx" ON "dieline_files"("templateId");
