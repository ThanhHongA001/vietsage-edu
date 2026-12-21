-- Guard for installations where homework tables are created by a later consolidated migration.
DO $$
BEGIN
  IF to_regclass('public.homework_assignments') IS NOT NULL THEN
    ALTER TABLE "homework_assignments"
      ALTER COLUMN "student_id" DROP NOT NULL,
      ADD COLUMN IF NOT EXISTS "target_type" TEXT NOT NULL DEFAULT 'students',
      ADD COLUMN IF NOT EXISTS "class_id" TEXT,
      ADD COLUMN IF NOT EXISTS "student_ids" JSONB,
      ADD COLUMN IF NOT EXISTS "archived_at" TIMESTAMP(3);

    UPDATE "homework_assignments"
      SET "student_ids" = jsonb_build_array("student_id")
      WHERE "student_id" IS NOT NULL AND "student_ids" IS NULL;

    CREATE INDEX IF NOT EXISTS "homework_assignments_class_id_archived_at_idx"
      ON "homework_assignments"("class_id", "archived_at");
  END IF;

  IF to_regclass('public.homework_submissions') IS NOT NULL
     AND to_regclass('public.homework_assignments') IS NOT NULL THEN
    ALTER TABLE "homework_submissions"
      ADD COLUMN IF NOT EXISTS "student_id" TEXT;

    UPDATE "homework_submissions" AS submission
      SET "student_id" = assignment."student_id"
      FROM "homework_assignments" AS assignment
      WHERE submission."homework_id" = assignment."id"
        AND submission."student_id" IS NULL;

    ALTER TABLE "homework_submissions"
      ALTER COLUMN "student_id" SET NOT NULL;

    CREATE UNIQUE INDEX IF NOT EXISTS "homework_submissions_homework_id_student_id_key"
      ON "homework_submissions"("homework_id", "student_id");

    CREATE INDEX IF NOT EXISTS "homework_submissions_student_id_idx"
      ON "homework_submissions"("student_id");
  END IF;
END $$;
