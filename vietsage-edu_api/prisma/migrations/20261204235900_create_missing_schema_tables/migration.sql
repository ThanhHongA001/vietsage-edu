-- Consolidated idempotent migration for schema tables not created by earlier migrations.

CREATE TABLE IF NOT EXISTS "subject_teacher_assignments" (
    "id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "class_id" TEXT NOT NULL,
    "subject_id" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "subject_teacher_assignments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "notifications" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "sender" TEXT NOT NULL,
    "sent_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "content" TEXT NOT NULL,
    "tag" TEXT NOT NULL DEFAULT 'Quan trong',
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "notification_reads" (
    "id" TEXT NOT NULL,
    "notification_id" TEXT NOT NULL,
    "student_id" TEXT,
    "account_id" TEXT,
    "read_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_reads_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "feedback_items" (
    "id" TEXT NOT NULL,
    "student_id" TEXT,
    "account_id" TEXT,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'khac',
    "status" TEXT NOT NULL DEFAULT 'new',
    "attachments_json" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "feedback_items_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "student_score_records" (
    "id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "semester_id" TEXT NOT NULL,
    "school_year" TEXT NOT NULL DEFAULT '2026-2027',
    "semester_code" TEXT NOT NULL DEFAULT '1',
    "subject_id" TEXT NOT NULL,
    "subject_name" TEXT NOT NULL,
    "oral_scores_json" JSONB,
    "fifteen_min_scores_json" JSONB,
    "midterm_score" DOUBLE PRECISION,
    "final_score" DOUBLE PRECISION,
    "average_score" DOUBLE PRECISION,
    "teacher_comment" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "student_score_records_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "reward_discipline_records" (
    "id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "semester_id" TEXT,
    "school_year" TEXT,
    "type" TEXT NOT NULL DEFAULT 'reward',
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "issuer" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reward_discipline_records_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "timetable_schedules" (
    "id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "week_start" DATE NOT NULL,
    "days_json" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "timetable_schedules_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "homework_assignments" (
    "id" TEXT NOT NULL,
    "student_id" TEXT,
    "target_type" TEXT NOT NULL DEFAULT 'students',
    "class_id" TEXT,
    "student_ids" JSONB,
    "subject_id" TEXT,
    "subject" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "teacher" TEXT NOT NULL,
    "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deadline" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "archived_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "homework_assignments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "homework_submissions" (
    "id" TEXT NOT NULL,
    "homework_id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "content" TEXT,
    "attachments_json" JSONB,
    "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL DEFAULT 'submitted',

    CONSTRAINT "homework_submissions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "online_study_sessions" (
    "id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "teacher" TEXT NOT NULL,
    "start_at" TIMESTAMP(3) NOT NULL,
    "end_at" TIMESTAMP(3) NOT NULL,
    "meeting_url" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'upcoming',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "online_study_sessions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "meal_registrations" (
    "id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "breakfast" TEXT,
    "lunch" TEXT,
    "snack" TEXT,
    "status" TEXT NOT NULL DEFAULT 'registered',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "meal_registrations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "coin_fund_transactions" (
    "id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'deposit',
    "amount" INTEGER NOT NULL DEFAULT 0,
    "description" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "coin_fund_transactions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "school_events" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "start_at" TIMESTAMP(3) NOT NULL,
    "end_at" TIMESTAMP(3) NOT NULL,
    "location" TEXT,
    "registration_deadline" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'open',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "school_events_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "event_registrations" (
    "id" TEXT NOT NULL,
    "event_id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "note" TEXT,
    "registered_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_registrations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "survey_forms" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "deadline" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "survey_forms_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "survey_questions" (
    "id" TEXT NOT NULL,
    "survey_id" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'text',
    "content" TEXT NOT NULL,
    "options_json" JSONB,
    "required" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "survey_questions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "survey_submissions" (
    "id" TEXT NOT NULL,
    "survey_id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "answers_json" JSONB NOT NULL,
    "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "survey_submissions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "school_clubs" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "teacher" TEXT,
    "schedule" TEXT,
    "location" TEXT,
    "fee" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'open',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "school_clubs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "club_registrations" (
    "id" TEXT NOT NULL,
    "club_id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "note" TEXT,
    "registered_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "club_registrations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "bus_route_infos" (
    "id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "route_id" TEXT NOT NULL,
    "route_name" TEXT NOT NULL,
    "pickup_point" TEXT,
    "dropoff_point" TEXT,
    "pickup_time" TEXT,
    "dropoff_time" TEXT,
    "driver_name" TEXT,
    "driver_phone" TEXT,
    "bus_plate" TEXT,
    "current_lat" DOUBLE PRECISION,
    "current_lng" DOUBLE PRECISION,
    "next_stop" TEXT,
    "estimated_time" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bus_route_infos_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "uniform_products" (
    "id" TEXT NOT NULL,
    "code" TEXT,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "grade_group" TEXT,
    "description" TEXT,
    "price" INTEGER NOT NULL DEFAULT 0,
    "sizes_json" JSONB NOT NULL,
    "image_url" TEXT,
    "stock" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "uniform_products_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "uniform_orders" (
    "id" TEXT NOT NULL,
    "order_code" TEXT,
    "student_id" TEXT NOT NULL,
    "student_name" TEXT,
    "student_class" TEXT,
    "items_json" JSONB NOT NULL,
    "total_amount" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "uniform_orders_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "attachment_files" (
    "id" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "file_url" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size" INTEGER NOT NULL DEFAULT 0,
    "folder" TEXT NOT NULL DEFAULT 'attachment',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attachment_files_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "school_profiles" (
    "id" TEXT NOT NULL DEFAULT 'school-default',
    "code" TEXT NOT NULL DEFAULT 'MYLTV',
    "name" TEXT NOT NULL DEFAULT 'Trường THCS & THPT Lương Thế Vinh',
    "address" TEXT DEFAULT 'Tân Triều, Thanh Trì, Hà Nội',
    "phone" TEXT DEFAULT '024 3568 2603',
    "email" TEXT DEFAULT 'c3luongthevinh@hanoiedu.vn',
    "website" TEXT DEFAULT 'https://luongthevinh.com.vn',
    "principal_name" TEXT DEFAULT 'Nguyễn Quốc Bình',
    "principal_email" TEXT DEFAULT 'hieu-truong@luongthevinh.com.vn',
    "principal_phone" TEXT DEFAULT '0912 345 678',
    "logo_url" TEXT,
    "description" TEXT,
    "established_year" INTEGER DEFAULT 1989,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "school_profiles_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "subject_teacher_assignments_account_id_idx" ON "subject_teacher_assignments"("account_id");

CREATE INDEX IF NOT EXISTS "subject_teacher_assignments_class_id_idx" ON "subject_teacher_assignments"("class_id");

CREATE INDEX IF NOT EXISTS "subject_teacher_assignments_is_active_idx" ON "subject_teacher_assignments"("is_active");

CREATE UNIQUE INDEX IF NOT EXISTS "subject_teacher_assignments_account_id_class_id_subject_id_key" ON "subject_teacher_assignments"("account_id", "class_id", "subject_id");

CREATE INDEX IF NOT EXISTS "notifications_sent_at_idx" ON "notifications"("sent_at");

CREATE UNIQUE INDEX IF NOT EXISTS "notification_reads_notification_id_student_id_account_id_key" ON "notification_reads"("notification_id", "student_id", "account_id");

CREATE UNIQUE INDEX IF NOT EXISTS "student_score_records_student_id_semester_id_subject_id_key" ON "student_score_records"("student_id", "semester_id", "subject_id");

CREATE INDEX IF NOT EXISTS "reward_discipline_records_student_id_type_idx" ON "reward_discipline_records"("student_id", "type");

CREATE UNIQUE INDEX IF NOT EXISTS "timetable_schedules_student_id_week_start_key" ON "timetable_schedules"("student_id", "week_start");

CREATE INDEX IF NOT EXISTS "homework_assignments_student_id_status_idx" ON "homework_assignments"("student_id", "status");

CREATE INDEX IF NOT EXISTS "homework_assignments_class_id_archived_at_idx" ON "homework_assignments"("class_id", "archived_at");

CREATE INDEX IF NOT EXISTS "homework_submissions_student_id_idx" ON "homework_submissions"("student_id");

CREATE UNIQUE INDEX IF NOT EXISTS "homework_submissions_homework_id_student_id_key" ON "homework_submissions"("homework_id", "student_id");

CREATE INDEX IF NOT EXISTS "online_study_sessions_student_id_status_idx" ON "online_study_sessions"("student_id", "status");

CREATE UNIQUE INDEX IF NOT EXISTS "meal_registrations_student_id_date_key" ON "meal_registrations"("student_id", "date");

CREATE INDEX IF NOT EXISTS "coin_fund_transactions_student_id_created_at_idx" ON "coin_fund_transactions"("student_id", "created_at");

CREATE UNIQUE INDEX IF NOT EXISTS "event_registrations_event_id_student_id_key" ON "event_registrations"("event_id", "student_id");

CREATE UNIQUE INDEX IF NOT EXISTS "survey_submissions_survey_id_student_id_key" ON "survey_submissions"("survey_id", "student_id");

CREATE UNIQUE INDEX IF NOT EXISTS "club_registrations_club_id_student_id_key" ON "club_registrations"("club_id", "student_id");

CREATE UNIQUE INDEX IF NOT EXISTS "bus_route_infos_student_id_route_id_key" ON "bus_route_infos"("student_id", "route_id");

CREATE UNIQUE INDEX IF NOT EXISTS "uniform_products_code_key" ON "uniform_products"("code");

CREATE UNIQUE INDEX IF NOT EXISTS "uniform_orders_order_code_key" ON "uniform_orders"("order_code");

CREATE UNIQUE INDEX IF NOT EXISTS "school_profiles_code_key" ON "school_profiles"("code");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'subject_teacher_assignments_account_id_fkey') THEN
    ALTER TABLE "subject_teacher_assignments" ADD CONSTRAINT "subject_teacher_assignments_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'subject_teacher_assignments_class_id_fkey') THEN
    ALTER TABLE "subject_teacher_assignments" ADD CONSTRAINT "subject_teacher_assignments_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "school_classes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'notification_reads_notification_id_fkey') THEN
    ALTER TABLE "notification_reads" ADD CONSTRAINT "notification_reads_notification_id_fkey" FOREIGN KEY ("notification_id") REFERENCES "notifications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'homework_submissions_homework_id_fkey') THEN
    ALTER TABLE "homework_submissions" ADD CONSTRAINT "homework_submissions_homework_id_fkey" FOREIGN KEY ("homework_id") REFERENCES "homework_assignments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'event_registrations_event_id_fkey') THEN
    ALTER TABLE "event_registrations" ADD CONSTRAINT "event_registrations_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "school_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'survey_questions_survey_id_fkey') THEN
    ALTER TABLE "survey_questions" ADD CONSTRAINT "survey_questions_survey_id_fkey" FOREIGN KEY ("survey_id") REFERENCES "survey_forms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'survey_submissions_survey_id_fkey') THEN
    ALTER TABLE "survey_submissions" ADD CONSTRAINT "survey_submissions_survey_id_fkey" FOREIGN KEY ("survey_id") REFERENCES "survey_forms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'club_registrations_club_id_fkey') THEN
    ALTER TABLE "club_registrations" ADD CONSTRAINT "club_registrations_club_id_fkey" FOREIGN KEY ("club_id") REFERENCES "school_clubs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
