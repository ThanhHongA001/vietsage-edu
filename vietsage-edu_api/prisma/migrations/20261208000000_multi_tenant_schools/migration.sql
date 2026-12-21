-- Multi-tenant Schools Support (Super Admin -> School Admin -> Teacher / Parent)

ALTER TABLE "school_profiles"
  ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN IF NOT EXISTS "is_active" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "school_profiles"
  ALTER COLUMN "name" SET DEFAULT '';

CREATE INDEX IF NOT EXISTS "school_profiles_is_active_idx" ON "school_profiles"("is_active");

-- Add school_id tenant scoping column to accounts and all school-scoped business tables
ALTER TABLE "accounts" ADD COLUMN IF NOT EXISTS "school_id" TEXT;
CREATE INDEX IF NOT EXISTS "accounts_school_id_idx" ON "accounts"("school_id");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'accounts_school_id_fkey'
  ) THEN
    ALTER TABLE "accounts"
      ADD CONSTRAINT "accounts_school_id_fkey"
      FOREIGN KEY ("school_id") REFERENCES "school_profiles"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

ALTER TABLE "audit_events" ADD COLUMN IF NOT EXISTS "school_id" TEXT;
CREATE INDEX IF NOT EXISTS "audit_events_school_id_created_at_idx" ON "audit_events"("school_id", "created_at");

ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "school_id" TEXT;
CREATE INDEX IF NOT EXISTS "students_school_id_idx" ON "students"("school_id");

ALTER TABLE "news_items" ADD COLUMN IF NOT EXISTS "school_id" TEXT;
CREATE INDEX IF NOT EXISTS "news_items_school_id_idx" ON "news_items"("school_id");

ALTER TABLE "school_classes" ADD COLUMN IF NOT EXISTS "school_id" TEXT;
CREATE INDEX IF NOT EXISTS "school_classes_school_id_idx" ON "school_classes"("school_id");

ALTER TABLE "attendance_sessions" ADD COLUMN IF NOT EXISTS "school_id" TEXT;
CREATE INDEX IF NOT EXISTS "attendance_sessions_school_id_idx" ON "attendance_sessions"("school_id");

ALTER TABLE "tuition_charges" ADD COLUMN IF NOT EXISTS "school_id" TEXT;
CREATE INDEX IF NOT EXISTS "tuition_charges_school_id_idx" ON "tuition_charges"("school_id");

ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "school_id" TEXT;
CREATE INDEX IF NOT EXISTS "notifications_school_id_idx" ON "notifications"("school_id");

ALTER TABLE "feedback_items" ADD COLUMN IF NOT EXISTS "school_id" TEXT;
CREATE INDEX IF NOT EXISTS "feedback_items_school_id_idx" ON "feedback_items"("school_id");

ALTER TABLE "homework_assignments" ADD COLUMN IF NOT EXISTS "school_id" TEXT;
CREATE INDEX IF NOT EXISTS "homework_assignments_school_id_idx" ON "homework_assignments"("school_id");

ALTER TABLE "school_events" ADD COLUMN IF NOT EXISTS "school_id" TEXT;
CREATE INDEX IF NOT EXISTS "school_events_school_id_idx" ON "school_events"("school_id");

ALTER TABLE "uniform_products" ADD COLUMN IF NOT EXISTS "school_id" TEXT;
CREATE INDEX IF NOT EXISTS "uniform_products_school_id_idx" ON "uniform_products"("school_id");

ALTER TABLE "uniform_orders" ADD COLUMN IF NOT EXISTS "school_id" TEXT;
CREATE INDEX IF NOT EXISTS "uniform_orders_school_id_idx" ON "uniform_orders"("school_id");

ALTER TABLE "teachers" ADD COLUMN IF NOT EXISTS "school_id" TEXT;
CREATE INDEX IF NOT EXISTS "teachers_school_id_idx" ON "teachers"("school_id");

ALTER TABLE "devices" ADD COLUMN IF NOT EXISTS "school_id" TEXT;
CREATE INDEX IF NOT EXISTS "devices_school_id_idx" ON "devices"("school_id");

ALTER TABLE "device_attendance_events" ADD COLUMN IF NOT EXISTS "school_id" TEXT;
CREATE INDEX IF NOT EXISTS "device_attendance_events_school_id_idx" ON "device_attendance_events"("school_id");

ALTER TABLE "leave_requests" ADD COLUMN IF NOT EXISTS "school_id" TEXT;
CREATE INDEX IF NOT EXISTS "leave_requests_school_id_idx" ON "leave_requests"("school_id");

ALTER TABLE "bus_routes" ADD COLUMN IF NOT EXISTS "school_id" TEXT;
CREATE INDEX IF NOT EXISTS "bus_routes_school_id_idx" ON "bus_routes"("school_id");

ALTER TABLE "canteen_menus" ADD COLUMN IF NOT EXISTS "school_id" TEXT;
CREATE INDEX IF NOT EXISTS "canteen_menus_school_id_idx" ON "canteen_menus"("school_id");
