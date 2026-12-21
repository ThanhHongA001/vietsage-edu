-- Additive migration for VietSage Education modules (accounts email/phone, teachers, devices, HN212 events, leave_requests, bus_routes, canteen_menus, uniform extensions)

ALTER TABLE "accounts"
  ADD COLUMN IF NOT EXISTS "email" TEXT,
  ADD COLUMN IF NOT EXISTS "phone" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "accounts_email_key" ON "accounts"("email");
CREATE UNIQUE INDEX IF NOT EXISTS "accounts_phone_key" ON "accounts"("phone");

ALTER TABLE "students"
  ADD COLUMN IF NOT EXISTS "school_level" TEXT,
  ADD COLUMN IF NOT EXISTS "canteen_registered" BOOLEAN NOT NULL DEFAULT false;

DO $$ BEGIN
  IF to_regclass('public.uniform_products') IS NOT NULL THEN
    ALTER TABLE "uniform_products"
      ADD COLUMN IF NOT EXISTS "code" TEXT,
      ADD COLUMN IF NOT EXISTS "grade_group" TEXT,
      ADD COLUMN IF NOT EXISTS "description" TEXT;
    CREATE UNIQUE INDEX IF NOT EXISTS "uniform_products_code_key" ON "uniform_products"("code");
  END IF;

  IF to_regclass('public.uniform_orders') IS NOT NULL THEN
    ALTER TABLE "uniform_orders"
      ADD COLUMN IF NOT EXISTS "order_code" TEXT,
      ADD COLUMN IF NOT EXISTS "student_name" TEXT,
      ADD COLUMN IF NOT EXISTS "student_class" TEXT;
    CREATE UNIQUE INDEX IF NOT EXISTS "uniform_orders_order_code_key" ON "uniform_orders"("order_code");
  END IF;
END $$;

DO $$ BEGIN
  CREATE TYPE "DeviceMethod" AS ENUM ('face', 'fingerprint', 'card', 'manual', 'unknown');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "DeviceDirection" AS ENUM ('check_in', 'check_out', 'unknown');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS "teachers" (
  "id" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "full_name" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "department" TEXT NOT NULL,
  "school_level" TEXT NOT NULL DEFAULT 'THPT',
  "homeroom_class" TEXT,
  "subjects_json" JSONB NOT NULL DEFAULT '[]',
  "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  "avatar_url" TEXT,
  "join_date" TEXT,
  "account_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "teachers_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "teachers_code_key" ON "teachers"("code");
CREATE UNIQUE INDEX IF NOT EXISTS "teachers_email_key" ON "teachers"("email");
CREATE INDEX IF NOT EXISTS "teachers_department_idx" ON "teachers"("department");
CREATE INDEX IF NOT EXISTS "teachers_status_idx" ON "teachers"("status");

CREATE TABLE IF NOT EXISTS "devices" (
  "id" TEXT NOT NULL,
  "device_code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "location" TEXT,
  "ip_address" TEXT,
  "status" TEXT NOT NULL DEFAULT 'ONLINE',
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "last_seen_at" TIMESTAMP(3),
  "total_scans_today" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "devices_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "devices_device_code_key" ON "devices"("device_code");
CREATE INDEX IF NOT EXISTS "devices_status_idx" ON "devices"("status");

CREATE TABLE IF NOT EXISTS "device_attendance_events" (
  "id" TEXT NOT NULL,
  "event_id" TEXT NOT NULL,
  "device_id" TEXT,
  "student_id" TEXT,
  "student_code" TEXT,
  "student_name" TEXT,
  "class_name" TEXT,
  "occurred_at" TIMESTAMP(3) NOT NULL,
  "method" "DeviceMethod" NOT NULL DEFAULT 'unknown',
  "direction" "DeviceDirection" NOT NULL DEFAULT 'unknown',
  "status" TEXT NOT NULL DEFAULT 'present',
  "raw_payload" JSONB,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "device_attendance_events_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "device_attendance_events_event_id_key" ON "device_attendance_events"("event_id");
CREATE INDEX IF NOT EXISTS "device_attendance_events_device_id_occurred_at_idx" ON "device_attendance_events"("device_id", "occurred_at");
CREATE INDEX IF NOT EXISTS "device_attendance_events_student_id_occurred_at_idx" ON "device_attendance_events"("student_id", "occurred_at");
CREATE INDEX IF NOT EXISTS "device_attendance_events_class_name_occurred_at_idx" ON "device_attendance_events"("class_name", "occurred_at");

DO $$ BEGIN
  ALTER TABLE "device_attendance_events"
    ADD CONSTRAINT "device_attendance_events_device_id_fkey"
    FOREIGN KEY ("device_id") REFERENCES "devices"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS "leave_requests" (
  "id" TEXT NOT NULL,
  "student_id" TEXT,
  "student_name" TEXT NOT NULL,
  "class_name" TEXT NOT NULL,
  "start_date" DATE NOT NULL,
  "end_date" DATE NOT NULL,
  "reason" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "review_note" TEXT,
  "reviewed_by_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "leave_requests_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "leave_requests_student_id_idx" ON "leave_requests"("student_id");
CREATE INDEX IF NOT EXISTS "leave_requests_class_name_status_idx" ON "leave_requests"("class_name", "status");

CREATE TABLE IF NOT EXISTS "bus_routes" (
  "id" TEXT NOT NULL,
  "route_code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "plate_number" TEXT NOT NULL,
  "driver_name" TEXT NOT NULL,
  "driver_phone" TEXT NOT NULL,
  "capacity" INTEGER NOT NULL DEFAULT 30,
  "stops_json" JSONB NOT NULL DEFAULT '[]',
  "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "bus_routes_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "bus_routes_route_code_key" ON "bus_routes"("route_code");
CREATE INDEX IF NOT EXISTS "bus_routes_status_idx" ON "bus_routes"("status");

CREATE TABLE IF NOT EXISTS "canteen_menus" (
  "id" TEXT NOT NULL,
  "day_id" TEXT NOT NULL,
  "date" TEXT NOT NULL,
  "day_of_week" TEXT NOT NULL,
  "main_dish" TEXT NOT NULL,
  "side_dish" TEXT NOT NULL,
  "soup" TEXT NOT NULL,
  "dessert" TEXT NOT NULL,
  "nutrition_kcal" INTEGER NOT NULL,
  "special_note" TEXT,
  "items_json" JSONB,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "canteen_menus_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "canteen_menus_day_id_key" ON "canteen_menus"("day_id");
