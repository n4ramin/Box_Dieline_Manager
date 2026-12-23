-- AlterTable
ALTER TABLE "box_templates" ADD COLUMN "archivedAt" DATETIME;

-- CreateTable
CREATE TABLE "settings" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "workshopName" TEXT NOT NULL DEFAULT '',
    "workshopPhone" TEXT NOT NULL DEFAULT '',
    "workshopAddress" TEXT NOT NULL DEFAULT '',
    "updatedAt" DATETIME NOT NULL
);
