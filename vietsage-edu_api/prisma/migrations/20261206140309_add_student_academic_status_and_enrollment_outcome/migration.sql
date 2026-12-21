-- CreateEnum
CREATE TYPE "StudentAcademicStatus" AS ENUM ('active', 'on_leave', 'transferred', 'dropped_out', 'expelled', 'graduated');

-- CreateEnum
CREATE TYPE "EnrollmentOutcome" AS ENUM ('in_progress', 'promoted', 'retained', 'transferred', 'dropped_out', 'expelled', 'graduated');

-- AlterTable
ALTER TABLE "class_enrollments" ADD COLUMN     "outcome" "EnrollmentOutcome" NOT NULL DEFAULT 'in_progress',
ADD COLUMN     "outcome_note" TEXT,
ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "grade_levels" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "roles" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "school_classes" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "students" ADD COLUMN     "academic_status" "StudentAcademicStatus" NOT NULL DEFAULT 'active',
ADD COLUMN     "status_changed_at" TIMESTAMP(3),
ADD COLUMN     "status_reason" TEXT,
ALTER COLUMN "school_name" SET DEFAULT 'VietSage Education';

-- RenameIndex
ALTER INDEX "attendance_sessions_semester_id_attendance_date_period_class_na" RENAME TO "attendance_sessions_semester_id_attendance_date_period_clas_key";
