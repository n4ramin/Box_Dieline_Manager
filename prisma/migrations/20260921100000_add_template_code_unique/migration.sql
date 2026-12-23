/* PART 14 — یکتاسازی کد قالب (Template.code)
 *
 * 1) نرمال‌سازی رشتهٔ خالی به NULL — کد خالی مجاز می‌ماند؛
 *    در SQLite چند مقدار NULL در ایندکس UNIQUE مشکلی ندارد.
 * 2) رفع تخلف یکتایی دادهٔ موجود (idempotent): در هر گروه کد تکراری،
 *    قدیمی‌ترین رکورد (createdAt, id) کد را نگه می‌دارد و بقیه پسوند
 *    «-2»، «-3»… می‌گیرند — همان قرارداد «کپی قالب» برنامه.
 *    اجرای دوباره روی دادهٔ تمیز هیچ ردیفی را تغییر نمی‌دهد.
 * 3) ایندکس یکتا — هم‌نام و هم‌راستا با @unique در schema.prisma
 *    (خروجی واقعی `prisma migrate diff`).
 */

-- 1) نرمال‌سازی رشتهٔ خالی به NULL
UPDATE "box_templates" SET "code" = NULL WHERE "code" = '';

-- 2) رفع تخلف یکتایی موجود با پسوند یکتا (قدیمی‌ترین رکورد حفظ می‌شود)
UPDATE "box_templates"
SET "code" = "code" || '-' || (
  (SELECT COUNT(*) FROM "box_templates" AS t2
    WHERE t2."code" = "box_templates"."code"
      AND t2."id" != "box_templates"."id"
      AND (t2."createdAt" < "box_templates"."createdAt"
        OR (t2."createdAt" = "box_templates"."createdAt" AND t2."id" < "box_templates"."id"))) + 2
)
WHERE "code" IS NOT NULL AND "code" != ''
  AND EXISTS (
    SELECT 1 FROM "box_templates" AS t3
    WHERE t3."code" = "box_templates"."code"
      AND t3."id" != "box_templates"."id"
      AND (t3."createdAt" < "box_templates"."createdAt"
        OR (t3."createdAt" = "box_templates"."createdAt" AND t3."id" < "box_templates"."id"))
  );

-- 3) UniqueIndex
CREATE UNIQUE INDEX "box_templates_code_key" ON "box_templates"("code");
