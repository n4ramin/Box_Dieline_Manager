-- AlterTable
ALTER TABLE "box_templates" ADD COLUMN "calculatedPrice" REAL;
ALTER TABLE "box_templates" ADD COLUMN "laborCost" REAL;
ALTER TABLE "box_templates" ADD COLUMN "materialPricePerM2" REAL;
ALTER TABLE "box_templates" ADD COLUMN "profitPercent" REAL;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_settings" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "workshopName" TEXT NOT NULL DEFAULT '',
    "workshopPhone" TEXT NOT NULL DEFAULT '',
    "workshopAddress" TEXT NOT NULL DEFAULT '',
    "defaultMaterialPrice" REAL NOT NULL DEFAULT 0,
    "defaultLaborCost" REAL NOT NULL DEFAULT 0,
    "defaultProfitPercent" REAL NOT NULL DEFAULT 0,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_settings" ("id", "updatedAt", "workshopAddress", "workshopName", "workshopPhone") SELECT "id", "updatedAt", "workshopAddress", "workshopName", "workshopPhone" FROM "settings";
DROP TABLE "settings";
ALTER TABLE "new_settings" RENAME TO "settings";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
